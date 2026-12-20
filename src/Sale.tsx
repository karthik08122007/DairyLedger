import { useRef, useState } from "react";
import {
  Milk,
  GlassWater as Bottle,
  Soup as BowlFood,
  Trash2,
} from "lucide-react";
import { useApp, Tabs, Select, label, safe } from "./ui";
import {
  type Line,
  day,
  price,
  item,
  paise,
  sum,
  money,
  unit,
  small,
  qty,
  balance,
  methods,
  statuses,
  post,
  check,
} from "./model";
export function Sale() {
  const { d, r, edit, id, go, save, page } = useApp(),
    s = d.settings[0],
    payment = page === "Payments",
    input = useRef<HTMLInputElement>(null);
  const [extra, showExtra] = useState(false);
  const [no, N] = useState(
      String(d.customers.find((x) => x.id === id)?.no || ""),
    ),
    [walk, W] = useState(edit?.customer === null),
    [chosen, D] = useState(edit?.date || ""),
    date = chosen || day(),
    [i, I] = useState(0),
    [mode, M] = useState("Quantity"),
    [cart, C] = useState<Line[]>(edit?.lines || []),
    [status, S] = useState(
      edit
        ? edit.paid === edit.total
          ? "Paid"
          : edit.paid
            ? "Partial"
            : "Credit"
        : s.status,
    ),
    [method, H] = useState(edit?.method || s.method),
    [amount, A] = useState(edit ? String(edit.paid / 100) : ""),
    [reason, R] = useState(""),
    [custom, U] = useState("");
  const c = walk
      ? undefined
      : d.customers.find((x) =>
          id ? x.id === id : !x.archived && x.no === Number(no),
        ),
    cid = c?.id || null,
    prev = r.account(cid).findLast((e) => e.total),
    before = r.bal(cid) - (edit?.amount || 0);
  const selected = useRef<string | null | undefined>(undefined);
  if (selected.current === undefined && cid) selected.current = cid;
  const p = d.products[i],
    rate = price(d, p.id, date || day()),
    rupees = mode === "Rupees",
    total = sum(cart, (l) => l.amount);
  const paid =
    payment || (!walk && status === "Partial")
      ? /^\d{1,8}(\.\d{1,2})?$/.test(amount)
        ? paise(amount)
        : 0
      : walk || status === "Paid"
        ? total
        : 0;
  const presets = s.presets[rupees ? 2 : i === 2 ? 1 : 0];
  function append(v: number) {
    try {
      C([...cart, item(p.id, rate, v, rupees)]);
      U("");
    } catch (e) {
      safe(e);
    }
  }
  function change(j: number, v: number) {
    try {
      const l = cart[j];
      C(
        cart.map((x, k) =>
          j === k ? item(l.product, l.rate, v, l.byMoney) : x,
        ),
      );
    } catch (e) {
      safe(e);
    }
  }
  function submit() {
    try {
      check(
        walk || selected.current === cid,
        "Customer changed. Enter the serial number again.",
      );
      check(date && date <= day() && (walk || c), "Check customer and date");
      check(
        payment
          ? paid > 0
          : total > 0 &&
              (walk || status !== "Partial" || (paid > 0 && paid < total)),
        "Check bill and payment amount",
      );
      if (edit) check(reason.trim(), "Enter a correction reason");
      if (
        !payment &&
        c?.limit &&
        before + total - paid > c.limit &&
        !confirm("Credit limit exceeded. Continue?")
      )
        return;
      if (
        cart.some((l) => l.rate !== price(d, l.product, date)) &&
        !confirm("Rate changed. Override with displayed rates?")
      )
        return;
      if (
        !edit &&
        r
          .account(cid)
          .some(
            (e) =>
              Date.now() - Date.parse(e.created_at) < 60000 &&
              e.date === date &&
              e.total === total &&
              e.paid === paid &&
              e.lines.length === cart.length &&
              cart.every(
                (l, k) =>
                  l.product === e.lines[k].product &&
                  l.quantity === e.lines[k].quantity,
              ),
          ) &&
        !confirm("Similar transaction in the last minute. Save again?")
      )
        return;
      save(
        payment ? "Receipt saved" : "Sale saved",
        (x) =>
          post(
            x,
            cid,
            date,
            cart,
            paid,
            method,
            edit?.ref,
            reason +
              (cart.some((l) => l.rate !== price(d, l.product, date))
                ? " Confirmed rate override"
                : ""),
          ),
        () => {
          if (edit || id) {
            go(
              edit ? "Digital Register" : "Account",
              edit ? "" : id,
              undefined,
              true,
            );
            return;
          }
          C([]);
          W(false);
          selected.current = undefined;
          N("");
          A("");
          D("");
          S(s.status);
          H(s.method);
          I(0);
          M("Quantity");
          U("");
          showExtra(false);
          window.scrollTo(0, 0);
          setTimeout(() => input.current?.focus(), 20);
        },
      );
    } catch (e) {
      safe(e);
    }
  }
  return (
    <div
      className={payment ? "" : "checkout"}
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.ctrlKey) {
          e.preventDefault();
          submit();
        } else if (
          e.altKey &&
          Number(e.key) > 0 &&
          +e.key <= presets.length &&
          !payment
        ) {
          e.preventDefault();
          append(presets[+e.key - 1] * (rupees ? 100 : 1));
        }
      }}
    >
      <div>
        <section>
          <div className="row">
            {!payment && !id && !edit && (
              <Tabs
                options={["Regular", "Walk-in"]}
                value={walk ? "Walk-in" : "Regular"}
                set={(v) => {
                  selected.current = undefined;
                  W(v === "Walk-in");
                }}
              />
            )}
            <details className="when">
              <summary>{date === day() ? "Today" : date}</summary>
              <input
                aria-label="Transaction date"
                type="date"
                value={date}
                max={day()}
                onChange={(e) => {
                  if (
                    e.target.value &&
                    (!cart.length || confirm("Change date and clear items?"))
                  ) {
                    C([]);
                    D(e.target.value);
                  }
                }}
              />
            </details>
          </div>
          {!walk && !id && !edit && (
            <input
              autoFocus={innerWidth > 800}
              ref={input}
              placeholder="Enter serial number"
              inputMode="numeric"
              value={no}
              onChange={(e) => {
                selected.current = undefined;
                N(e.target.value.replace(/\D/g, ""));
              }}
            />
          )}
          {c ? (
            <>
              <h3>
                {label(c)} · {balance(before)}
              </h3>
              <details>
                <summary>Customer details</summary>
                <p>
                  Pays {c.cycle.toLowerCase()}{" "}
                  {prev && " · Last purchase — " + prev.description}
                </p>
              </details>
            </>
          ) : !walk && no ? (
            <button onClick={() => go("New customer", no)}>
              Add customer #{no}
            </button>
          ) : null}
          {!walk && !no && !id && !edit && (
            <button className="link" onClick={() => go("Customers")}>
              Find or add a customer
            </button>
          )}
        </section>
        {!payment && (walk || c || cart.length > 0) && (
          <section>
            <div className="row">
              <h3>What did they buy?</h3>
              {prev && (c || walk) && (
                <button
                  onClick={() =>
                    C([
                      ...cart,
                      ...prev.lines.map((l) =>
                        item(
                          l.product,
                          price(d, l.product, date),
                          l.input,
                          l.byMoney,
                        ),
                      ),
                    ])
                  }
                >
                  Repeat last
                </button>
              )}
            </div>
            <div className="products">
              {d.products.map((x, k) => {
                const Icon = [Milk, Bottle, BowlFood][k];
                return (
                  <button
                    key={k}
                    className={i === k ? "selected" : ""}
                    onClick={() => I(k)}
                  >
                    <Icon size={28} />
                    {x.name}
                    <span>
                      {money(price(d, x.id, date))}/{unit(k)}
                    </span>
                  </button>
                );
              })}
            </div>
            <Tabs
              options={["Quantity", "Rupees"]}
              value={mode}
              set={(v) => {
                M(v);
                U("");
              }}
            />
            <div className="presets">
              {presets.map((v, k) => (
                <button key={k} onClick={() => append(rupees ? v * 100 : v)}>
                  {rupees ? "₹" + v : qty(i, v)}
                </button>
              ))}
              <button className="link" onClick={() => showExtra(!extra)}>
                {extra ? "Close" : "Other"}
              </button>
            </div>
            <form
              hidden={!extra}
              className="row"
              onSubmit={(e) => {
                e.preventDefault();
                try {
                  append(rupees ? paise(custom) : +custom);
                } catch (e) {
                  safe(e);
                }
              }}
            >
              <input
                className="grow"
                inputMode="decimal"
                placeholder={"Custom " + (rupees ? "₹" : small(i))}
                value={custom}
                onChange={(e) => U(e.target.value)}
              />
              <button>Add item</button>
            </form>
          </section>
        )}
      </div>
      {(payment ? !!c : !!cart.length) && (
        <section className="bill">
          {!payment && (
            <>
              <div className="row">
                <h3>Current bill</h3>
                <button
                  disabled={!cart.length}
                  onClick={() => {
                    if (confirm("Clear current bill?")) C([]);
                  }}
                >
                  Clear
                </button>
              </div>

              {cart.map((l, j) => {
                const k = d.products.findIndex((x) => x.id === l.product);
                return (
                  <article key={j}>
                    <details>
                      <summary className="line">
                        <span>
                          {d.products[k].name} · {qty(k, l.quantity)}
                        </span>{" "}
                        <b>{money(l.amount)}</b>
                      </summary>
                      <div className="row">
                        <span>Price</span>
                        <button
                          title="Override unit rate"
                          onClick={() => {
                            const v = prompt(
                              "Override rate per " +
                                unit(k) +
                                " (₹). Confirmation required on save.",
                              String(l.rate / 100),
                            );
                            if (v)
                              try {
                                const update = item(
                                  l.product,
                                  paise(v),
                                  l.input,
                                  l.byMoney,
                                );
                                C(cart.map((x, n) => (n === j ? update : x)));
                              } catch (e) {
                                safe(e);
                              }
                          }}
                        >
                          {money(l.rate)}/{unit(k)}
                        </button>
                      </div>
                      <div className="row">
                        <button
                          onClick={() =>
                            change(
                              j,
                              Math.max(1, l.input - (l.byMoney ? 100 : 250)),
                            )
                          }
                        >
                          −
                        </button>
                        <button
                          onClick={() => {
                            const t = prompt(
                              l.byMoney ? "Amount (₹)" : small(k),
                              String(l.byMoney ? l.amount / 100 : l.quantity),
                            );
                            if (t)
                              try {
                                change(j, l.byMoney ? paise(t) : +t);
                              } catch (e) {
                                safe(e);
                              }
                          }}
                        >
                          Edit
                        </button>
                        <button
                          onClick={() =>
                            change(j, l.input + (l.byMoney ? 100 : 250))
                          }
                        >
                          +
                        </button>
                        <button
                          aria-label="Remove"
                          onClick={() => C(cart.filter((_, k) => k !== j))}
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    </details>
                  </article>
                );
              })}
              <div className="row total">
                <span>Total</span>
                <b>{money(total)}</b>
              </div>
              {!walk && <Tabs options={statuses} value={status} set={S} />}
            </>
          )}
          {(payment || (status === "Partial" && !walk)) && (
            <label>
              Received (₹)
              <input
                inputMode="decimal"
                value={amount}
                onChange={(e) => A(e.target.value)}
              />
            </label>
          )}
          {(payment || walk || status !== "Credit") && (
            <Select
              title="Payment method"
              options={methods}
              value={method}
              set={H}
            />
          )}
          {c && (
            <p>
              New balance · <b>{balance(before + total - paid)}</b>
            </p>
          )}
          {edit && (
            <input
              placeholder="Correction reason"
              value={reason}
              onChange={(e) => R(e.target.value)}
            />
          )}
          <div className="pay">
            <button
              className="primary"
              disabled={(!walk && !c) || !(payment ? paid : total)}
              onClick={submit}
            >
              {edit
                ? "Save correction"
                : payment
                  ? "Record payment"
                  : "Save sale"}{" "}
              · {money(payment ? paid : total)}
              {!payment && !walk && status === "Credit" && " on credit"}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
