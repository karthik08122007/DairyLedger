import { schema, type Data, check, price, day } from "./model.js";
import { validate } from "./validate.js";
export const tables = Object.keys(schema.shape) as (keyof Data)[];
export const mutable = ["shops", "settings", "customers", "serial_assignments"];
export type Patch = Partial<Data>;
export type Op = {
  id: string;
  shop: string;
  actor: string;
  device: string;
  base: number;
  at: string;
  action: string;
  patch: Patch;
  tries: number;
  error?: string;
};
export type Binding = {
  erased?: string[];
  shop: string;
  actor: string;
  device: string;
  cursor: number;
  epoch: string;
  last: string;
};
export function clean(d: Data) {
  return schema.parse(d);
}
export function diff(before: Data, after: Data) {
  const patch: Patch = {};
  for (const k of tables) {
    const rows = mutable.includes(k)
      ? after[k].filter(
          (r, i) => JSON.stringify(r) !== JSON.stringify(before[k][i]),
        )
      : after[k].slice(before[k].length);
    if (rows.length) Object.assign(patch, { [k]: rows });
  }
  return patch;
}
export function apply(d: Data, patch: Patch, strict = false) {
  const out = { ...d };
  for (const k of tables) {
    if (!patch[k]?.length) continue;
    const rows = [...d[k]],
      idx = new Map(rows.map((r, i) => [r.id, i]));
    for (const x of patch[k]!) {
      const i = idx.get(x.id);
      if (i === undefined) {
        idx.set(x.id, rows.length);
        rows.push(x);
      } else {
        check(!strict || mutable.includes(k), "Repeated record");
        if (strict && k === "customers") {
          const old = d.customers[i];
          check(
            old.no === (x as Data["customers"][number]).no &&
              (!old.archived || (x as Data["customers"][number]).archived),
            "Serial history changed",
          );
        }
        rows[i] = x;
      }
    }
    Object.assign(out, { [k]: rows });
  }
  if (strict) {
    for (const s of patch.sales || []) {
      check(
        s.date <= day() &&
          (!s.customer ||
            out.customers.some((c) => c.id === s.customer && !c.archived) ||
            patch.audit_logs?.some(
              (a) => a.original && a.replacement === s.id,
            )),
        "Archived or unknown customer",
      );
      for (const l of patch.sale_items?.filter((l) => l.sale === s.id) || [])
        check(
          l.rate === price(out, l.product, s.date) ||
            patch.audit_logs?.some(
              (a) =>
                a.replacement === s.id &&
                a.reason.includes("Confirmed rate override"),
            ),
          "Price changed",
        );
    }
    for (const a of patch.audit_logs || [])
      if (a.original)
        check(
          a.reason.trim() &&
            out.ledger_entries.some(
              (e) => e.ref === a.original && e.customer === a.customer,
            ) &&
            (!a.replacement ||
              patch.ledger_entries?.some(
                (e) => e.ref === a.replacement && e.customer === a.customer,
              )),
          "Invalid correction",
        );
    for (const p of patch.payments || [])
      check(
        patch.ledger_entries?.some((e) => e.ref === p.id),
        "Missing payment posting",
      );
    for (const l of patch.sale_items || [])
      check(
        patch.sales?.some((s) => s.id === l.sale),
        "Missing sale",
      );
    return validate(out);
  }
  return out;
}
export function summary(d: Data) {
  return {
    shop: d.shops[0].name,
    customers: d.customers.length,
    slots: d.serial_slots.length,
    sales: d.sales.length,
    payments: d.payments.length,
    items: d.sale_items.length,
  };
}
