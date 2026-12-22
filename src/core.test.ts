import "fake-indexeddb/auto";
import { test, expect } from "vitest";
import {
  add,
  archive,
  day,
  shift,
  init,
  price,
  post,
  item,
  row,
  reverse,
  month,
  uid,
  paise,
} from "./model";
import { report, totals, volume } from "./report";
import { Repository, backup, unpack, validate } from "./db";
import { credential } from "./auth";
function setup(open = 0) {
  const d = init("Dairy", "Owner", "9123456789", "", 200, [8000, 6000, 10000]),
    c = add(d, 1, "Karthik", open),
    p = d.products[0].id;
  const sale = (v: number, paid = 0, i = 0) => {
    const id = d.products[i].id;
    return post(
      d,
      c.id,
      day(),
      [item(id, price(d, id, day()), v)],
      paid,
      "Cash",
    );
  };
  const pay = (v: number) => post(d, c.id, day(), [], v, "UPI");
  return { d, c, p, sale, pay, bal: () => report(d).bal(c.id) };
}
test("slot reuse never transfers history", () => {
  const { d, c, bal, pay } = setup(150000);
  const other = add(d, 2, "R");
  archive(d, c.id);
  expect(d.serial_assignments[0].released).toBeTruthy();
  const next = add(d, 1, "Rahul");
  expect(report(d).bal(next.id)).toBe(0);
  expect(bal()).toBe(150000);
  pay(1000);
  expect(bal()).toBe(149000);
  expect(other.no).toBe(2);
  expect(validate(d).serial_slots).toHaveLength(200);
});
test("separate visits", () => {
  const { sale, d, p } = setup();
  sale(1000);
  sale(2000);
  sale(500, 0, 2);
  const es = report(d).active;
  expect(es).toHaveLength(3);
  expect(volume(es, p)).toBe(3000);
  expect(volume(es, d.products[2].id)).toBe(500);
  expect(totals(es).sales).toBe(29000);
});
test("partial", () => {
  const { sale, bal } = setup(50000);
  sale(2500, 15000);
  expect(bal()).toBe(55000);
});
test("advance", () => {
  const { sale, pay, bal } = setup(50000);
  pay(100000);
  expect(bal()).toBe(-50000);
  sale(2500);
  expect(bal()).toBe(-30000);
});
test("price snapshots and scheduled changes", () => {
  const { sale, d, p } = setup();
  sale(2000);
  d.product_price_history.push(
    { ...row(d), product: p, rate: 9000, date: day() },
    { ...row(d), product: p, rate: 9200, date: shift(day(), 1) },
  );
  sale(2000);
  expect(d.sales.map((s) => s.total)).toEqual([16000, 18000]);
  expect(price(d, p, shift(day(), 1))).toBe(9200);
});
test("exact rupees", () => {
  expect(item(uid(), 6000, paise("20"), true)).toMatchObject({
    quantity: 333,
    amount: 2000,
  });
  expect(paise("80.50")).toBe(8050);
  expect(() => paise("3.001")).toThrow();
});
test("walk-in cash", () => {
  const { d, p, bal } = setup();
  const l = item(p, 8000, 1250);
  expect(() => post(d, null, day(), [l], 1, "Cash")).toThrow();
  post(d, null, day(), [l], 10000, "Cash");
  expect(totals(report(d).active)).toMatchObject({ sales: 10000, paid: 10000 });
  expect(bal()).toBe(0);
});
test("prior collection and reconciliation", () => {
  const { d, sale, pay, bal } = setup(40000);
  pay(30000);
  sale(1000, 3000);
  reverse(d, sale(250), "error");
  expect(totals(report(d).active)).toEqual({
    sales: 8000,
    paid: 33000,
    adjust: 40000,
    net: bal(),
  });
});
test("replace once", () => {
  const { d, c, p, sale, bal } = setup();
  const old = sale(2000);
  post(d, c.id, day(), [item(p, 8000, 1000)], 0, "Cash", old, "quantity");
  expect(bal()).toBe(8000);
  expect(d.sales[0].total).toBe(16000);
  expect(totals(report(d).active).sales).toBe(8000);
  expect(() => reverse(d, old, "again")).toThrow();
});
test("Indian dates", () => {
  expect(day(new Date("2024-12-31T18:30:00Z"))).toBe("2025-01-01");
  expect(
    ["2024-02", "2025-02", "2026-04", "2026-12"].map((m) =>
      month(m)[1].slice(-2),
    ),
  ).toEqual(["29", "28", "30", "31"]);
});
test("backup round trip and atomic rollback", async () => {
  const { d, sale, c } = setup(1000);
  sale(500);
  const owner = await credential("123456", "123456", d.shops[0].id);
  const db = new Repository(uid());
  await db.save(d, "setup", owner);
  const data = unpack(JSON.parse(JSON.stringify(backup((await db.read())!))));
  const dest = new Repository(uid());
  await dest.save(data, "restore", owner);
  dest.close();
  const reopened = new Repository(dest.name);
  const copy = validate(await reopened.read());
  expect(copy.customers).toEqual(d.customers);
  expect(copy.sales).toEqual(d.sales);
  expect(copy.product_price_history).toEqual(d.product_price_history);
  expect(copy.serial_assignments).toEqual(d.serial_assignments);
  expect(report(copy).bal(c.id)).toBe(5000);
  copy.sale_items[0].amount++;
  expect(() => unpack(backup(copy))).toThrow();
  reopened.table("payments").hook("creating", () => {
    throw Error("disk full");
  });
  sale(1000, 2000);
  await expect(reopened.save(d, "failure")).rejects.toThrow();
  expect((await reopened.read())!.sales.length).toBe(1);
  await db.delete();
  await reopened.delete();
});
import Dexie from "dexie";
import { stores } from "./db";
test("version 1 database upgrades without financial loss", async () => {
  const name = uid(),
    old = new Dexie(name);
  old.version(1).stores({ ...stores, owners: "id" });
  const { d, c, sale } = setup();
  sale(1000);
  await old.table("owners").put({ id: d.shops[0].id });
  for (const [k, records] of Object.entries(d))
    await old.table(k).bulkPut(records.map((r, seq) => ({ ...r, seq })));
  old.close();
  const upgraded = new Repository(name);
  expect(report(validate(await upgraded.read())).bal(c.id)).toBe(8000);
  expect(upgraded.revision).toBe(0);
  await upgraded.delete();
});
test("stale writer cannot replace a newer sale", async () => {
  const { d, sale } = setup(),
    a = new Repository(uid()),
    b = new Repository(a.name);
  const owner = await credential("123456", "123456", d.shops[0].id);
  await a.save(d, "setup", owner);
  const stale = (await b.read())!;
  sale(1000);
  await a.save(d, "sale");
  await expect(b.save(stale, "stale")).rejects.toThrow(/another window/);
  expect((await b.read())!.sales).toHaveLength(1);
  b.close();
  await a.delete();
});

test("deletion removes local copies while preserving a new serial holder and their offline work", async () => {
  const { d, c, sale } = setup();
  sale(1000);
  const db = new Repository(uid()),
    shop = d.shops[0].id;
  await db.save(d, "setup", await credential("123456", "123456", shop));
  await expect(db.forget(d, [c.id], db.revision)).rejects.toThrow("Archive");
  archive(d, c.id);
  const other = add(d, 1, "New customer");
  await db.save(d, "Archived");
  const binding = {
    actor: uid(),
    shop,
    device: uid(),
    cursor: 0,
    epoch: uid(),
    last: "",
  };
  await db.table("cloud").put(binding);
  await db.table("migration").put({ shop, text: JSON.stringify(d) });
  const next = structuredClone(d);
  post(next, c.id, day(), [], 2300, "Cash");
  post(next, other.id, day(), [], 4500, "Cash");
  await db.save(next, "Receipts", undefined, d);
  await db.forget(next, [c.id], db.revision, binding);
  const after = validate(await db.read());
  expect(after.customers).toEqual([other]);
  expect(report(after).bal(other.id)).toBe(-4500);
  expect(after.sale_items).toHaveLength(0);
  expect(await db.table("migration").count()).toBe(0);
  const queued = JSON.stringify(await db.table("pending").toArray());
  expect(queued).not.toContain(c.id);
  expect(queued).toContain(other.id);
  await db.delete();
});

import { backupFile } from "./validate";
import { reuseHistory } from "./report";
test("chunked export round trips and historical balances include backdated receipts", async () => {
  const { d, c, sale } = setup();
  for (let i = 0; i < 515; i++) sale(1000);
  const next = structuredClone(d),
    yesterday = shift(day(), -1);
  post(next, c.id, yesterday, [], 1200, "Cash");
  reuseHistory(d, next, report(d).all);
  expect(report(next).bal(c.id, yesterday)).toBe(-1200);
  expect(report(next).bal(c.id)).toBe(515 * 8000 - 1200);
  const file = JSON.parse(await backupFile(next, false).text());
  expect(file.demo).toBe(false);
  expect(unpack(file)).toEqual(next);
  file.data.ledger_entries[1].amount++;
  expect(() => unpack(file)).toThrow("Check balances");
});
test("offline restart retains pending sale until matching acknowledgement", async () => {
  const { d, c, p } = setup(),
    shop = d.shops[0].id,
    db = new Repository(uid());
  await db.save(d, "setup", await credential("123456", "123456", shop));
  const binding = {
    actor: uid(),
    shop,
    device: uid(),
    cursor: 0,
    epoch: uid(),
    last: "",
  };
  await db.table("cloud").put(binding);
  const next = structuredClone(d);
  post(next, c.id, day(), [item(p, 8000, 1000)], 0, "Cash");
  await db.save(next, "Sale", undefined, d);
  db.close();
  const again = new Repository(db.name);
  expect(report((await again.read())!).bal(c.id)).toBe(8000);
  const [{ id }] = await again.table("pending").toArray();
  const bound = { ...binding, cursor: 1 };
  await expect(
    again.acknowledge(binding, bound, [id], again.revision - 1),
  ).rejects.toThrow("Records changed");
  expect(await again.table("pending").count()).toBe(1);
  await again.acknowledge(binding, bound, [id], again.revision);
  expect(await again.table("pending").count()).toBe(0);
  expect((await again.read())!.sales).toHaveLength(1);
  await again.delete();
});
