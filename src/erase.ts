import { type Data } from "./model.js";
import { tables, type Patch } from "./delta.js";
import { validate } from "./validate.js";

// Serial numbers may be reused. Only remove records linked to the exact customer.
export function erasePlan(d: Data, id: string) {
  const c = d.customers.find((x) => x.id === id);
  const sales = new Set<string>(),
    logs = new Set<string>(),
    names = new Set<string>();
  function collect(p: Patch) {
    for (const x of p.customers || [])
      if (x.id === id) names.add(" • #" + x.no + " " + x.name + " ");
    for (const x of p.sales || []) if (x.customer === id) sales.add(x.id);
    for (const x of p.audit_logs || [])
      if (
        x.customer === id ||
        (x.original && sales.has(x.original)) ||
        (x.replacement && sales.has(x.replacement))
      )
        logs.add(x.id);
  }
  collect(d);
  function prune<T extends Patch>(p: T): T {
    const result = { ...p };
    for (const k of tables)
      if (p[k])
        Object.assign(result, {
          [k]: p[k].filter((x) => {
            if (k === "customers") return x.id !== id;
            if (k === "audit_logs") return !logs.has(x.id);
            if (k === "notifications" && "key" in x)
              return ![...names].some((n) => String(x.key).includes(n));
            if ("customer" in x) return x.customer !== id;
            if ("sale" in x && x.sale) return !sales.has(String(x.sale));
            if ("operation" in x) return !logs.has(String(x.operation));
            return true;
          }),
        });
    return result;
  }
  return { c, collect, prune, cleaned: () => validate(prune(d)) };
}
