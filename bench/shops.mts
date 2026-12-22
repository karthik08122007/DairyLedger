import { bounded } from "../server/capacity.ts";
import { Pool } from "pg";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { strict as assert } from "node:assert";
import { init, add, uid, item, post, now, day, shift } from "../src/model.ts";
import { diff } from "../src/delta.ts";
import { migrate, scope, load } from "../server/store.ts";
import { digest, link } from "../server/portal.ts";
import { handler } from "../server/http.ts";
import { daily } from "../server/service.ts";
import { report } from "../src/report.ts";
const opt = {
  host: "127.0.0.1",
  port: 56389,
  user: "bench",
  database: "postgres",
  password: process.env.BENCHPASS,
  ssl: false,
  connectionTimeoutMillis: 8000,
};
assert(opt.password);
const admin = new Pool({ ...opt, max: 3 });
const rows = async (sql) => (await admin.query(sql)).rows;
const clients = Array.from({ length: 6 }, () => new Pool({ ...opt, max: 2 }));
const transaction = (pool) => async (fn) => {
  const c = await pool.connect().catch((e) => {
    console.log("pool error", e.message);
    throw e;
  });
  try {
    await c.query(
      "begin;set local search_path=dairy,pg_catalog;set local role dairy_api",
    );
    const result = await fn(
      async (sql, args) => (await c.query(sql, args)).rows,
    );
    await c.query("commit");
    return result;
  } catch (e) {
    await c.query("rollback");
    console.log("db error", e.message.slice(0, 80));
    throw e;
  } finally {
    c.release();
  }
};
const runs = clients.map((pool) => bounded(transaction(pool)));
let rr = 0;
const run = (fn) => runs[rr++ % 5](fn);
const server = createServer(handler(run, true));
const shops = [];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function parallel(list, n, fn) {
  let i = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < list.length) {
        const index = i++;
        await fn(list[index], index);
      }
    }),
  );
}
const origin = "http://127.0.0.1:46589";
process.env.PORT = "46589";
async function call(s, body, bearer) {
  const res = await fetch(origin + "/api/dairy", {
    method: "POST",
    headers: {
      origin,
      "content-type": "application/json",
      "x-vercel-forwarded-for": "192.0.2." + (s.i + 1),
      ...(bearer
        ? { authorization: "Bearer " + bearer }
        : { cookie: "dairy-local-46589-access=" + s.token }),
    },
    body: JSON.stringify({ ...body, shop: s.shop }),
    signal: AbortSignal.timeout(45000),
  });
  const result = await res.json();
  if (!res.ok) throw Error(result.error);
  return result;
}
async function batch(label, n, fn, list = shops, interval = 0) {
  const t = Date.now(),
    times = [],
    errors = {};
  await parallel(list, n, async (s) => {
    if (interval) await wait(Math.max(0, t + s.i * interval - Date.now()));
    const a = Date.now();
    try {
      await fn(s);
      times.push(Date.now() - a);
    } catch (e) {
      const k = e.message.slice(0, 95);
      errors[k] = (errors[k] || 0) + 1;
    }
  });
  if (times.length !== list.length) process.exitCode = 1;
  times.sort((a, b) => a - b);
  const quant = (q) => times[Math.ceil(q * times.length) - 1];
  console.log(
    JSON.stringify({
      label,
      ms: Date.now() - t,
      ok: times.length,
      errors,
      p50: quant(0.5),
      p95: quant(0.95),
      max: quant(1),
    }),
  );
}
async function main() {
  assert.equal(
    (
      await rows(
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
    await admin.query(
      readFileSync("supabase/migrations/" + f + ".sql", "utf8"),
    );
  await admin.query("grant select(actor,expires) on dairy.logins to dairy_api");
  console.log("postgres", await rows("show server_version"));
  await new Promise((resolve) => server.listen(46589, "127.0.0.1", resolve));
  const t = Date.now();
  await parallel(
    Array.from({ length: 200 }, (_, i) => i),
    5,
    async (i) => {
      const actor = uid(),
        token = randomBytes(32).toString("hex"),
        device = digest(token),
        u = { actor, device, name: "Owner " + i };
      const d = init(
        "Shop " + i,
        "Owner " + i,
        "9999999999",
        "",
        30,
        [8000, 6000, 10000],
      );
      const shop = d.shops[0].id;
      for (let j = 1; j <= 30; j++) add(d, j, "Shop " + i + " customer " + j);
      const addSale = (j, date, pay) =>
        post(
          d,
          d.customers[j].id,
          date,
          [item(d.products[0].id, 8000, 1000)],
          pay,
          "Cash",
        );
      for (let k = 7; k >= 1; k--)
        for (let j = 0; j < 30; j++)
          addSale(j, shift(day(), -k), j % 2 ? 8000 : 0);
      await admin.query("insert into dairy.profiles(id,email) values($1,$2)", [
        actor,
        actor + "@example.test",
      ]);
      await admin.query(
        "insert into dairy.logins values($1,$2,now()+interval '2 hours')",
        [device, actor],
      );
      const { epoch } = await run((q) => migrate(q, u, d));
      const url = await run(async (q) => {
        await scope(q, shop, u);
        return link(q, shop, d.customers[0].id, 1, false);
      });
      const ops = [];
      for (let k = 0; k < 7; k++) {
        const before = Object.fromEntries(
          Object.entries(d).map(([k, v]) => [k, v.slice()]),
        );
        addSale(k, day(), k % 2 ? 8000 : 0);
        ops.push({
          shop,
          actor,
          device: actor,
          tries: 0,
          at: now(),
          id: uid(),
          action: "sale",
          patch: diff(before, d),
          base: Math.min(k, 2),
        });
      }
      shops[i] = {
        i,
        shop,
        token,
        u,
        ops,
        epoch,
        portal: url.token,
        customer: d.customers[0].id,
        cursor: 0,
      };
      if (shops.filter(Boolean).length % 50 === 0)
        console.log("seeded", shops.filter(Boolean).length, Date.now() - t);
    },
  );
  await admin.query("analyze");
  async function write(s, count) {
    const ops = s.ops.slice(s.cursor, s.cursor + count);
    const r = await call(s, {
      action: "sync",
      cursor: s.cursor,
      epoch: s.epoch,
      erased: [],
      ops,
    });
    assert.deepEqual(
      r.ack,
      ops.map((x) => x.id),
    );
    s.cursor += ops.length;
  }
  async function view(s) {
    const { session } = await call(s, { action: "exchange" }, s.portal);
    const r = await call(s, { action: "view" }, session);
    assert.equal(r.shop, "Shop " + s.i);
    assert.equal(r.name, "Shop " + s.i + " customer 1");
    assert.equal(r.balance, 64000);
  }
  await batch("200 sales over 60s", 200, (s) => write(s, 1), shops, 300);
  await batch(
    "recover first",
    8,
    (s) => write(s, 1),
    shops.filter((s) => s.cursor === 0),
  );
  await batch("peak 200 simultaneous", 200, (s) => write(s, 1));
  await batch(
    "recover peak",
    8,
    (s) => write(s, 2 - s.cursor),
    shops.filter((s) => s.cursor < 2),
  );
  await batch("customer portal exchange plus view", 40, view);
  await Promise.all([
    batch("daily jobs", 3, (s) => daily(runs[5], s.shop)),
    batch("5 offline sales during jobs", 20, (s) => write(s, 5)),
    batch("portal during jobs", 15, view),
  ]);
  await batch(
    "reconcile missing sales",
    8,
    (s) => write(s, 7 - s.cursor),
    shops.filter((s) => s.cursor < 7),
  );
  await batch("replay and verify", 10, async (s) => {
    const r = await call(s, {
      action: "sync",
      cursor: 7,
      epoch: s.epoch,
      erased: [],
      ops: s.ops.slice(-1),
    });
    assert.deepEqual(r.ack, [s.ops[6].id]);
    await run(async (q) => {
      const t = await scope(q, s.shop, s.u, true);
      assert.equal(t.revision, 7);
      const copy = await load(q, s.shop);
      assert.equal(copy.sales.length, 217);
      assert.equal(copy.shops[0].id, s.shop);
      assert.equal(report(copy).bal(s.customer), 64000);
    });
  });
  console.log(
    "backup bytes",
    await rows("select pg_total_relation_size('dairy.backups') bytes"),
  );
  console.log(
    "totals",
    await rows(
      "select (select count(*) from dairy.sales) sales,(select count(*) from dairy.bills) bills,(select count(distinct shop_id) from dairy.backups) backed,(select count(*) from dairy.changes) changes,(select count(*) from dairy.conflicts) conflicts,(select count(*) from dairy.payments) payments,pg_size_pretty(pg_database_size(current_database())) size",
    ),
  );
}
try {
  await main();
} finally {
  server.close();
  await Promise.all([...clients, admin].map((c) => c.end()));
}
