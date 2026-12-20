import { useState, useEffect, useRef } from "react";
import { Back } from "./navigation";
import { call, type Info } from "./cloud";
import {
  balance,
  day,
  date,
  serial,
  money,
  small,
  item,
  names,
  check,
} from "./model";
import { Tabs, Select, Metrics, safe, Field, Form } from "./ui";
const token = location.hash.slice("#customer=".length);
export function Portal() {
  const closed = useRef(false);
  const [session, S] = useState(""),
    [data, D] = useState<Info>(),
    [error, E] = useState(""),
    [tab, T] = useState("Overview"),
    [filter, F] = useState("All products"),
    [month, M] = useState(day().slice(0, 7)),
    [dt, A] = useState(""),
    [issue, I] = useState<Info>(),
    [category, C] = useState("Incorrect quantity"),
    [actual, Q] = useState(""),
    [image, P] = useState("");
  async function load(body: Info = { action: "view" }, key = session) {
    try {
      const value = await call(body, key);
      if (closed.current) return;
      D(value);
      E("");
      if (body.action === "complain") I(undefined);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Connection failed";
      E(msg);
      if (msg.includes("revoked") || msg.includes("closed")) {
        closed.current = true;
        D(undefined);
        S("");
      }
    }
  }
  useEffect(() => {
    history.replaceState(null, "", "/#customer");
    call({ action: "exchange" }, token)
      .then((x) => {
        S(x.session);
        load({ action: "view" }, x.session);
      })
      .catch(() =>
        E(
          "This link is unavailable. Check your connection or ask the shop for a new link.",
        ),
      );
    const clear = () => {
      closed.current = true;
      D(undefined);
      S("");
    };
    window.addEventListener("pagehide", clear);
    return () => window.removeEventListener("pagehide", clear);
  }, []);
  useEffect(() => {
    if (session) {
      const t = setInterval(() => {
        if (!issue) load();
      }, 30000);
      return () => clearInterval(t);
    }
  }, [session, issue]);
  if (!data)
    return (
      <main className="portal">
        <section>{error || "Opening private account…"}</section>
      </main>
    );
  const entries: Info[] = data.entries,
    active = entries.filter((e) => !e.voided),
    period = active.filter((e) => e.date.startsWith(day().slice(0, 7)));
  const sum = (es: Info[], key: string) => es.reduce((a, e) => a + e[key], 0);
  function complain(e: Info, l?: Info) {
    I({ ref: e.ref, l });
    C(l ? "Incorrect quantity" : "Payment not recorded");
    P("");
    Q("");
  }
  async function pdf(b: Info) {
    const { invoice } = await import("./pdf"),
      v = b.body;
    invoice(
      v.shop,
      v.contact,
      v.name,
      v.a + " – " + v.b + " #" + b.id.slice(0, 8) + " v" + b.version,
      v.lines,
      [
        ["Opening", balance(v.open)],
        ["Purchases", money(v.sales)],
        ["Paid", money(v.paid)],
        ["Adjustments", money(v.adjust)],
        ["Closing", balance(v.end)],
      ],
      [],
    );
  }
  return (
    <main className="portal">
      <div className="row">
        {(issue || tab !== "Overview") && (
          <Back
            onClick={() => {
              if (issue) I(undefined);
              else {
                T("Overview");
                load();
              }
              window.scrollTo(0, 0);
            }}
          />
        )}
        <h2>{data.shop}</h2>
        <button
          onClick={() => {
            D(undefined);
            S("");
            closed.current = true;
            E("Account closed");
          }}
        >
          Close
        </button>
      </div>
      <p>
        {serial(data.no)} · {data.name}
      </p>
      <Tabs
        options={["Overview", "Purchases", "Bills", "Payments", "Complaints"]}
        value={tab}
        set={(t) => {
          T(t);
          I(undefined);
          load();
        }}
      />
      {error && <p role="alert">{error}</p>}
      {issue ? (
        <section>
          <h3>Report a problem</h3>
          <p>
            {issue.l?.name} {issue.l?.text}
          </p>
          <Select
            value={category}
            set={C}
            options={[
              ...(issue.l
                ? [
                    "Incorrect quantity",
                    "Incorrect product",
                    "Purchase not made",
                    "Duplicate purchase",
                    "Incorrect price",
                  ]
                : []),
              "Payment not recorded",
              "Incorrect payment amount",
              "Incorrect outstanding balance",
              "Other issue",
            ]}
          />
          {category === "Incorrect quantity" && (
            <>
              <label>
                Actual quantity ({small(issue.l.i)})
                <input
                  inputMode="numeric"
                  value={actual}
                  onChange={(e) =>
                    Q(e.target.value.replace(/\D/g, "").slice(0, 7))
                  }
                />
              </label>
              {actual && (
                <p>
                  Possible reduction{" "}
                  {money(
                    issue.l.amount -
                      Math.round((+actual * issue.l.rate) / 1000),
                  )}
                </p>
              )}
            </>
          )}
          <Form
            submit={async (f) => {
              if (category === "Incorrect quantity") {
                check(actual, "Enter actual quantity");
                if (+actual) item(crypto.randomUUID(), issue.l.rate, +actual);
              }
              await load({
                action: "complain",
                ref: issue.ref,
                line: issue.l?.id,
                category,
                actual: category === "Incorrect quantity" ? +actual : undefined,
                description: f.description,
                image: image || undefined,
              });
              T("Complaints");
            }}
          >
            <Field name="description" title="What happened?" />
            <label>
              Optional photo · up to 290 KB
              <input
                type="file"
                accept="image/jpeg,image/png"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  P("");
                  if (!file) return;
                  if (file.size > 290000)
                    return alert("Choose a smaller image");
                  const reader = new FileReader();
                  reader.onload = () => P(String(reader.result));
                  reader.readAsDataURL(file);
                }}
              />
            </label>
            <button className="primary">Submit issue</button>
            <button type="button" onClick={() => I(undefined)}>
              Cancel
            </button>
          </Form>
        </section>
      ) : tab === "Overview" ? (
        <section>
          <h2>{balance(data.balance)}</h2>
          <Metrics
            data={{
              Today: money(
                sum(
                  active.filter((e) => e.date === day()),
                  "total",
                ),
              ),
              "This month": money(sum(period, "total")),
              "Paid this month": money(sum(period, "paid")),
              "Open issues": data.issues.filter(
                (i: Info) => !["Resolved", "Rejected"].includes(i.state),
              ).length,
            }}
          />
          {data.bills.length > 0 && (
            <button onClick={() => pdf(data.bills[0]).catch(safe)}>
              Download latest bill
            </button>
          )}
          <a href={"tel:" + data.phone}>Call shop</a>
          {data.announcements.map((a: Info, i: number) => (
            <article key={i}>{a.body.text}</article>
          ))}
          {data.messages
            .filter((m: Info) => !m.body.read)
            .map((m: Info) => (
              <article key={m.id}>
                {m.body.text}{" "}
                <button onClick={() => load({ action: "read", id: m.id })}>
                  Read
                </button>
              </article>
            ))}
        </section>
      ) : tab === "Bills" ? (
        <section>
          {!data.bills.length && <p>No issued bills yet</p>}
          {data.bills.map((b: Info) => (
            <article key={b.id}>
              <h3>
                {b.body.a} – {b.body.b}
              </h3>
              <p>
                #{b.id.slice(0, 8)} · Version {b.version} · {date(b.created_at)}
              </p>
              <p>
                {balance(b.body.end)}{" "}
                {b.body.disputed.length ? " · Under review" : ""}
              </p>
              <button onClick={() => pdf(b).catch(safe)}>Download PDF</button>
            </article>
          ))}
        </section>
      ) : tab === "Complaints" ? (
        <section>
          {!data.issues.length && <p>Open Purchases to report an issue.</p>}
          {data.issues.map(({ id, state, body: b }: Info) => (
            <article key={id}>
              <h3>
                {b.reference} · {state}
              </h3>
              <p>
                {b.category} · {b.description}
              </p>
              {b.history.map((h: Info) => (
                <p key={h.at}>
                  {h.author} · {date(h.at)} · {h.answer}
                </p>
              ))}
              {!["Rejected", "Resolved"].includes(state) && (
                <button
                  onClick={() => {
                    const answer = prompt("Your reply");
                    if (answer) load({ action: "reply", answer, id });
                  }}
                >
                  Reply
                </button>
              )}
            </article>
          ))}
        </section>
      ) : (
        <section>
          <div className="row">
            <input
              aria-label="Month"
              type="month"
              value={month}
              onChange={(e) => {
                M(e.target.value);
                A("");
              }}
            />
            <input
              aria-label="Day"
              type="date"
              value={dt}
              onChange={(e) => A(e.target.value)}
            />
            {tab === "Purchases" && (
              <Select
                options={["All products", ...names]}
                value={filter}
                set={F}
              />
            )}
          </div>
          <p>
            Period total ·{" "}
            {money(
              sum(
                active.filter((e) => e.date.startsWith(dt || month)),
                tab === "Payments" ? "paid" : "total",
              ),
            )}
          </p>
          {entries
            .filter(
              (e) =>
                e.date.startsWith(dt || month) &&
                (tab === "Payments" ? e.paid : e.total),
            )
            .reverse()
            .map((e) => {
              const lines = e.lines.filter(
                (l: Info) => filter === "All products" || filter === l.name,
              );
              if (!lines.length && tab === "Purchases") return null;
              return (
                <article key={e.ref}>
                  <h3>
                    {date(e.date)} ·{" "}
                    {new Date(e.at).toLocaleTimeString("en-IN", {
                      timeZone: "Asia/Kolkata",
                    })}
                  </h3>
                  {e.voided
                    ? "Corrected or cancelled"
                    : e.paid < e.total
                      ? e.paid
                        ? "Part paid"
                        : "Pay later"
                      : "Paid"}
                  {tab === "Payments" ? (
                    <p>
                      {money(e.paid)} · {e.method}
                    </p>
                  ) : (
                    lines.map((l: Info) => (
                      <div key={l.id}>
                        <p>
                          {l.name} · {l.text} · {money(l.amount)}
                        </p>
                        {!e.voided && (
                          <button onClick={() => complain(e, l)}>
                            Report an issue
                          </button>
                        )}
                      </div>
                    ))
                  )}
                  {!e.voided && tab === "Payments" && (
                    <button onClick={() => complain(e)}>Report an issue</button>
                  )}
                </article>
              );
            })}
        </section>
      )}
      <p className="hint">
        Keep your link private. Close this account on shared devices. Contact
        the shop to change or revoke access.
      </p>
    </main>
  );
}
