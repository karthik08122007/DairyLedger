import { test, expect, beforeAll, afterAll } from "vitest";
import { localDb } from "./local-db.js";
import { owner } from "./service.js";
import {
  init,
  uid,
  post,
  day,
  add,
  item,
  now,
  shift,
  archive,
  price,
  row,
} from "../src/model.js";
import { report } from "../src/report.js";
import { diff } from "../src/delta.js";
import { migrate, load, scope, sync, enroll } from "./store.js";
import { link, portal } from "./portal.js";
import { bills, respond } from "./billing.js";
let pg: Awaited<ReturnType<typeof localDb>>;
beforeAll(async () => {
  pg = await localDb();
}, 30000);
afterAll(async () => pg.db.close());
const user = () => ({ actor: uid(), name: "test", device: uid() });
function fixture(n = 1) {
  const u = user(),
    d = init("Dairy", "Owner", "9999999999", "", 200, [8000, 6000, 10000]);
  for (let i = 1; i <= n; i++) add(d, i, "Customer " + i);
  return { d, u, s: d.shops[0].id, c: d.customers[0], p: d.products[0].id };
}
test("stale sign-in cannot start a restore", async () => {
  const { d, u, s } = fixture();
  await pg.run((q) => migrate(q, u, d));
  await expect(
    owner(
      pg.run,
      { ...u, authenticatedAt: Date.now() - 360000 },
      { action: "restore", shop: s, id: uid() },
    ),
  ).rejects.toThrow("Sign in again");
});
test("RLS for two identities and identical serials", async () => {
  const a = fixture(),
    b = fixture();
  for (const x of [a, b]) {
    post(x.d, x.c.id, day(), [item(x.p, 8000, 1000)], 8000, "Cash");
    await pg.run((q) => migrate(q, x.u, x.d));
    await pg.run(async (q) => {
      await scope(q, x.s, x.u);
      await bills(q, x.s);
      await backupShop(q, x.s);
    });
  }
  await pg.run(async (q) => {
    await scope(q, a.s, a.u);
    expect(await q("select distinct shop_id from backup_blocks")).toEqual([
      { shop_id: a.s },
    ]);
    for (const table of [
      "customers",
      "sales",
      "ledger_entries",
      "payments",
      "bills",
      "backups",
    ])
      expect(
        (await q("select shop_id from " + table)).map((x) => x.shop_id),
      ).toEqual([a.s]);
  });
  await expect(pg.run((q) => enroll(q, b.u, a.s))).rejects.toThrow(
    "Access denied",
  );
});
test("tenant write checks reject another shop and revoked devices lose access", async () => {
  const a = fixture(),
    b = fixture();
  for (const x of [a, b]) await pg.run((q) => migrate(q, x.u, x.d));
  await expect(
    pg.run(async (q) => {
      await scope(q, a.s, a.u);
      await q("insert into notifications(shop_id,body) values($1,'{}')", [b.s]);
    }),
  ).rejects.toThrow(/row-level security/);
  await pg.run(async (q) => {
    await scope(q, a.s, a.u);
    await q("update owner_devices set revoked=true where session=$1", [
      a.u.device,
    ]);
    expect(await q("select id from customers")).toHaveLength(0);
  });
  await expect(pg.run((q) => scope(q, a.s, a.u))).rejects.toThrow(
    "Access denied",
  );
});
test("migration repeat, concurrent offline payments, replay and serial review", async () => {
  const { u, d, c, p, s } = fixture(150);
  const extra = add(d, 151, "past", 2000);
  archive(d, extra.id);
  post(d, c.id, day(), [], 500, "Cash");
  const { epoch } = await pg.run((q) => migrate(q, u, d));
  await pg.run((q) => migrate(q, u, d));
  const v = { ...u, device: uid() };
  function op(w: typeof u, change: (x: typeof d) => void) {
    const copy = structuredClone(d);
    change(copy);
    return {
      actor: u.actor,
      shop: s,
      device: w.device,
      base: 0,
      tries: 0,
      at: now(),
      action: "test",
      patch: diff(d, copy),
      id: uid(),
    };
  }
  const sale = op(u, (x) => {
    for (let i = 0; i < 10; i++)
      post(x, c.id, day(), [item(p, 8000, 1000)], 0, "Cash");
  });
  const pay = op(v, (x) => {
    for (let i = 0; i < 5; i++) post(x, c.id, day(), [], 5000, "UPI");
  });
  const send = (w: typeof u, o: typeof pay) =>
    pg.run(async (q) => sync(q, w, await enroll(q, w, s), [o], 0, epoch));
  for (const [w, o] of [
    [v, pay],
    [u, sale],
    [u, sale],
  ] as const)
    expect((await send(w, o)).ack).toEqual([o.id]);
  await pg.run(async (q) => {
    await scope(q, s, u);
    expect(report(await load(q, s)).bal(c.id)).toBe(54500);
  });
  await send(
    u,
    op(u, (x) => add(x, 151, "A")),
  );
  expect(
    (
      await send(
        v,
        op(v, (x) => add(x, 151, "B")),
      )
    ).conflict,
  ).toBeTruthy();
}, 30000);
test.each([0, 16000])(
  "customer complaint preserves payment %i",
  async (paid) => {
    const { d, s, p, u, c } = fixture(2),
      ref = post(d, c.id, day(), [item(p, 8000, 2000)], paid, "Cash");
    await pg.run((q) => migrate(q, u, d));
    const issueLink = () =>
      pg.run(async (q) => {
        await scope(q, s, u);
        return (await link(q, s, c.id, 3, false)).token!;
      });
    const token = await issueLink(),
      session = (await pg.run((q) => portal(q, token, { action: "exchange" })))
        .session!;
    const view = await pg.run((q) =>
      portal(q, session, {
        action: "complain",
        ref,
        line: d.sale_items[0].id,
        category: "Incorrect quantity",
        actual: 1000,
        description: "one litre",
      }),
    );
    expect(view.issues![0].body.disputed).toBe(8000);
    await pg.run(async (q) => {
      await scope(q, s, u);
      await respond(q, s, u, null, {
        id: view.issues![0].id,
        state: "Approved",
        answer: "Checked",
      });
      const next = await load(q, s);
      expect(report(next).bal(c.id)).toBe(8000 - paid);
      expect(next.sales[0].total).toBe(16000);
    });
    await issueLink();
    await expect(
      pg.run((q) => portal(q, session, { action: "view" })),
    ).rejects.toThrow();
  },
);
test("200 bills, duplicate run, historical rates and late postings", async () => {
  const { d, s, p, c, u } = fixture(200);
  d.product_price_history.push({
    ...row(d),
    product: p,
    rate: 8500,
    date: "2025-01-16",
  });
  for (let i = 0; i < 31; i++) {
    const date = shift("2025-01-01", i);
    post(d, c.id, date, [item(p, price(d, p, date), 1000)], 0, "Cash");
  }
  expect(report(d).bal(c.id)).toBe(256000);
  await pg.run((q) => migrate(q, u, d));
  await pg.run(async (q) => {
    await scope(q, s, u);
    expect(await bills(q, s, "2025-02-01")).toBe(200);
    expect(await bills(q, s, "2025-02-01")).toBe(0);
  });
}, 30000);
import { backupShop, restoreShop } from "./recovery.js";
import { event } from "./store.js";
test("server login role scopes records and can schedule", async () => {
  const { d, u, s } = fixture();
  await pg.run(async (q) => {
    await q("set local role dairy_api");
    await migrate(q, u, d);
  });
  await pg.run(async (q) => {
    await q("set local role dairy_api");
    await enroll(q, u, s);
    expect((await load(q, s)).customers).toHaveLength(1);
  });
  await pg.run(async (q) => {
    await q("set local role dairy_api");
    await scope(q, s);
    await bills(q, s);
  });
});
test("backup recovery restores historical financial records, issues and versions", async () => {
  const { d, s, u, c, p } = fixture();
  const ref = post(d, c.id, day(), [item(p, 8000, 2000)], 8000, "Cash");
  await pg.run((q) => migrate(q, u, d));
  const token = (
    await pg.run(async (q) => {
      await scope(q, s, u);
      return link(q, s, c.id, 0, false);
    })
  ).token!;
  const session = (
    await pg.run((q) => portal(q, token, { action: "exchange" }))
  ).session!;
  const v = await pg.run((q) =>
    portal(q, session, {
      action: "complain",
      ref,
      category: "Incorrect price",
      description: "Check price",
    }),
  );
  const id = v.issues![0].id;
  await pg.run(async (q) => {
    await scope(q, s, u);
    await respond(q, s, u, null, {
      id,
      state: "Rejected",
      answer: "Correct rate",
    });
  });
  const checked = await pg.run((q) => portal(q, session, { action: "view" }));
  expect(checked.issues![0].body.history[0].answer).toBe("Correct rate");
  const backup = await pg.run(async (q) => {
    await scope(q, s, u);
    await bills(q, s);
    return backupShop(q, s);
  });
  const next = structuredClone(d);
  post(next, c.id, day(), [], 8000, "Cash");
  await pg.run(async (q) => {
    await scope(q, s, u);
    await event(q, s, u, diff(d, next));
  });
  await pg.run(async (q) => {
    await scope(q, s, u);
    await restoreShop(q, s, backup, u.actor);
  });
  await pg.run(async (q) => {
    await scope(q, s, u);
    const restored = await load(q, s);
    expect(report(restored).bal(c.id)).toBe(8000);
    expect((await q("select * from complaints"))[0].state).toBe("Rejected");
    expect((await q("select * from bills")).length).toBe(1);
    expect(restored.audit_logs).toEqual(
      JSON.parse(JSON.stringify(d.audit_logs)),
    );
  });
  await expect(
    pg.run((q) => portal(q, session, { action: "view" })),
  ).rejects.toThrow();
});
test("late entry versions and reminders stop after settlement", async () => {
  const { d, s, u, p, c } = fixture();
  post(d, c.id, "2025-01-10", [item(p, 8000, 1000)], 0, "UPI");
  await pg.run((q) => migrate(q, u, d));
  await pg.run(async (q) => {
    await scope(q, s, u);
    await bills(q, s, "2025-02-02");
    const late = structuredClone(d);
    post(late, c.id, "2025-01-31", [item(p, 8000, 1000)], 0, "Cash");
    await event(q, s, u, diff(d, late));
    expect(await bills(q, s, "2025-02-02")).toBe(1);
    expect(
      (await q("select body from bills order by version")).map(
        (x) => x.body.end,
      ),
    ).toEqual([8000, 16000]);
    const paid = structuredClone(late);
    post(paid, c.id, "2025-02-03", [], 16000, "Cash");
    await event(q, s, u, diff(late, paid));
    await bills(q, s, "2025-02-09");
    expect(
      await q(
        "select id from messages where key like '%:due:%' and body->>'settled' is null",
      ),
    ).toHaveLength(0);
  });
});

import { schedule } from "./service.js";
import type { Run } from "./store.js";
test("restricted daily job creates one snapshot across retries", async () => {
  const { d, u, s } = fixture();
  const restricted: Run = (fn) =>
    pg.run(async (q) => {
      await q("set local role dairy_api");
      return fn(q);
    });
  await restricted((q) => migrate(q, u, d));
  await schedule(restricted);
  await schedule(restricted);
  await restricted(async (q) => {
    await scope(q, s, u);
    expect(await q("select id from backups")).toHaveLength(1);
    expect(
      await q("select id from messages where key like 'owner:backup:%'"),
    ).toHaveLength(1);
  });
}, 60000);

test("archived ledger erasure is owner-only, version checked and survives restore", async () => {
  const { d, u, c, s, p } = fixture();
  const restricted: Run = (fn) =>
    pg.run(async (q) => {
      await q("set local role dairy_api");
      return fn(q);
    });
  const auth = { ...u, authenticatedAt: Date.now() };
  const { epoch } = await restricted((q) => migrate(q, u, d));
  const input = {
    action: "eraseLedger",
    actor: u.actor,
    shop: s,
    id: c.id,
    confirm: "DELETE",
    epoch,
    cursor: 0,
    balance: 0,
  };
  await expect(owner(restricted, auth, input)).rejects.toThrow("archived");
  const next = structuredClone(d);
  post(next, c.id, day(), [item(p, 8000, 1000)], 3000, "Cash");
  archive(next, c.id);
  const other = add(next, 1, "Replacement");
  post(next, other.id, day(), [], 500, "Cash");
  await restricted(async (q) => {
    await scope(q, s, u);
    await event(q, s, u, diff(d, next));
    await bills(q, s);
  });
  const backup = await restricted(async (q) => {
    await scope(q, s, u);
    return backupShop(q, s);
  });
  await expect(owner(restricted, auth, input)).rejects.toThrow(
    "Records changed",
  );
  input.cursor = 1;
  await expect(owner(restricted, auth, input)).rejects.toThrow("balance");
  input.balance = 5000;
  await expect(owner(restricted, u, input)).rejects.toThrow("Sign in again");
  await expect(
    owner(restricted, auth, { ...input, confirm: "" }),
  ).rejects.toThrow("Access denied");
  await expect(
    owner(restricted, { ...user(), authenticatedAt: Date.now() }, input),
  ).rejects.toThrow("Access denied");
  expect(await owner(restricted, auth, input)).toEqual({
    deleted: c.id,
    cursor: 2,
  });
  const pull = {
    action: "sync",
    shop: s,
    epoch,
    cursor: 0,
    ops: [],
    erased: [],
  };
  expect(await owner(restricted, auth, pull)).toEqual({ erase: [c.id] });
  await restricted(async (q) => {
    await scope(q, s, u);
    const snapshot = await load(q, s);
    expect(snapshot.customers.map((x) => x.id)).toEqual([other.id]);
    expect(report(snapshot).bal(other.id)).toBe(-500);
    for (const k of [
      "backups",
      "backup_blocks",
      "changes",
      "bills",
      "messages",
    ])
      expect(JSON.stringify(await q("select * from " + k))).not.toContain(c.id);
    await restoreShop(q, s, backup, u.actor);
    expect((await load(q, s)).customers.map((x) => x.id)).toEqual([other.id]);
  });
  expect(await owner(restricted, auth, pull)).toEqual({ erase: [c.id] });
});

import { daily } from "./service.js";
import { pruneBlocks } from "./blocks.js";
test("verified backups share blocks, reject damage before restore and report failed daily jobs", async () => {
  const { d, s, u } = fixture();
  await pg.run((q) => migrate(q, u, d));
  const run: Run = (fn) =>
    pg.run(async (q) => {
      await q("set local role dairy_api");
      return fn(q);
    });
  const id = await run(async (q) => {
    await scope(q, s, u);
    const id = await backupShop(q, s),
      before = await q("select hash from backup_blocks order by hash");
    expect(before.length).toBeGreaterThan(0);
    await backupShop(q, s);
    await pruneBlocks(q, s);
    expect(await q("select hash from backup_blocks order by hash")).toEqual(
      before,
    );
    await q("delete from backup_blocks where hash=$1", [before[0].hash]);
    return id;
  });
  await expect(
    run(async (q) => {
      await scope(q, s, u);
      await restoreShop(q, s, id, u.actor);
    }),
  ).rejects.toThrow("damaged");
  let fail = true;
  const unreliable: Run = (fn) =>
    run(async (q) => {
      if (fail) {
        fail = false;
        throw Error("interrupted");
      }
      return fn(q);
    });
  await expect(daily(unreliable, s)).rejects.toThrow("interrupted");
  await run(async (q) => {
    await scope(q, s, u);
    expect(await q("select id from customers")).toHaveLength(1);
    expect(
      await q("select key from operations where key='daily-backup-status'"),
    ).toHaveLength(1);
    await backupShop(q, s);
    expect(
      await q("select key from operations where key='daily-backup-status'"),
    ).toHaveLength(0);
  });
});

import { ancillary } from "./blocks.js";
import { digest } from "./portal.js";
test("a legacy snapshot can restore into a shop using verified blocks", async () => {
  const { s, u, d, c, p } = fixture();
  post(d, c.id, day(), [item(p, 8000, 1000)], 0, "Cash");
  await pg.run((q) => migrate(q, u, d));
  await pg.run(async (q) => {
    await scope(q, s, u);
    const copy = {
      v: 1,
      data: await load(q, s),
      extra: Object.fromEntries(ancillary.map((k) => [k, []])),
    };
    const keys = new Set<string>();
    JSON.stringify(copy, (k, v) => {
      keys.add(k);
      return v;
    });
    const hash = digest(JSON.stringify(copy, [...keys].sort()));
    const [{ id }] = await q(
      "insert into backups(shop_id,body) values($1,$2) returning id",
      [s, JSON.stringify({ copy, hash })],
    );
    const next = structuredClone(d);
    post(next, c.id, day(), [], 8000, "Cash");
    await event(q, s, u, diff(d, next));
    await restoreShop(q, s, id, u.actor);
    expect(report(await load(q, s)).bal(c.id)).toBe(8000);
    expect(
      await q("select id from backups where body->>'version'='2'"),
    ).toHaveLength(1);
  });
});
