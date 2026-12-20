import { usePageField } from "./ui";
import { Summary } from "./CloudUI";
import { useState, useSyncExternalStore } from "react";
import {
  useApp,
  Table,
  Metrics,
  Select,
  Tabs,
  useRange,
  label,
  csv,
  Field,
  Form,
} from "./ui";
import {
  row,
  day,
  shift,
  month,
  money,
  qty,
  serial,
  balance,
  methods,
  names,
  paise,
  sum,
  date,
} from "./model";
import { totals, volume, type Entry } from "./report";
import { Transactions, EntryActions, match } from "./Customers";
const narrow = window.matchMedia("(max-width: 900px)");
function watchWidth(update: () => void) {
  narrow.addEventListener("change", update);
  return () => narrow.removeEventListener("change", update);
}
function Amounts({
  sales,
  paid,
  due,
}: {
  sales: number;
  paid: number;
  due?: number;
}) {
  const wide = Math.max(sales, paid, Math.abs(due ?? 0)) >= 1000000;
  return (
    <dl className={wide ? "amounts stacked" : "amounts"}>
      <div>
        <dt>Sales</dt>
        <dd>{money(sales)}</dd>
      </div>
      <div>
        <dt>Paid</dt>
        <dd>{money(paid)}</dd>
      </div>
      <div>
        <dt>Balance</dt>
        <dd className={due === undefined ? "" : due > 0 ? "owed" : "good"}>
          {due === undefined ? "—" : balance(due)}
        </dd>
      </div>
    </dl>
  );
}
function EntryInfo({ entry: e }: { entry: Entry }) {
  return (
    <div className="entry-info">
      <strong>
        {date(e.date)} ·{" "}
        {new Date(e.created_at).toLocaleTimeString("en-IN", {
          timeZone: "Asia/Kolkata",
          hour: "numeric",
          minute: "2-digit",
        })}
      </strong>
      <div>{e.description}</div>
      <div>
        {e.adj
          ? "Adjustment " + money(e.adj)
          : "Sales " + money(e.total) + " · Paid " + money(e.paid)}{" "}
        {e.method}
      </div>
      <details>
        <summary>Reference & actions</summary>
        {e.ref}
        <div className="row">
          <EntryActions entry={e} />
        </div>
      </details>
    </div>
  );
}
export function Register() {
  const mobile = useSyncExternalStore(watchWidth, () => narrow.matches);
  const [showFilters, toggleFilters] = useState(false);
  const { d, r, go } = useApp(),
    [tab, T] = usePageField("tab", "Daily"),
    [dt, D] = usePageField("date", day()),
    [q, Q] = usePageField("query", ""),
    [metric, M] = usePageField("metric", "Sales"),
    [filter, F] = usePageField("payment", "Any payment"),
    [prod, P] = usePageField("product", "Any product"),
    [sort, S] = usePageField("sort", "Newest"),
    [detail, B] = useState<string[]>();
  const daily = tab === "Daily",
    tx = tab === "Transactions",
    range = useRange("All"),
    [a, b] = daily ? [dt, dt] : tx ? [range.a, range.b] : month(dt);
  const days = Array.from({ length: Number(b.slice(-2)) }, (_, i) =>
    shift(a, i),
  );
  const filtered = r.all.filter(
    (e) =>
      e.date >= a &&
      e.date <= b &&
      (prod === "Any product" ||
        volume([e], d.products[names.indexOf(prod)].id)) &&
      (filter === "Any payment" ||
        filter === e.method ||
        (filter === "Credit" && e.total && !e.paid)),
  );
  const es = filtered.filter((e) => !e.voided),
    t = totals(es),
    group = Map.groupBy(es, (e) => e.customer);
  const people = [
    ...d.customers.filter((c) => !c.archived || group.has(c.id)),
    ...d.serial_slots.filter(
      (s) => !d.customers.some((c) => !c.archived && c.no === s.no),
    ),
  ].sort((a, b) => a.no - b.no);
  const customers = [...people, null].flatMap((x) => {
    const c =
        x && "archived" in x ? (x as (typeof d.customers)[number]) : undefined,
      id = c?.id || null,
      items = x && !c ? [] : group.get(id) || [];
    if (
      (x ? !match(x.no, c, q) : !"walk-in".includes(q.toLowerCase())) ||
      (!items.length && (filter !== "Any payment" || prod !== "Any product"))
    )
      return [];
    const who = c ? label(c) : x ? serial(x.no) + " Vacant" : "Walk-in";
    return [{ c, id, items, who }];
  });
  const compact = customers.filter((x) => x.c || x.items.length);
  const rows =
    mobile || tx
      ? []
      : customers.map(({ c, id, items, who }) => {
          const value = (l: Entry[], end: string) => {
            const i = names.indexOf(metric);
            return i >= 0
              ? qty(i, volume(l, d.products[i].id))
              : metric === "Balance"
                ? money(r.bal(id, end))
                : money(metric === "Sales" ? totals(l).sales : totals(l).paid);
          };
          const z = totals(items);
          return [
            c ? (
              <button className="link" onClick={() => go("Account", id!)}>
                {who}
              </button>
            ) : (
              who
            ),
            ...(daily
              ? [
                  ...d.products.map((p, i) => qty(i, volume(items, p.id))),
                  money(z.sales),
                  money(z.paid),
                  money(z.net),
                  c ? balance(r.bal(id, b)) : "—",
                  items.length ? (
                    <button onClick={() => B(items.map((e) => e.ref))}>
                      Details
                    </button>
                  ) : (
                    "—"
                  ),
                ]
              : [
                  ...days.map((dt) => {
                    const l = items.filter((e) => e.date === dt);
                    return l.length ? (
                      <button onClick={() => B(l.map((e) => e.ref))}>
                        {value(l, dt)}
                      </button>
                    ) : c && metric === "Balance" ? (
                      value(l, dt)
                    ) : (
                      "—"
                    );
                  }),
                  value(items, b),
                  money(z.sales),
                ]),
          ];
        });
  const entries = tx
    ? filtered
        .filter(
          (e) =>
            e.ref.includes(q) ||
            match(e.person?.no || 0, e.person, q) ||
            label(e.person).toLowerCase().includes(q.toLowerCase()),
        )
        .sort((a, b) =>
          sort === "Largest"
            ? b.total - a.total
            : sort === "Oldest"
              ? 0
              : b.created_at.localeCompare(a.created_at),
        )
    : [];
  return (
    <section className="register">
      <Tabs
        options={["Daily", "Monthly", "Transactions"]}
        value={tab}
        set={(v) => {
          T(v);
          B(undefined);
        }}
      />
      {tx ? (
        range.controls
      ) : (
        <div className="row dates">
          {daily && <button onClick={() => D(shift(dt, -1))}>Previous</button>}
          <input
            type={daily ? "date" : "month"}
            value={daily ? dt : dt.slice(0, 7)}
            onChange={(e) =>
              e.target.value && D(e.target.value + (daily ? "" : "-01"))
            }
          />
          {daily ? (
            <>
              <button onClick={() => D(day())}>Today</button>
              <button onClick={() => D(shift(dt, 1))}>Next</button>
            </>
          ) : (
            !mobile && (
              <Select
                options={["Sales", "Payments", "Balance", ...names]}
                value={metric}
                set={M}
              />
            )
          )}
        </div>
      )}
      <div className="row filters">
        <input
          placeholder="Search register"
          value={q}
          onChange={(e) => Q(e.target.value)}
        />
        {mobile && (
          <button
            aria-expanded={showFilters}
            onClick={() => toggleFilters(!showFilters)}
          >
            Filters
            {prod !== "Any product" || filter !== "Any payment" ? " •" : ""}
          </button>
        )}
        {(!mobile || showFilters) && (
          <>
            <Select value={prod} set={P} options={["Any product", ...names]} />
            <Select
              value={filter}
              set={F}
              options={["Any payment", "Credit", ...methods]}
            />
            {tx && (
              <Select
                value={sort}
                set={S}
                options={["Newest", "Oldest", "Largest"]}
              />
            )}
          </>
        )}
      </div>
      {!mobile && (
        <Metrics
          data={{
            Sales: money(t.sales),
            Received: money(t.paid),
            ...Object.fromEntries(
              d.products.map((p, i) => [p.name, qty(i, volume(es, p.id))]),
            ),
          }}
        />
      )}
      {!mobile && detail && (
        <>
          <button onClick={() => B(undefined)}>Close details</button>
          <Transactions entries={es.filter((e) => detail.includes(e.ref))} />
        </>
      )}
      {mobile ? (
        <div className="phone-register">
          <details className="register-totals">
            <summary>Totals</summary>
            <div>
              Sales {money(t.sales)} · Paid {money(t.paid)}
            </div>
            {d.products.map((p, i) => (
              <div key={p.id}>
                {p.name} · {qty(i, volume(es, p.id))}
              </div>
            ))}
          </details>
          {!(tx ? entries : compact).length && <p>No matching records</p>}
          {tx
            ? entries.map((e) => (
                <article key={e.ref}>
                  <div className="register-name">
                    {label(e.person)}
                    {e.voided ? " · Reversed" : ""}
                  </div>
                  <Amounts
                    sales={e.total}
                    paid={e.paid}
                    due={e.customer ? r.bal(e.customer, e.date) : undefined}
                  />
                  <div className="entry-caption">
                    {date(e.date)} · End-of-day balance
                  </div>
                  <details>
                    <summary>Details</summary>
                    <EntryInfo entry={e} />
                  </details>
                </article>
              ))
            : compact.map(({ id, items, who, c }) => {
                const z = totals(items);
                return (
                  <article key={id ?? "walk-in"}>
                    {c ? (
                      <button
                        className="register-name link"
                        aria-label={who}
                        onClick={() => go("Account", c.id)}
                      >
                        {who}
                      </button>
                    ) : (
                      <div className="register-name">{who}</div>
                    )}
                    <Amounts
                      sales={z.sales}
                      paid={z.paid}
                      due={c ? r.bal(id, b) : undefined}
                    />
                    {items.length > 0 && (
                      <details>
                        <summary>Details</summary>
                        {items.map((e) => (
                          <EntryInfo key={e.ref} entry={e} />
                        ))}
                      </details>
                    )}
                  </article>
                );
              })}
        </div>
      ) : tx ? (
        <Transactions entries={entries} />
      ) : (
        <Table
          heads={[
            "Customer",
            ...(daily
              ? [...names, "Sales", "Paid", "Movement", "Balance", "Actions"]
              : [...days.map((d) => d.slice(-2)), metric + " total", "Amount"]),
          ]}
          rows={rows}
        />
      )}
    </section>
  );
}
export function Reports() {
  const { d, r, page, save, go } = useApp(),
    range = useRange(),
    es = r.active.filter(range.within),
    t = totals(es),
    active = d.customers.filter((c) => !c.archived);
  const cash = (l: Entry[], m: string) =>
    sum(l, (e) => (e.method === m ? e.paid : 0));
  const [dt, D] = usePageField("date", day()),
    collected = cash(
      r.active.filter((e) => e.date === dt),
      "Cash",
    );
  const heads = ["Customer", "Sales", "Received", "Closing balance"];
  const rows = [...d.customers, null].map((c) => {
    const id = c?.id || null,
      z = totals(r.account(id).filter(range.within));
    return [
      label(c || undefined),
      money(z.sales),
      money(z.paid),
      balance(r.bal(id, range.b)),
    ];
  });
  let old = 0;
  for (const c of d.customers) {
    let n = 0;
    for (const e of r.account(c.id)) {
      if (range.within(e) && !e.total) old += Math.min(Math.max(n, 0), e.paid);
      n += e.amount;
    }
  }
  const metric = {
    Sales: money(t.sales),
    Collections: money(t.paid),
    Outstanding: money(
      sum(d.customers, (c) => Math.max(0, r.bal(c.id, range.b))),
    ),
    Advances: money(
      -sum(d.customers, (c) => Math.min(0, r.bal(c.id, range.b))),
    ),
    Transactions: es.length,
    Buyers: new Set(
      es.filter((e) => e.customer && e.total).map((e) => e.customer),
    ).size,
    "Credit sales": money(sum(es, (e) => Math.max(0, e.total - e.paid))),
    "Old dues collected": money(old),
    "Walk-in": money(sum(es, (e) => (e.customer ? 0 : e.total))),
    Registered: money(sum(es, (e) => (e.customer ? e.total : 0))),
    Customers: d.customers.length,
    Active: active.length,
    Vacant: d.serial_slots.length - active.length,
    "Due accounts": d.customers.filter((c) => r.bal(c.id, range.b) > 0).length,
    "Total milk": qty(
      0,
      volume(es, d.products[0].id) + volume(es, d.products[1].id),
    ),
    ...Object.fromEntries(
      d.products.map((p, i) => [p.name, qty(i, volume(es, p.id))]),
    ),
  };
  if (page === "Dashboard")
    return (
      <div className="home">
        <section>
          <h3>Today</h3>
          <Metrics
            data={{
              Sales: metric.Sales,
              "Money received": metric.Collections,
              "Milk sold": metric["Total milk"],
              "Curd sold": qty(2, volume(es, d.products[2].id)),
            }}
          />
          <div className="row">
            <button className="primary" onClick={() => go("Quick Sale")}>
              Quick Sale
            </button>
            <button onClick={() => go("Payments")}>Record payment</button>
          </div>
        </section>
        <section>
          <div className="row">
            <h3>Money due</h3>
            <strong>{metric.Outstanding}</strong>
          </div>
          <button className="link" onClick={() => go("Outstanding Dues")}>
            See who owes you
          </button>
        </section>
        <Summary />
        <button onClick={() => go("Reports")}>View full reports</button>
      </div>
    );
  const bars = (data: [string, number][]) => {
    const max = Math.max(1, ...data.map((x) => x[1]));
    return data.map(([k, v]) => (
      <article key={k}>
        <div className="row">
          {k}
          <b>{money(v)}</b>
        </div>
        <progress className="bar" aria-label={k} value={v} max={max || 1} />
      </article>
    ));
  };
  return (
    <>
      <section>
        {range.controls}
        <Metrics data={metric} />
        <div className="grid">
          <div>
            <h3>Sales by product</h3>
            {bars(
              d.products.map((p) => [
                p.name,
                sum(es, (e) =>
                  sum(e.lines, (l) => (l.product === p.id ? l.amount : 0)),
                ),
              ]),
            )}
          </div>
          <div>
            <h3>Collections</h3>
            {bars(methods.map((m) => [m, cash(es, m)]))}
          </div>
        </div>
        <h3>Sales and collections · last 14 trading days in range</h3>
        {bars(
          [...Map.groupBy(es, (e) => e.date)]
            .slice(-14)
            .flatMap(([k, l]): [string, number][] => [
              [date(k) + " sales", totals(l).sales],
              ["Received " + date(k), totals(l).paid],
            ]),
        )}
        <div className="row">
          <button onClick={() => window.print()}>Print report</button>
          <button
            onClick={() =>
              csv("report", [
                ...Object.entries(metric),
                ...methods.map((m) => [m, money(cash(es, m))]),
                heads,
                ...rows,
              ])
            }
          >
            Export report
          </button>
        </div>
      </section>
      {page === "Reports" && (
        <>
          <section>
            <h3>Customer breakdown</h3>
            <Table heads={heads} rows={rows} />
          </section>
          <section>
            <h3>Daily closing</h3>
            <input
              type="date"
              value={dt}
              max={day()}
              onChange={(e) => e.target.value && D(e.target.value)}
            />
            <p>Cash collected {money(collected)}</p>
            <Form
              submit={(f) =>
                save("Closing recorded", (x) => {
                  x.daily_closings.push({
                    ...row(x),
                    date: dt,
                    cash: collected,
                    opening: paise(f.opening),
                    withdrawn: paise(f.withdrawn),
                    actual: paise(f.actual),
                  });
                })
              }
            >
              <Field title="Opening ₹" name="opening" />
              <Field title="Withdrawn ₹" name="withdrawn" />
              <Field name="actual" title="Actual cash ₹" />
              <button>Save closing</button>
            </Form>
            <Table
              heads={[
                "Day",
                "Opening",
                "Collected",
                "Withdrawn",
                "Expected",
                "Actual",
                "Difference",
              ]}
              rows={d.daily_closings
                .slice()
                .reverse()
                .map((x) => {
                  const expected = x.opening + x.cash - x.withdrawn;
                  return [
                    date(x.date),
                    ...[
                      x.opening,
                      x.cash,
                      x.withdrawn,
                      expected,
                      x.actual,
                      x.actual - expected,
                    ].map(money),
                  ];
                })}
            />
          </section>
          <section>
            <h3>Audit history</h3>
            <Table
              heads={[
                "Time (IST)",
                "Action",
                "Reason",
                "Original",
                "New",
                "Owner",
                "Customer",
              ]}
              rows={d.audit_logs
                .slice()
                .reverse()
                .map((x) => [
                  new Date(x.created_at).toLocaleString("en-IN", {
                    timeZone: "Asia/Kolkata",
                  }),
                  x.action,
                  x.reason,
                  x.original,
                  x.replacement,
                  x.actor,
                  x.customer,
                ])}
            />
          </section>
        </>
      )}
    </>
  );
}
