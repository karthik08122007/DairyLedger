import { test, expect } from "vitest";
import { init, uid, add, post, item, day } from "../src/model.js";
import { tables } from "../src/delta.js";
import { validate } from "../src/validate.js";
import { localDb } from "./local-db.js";
import { migrate, scope, type Run, type RecordRow } from "./store.js";
import { link } from "./portal.js";
import { owner, request, daily, schedule } from "./service.js";
import { publish } from "./jobs.js";

test("200 customers sharing one address, paginated download and 200 daily jobs", async () => {
  const { db, run } = await localDb();
  const restricted: Run = (fn) =>
    run(async (q) => {
      await q("set local role dairy_api");
      return fn(q);
    });
  try {
    const u = { actor: uid(), name: "test", device: uid() };
    const d = init("Test", "Owner", "9999999999", "", 200, [8000, 6000, 10000]);
    const shop = d.shops[0].id;
    for (let i = 1; i <= 200; i++) {
      add(d, i, "Customer " + i);
      for (let n = 0; n < 3; n++)
        post(
          d,
          d.customers[i - 1].id,
          day(),
          [item(d.products[0].id, 8000, 1000)],
          i,
          "Cash",
        );
    }
    await restricted((q) => migrate(q, u, d));
    const tokens = await restricted(async (q) => {
      await scope(q, shop, u);
      const list: string[] = [];
      for (const c of d.customers)
        list.push((await link(q, shop, c.id, 1, false)).token!);
      return list;
    });
    const started = Date.now();
    await Promise.all(
      tokens.map(async (token, i) => {
        const exchange = (await request(
          restricted,
          { action: "exchange" },
          token,
          "shared",
        )) as RecordRow;
        const view = (await request(
          restricted,
          { action: "view" },
          exchange.session,
          "shared",
        )) as RecordRow;
        expect(view.name).toBe(d.customers[i].name);
        expect(view.balance).toBe(3 * (8000 - i - 1));
        expect(view.entries).toHaveLength(3);
      }),
    );
    console.log("200 portal exchanges and views ms", Date.now() - started);
    const copy: RecordRow = Object.fromEntries(tables.map((k) => [k, []]));
    let args: RecordRow = { table: 0, after: "0" },
      pages = 0;
    for (;;) {
      const res = (await owner(restricted, u, {
        action: "page",
        shop,
        ...args,
      })) as RecordRow;
      pages++;
      for (const r of res.rows) copy[tables[r.table]].push(r.body);
      if (!res.next) break;
      await expect(
        owner(restricted, u, {
          action: "page",
          shop,
          ...res.next,
          stamp: "stale",
        }),
      ).rejects.toThrow("Records changed");
      args = { ...res.next, stamp: res.stamp };
    }
    expect(pages).toBeGreaterThan(1);
    expect(validate(copy)).toEqual(validate(d));
    for (let i = 1; i < 200; i++) {
      const data = init(
        "Dairy",
        "Owner",
        "9999999999",
        "",
        10,
        [8000, 6000, 10000],
      );
      add(data, 1, "Test");
      await restricted((q) =>
        migrate(q, { ...u, actor: uid(), device: uid() }, data),
      );
    }
    const jobs = new Set<string>();
    let batches = 0;
    const scheduled = await schedule(restricted, (shops) =>
      publish(shops, async (_, messages) => {
        batches++;
        return messages.map((m, i) => {
          if (batches === 1 && i === 0)
            return {
              status: "failed" as const,
              statusCode: 503,
              error: "test",
              retryable: true,
            };
          jobs.add((m.payload as { shop: string }).shop);
          return { status: "sent" as const, messageId: uid() };
        });
      }),
    );
    expect(scheduled.shops).toBe(200);
    expect(jobs.size).toBe(200);
    expect(batches).toBe(5);
    const start = Date.now();
    const list = [...jobs];
    await Promise.all(
      Array.from({ length: 3 }, async () => {
        while (list.length) await daily(restricted, list.pop()!);
      }),
    );
    await daily(restricted, shop);
    console.log("200 daily jobs and duplicate ms", Date.now() - start);
    const counts = await run((q) =>
      q(
        "select count(*)::int as n,count(distinct shop_id)::int as shops from backups",
      ),
    );
    expect(counts[0]).toEqual({ n: 200, shops: 200 });
  } finally {
    await db.close();
  }
}, 240000);
