import { z } from "zod";
export function check(ok: unknown, message = "Invalid record"): asserts ok {
  if (!ok) throw Error(message);
}
export const uid = () => crypto.randomUUID(),
  now = () => new Date().toISOString();
export const day = (d = new Date()) =>
  new Date(+d + 19800000).toISOString().slice(0, 10);
export const shift = (d: string, n: number) =>
  new Date(Date.parse(d) + 86400000 * n).toISOString().slice(0, 10);
export const month = (d: string) => {
  const a = d.slice(0, 7) + "-01";
  return [a, shift(shift(a, 32).slice(0, 7) + "-01", -1)];
};
export const date = (d: string) =>
  d
    ? new Date(d).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Kolkata",
      })
    : "—";
const currency = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
export const money = (v: number) => "₹" + currency.format(v / 100);
export const balance = (n: number) =>
  n < 0 ? money(-n) + " advance" : n ? money(n) + " due" : "Settled";
export const serial = (n: number) => "#" + String(n).padStart(3, "0");
export function paise(s: string) {
  check(
    /^\d{1,8}(\.\d{1,2})?$/.test(s),
    "Enter rupees with up to two decimal places",
  );
  return (
    Number(s.split(".")[0]) * 100 +
    Number((s.split(".")[1] || "").padEnd(2, "0"))
  );
}
export const names = ["Buffalo Milk", "Cow Milk", "Curd"],
  unit = (i: number) => (i === 2 ? "kg" : "L"),
  small = (i: number) => (i === 2 ? "g" : "ml"),
  qty = (i: number, n: number) =>
    n >= 1000 ? n / 1000 + " " + unit(i) : n + " " + small(i);
export const methods = ["Cash", "UPI", "Bank transfer", "Other"] as const,
  cycles = ["Monthly", "Weekly", "Daily", "Flexible"] as const,
  statuses = ["Credit", "Paid", "Partial"] as const;
const id = z.string().uuid(),
  num = z.number().int(),
  pos = num.positive(),
  str = z.string(),
  name = str.trim().min(1),
  mobile = z.string().regex(/^\d{10}$/),
  dt = z.iso.date(),
  time = z.iso.datetime();
const base = z.object({ id, shop_id: id, created_at: time }),
  person = z.object({
    name,
    mobile: mobile.or(z.literal("")),
    address: str,
    cycle: z.enum(cycles),
    joined: dt,
    notes: str,
    limit: num.nonnegative(),
  });
export const line = z.object({
  product: id,
  rate: pos,
  quantity: pos,
  amount: pos,
  input: pos,
  byMoney: z.boolean(),
});
export type Line = z.infer<typeof line>;
export function item(
  product: string,
  rate: number,
  input: number,
  byMoney = false,
) {
  check(
    [input, rate].every(
      (n) => Number.isSafeInteger(n) && n > 0 && n <= 9999999999,
    ),
    "Enter a valid positive value",
  );
  const round = (a: number, b: number, c: number) =>
    Number((BigInt(a) * BigInt(b) + BigInt(Math.floor(c / 2))) / BigInt(c));
  return line.parse({
    product,
    rate,
    input,
    byMoney,
    quantity: byMoney ? round(input, 1000, rate) : input,
    amount: byMoney ? input : round(input, rate, 1000),
  });
}
export const schema = z.object({
  shops: base
    .extend({ name, mobile, address: str, owner: name, initial: pos })
    .array()
    .length(1),
  settings: base
    .extend({
      minutes: pos,
      method: z.enum(methods),
      cycle: z.enum(cycles),
      status: z.enum(statuses),
      limit: num.nonnegative(),
      presets: pos.array().min(1).array().length(3),
      detail: z.boolean(),
      remind: z.boolean(),
    })
    .array()
    .length(1),
  serial_slots: base.extend({ no: pos }).array().min(1),
  customers: base
    .extend(person.shape)
    .extend({ updated_at: time, archived: z.boolean(), no: pos })
    .array(),
  serial_assignments: base
    .extend({ no: pos, customer: id, released: time.optional() })
    .array(),
  products: base.extend({ name }).array().length(3),
  product_price_history: base
    .extend({ product: id, date: dt, rate: pos })
    .array(),
  sales: base.extend({ customer: id.nullable(), date: dt, total: pos }).array(),
  sale_items: base.extend(line.shape).extend({ sale: id }).array(),
  payments: base
    .extend({
      sale: id.optional(),
      customer: id.nullable(),
      amount: pos,
      date: dt,
      method: z.enum(methods),
    })
    .array(),
  adjustments: base
    .extend({ customer: id, amount: num, date: dt, reason: name })
    .array(),
  ledger_entries: base
    .extend({ customer: id.nullable(), ref: id, date: dt, amount: num })
    .array(),
  audit_logs: base
    .extend({
      actor: id,
      action: name,
      reason: str,
      original: id.optional(),
      replacement: id.optional(),
      customer: id.nullable().optional(),
    })
    .array(),
  daily_closings: base
    .extend({
      date: dt,
      opening: num.nonnegative(),
      withdrawn: num.nonnegative(),
      actual: num.nonnegative(),
      cash: num.nonnegative(),
    })
    .array(),
  notifications: base.extend({ key: name }).array(),
  invoices: base.extend({ customer: id, start: dt, end: dt }).array(),
  backup_metadata: base.array(),
  sync_outbox: base.extend({ operation: id }).array(),
});
export type Data = z.infer<typeof schema>;
export type Customer = Data["customers"][number];
export type Method = (typeof methods)[number];
export function build(shop: string) {
  return { id: uid(), created_at: now(), shop_id: shop };
}
export const row = (d: Data) => build(d.shops[0].id);
export function slots(d: Data, n: number) {
  check(
    Number.isInteger(n) && n > 0 && n + d.serial_slots.length <= 10000,
    "Choose 1–10,000 slots in total",
  );
  while (n--) d.serial_slots.push({ ...row(d), no: d.serial_slots.length + 1 });
}
export function init(
  name: string,
  owner: string,
  mobile: string,
  address: string,
  count: number,
  rates: number[],
) {
  const id = uid(),
    d = Object.fromEntries(
      Object.keys(schema.shape).map((k) => [k, []]),
    ) as unknown as Data;
  d.shops.push({
    ...build(id),
    id,
    name,
    owner,
    mobile,
    address,
    initial: count,
  });
  slots(d, count);
  d.settings.push({
    ...row(d),
    minutes: 10,
    cycle: "Monthly",
    limit: 0,
    method: "Cash",
    status: "Credit",
    detail: true,
    remind: true,
    presets: [
      [250, 500, 750, 1000, 1500, 2000, 3000],
      [100, 250, 500, 750, 1000, 1500, 2000],
      [10, 20, 30, 40, 50, 100, 200],
    ],
  });
  names.forEach((name, i) => {
    const p = { ...row(d), name };
    d.products.push(p);
    d.product_price_history.push({
      ...row(d),
      product: p.id,
      rate: rates[i],
      date: "0001-01-01",
    });
  });
  return schema.parse(d);
}
export function price(d: Data, p: string, date: string) {
  return d.product_price_history
    .filter((r) => r.product === p && r.date <= date)
    .sort((a, b) => a.date.localeCompare(b.date))
    .at(-1)!.rate;
}
export function audit(
  d: Data,
  action: string,
  reason = "",
  original?: string,
  replacement?: string,
  customer?: string | null,
) {
  const a = {
    ...row(d),
    actor: d.shops[0].id,
    action,
    reason,
    original,
    replacement,
    customer,
  };
  d.audit_logs.push(a);
  d.sync_outbox.push({ ...row(d), operation: a.id });
}
export function adjust(
  d: Data,
  c: string,
  amount: number,
  date: string,
  reason: string,
) {
  check(
    amount && reason.trim() && date <= day(),
    "Enter adjustment and reason",
  );
  const a = { ...row(d), customer: c, amount, date, reason };
  d.adjustments.push(a);
  d.ledger_entries.push({ ...row(d), customer: c, amount, date, ref: a.id });
  audit(d, "Adjustment", reason, undefined, a.id, c);
}
export function add(
  d: Data,
  no: number,
  name: string,
  opening = 0,
  fields: Partial<z.infer<typeof person>> = {},
) {
  check(
    d.serial_slots.some((s) => s.no === no) &&
      !d.customers.some((c) => c.no === no && !c.archived),
    "Unavailable serial " + no,
  );
  const c = {
    ...row(d),
    no,
    archived: false,
    updated_at: now(),
    ...person.parse({
      name,
      mobile: "",
      address: "",
      notes: "",
      cycle: d.settings[0].cycle,
      limit: d.settings[0].limit,
      joined: day(),
      ...fields,
    }),
  };
  d.customers.push(c);
  d.serial_assignments.push({ ...row(d), customer: c.id, no });
  if (opening) adjust(d, c.id, opening, c.joined, "Opening balance");
  return c;
}
export function archive(d: Data, id: string) {
  const c = d.customers.find((c) => c.id === id && !c.archived)!;
  c.archived = true;
  c.updated_at = now();
  d.serial_assignments.find((a) => a.customer === id && !a.released)!.released =
    now();
}
export const sum = <T>(xs: T[], f: (x: T) => number) =>
  xs.reduce((a, x) => {
    const n = a + f(x);
    check(Number.isSafeInteger(n), "Total outside supported range");
    return n;
  }, 0);
export function post(
  d: Data,
  c: string | null,
  date: string,
  lines: Line[],
  paid: number,
  method: Method,
  old?: string,
  reason = "",
  operation = uid(),
) {
  for (const l of lines) {
    const v = item(l.product, l.rate, l.input, l.byMoney);
    check(
      v.quantity === l.quantity &&
        v.amount === l.amount &&
        d.products.some((p) => p.id === l.product),
      "Invalid sale item",
    );
  }
  const total = sum(lines, (l) => l.amount);
  check(
    date <= day() &&
      (total || paid) &&
      paid >= 0 &&
      Number.isSafeInteger(paid) &&
      (!total || paid <= total),
    "Check date and amount",
  );
  check(
    c
      ? d.customers.some((x) => x.id === c && (!x.archived || !total || old))
      : paid === total,
    "Walk-ins must pay in full",
  );
  if (old) {
    check(
      d.ledger_entries.some((e) => e.ref === old && e.customer === c),
      "Customer mismatch",
    );
    reverse(d, old, reason, operation);
  }
  if (total) {
    d.sales.push({ ...row(d), id: operation, customer: c, date, total });
    lines.forEach((l) =>
      d.sale_items.push({ ...l, ...row(d), sale: operation }),
    );
  }
  if (paid)
    d.payments.push({
      ...row(d),
      id: operation,
      sale: total ? operation : undefined,
      customer: c,
      date,
      amount: paid,
      method,
    });
  d.ledger_entries.push({
    ...row(d),
    date,
    customer: c,
    amount: total - paid,
    ref: operation,
  });
  audit(d, total ? "Sale" : "Payment", reason, undefined, operation, c);
  return operation;
}
export function reverse(
  d: Data,
  id: string,
  reason: string,
  replacement?: string,
) {
  const e = d.ledger_entries.find((x) => x.ref === id);
  check(
    e && reason.trim() && !d.audit_logs.some((a) => a.original === id),
    "Already reversed or missing reason",
  );
  audit(
    d,
    replacement ? "Correct" : "Void",
    reason,
    id,
    replacement,
    e.customer,
  );
}
