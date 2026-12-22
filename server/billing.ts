import {
  type Data,
  day,
  month,
  shift,
  qty,
  money,
  serial,
  sum,
  check,
  uid,
  now,
  post,
  item,
  reverse,
  type Line,
} from "../src/model.js";
import { report, totals } from "../src/report.js";
import { diff } from "../src/delta.js";
import {
  event,
  load,
  type SQL,
  type Identity,
  type RecordRow,
} from "./store.js";
export async function notify(
  q: SQL,
  shop: string,
  c: string | null,
  key: string,
  text: string,
) {
  await q(
    "insert into messages(shop_id,key,body) values($1,$2,$3) on conflict do nothing",
    [shop, (c || "owner") + ":" + key, JSON.stringify({ customer: c, text })],
  );
}
export function statement(
  d: Data,
  r: ReturnType<typeof report>,
  id: string,
  a: string,
  b: string,
) {
  const c = d.customers.find((x) => x.id === id)!,
    s = d.shops[0],
    entries = r.account(id).filter((x) => x.date >= a && x.date <= b),
    open = r.bal(id, shift(a, -1)),
    t = totals(entries);
  const lines = [
    ...Map.groupBy(
      entries.flatMap((e) => e.lines),
      (l) => l.product + "-" + l.rate,
    ).values(),
  ].map((ls) => {
    const i = d.products.findIndex((p) => p.id === ls[0].product);
    return [
      d.products[i].name,
      qty(
        i,
        sum(ls, (l) => l.quantity),
      ),
      money(ls[0].rate),
      money(sum(ls, (l) => l.amount)),
    ];
  });
  return {
    customer: id,
    name: serial(c.no) + " " + c.name,
    shop: s.name,
    contact: s.address + " " + s.mobile,
    a,
    b,
    open,
    ...t,
    end: open + t.net,
    lines,
  };
}
export async function bills(
  q: SQL,
  shop: string,
  today = day(),
  snapshot?: Data,
  accounts?: string[],
): Promise<number> {
  if (!snapshot) {
    const base = await load(q, shop, true);
    const ids = accounts ?? base.customers.map((c) => c.id);
    let issued = 0;
    // Bound peak memory when processing years of transactions.
    for (let i = 0; i < ids.length; i += 10) {
      const batch = ids.slice(i, i + 10);
      const subset: Data = {
        ...base,
        customers: base.customers.filter((c) => batch.includes(c.id)),
        sales: [],
        payments: [],
        adjustments: [],
        sale_items: [],
        ledger_entries: [],
        audit_logs: [],
      };
      const source = [
        "sales",
        "payments",
        "adjustments",
        "ledger_entries",
        "audit_logs",
        "sale_items",
      ];
      const query =
        source
          .map(
            (k) =>
              "select '" +
              k +
              "' as source,seq,body from " +
              k +
              " where shop_id=$1 and " +
              (k === "sale_items"
                ? "sale_id in (select id from sales where shop_id=$1 and customer_id=any($2::uuid[]))"
                : k === "audit_logs"
                  ? "customer_id=any($2::uuid[]) and body->>'original' is not null"
                  : "customer_id=any($2::uuid[])"),
          )
          .join(" union all ") + " order by source,seq";
      for (const row of await q(query, [shop, batch]))
        (subset as RecordRow)[row.source].push(row.body);
      issued += await bills(q, shop, today, subset, batch);
    }
    return issued;
  }
  const d = snapshot,
    r = report(d),
    y = shift(today, -1),
    m = month(shift(month(today)[0], -1));
  const existing = await q(
    "select distinct on(key) key,body,version from bills where shop_id=$1 and customer_id=any($2::uuid[]) order by key,version desc",
    [shop, accounts ?? d.customers.map((c) => c.id)],
  );
  const old = new Map(existing.map((x) => [x.key, x]));
  const byCustomer = Map.groupBy(existing, (x) => x.body.customer);
  const pending = await q(
    "select body from complaints where shop_id=$1 and state not in ('Resolved','Rejected')",
    [shop],
  );
  const settings =
    (await q("select body from preferences where shop_id=$1", [shop]))[0]
      ?.body || {};
  const settled: string[] = [];
  const drafts: RecordRow[] = [];
  const messages: RecordRow[] = [];
  let count = 0;
  for (const c of d.customers) {
    const periods = new Map<string, string[]>();
    function period(a: string, b: string) {
      periods.set(c.id + ":" + a + ":" + b, [a, b]);
    }
    for (const x of byCustomer.get(c.id) ?? []) period(x.body.a, x.body.b);
    if (
      !c.archived ||
      r.account(c.id).some((e) => e.date >= m[0] && e.date <= m[1])
    ) {
      if (c.cycle === "Monthly" || settings.allMonthly) period(m[0], m[1]);
      if (c.cycle === "Weekly") {
        const end = shift(today, -(new Date(today).getUTCDay() || 7));
        period(shift(end, -6), end);
      }
      if (c.cycle === "Daily") period(y, y);
      if (settings.cutoff) {
        let end =
          month(today)[0].slice(0, 8) +
          String(settings.cutoff).padStart(2, "0");
        if (end >= today) end = m[0].slice(0, 8) + end.slice(-2);
        period(
          shift(
            month(shift(month(end)[0], -1))[0].slice(0, 8) + end.slice(-2),
            1,
          ),
          end,
        );
      }
    }
    for (const [key, [a, b]] of periods) {
      const body = {
        ...statement(d, r, c.id, a, b),
        disputed: pending
          .filter(
            (x) =>
              x.body.customer === c.id && a <= x.body.date && x.body.date <= b,
          )
          .map((x) => x.body.reference),
      };
      const previous = old.get(key),
        version = (previous?.version || 0) + 1;
      drafts.push({ key, version, body });
    }
    const due = r.due(c.id),
      n = r.bal(c.id);
    const hour = new Date(Date.now() + 19800000).getUTCHours();
    if (
      hour >= (settings.hour ?? 0) &&
      n >= (settings.min || 1) &&
      due &&
      !c.archived &&
      !settings.disabled?.includes(c.id)
    ) {
      const delta =
        Math.round((Date.parse(today) - Date.parse(due)) / 86400000) -
        (settings.grace ?? 2);
      if (delta >= 0 && delta % (settings.every || 7) === 0)
        await notify(
          q,
          shop,
          c.id,
          "due:" + today,
          "Payment due · " + money(n),
        );
    }
    if (n <= 0) settled.push(c.id);
  }
  if (settled.length)
    await q(
      `update messages set body=body||'{"settled":true}' where shop_id=$1 and customer_id=any($2::uuid[]) and key like '%:due:%' and body->>'settled' is null`,
      [shop, settled],
    );
  for (let i = 0; i < drafts.length; i += 250) {
    const issued = await q(
      `insert into bills(shop_id,key,version,body)
    select $1,d.key,d.version,d.body from jsonb_to_recordset($2::jsonb) as d(key text, version int, body jsonb)
    where not exists(select 1 from bills b where b.shop_id=$1 and b.key=d.key and b.version=d.version-1 and b.body=d.body)
    on conflict do nothing returning id,version,body`,
      [shop, JSON.stringify(drafts.slice(i, i + 250))],
    );
    count += issued.length;
    for (const { id, version, body } of issued)
      for (const customer of [null, body.customer]) {
        messages.push({
          key: (customer || "owner") + ":" + id,
          body: {
            customer,
            text:
              (version > 1 ? "Updated bill" : "Bill ready") +
              " · " +
              body.a +
              " – " +
              body.b,
          },
        });
      }
  }
  if (messages.length)
    await q(
      "insert into messages(shop_id,key,body) select $1,m.key,m.body from jsonb_to_recordset($2::jsonb) as m(key text,body jsonb) on conflict do nothing",
      [shop, JSON.stringify(messages)],
    );
  return count;
}
export async function respond(
  q: SQL,
  shop: string,
  user: Identity | null,
  customer: string | null,
  input: RecordRow,
) {
  const [issue] = await q(
    "select * from complaints where shop_id=$1 and id=$2 for update",
    [shop, input.id],
  );
  check(
    issue &&
      (!customer || issue.customer_id === customer) &&
      !["Resolved", "Rejected"].includes(issue.state),
    "Issue unavailable",
  );
  const data = issue.body;
  const answer = String(input.answer || "")
    .trim()
    .slice(0, 1800);
  const state = customer ? "Under review" : input.state;
  check(
    [
      "Under review",
      "Clarification",
      "Rejected",
      "Resolved",
      "Approved",
    ].includes(state) && answer,
    "Add a response",
  );
  if (state === "Approved") {
    check(
      user &&
        data.line &&
        data.actual !== null &&
        data.category === "Incorrect quantity",
      "Use a manual correction for this category",
    );
    const d = await load(q, shop),
      current = report(d).active.find(
        (e) => e.ref === data.ref && e.customer === data.customer,
      );
    check(current, "Transaction already corrected");
    const lines: Line[] = current.lines.flatMap((l) =>
      l.id !== data.line
        ? [l]
        : data.actual
          ? [item(l.product, l.rate, data.actual)]
          : [],
    );
    const next = structuredClone(d);
    const why = "Approved " + data.reference + ": " + answer;
    // Preserve the full receipt even when the corrected bill is smaller.
    if (lines.length)
      post(
        next,
        current.customer,
        current.date,
        lines,
        0,
        current.method || "Cash",
        current.ref,
        why,
      );
    else reverse(next, current.ref, why);
    if (current.paid)
      post(
        next,
        current.customer,
        current.date,
        [],
        current.paid,
        current.method!,
        undefined,
        why,
      );
    await event(q, shop, user, diff(d, next));
  }
  data.history.push({
    at: now(),
    author: user ? "Owner" : "Customer",
    answer,
    state,
  });
  await q("update complaints set body=$1,state=$2 where shop_id=$3 and id=$4", [
    JSON.stringify(data),
    state === "Approved" ? "Resolved" : state,
    shop,
    input.id,
  ]);
  await notify(
    q,
    shop,
    user ? data.customer : null,
    uid(),
    data.reference + " · " + state,
  );
  if (state === "Approved") await bills(q, shop);
}
