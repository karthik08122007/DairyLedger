import { checkBalances } from "./health.js";
import { type Data, schema, check, now, names } from "./model.js";

const keys = Object.keys(schema.shape) as (keyof Data)[];
export function validate(raw: unknown) {
  const d = schema.parse(raw),
    shop = d.shops[0].id;
  for (const k of keys) {
    const seen = new Set();
    for (const r of d[k]) {
      check(
        r.shop_id === shop && !seen.has(r.id),
        "Duplicate ID or wrong shop",
      );
      seen.add(r.id);
    }
  }
  check(
    d.shops[0].shop_id === shop &&
      d.serial_slots.every((s, i) => s.no === i + 1),
  );
  const ids = new Set(d.customers.map((c) => c.id)),
    products = new Set(d.products.map((p) => p.id));
  check(
    d.products.every(
      (p, i) =>
        p.name === names[i] &&
        d.product_price_history.some(
          (r) => r.product === p.id && r.date === "0001-01-01",
        ),
    ),
  );
  check(d.product_price_history.every((p) => products.has(p.product)));
  const used = new Set();
  for (const c of d.customers) {
    const a = d.serial_assignments.filter((a) => a.customer === c.id);
    check(
      a.length === 1 &&
        a[0].no === c.no &&
        !!a[0].released === c.archived &&
        c.no <= d.serial_slots.length,
    );
    if (!c.archived) {
      check(!used.has(c.no));
      used.add(c.no);
    }
  }
  check(
    d.serial_assignments.length === ids.size &&
      d.invoices.every((i) => ids.has(i.customer)),
  );
  const refs = checkBalances(d);
  const voids = new Set();
  for (const a of d.audit_logs) {
    check(a.actor === shop && (!a.customer || ids.has(a.customer)));
    if (a.original) {
      check(refs.has(a.original) && !voids.has(a.original));
      voids.add(a.original);
    }
    if (a.replacement) check(refs.has(a.replacement));
  }
  const logs = new Set(d.audit_logs.map((a) => a.id));
  check(d.sync_outbox.every((o) => logs.has(o.operation)));
  return d;
}
export function backup(d: Data) {
  return { version: 2, created: now(), data: d };
}
export function backupFile(d: Data, demo: boolean) {
  const parts: BlobPart[] = [
    JSON.stringify({ version: 2, created: now(), demo }).slice(0, -1),
    ',"data":{',
  ];
  for (const [i, key] of keys.entries()) {
    parts.push((i ? "," : "") + JSON.stringify(key) + ":[");
    const rows = d[key];
    for (let offset = 0; offset < rows.length; offset += 512) {
      parts.push(
        new Blob([
          (offset ? "," : "") +
            JSON.stringify(rows.slice(offset, offset + 512)).slice(1, -1),
        ]),
      );
    }
    parts.push("]");
  }
  parts.push("}}");
  return new Blob(parts, { type: "application/json" });
}
export function unpack(b: ReturnType<typeof backup>) {
  check(
    b.version === 2 && Number.isFinite(Date.parse(b.created)),
    "Invalid backup version",
  );
  return validate(b.data);
}
