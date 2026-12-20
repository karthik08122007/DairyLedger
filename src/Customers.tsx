import { DeleteLedger } from "./DeleteLedger";
import { Access } from "./CloudUI";
import { usePageField } from "./ui";
import { useState } from "react";
import {
  add,
  adjust,
  archive,
  day,
  month,
  cycles,
  money,
  paise,
  serial,
  slots,
  balance,
  check,
  now,
  date,
  qty,
  reverse,
  type Customer,
} from "./model";
import {
  Form,
  Field,
  Table,
  useApp,
  Select,
  Metrics,
  label,
  csv,
  useRange,
} from "./ui";
import { totals, type Entry } from "./report";
export function EntryActions({ entry: e }: { entry: Entry }) {
  const { save, go } = useApp();
  return (
    !e.voided && (
      <>
        {!e.adj && (
          <button
            onClick={() =>
              go(e.total ? "Quick Sale" : "Payments", e.customer || "", e)
            }
          >
            Correct
          </button>
        )}
        <button
          className="danger"
          onClick={() => {
            const reason = prompt("Void this entry? Enter reason to confirm");
            if (reason) save("Reversed", (d) => reverse(d, e.ref, reason));
          }}
        >
          Void
        </button>
      </>
    )
  );
}
export function Transactions({ entries }: { entries: Entry[] }) {
  return (
    <Table
      heads={[
        "Reference",
        "Customer",
        "Date / IST",
        "Items / rate / amount",
        "Sales",
        "Paid",
        "Method",
        "Status",
        "Actions",
      ]}
      rows={entries.map((e) => [
        <details>
          <summary>{e.ref.slice(0, 8)}</summary>
          {e.ref}
        </details>,
        label(e.person),
        date(e.date) +
          " " +
          new Date(e.created_at).toLocaleTimeString("en-IN", {
            timeZone: "Asia/Kolkata",
          }),
        e.description,
        money(e.total || e.adj),
        money(e.paid),
        e.method,
        e.voided
          ? "Reversed"
          : e.adj
            ? "Adjustment"
            : e.paid < e.total
              ? e.paid
                ? "Partial"
                : "Credit"
              : "Paid",
        <EntryActions entry={e} />,
      ])}
    />
  );
}
export function Editor() {
  const { d, id, save, go } = useApp(),
    c = d.customers.find((x) => x.id === id),
    s = d.settings[0];
  return (
    <section>
      <Form
        submit={(f) =>
          save(
            c ? "Customer updated" : "Customer added",
            (x) => {
              const fields = {
                name: f.name,
                mobile: f.mobile,
                address: f.address,
                cycle: cycles.find((v) => v === f.cycle)!,
                limit: paise(f.limit),
                joined: f.joined,
                notes: f.notes,
              };
              check(fields.joined <= day(), "Invalid joining date");
              if (c)
                Object.assign(
                  x.customers.find((a) => a.id === id)!,
                  fields,
                  { updated_at: now() },
                );
              else {
                const due = paise(f.due),
                  adv = paise(f.advance);
                check(!(due && adv), "Use either dues or advance");
                add(x, +f.no, f.name, due - adv, fields);
              }
            },
            () => go(c ? "Account" : "Customers", c?.id, undefined, true),
          )
        }
      >
        {!c && (
          <Field name="no" title="Serial number" value={id} type="number" />
        )}
        <Field name="name" title="Customer name" value={c?.name} />
        <Field
          name="mobile"
          title="Mobile"
          value={c?.mobile}
          type="tel"
          optional
        />
        <details className="wide">
          <summary>Balance and other details</summary>
          <div className="grid">
            <Field name="address" title="Address" value={c?.address} optional />
            <Field
              name="joined"
              title="Joining date"
              value={c?.joined || day()}
              type="date"
            />
            <label>
              When they pay
              <select name="cycle" defaultValue={c?.cycle || s.cycle}>
                {cycles.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <Field
              name="limit"
              title="Credit limit ₹ (0 disables)"
              value={(c?.limit ?? s.limit) / 100}
            />
            <Field name="notes" title="Notes" value={c?.notes} optional />
            {!c && (
              <>
                <Field name="due" title="Already owes ₹" value="0" />
                <Field name="advance" title="Paid in advance ₹" value="0" />
              </>
            )}
          </div>
        </details>
        <button className="primary wide">Save customer</button>
      </Form>
    </section>
  );
}
export function Directory() {
  const { d, r, page, go, save } = useApp(),
    dues = page === "Outstanding Dues",
    bills = page === "Monthly Bills",
    archiveOnly = page === "Archived Customers";
  const [q, Q] = usePageField("search", ""),
    [filter, F] = usePageField(
      "filter",
      dues ? "Outstanding" : archiveOnly ? "Archived" : "Assigned",
    ),
    [sort, S] = usePageField("sort", "Serial"),
    [m, M] = usePageField("month", day().slice(0, 7));
  const [a, b] = month(m || day());
  const active = new Map(
    d.customers.filter((c) => !c.archived).map((c) => [c.no, c]),
  );
  const list = d.customers
    .filter((c) => {
      const n = r.bal(c.id),
        due = r.due(c.id);
      return (
        match(c.no, c, q) &&
        (dues
          ? filter === "Advance"
            ? n < 0
            : n > 0 &&
              (filter === "Outstanding" ||
                filter === c.cycle ||
                (filter === "Archived" && c.archived) ||
                (filter === "Overdue" && !!due && due < day()))
          : filter === "Archived"
            ? c.archived
            : bills || (!c.archived && filter !== "Vacant"))
      );
    })
    .sort((a, b) =>
      sort === "Highest"
        ? r.bal(b.id) - r.bal(a.id)
        : sort === "Name"
          ? a.name.localeCompare(b.name)
          : sort === "Oldest"
            ? (r.since(a.id) || "z").localeCompare(r.since(b.id) || "z")
            : a.no - b.no,
    );
  const rows = list.map((c) => {
    const es = r.account(c.id),
      n = r.bal(c.id, bills ? b : undefined),
      due = r.due(c.id),
      t = totals(es.filter((e) => a <= e.date && e.date <= b));
    return [
      serial(c.no),
      <button className="link" onClick={() => go("Account", c.id)}>
        {c.name}
        {c.archived ? " (archived)" : ""}
      </button>,
      balance(n),
      c.cycle,
      ...(bills
        ? [
            money(t.sales),
            money(t.paid),
            n <= 0 ? "Paid" : t.paid ? "Partial" : "Outstanding",
          ]
        : dues
          ? [
              date(es.findLast((e) => e.paid)?.date || ""),
              date(es.findLast((e) => e.total)?.date || ""),
              <span className={due && due < day() ? "danger" : ""}>
                {date(due)} {due && due < day() ? "Overdue" : ""}
              </span>,
            ]
          : [c.mobile]),
      <>
        <button onClick={() => go(bills ? "Statement|" + m : "Payments", c.id)}>
          {bills ? "Preview" : "Payment"}
        </button>
      </>,
    ];
  });
  const vacant = d.serial_slots.filter((s) => !active.has(s.no));
  if (!dues && !bills && ["All", "Vacant"].includes(filter)) {
    for (const s of vacant)
      if (match(s.no, undefined, q))
        rows.push([
          serial(s.no),
          "Vacant",
          "",
          "",
          "",
          <button onClick={() => go("New customer", String(s.no))}>
            Assign
          </button>,
        ]);
    if (sort === "Serial")
      rows.sort((a, b) =>
        String(a[0]).localeCompare(String(b[0]), "en", { numeric: true }),
      );
  }
  return (
    <section>
      <div className="row">
        <input
          placeholder="Search customers"
          value={q}
          onChange={(e) => Q(e.target.value)}
        />
        {bills ? (
          <input type="month" value={m} onChange={(e) => M(e.target.value)} />
        ) : (
          !archiveOnly && (
            <Select
              options={
                dues
                  ? ["Outstanding", ...cycles, "Overdue", "Archived", "Advance"]
                  : ["All", "Assigned", "Vacant", "Archived"]
              }
              value={filter}
              set={F}
            />
          )
        )}
        <Select
          options={["Serial", "Highest", "Oldest", "Name"]}
          value={sort}
          set={S}
        />
        {page === "Customers" && (
          <>
            <button
              onClick={() => {
                const n = prompt("Number of slots to add", "10");
                if (n) save("Slots added", (x) => slots(x, +n));
              }}
            >
              Add numbers
            </button>
            <button
              className="primary"
              disabled={!vacant.length}
              onClick={() => go("New customer", String(vacant[0].no))}
            >
              New customer
            </button>
          </>
        )}
      </div>
      {archiveOnly ? (
        <div className="past-list">
          {!list.length && <p>No matching records</p>}
          {list.map((c) => (
            <article key={c.id}>
              <div className="row">
                <button className="link" onClick={() => go("Account", c.id)}>
                  {label(c)}
                </button>
                <strong>{balance(r.bal(c.id))}</strong>
              </div>
              <p>{[c.mobile, c.cycle].filter(Boolean).join(" · ")}</p>
              <div className="row">
                <button onClick={() => go("Payments", c.id)}>Payment</button>
                <DeleteLedger customer={c} />
              </div>
            </article>
          ))}
        </div>
      ) : (
        <Table
          heads={[
            "Serial",
            "Customer",
            "Balance",
            "Cycle",
            ...(bills
              ? ["Purchases", "Received", "Status"]
              : dues
                ? ["Last paid", "Last sale", "Due"]
                : ["Mobile"]),
            "Action",
          ]}
          rows={rows}
        />
      )}
    </section>
  );
}
export function match(no: number, c: Customer | undefined, q: string) {
  return (
    !q ||
    no === Number(q.replace("#", "")) ||
    (!!c &&
      (c.name.toLowerCase().includes(q.toLowerCase()) || c.mobile.includes(q)))
  );
}
export function Account() {
  const { d, r, id, page, save, go } = useApp(),
    c = d.customers.find((c) => c.id === id)!,
    shop = d.shops[0],
    profile = page === "Account",
    m = page.split("|")[1],
    range = useRange(profile ? "All" : "This month"),
    [detail, set] = useState(d.settings[0].detail);
  const [custom, setCustom] = useState(false);
  const [a, b] =
    m && !custom
      ? month(m)
      : [
          range.a === "0001-01-01"
            ? [c.joined, r.account(id)[0]?.date || day()].sort()[0]
            : range.a,
          range.b,
        ];
  const es = r.account(id),
    entries = es.filter((e) => e.date >= a && e.date <= b),
    open = totals(es.filter((e) => e.date < a)).net,
    t = totals(entries),
    end = open + t.net,
    n = r.bal(id);
  let running = open;
  const heads = [
      "Date",
      "Particulars",
      "Purchase",
      "Paid",
      "Adjustment",
      "Balance",
    ],
    rows = entries.map((e) => [
      date(e.date),
      e.description,
      money(e.total),
      money(e.paid),
      money(e.adj),
      money((running += e.amount)),
    ]);
  const summary = [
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
        ls.reduce((a, l) => a + l.quantity, 0),
      ),
      money(ls[0].rate),
      money(ls.reduce((a, l) => a + l.amount, 0)),
    ];
  });
  const text = [
    shop.name,
    shop.address,
    shop.mobile,
    label(c),
    date(a) + " – " + date(b),
    ...summary.map((x) => x.join(" · ")),
    "Opening " + balance(open),
    "Sales " + money(t.sales),
    "Received " + money(t.paid),
    "Adjustments " + money(t.adjust),
    balance(end),
  ].join("\n");
  return (
    <>
      <section>
        <h2>{shop.name}</h2>
        <p>{[shop.address, shop.mobile].filter(Boolean).join(" · ")}</p>
        <h3>{[label(c), c.mobile].filter(Boolean).join(" · ")}</h3>
        {profile && (
          <div className="tools account-actions">
            <p>{[c.address, c.notes, c.cycle].filter(Boolean).join(" · ")}</p>
            <Metrics
              data={{
                Balance: balance(n),
                Today: money(totals(es.filter((e) => e.date === day())).sales),
                "This month": money(
                  totals(es.filter((e) => e.date >= month(day())[0])).sales,
                ),
                Received: money(totals(es).paid),
                "Last payment": date(es.findLast((e) => e.paid)?.date || ""),
              }}
            />
            <div className="row">
              <button className="primary" onClick={() => go("Payments", id)}>
                Record payment
              </button>
              <button onClick={() => go("Statement", id)}>Monthly bill</button>
            </div>
            <details>
              <summary>Manage customer</summary>
              <div className="row">
                <button onClick={() => go("Edit customer", id)}>Edit</button>
                <button
                  onClick={() => {
                    const v = prompt(
                      "Adjustment ₹ (+ increases due, − reduces due)",
                    );
                    if (v) {
                      const reason = prompt("Reason");
                      if (reason)
                        save("Adjustment saved", (x) =>
                          adjust(
                            x,
                            id,
                            paise(v.replace(/^[-+]/, "")) *
                              (v.startsWith("-") ? -1 : 1),
                            day(),
                            reason,
                          ),
                        );
                    }
                  }}
                >
                  Adjustment
                </button>
                {c.archived && <DeleteLedger customer={c} />}
                {!c.archived && (
                  <button
                    className="danger"
                    onClick={() => {
                      if (
                        confirm(
                          "Archive " +
                            label(c) +
                            "? " +
                            balance(n) +
                            " will stay with this account.",
                        )
                      )
                        save(
                          "Archived",
                          (x) => archive(x, id),
                          () => go("Customers", "", undefined, true),
                        );
                    }}
                  >
                    Archive
                  </button>
                )}
              </div>
            </details>
          </div>
        )}
        {profile && <Access />}
        <details open={!profile}>
          <summary>{profile ? "View statement" : "Bill details"}</summary>
          {m && !custom ? (
            <button onClick={() => setCustom(true)}>Change period</button>
          ) : (
            range.controls
          )}
          <h3>
            Statement · {date(a)} – {date(b)}
          </h3>
          <Table
            heads={["Product", "Quantity", "Rate", "Amount"]}
            rows={summary}
          />
          <Metrics
            data={{
              Opening: balance(open),
              Purchases: money(t.sales),
              Received: money(t.paid),
              Adjustments: money(t.adjust),
              Closing: balance(end),
            }}
          />
          <div className="row tools">
            <button onClick={() => set(!detail)}>
              {detail ? "Hide" : "Show"} details
            </button>
            <button onClick={() => window.print()}>Print / Save PDF</button>
            <button
              onClick={async () => {
                const { invoice } = await import("./pdf");
                invoice(
                  shop.name,
                  shop.address + " " + shop.mobile,
                  label(c),
                  date(a) + " – " + date(b),
                  summary,
                  [
                    ["Opening", balance(open)],
                    ["Sales", money(t.sales)],
                    ["Received", money(t.paid)],
                    ["Adjustments", money(t.adjust)],
                    ["Closing", balance(end)],
                  ],
                  detail ? [heads, ...rows] : [],
                );
              }}
            >
              Download PDF
            </button>
            <button onClick={() => csv("ledger", [heads, ...rows])}>CSV</button>
            <a
              target="_blank"
              rel="noreferrer"
              href={
                "https://wa.me/" +
                (c.mobile ? "91" + c.mobile : "") +
                "?text=" +
                encodeURIComponent(text)
              }
            >
              WhatsApp
            </a>
          </div>
          {detail && <Table heads={heads} rows={rows} />}
        </details>
      </section>
      {profile && (
        <section className="tools">
          <details>
            <summary>All purchases and payments</summary>
            <Transactions entries={entries} />
          </details>
        </section>
      )}
    </>
  );
}
