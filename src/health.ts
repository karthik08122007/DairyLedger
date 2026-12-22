import { check, item, type Data } from "./model.js";

// Reconcile each posting independently so errors on different customers cannot cancel.
export function checkBalances(d: Data, previous?: Data) {
  const start = (key: keyof Data) => previous?.[key].length ?? 0;
  const entries = new Map<string, Data["ledger_entries"][number]>();
  const amounts = new Map<string, number>();
  const products = new Set(d.products.map((p) => p.id));
  const people = new Set(d.customers.map((c) => c.id));
  const error =
    "Check balances. The register and transaction amounts disagree.";
  for (let i = start("ledger_entries"); i < d.ledger_entries.length; i++) {
    const e = d.ledger_entries[i];
    check(
      !entries.has(e.ref) &&
        (!e.customer || people.has(e.customer)) &&
        e.shop_id === d.shops[0].id,
      error,
    );
    entries.set(e.ref, e);
  }
  for (let i = start("sale_items"); i < d.sale_items.length; i++) {
    const l = d.sale_items[i],
      v = item(l.product, l.rate, l.input, l.byMoney);
    check(
      products.has(l.product) &&
        v.quantity === l.quantity &&
        v.amount === l.amount,
      error,
    );
    amounts.set(l.sale, (amounts.get(l.sale) ?? 0) + l.amount);
  }
  const net = new Map<string, number>();
  function match(
    x:
      | Data["sales"][number]
      | Data["payments"][number]
      | Data["adjustments"][number],
  ) {
    const e = entries.get(x.id);
    check(
      e &&
        e.date === x.date &&
        e.customer === x.customer &&
        x.shop_id === e.shop_id,
      error,
    );
  }
  for (let i = start("sales"); i < d.sales.length; i++) {
    const x = d.sales[i];
    match(x);
    check(x.total === amounts.get(x.id), error);
    amounts.delete(x.id);
    net.set(x.id, x.total);
  }
  check(!amounts.size, error);
  for (let i = start("payments"); i < d.payments.length; i++) {
    const x = d.payments[i];
    match(x);
    const total = net.get(x.id);
    check(
      x.amount > 0 &&
        x.sale === (total === undefined ? undefined : x.id) &&
        (total === undefined || x.amount <= total),
      error,
    );
    net.set(x.id, (total ?? 0) - x.amount);
  }
  for (let i = start("adjustments"); i < d.adjustments.length; i++) {
    const x = d.adjustments[i];
    match(x);
    check(!net.has(x.id) && x.amount !== 0, error);
    net.set(x.id, x.amount);
  }
  for (const e of entries.values())
    check((e.customer || e.amount === 0) && net.get(e.ref) === e.amount, error);
  return entries;
}
