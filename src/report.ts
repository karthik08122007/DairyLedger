import { type Data, sum, day, month, shift, qty, money } from "./model.js";
const descriptions = new WeakMap<Data["sale_items"][number], string>();
function entries(d: Data) {
  const sales = new Map(d.sales.map((x) => [x.id, x])),
    payments = new Map(d.payments.map((x) => [x.id, x])),
    adjustments = new Map(d.adjustments.map((x) => [x.id, x])),
    people = new Map(d.customers.map((x) => [x.id, x]));
  const groups = Map.groupBy(d.sale_items, (l) => l.sale),
    reversed = new Set(d.audit_logs.map((a) => a.original));
  return d.ledger_entries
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
}
// Only link immutable UI snapshots after a successful append. Edits, corrections,
// restored data and changed customer names always rebuild the report.
type History = ReturnType<typeof entries>;
const history = new WeakMap<Data, History>();
export function reuseHistory(before: Data, next: Data, previous: History) {
  if (
    next.audit_logs.slice(before.audit_logs.length).some((a) => a.original) ||
    JSON.stringify(before.customers) !== JSON.stringify(next.customers) ||
    JSON.stringify(before.products) !== JSON.stringify(next.products)
  )
    return;
  const added = entries({
    ...next,
    ledger_entries: next.ledger_entries.slice(before.ledger_entries.length),
    sales: next.sales.slice(before.sales.length),
    sale_items: next.sale_items.slice(before.sale_items.length),
    payments: next.payments.slice(before.payments.length),
    adjustments: next.adjustments.slice(before.adjustments.length),
    audit_logs: next.audit_logs.slice(before.audit_logs.length),
  });
  if (!added.length) {
    history.set(next, previous);
    return;
  }
  const merged = previous.concat(added);
  if (previous.length && added[0].date < previous[previous.length - 1].date)
    merged.sort((a, b) => a.date.localeCompare(b.date));
  history.set(next, merged);
}
export function report(d: Data) {
  const people = new Map(d.customers.map((x) => [x.id, x])),
    all = history.get(d) ?? entries(d);
  const active = all.filter((e) => !e.voided),
    by = Map.groupBy(active, (e) => e.customer);
  const account = (id: string | null) => by.get(id) || [];
  const balances = new Map<string | null, number[]>();
  function bal(id: string | null, end = "9999-12-31") {
    const rows = account(id);
    if (!rows.length) return 0;
    let sums = balances.get(id);
    if (!sums) {
      let total = 0;
      sums = rows.map((e) => (total += e.amount));
      balances.set(id, sums);
    }
    let lo = 0,
      hi = rows.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (rows[mid].date <= end) lo = mid + 1;
      else hi = mid;
    }
    return sums[lo - 1] ?? 0;
  }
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
