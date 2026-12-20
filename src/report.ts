import { type Data, sum, day, month, shift, qty, money } from "./model.js";
const descriptions = new WeakMap<Data["sale_items"][number], string>();
export function report(d: Data) {
  const sales = new Map(d.sales.map((x) => [x.id, x])),
    payments = new Map(d.payments.map((x) => [x.id, x])),
    adjustments = new Map(d.adjustments.map((x) => [x.id, x])),
    people = new Map(d.customers.map((x) => [x.id, x]));
  const groups = Map.groupBy(d.sale_items, (l) => l.sale),
    reversed = new Set(d.audit_logs.map((a) => a.original));
  const all = d.ledger_entries
    .map((e) => {
      const sale = sales.get(e.ref),
        payment = payments.get(e.ref),
        adj = adjustments.get(e.ref),
        lines = groups.get(e.ref) || [];
      return {
        ...e,
        voided: reversed.has(e.ref),
        person: people.get(e.customer || ""),
        total: sale?.total || 0,
        paid: payment?.amount || 0,
        method: payment?.method,
        adj: adj?.amount || 0,
        lines,
        description:
          adj?.reason ||
          lines
            .map((l) => {
              if (!descriptions.has(l)) {
                const i = d.products.findIndex((p) => p.id === l.product);
                descriptions.set(
                  l,
                  d.products[i].name +
                    " " +
                    qty(i, l.quantity) +
                    " × " +
                    money(l.rate) +
                    " / " +
                    money(l.amount),
                );
              }
              return descriptions.get(l);
            })
            .join(", ") ||
          "Payment",
      };
    })
    .sort((a, b) => a.date.localeCompare(b.date));
  const active = all.filter((e) => !e.voided),
    by = Map.groupBy(active, (e) => e.customer);
  const account = (id: string | null) => by.get(id) || [];
  const bal = (id: string | null, end = "9999-12-31") =>
    sum(account(id), (e) => (e.date <= end ? e.amount : 0));
  function since(id: string) {
    let start = "",
      b = 0;
    for (const e of account(id)) {
      b += e.amount;
      if (b <= 0) start = "";
      else start ||= e.date;
    }
    return start;
  }
  function due(id: string) {
    const start = since(id);
    const cycle = people.get(id)?.cycle;
    return !start || cycle === "Flexible"
      ? ""
      : cycle === "Monthly"
        ? month(start)[1]
        : cycle === "Weekly"
          ? shift(start, 6)
          : start;
  }
  const notices: { key: string; page: string; id?: string }[] = [];
  if (d.settings[0].remind) {
    if (
      shift(day(), -7) >=
      (d.backup_metadata.at(-1)?.created_at.slice(0, 10) || "")
    )
      notices.push({
        key: "Back up local records • " + day(),
        page: "Settings",
      });
    if (shift(day(), 2) >= month(day())[1])
      notices.push({
        key: "Prepare monthly bills • " + day().slice(0, 7),
        page: "Monthly Bills",
      });
    for (const c of d.customers)
      if (bal(c.id) > 0)
        notices.push({
          key:
            (due(c.id) && due(c.id) < day() ? "Overdue" : "Outstanding") +
            " • " +
            c.cycle +
            " • #" +
            c.no +
            " " +
            c.name +
            " " +
            money(bal(c.id)) +
            " • " +
            day(),
          page: "Account",
          id: c.id,
        });
    for (const r of d.product_price_history)
      if (r.date >= shift(day(), -7))
        notices.push({
          key:
            (r.date > day() ? "Scheduled" : "Effective") +
            " • " +
            d.products.find((p) => p.id === r.product)?.name +
            " " +
            money(r.rate) +
            " • " +
            r.date,
          page: "Product Pricing",
        });
  }
  return { active, all, account, bal, since, due, notices };
}
export type Entry = ReturnType<typeof report>["all"][number];
export const totals = (es: Entry[]) => ({
  sales: sum(es, (e) => e.total),
  paid: sum(es, (e) => e.paid),
  net: sum(es, (e) => e.amount),
  adjust: sum(es, (e) => e.adj),
});
export const volume = (es: Entry[], p: string) =>
  sum(es, (e) => sum(e.lines, (l) => (l.product === p ? l.quantity : 0)));
