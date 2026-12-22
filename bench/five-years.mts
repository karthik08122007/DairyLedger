import { restoreShop } from "../server/recovery.ts";
import { Pool } from "pg";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import {
  uid,
  init,
  add,
  post,
  item,
  shift,
  month,
  audit,
} from "../src/model.ts";
import { validate } from "../src/validate.ts";
import { report, totals } from "../src/report.ts";
import { diff } from "../src/delta.ts";
import { owner } from "../server/service.ts";
import { load, migrate, scope, write } from "../server/store.ts";
import { statement } from "../server/billing.ts";
import { reconcile, saveBlocks, verifyBlocks } from "../server/blocks.ts";
const { BENCHPASS } = process.env;
assert(BENCHPASS);
export const pool = new Pool({
  user: "bench",
  host: "127.0.0.1",
  database: "postgres",
  port: 56391,
  ssl: false,
  password: BENCHPASS,
  max: 2,
});
export const query = async (sql, args = []) =>
  (await pool.query(sql, args)).rows;
export async function run(fn) {
  const c = await pool.connect();
  try {
    await c.query(
      "begin;set local search_path=dairy,pg_catalog;set local role dairy_api",
    );
    const value = await fn(
      async (sql, args = []) => (await c.query(sql, args)).rows,
    );
    await c.query("commit");
    return value;
  } catch (error) {
    await c.query("rollback");
    throw error;
  } finally {
    c.release();
  }
}
const start = Date.now();
async function seed() {
  assert.equal(
    (
      await query(
        "select count(*)::int n from pg_namespace where nspname='dairy'",
      )
    )[0].n,
    0,
  );
  for (const f of [
    "202612190001_dairy",
    "202612190002_server",
    "202612210003_scale",
    "202612210004_scope",
    "202612220005_reliability",
  ])
    await pool.query(readFileSync("supabase/migrations/" + f + ".sql", "utf8"));
  const u = { actor: uid(), device: uid(), name: "Synthetic owner" };
  const base = init(
    "Five years",
    "Owner",
    "9999999999",
    "",
    200,
    [8000, 6000, 10000],
  );
  for (let n = 1; n <= 200; n++)
    add(base, n, "Account " + n, 0, { joined: "2021-01-01" });
  const shop = base.shops[0].id;
  await run((q) => migrate(q, u, base));
  let days = 0,
    months = 0;
  for (let a = "2021-01-01"; a < "2026-01-01";) {
    const b = month(a)[1],
      d = structuredClone(base);
    let count = 0;
    for (let date = a; date <= b; date = shift(date, 1)) {
      count++;
      days++;
      for (const c of d.customers) {
        post(
          d,
          c.id,
          date,
          [item(d.products[0].id, 8000, 1000)],
          c.no % 2 ? 8000 : 0,
          "Cash",
        );
        audit(d, "Sale saved");
      }
    }
    for (const c of d.customers)
      if (c.no % 2 === 0) {
        post(d, c.id, b, [], 8000 * count, "UPI");
        audit(d, "Payment saved");
      }
    const r = report(validate(d)),
      t = totals(r.active);
    assert.equal(t.sales, 200 * count * 8000);
    assert.equal(t.paid, t.sales);
    const invoices = d.customers.map((c) => {
      const bill = { ...statement(d, r, c.id, a, b), disputed: [] };
      assert.equal(bill.end, 0);
      assert.equal(r.bal(c.id), 0);
      assert.equal(
        r.bal(c.id, shift(b, -1)),
        c.no % 2 ? 0 : (count - 1) * 8000,
      );
      return { key: c.id + ":" + a + ":" + b, body: bill };
    });
    await run(async (q) => {
      await scope(q, shop, u);
      await write(q, shop, diff(base, d));
      await q(
        "insert into bills(shop_id,key,version,body) select $1,x.key,1,x.body from jsonb_to_recordset($2::jsonb) x(key text,body jsonb)",
        [shop, JSON.stringify(invoices)],
      );
    });
    months++;
    if (months % 6 === 0)
      console.log(
        "months",
        months,
        "days",
        days,
        "sales",
        days * 200,
        "elapsed s",
        Math.round((Date.now() - start) / 1000),
      );
    a = shift(b, 1);
  }
  assert.equal(days, 1826);
  await query("analyze");
  await verify();
  // An open transaction is deliberately interrupted by the separate local test controller.
  const client = await pool.connect();
  await client.query("begin");
  await client.query(
    'insert into dairy.security_log(shop_id,body) values($1,\'{"action":"interrupted"}\')',
    [shop],
  );
  client.on("error", () => {});
  console.log("INTERRUPT_READY");
  await new Promise((resolve) => {
    const timer = setTimeout(resolve, 120000);
    client.once("end", () => {
      clearTimeout(timer);
      resolve();
    });
  });
  client.release(true);
}
async function verify() {
  const [summary] =
    await query(`select (select count(*) from dairy.customers) customers,(select count(*) from dairy.sales) sales,
 (select count(*) from dairy.payments) payments,(select count(*) from dairy.bills) bills,
 (select sum(total) from dairy.sales) billed,(select sum(amount) from dairy.payments) paid,
 (select count(*) from dairy.security_log where body->>'action'='interrupted') uncommitted`);
  assert.deepEqual(summary, {
    customers: "200",
    sales: "365200",
    payments: "188600",
    bills: "12000",
    billed: "2921600000",
    paid: "2921600000",
    uncommitted: "0",
  });
  const groups = await query(
    "select customer_id,sum((body->>'amount')::bigint) as net from dairy.ledger_entries group by customer_id",
  );
  assert.equal(groups.length, 200);
  assert(groups.every((g) => g.net === "0"));
  console.log("Verified", JSON.stringify(summary));
}
async function checkBackup() {
  await verify();
  const [{ shop_id: shop }] = await query("select shop_id from dairy.tenants");
  await run(async (q) => {
    await scope(q, shop);
    await reconcile(q, shop);
  });
  console.log("Reconciled ms", Date.now() - start);
  for (let i = 0; i < 2; i++) {
    const t = Date.now();
    await run(async (q) => {
      await scope(q, shop);
      await saveBlocks(q, shop);
    });
    console.log(
      "Verified snapshot",
      i + 1,
      "ms",
      Date.now() - t,
      await query(
        "select count(*) as blocks,pg_size_pretty(pg_total_relation_size('dairy.backup_blocks')) as size from dairy.backup_blocks",
      ),
    );
  }
  const records = await query("select body from dairy.backups order by seq");
  assert.equal(records[0].body.hash, records[1].body.hash);
  await run(async (q) => {
    await scope(q, shop);
    await verifyBlocks(q, shop, records[0].body);
  });
  console.log(
    "Snapshots matched. Database size",
    await query(
      "select pg_size_pretty(pg_database_size(current_database())) size",
    ),
  );
}
async function restore() {
  await verify();
  const [{ shop_id: shop, id }] = await query(
    "select shop_id,id from dairy.backups order by seq limit 1",
  );
  assert.equal(
    (await query("select body->>'name' as name from dairy.shops"))[0].name,
    "Five years",
  );
  if (process.argv[3] === "append") {
    const [u] = await query(
      "select actor,session as device,name from dairy.owner_devices limit 1",
    );
    const { base, t } = await run(async (q) => {
      const t = await scope(q, shop, u);
      return { base: await load(q, shop, true), t };
    });
    const next = structuredClone(base);
    post(
      next,
      next.customers[0].id,
      "2026-01-01",
      [item(next.products[0].id, 8000, 1000)],
      8000,
      "Cash",
    );
    audit(next, "Sale saved");
    const op = {
      id: uid(),
      actor: u.actor,
      shop,
      device: u.device,
      base: t.revision,
      action: "Sale saved",
      at: new Date().toISOString(),
      tries: 0,
      patch: diff(base, next),
    };
    const input = {
      action: "sync",
      shop,
      cursor: t.revision,
      epoch: t.epoch,
      ops: [op],
      erased: [],
    };
    for (let i = 0; i < 2; i++) {
      const tick = Date.now();
      const result = await owner(run, u, input);
      assert.deepEqual(result.ack, [op.id]);
      console.log(i ? "Replay ms" : "Sale ms", Date.now() - tick);
    }
    assert.equal(
      (await query("select count(*) from dairy.sales"))[0].count,
      "365201",
    );
  }
  const begin = Date.now();
  await run(async (q) => {
    await scope(q, shop);
    await restoreShop(q, shop, id, uid());
  });
  await verify();
  console.log("Restored and checked ms", Date.now() - begin);
}
if (["seed", "check", "restore"].includes(process.argv[2])) {
  try {
    if (process.argv[2] === "seed") await seed();
    else if (process.argv[2] === "restore") await restore();
    else await checkBackup();
  } finally {
    await pool.end();
  }
}
