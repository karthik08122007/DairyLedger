import { useState, useEffect, useRef, createContext, useContext } from "react";
import {
  type Data,
  day,
  qty,
  money,
  check,
  paise,
  balance,
  date,
} from "./model";
import { api, provider, logout, Replica, type Info } from "./cloud";
import { db } from "./Settings";
import { AccountSecurity, Connect } from "./Connect";
import { Field, Form, safe, useApp, download, demo, label } from "./ui";
import { type Binding } from "./delta";
import { backupFile } from "./validate";
const replica = new Replica(db);
export function useReplica(d: Data | undefined, ready: (d: Data) => void) {
  const [binding, B] = useState<Binding>(),
    [pending, P] = useState(0),
    [error, E] = useState(""),
    [working, W] = useState(false),
    [info, F] = useState<Info>(),
    [tick, T] = useState(0);
  const lastInfo = useRef({ time: 0, tick: -1, shop: "" }),
    running = useRef(false),
    latest = useRef(d),
    fails = useRef(0);
  latest.current = d;
  function refresh() {
    T((t) => t + 1);
  }
  useEffect(() => {
    if (!d || demo) return;
    let active = true,
      timer: number,
      idle = 0;
    async function run() {
      if (!active || !latest.current) return;
      if (running.current) {
        timer = window.setTimeout(run, 500);
        return;
      }
      running.current = true;
      let delay = 7000;
      try {
        const state = await replica.state();
        B(state.binding);
        P(state.pending);
        if (!state.binding || !navigator.onLine) return;
        if (state.pending) W(true);
        const x = await replica.exchange(latest.current);
        if (x?.data) ready(x.data);
        if (x?.again) delay = 100;
        else {
          const prev = lastInfo.current;
          if (
            !state.pending ||
            prev.shop !== state.binding.shop ||
            tick !== prev.tick ||
            Date.now() - prev.time > 15000
          ) {
            F(await api("info", state.binding.shop));
            lastInfo.current = {
              shop: state.binding.shop,
              time: Date.now(),
              tick,
            };
          }
          if (!state.pending && !x?.data)
            delay = Math.min(60000, 7000 * 2 ** Math.floor(idle++ / 4));
          else idle = 0;
        }
        B((await replica.state()).binding);
        P((await replica.state()).pending);
        fails.current = 0;
        E("");
      } catch (e) {
        E(e instanceof Error ? e.message : "Sync failed");
        delay = Math.min(90000, 2000 * 2 ** fails.current++);
      } finally {
        running.current = false;
        W(false);
        if (active) timer = window.setTimeout(run, delay);
      }
    }
    timer = window.setTimeout(run, 200);
    window.addEventListener("online", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      clearTimeout(timer);
      window.removeEventListener("online", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [d, tick]);
  async function exclusive(fn: () => Promise<void>) {
    check(
      !running.current,
      "Sync is in progress. Please try again in a moment.",
    );
    running.current = true;
    try {
      await fn();
    } finally {
      running.current = false;
    }
  }
  return { binding, pending, working, error, refresh, info, ready, exclusive };
}
export const CloudContext = createContext<ReturnType<typeof useReplica>>(null!);
export function CloudNotice() {
  const { binding, info, error, pending } = useContext(CloudContext),
    { go, online, page } = useApp();
  const [low, setLow] = useState(false);
  useEffect(() => {
    const poll = () =>
      navigator.storage
        ?.estimate?.()
        .then(({ usage, quota }) =>
          setLow(!!quota && (usage ?? 0) > quota * 0.85),
        )
        .catch(() => {});
    poll();
    const t = setInterval(poll, 60000);
    return () => clearInterval(t);
  }, []);
  const last = info?.backups[0]?.created_at;
  const warning = !binding
    ? ""
    : error
      ? "Sync needs attention. Keep this device’s data."
      : pending && !online
        ? "Offline. Changes are saved here until you reconnect."
        : info?.backupFailure
          ? "Daily backup needs attention."
          : info && !last
            ? "No cloud backup yet."
            : last && Date.now() - Date.parse(last) > 36 * 3600000
              ? "Cloud backup overdue."
              : "";
  return (
    <>
      {low && (
        <p role="alert" className="danger">
          Storage nearly full. Back up your register and free space without
          clearing app data.
        </p>
      )}
      {warning && (
        <p aria-live="polite" className="danger">
          {warning}{" "}
          {page !== "Sync Centre" && (
            <button className="link" onClick={() => go("Sync Centre")}>
              Check sync
            </button>
          )}
        </p>
      )}
    </>
  );
}
export function CloudStatus() {
  const { binding, error, working, pending } = useContext(CloudContext),
    { go, online } = useApp();
  if (!binding)
    return (
      <span className={online ? "good" : "danger"}>
        {online ? "● Online" : "Offline"}
      </span>
    );
  return (
    <button
      className={error ? "danger" : "link"}
      onClick={() => go("Sync Centre")}
    >
      {error
        ? "Review"
        : working
          ? "Syncing"
          : pending
            ? pending + " waiting"
            : online
              ? "Synced"
              : "Offline"}
    </button>
  );
}
export function share(text: string, phone = "") {
  const message = prompt("Review the WhatsApp message", text);
  if (message)
    window.open(
      "https://wa.me/" +
        (phone ? "91" + phone : "") +
        "?text=" +
        encodeURIComponent(message),
      "_blank",
      "noopener,noreferrer",
    );
}
export function Access() {
  const { id, d, r } = useApp(),
    { binding, info, refresh } = useContext(CloudContext);
  const [link, L] = useState(""),
    [qr, Q] = useState("");
  if (!binding || !info) return null;
  const c = d.customers.find((x) => x.id === id)!,
    existing = info.links.find((x: Info) => x.customer_id === id);
  async function change(revoke = false) {
    try {
      const days = revoke
        ? 0
        : Number(prompt("Valid days (0 for no expiry)", "90"));
      if (
        !confirm(
          revoke
            ? "End all customer access now?"
            : "Anyone with the link can read this account. Replace any existing link?",
        )
      )
        return;
      const res = await api("link", binding!.shop, {
        customer: id,
        revoke,
        days,
      });
      const url = res.token ? location.origin + "/#customer=" + res.token : "";
      L(url);
      Q(
        url
          ? await (await import("qrcode")).toDataURL(url, { width: 300 })
          : "",
      );
      refresh();
    } catch (e) {
      safe(e);
    }
  }
  return (
    <details className="panel">
      <summary>Private customer link</summary>
      <section>
        <p>
          Anyone with this link can see this account. Share only with {c.name}.
          Save it now. Only a fingerprint is stored.
        </p>
        {existing && <p>Last opened · {date(existing.last_seen)}</p>}
        <div className="row">
          {!c.archived && (
            <button className="primary" onClick={() => change()}>
              {existing ? "Replace link" : "Create link"}
            </button>
          )}
          {(existing || link) && (
            <button onClick={() => change(true)}>Revoke</button>
          )}
        </div>
        {link && (
          <>
            <input readOnly value={link} />
            <div className="row">
              <button
                onClick={() => navigator.clipboard.writeText(link).catch(safe)}
              >
                Copy
              </button>
              <a href={link} target="_blank" rel="noreferrer">
                Preview
              </a>
              <button
                onClick={() =>
                  share("Your private dairy account " + link, c.mobile)
                }
              >
                WhatsApp
              </button>
            </div>
            <img src={qr} alt="Private QR" />
            <a href={qr} download="private-account.png">
              Download QR
            </a>
          </>
        )}
        <button
          onClick={() =>
            share(d.shops[0].name + " · " + balance(r.bal(id)), c.mobile)
          }
        >
          Share balance
        </button>
        <button
          onClick={() =>
            download(
              "customer.json",
              JSON.stringify({
                customer: c,
                ledger: r.account(id),
                bills: info.bills.filter((b: Info) => b.body.customer === id),
                issues: info.issues.filter((b: Info) => b.body.customer === id),
              }),
            )
          }
        >
          Export account
        </button>
      </section>
    </details>
  );
}
export function Summary() {
  const { info, pending } = useContext(CloudContext),
    { go } = useApp();
  return info ? (
    <details className="panel">
      <summary>Shop updates · {pending} waiting</summary>
      <section>
        <p>
          {info.links.length} private links · Last backup{" "}
          {date(info.backups[0]?.created_at || "")}
        </p>
        <button onClick={() => go("Complaints")}>
          {
            info.issues.filter(
              (i: Info) => !["Resolved", "Rejected"].includes(i.state),
            ).length
          }{" "}
          open complaints
        </button>
      </section>
    </details>
  ) : null;
}
export function CloudPage() {
  const { page, d, r, go } = useApp(),
    { binding, working, pending, refresh, info, error, ready } =
      useContext(CloudContext);
  const shop = d.shops[0].id;
  const [feedback, S] = useState("");
  async function action(type: string, params: Info = {}) {
    try {
      S("Working…");
      const result = await api(type, shop, params);
      S(type === "bill" ? result.count + " bills issued" : "Saved");
      refresh();
      return result;
    } catch (e) {
      S(
        type === "backup"
          ? "Backup failed. Earlier backups kept."
          : "Could not save",
      );
      safe(e);
    }
  }
  if (!binding) return <Connect d={d} ready={ready} />;
  if (page === "Complaints" && info) {
    const open = info.issues.filter(
      (x: Info) => !["Rejected", "Resolved"].includes(x.state),
    );
    return (
      <section>
        <p>
          {open.length} open · {info.issues.length} total
        </p>
        {info.issues.map(({ body: b, state, id, created_at }: Info) => {
          const c = d.customers.find((c) => c.id === b.customer);
          return (
            <details key={id} className="panel">
              <summary>
                {label(c)} · {b.category} · {state}
              </summary>
              <section>
                <p>
                  {b.reference} · {date(created_at)}
                </p>
                <p>
                  {b.date} · {r.all.find((e) => e.ref === b.ref)?.description}
                </p>
                <h3>{b.description}</h3>
                {b.actual !== null && (
                  <p>
                    Recorded{" "}
                    {qty(
                      d.products.findIndex((p) => p.id === b.recorded.product),
                      b.recorded.quantity,
                    )}{" "}
                    · Actual{" "}
                    {qty(
                      d.products.findIndex((p) => p.id === b.recorded.product),
                      b.actual,
                    )}
                  </p>
                )}
                <p>
                  Difference {money(b.disputed)} · {balance(r.bal(b.customer))}{" "}
                  → {balance(r.bal(b.customer) - b.disputed)}
                </p>
                {b.image && <img src={b.image} alt="Customer evidence" />}
                {b.history.map((h: Info) => (
                  <p key={h.at}>
                    {h.author} · {date(h.at)} · {h.answer}
                  </p>
                ))}
                {!["Resolved", "Rejected"].includes(state) && (
                  <div className="row">
                    {[
                      "Under review",
                      "Clarification",
                      "Rejected",
                      ...(b.line &&
                      b.actual !== null &&
                      b.category === "Incorrect quantity"
                        ? ["Approved"]
                        : []),
                      "Resolved",
                    ].map((v) => (
                      <button
                        key={v}
                        onClick={() => {
                          const answer = prompt(
                            v === "Resolved"
                              ? "Close without changing the ledger. Add a reason"
                              : "Response for the customer",
                          );
                          if (
                            answer &&
                            (v !== "Approved" ||
                              confirm(
                                "Change sale by " +
                                  money(-b.disputed) +
                                  "? All payments stay on account.",
                              ))
                          )
                            action("respond", { id, state: v, answer });
                        }}
                      >
                        {{
                          Approved: "Approve correction",
                          Rejected: "Reject",
                          Clarification: "Ask customer",
                          Resolved: "Close",
                        }[v] || v}
                      </button>
                    ))}
                  </div>
                )}
                <button
                  onClick={() =>
                    share(
                      b.reference +
                        " · " +
                        state +
                        " " +
                        (b.history.at(-1)?.answer || ""),
                      c?.mobile,
                    )
                  }
                >
                  Share response
                </button>
              </section>
            </details>
          );
        })}
        {feedback}
      </section>
    );
  }
  if (page === "Announcements" && info)
    return (
      <section>
        <Form
          submit={async (f) => {
            if (confirm(f.text + " · " + date(f.publish)))
              await action("announce", f);
          }}
        >
          <Field name="text" title="Message for all customers" />
          <Field title="Show from" type="date" name="publish" value={day()} />
          <button>Preview announcement</button>
        </Form>
        {info.announcements.map(({ body }: Info, i: number) => (
          <article key={i}>
            {date(body.publish)} · {body.text}{" "}
            <button onClick={() => share(body.text)}>Share</button>
          </article>
        ))}
        {feedback}
      </section>
    );
  return (
    <>
      <section>
        <h3>
          {working
            ? "Syncing…"
            : error || pending
              ? pending + " waiting"
              : "Connected"}
        </h3>
        <p>{error}</p>
        <p>Last sync · {new Date(binding.last).toLocaleString("en-IN")}</p>
        <div className="row">
          <button className="primary" onClick={refresh}>
            Sync now
          </button>
          <button onClick={() => go("Complaints")}>Complaints</button>
          <button onClick={() => go("Announcements")}>Announcements</button>
        </div>
        {error && (
          <>
            <Connect ready={ready} />
            <button
              onClick={async () => {
                try {
                  const a = await api("list");
                  check(
                    a.actor === binding.actor,
                    "Sign in with the linked account",
                  );
                  const current = await replica.state();
                  download("review.json", backupFile(d, false));
                  download(
                    "pending.json",
                    JSON.stringify(await db.table("pending").toArray()),
                  );
                  if (
                    confirm(
                      "Keep a local review copy and replace the live device records with cloud data? " +
                        current.pending +
                        " unsent changes will require manual re-entry.",
                    )
                  ) {
                    await replica.download(
                      shop,
                      binding.actor,
                      undefined,
                      true,
                    );
                    location.reload();
                  }
                } catch (e) {
                  safe(e);
                }
              }}
            >
              Review and reload cloud copy
            </button>
          </>
        )}
        <AccountSecurity />
        <button onClick={() => logout().catch(safe)}>Sign out of cloud</button>
        <p>Offline billing and the local passcode remain available.</p>
        {feedback}
      </section>
      {info && (
        <>
          <details className="panel">
            <summary>Devices</summary>
            <section>
              {info.devices.map((x: Info) => (
                <article key={x.session}>
                  {x.name} · {date(x.last_seen)}{" "}
                  {x.current ? (
                    "This device"
                  ) : x.revoked ? (
                    "Revoked"
                  ) : (
                    <button
                      onClick={() =>
                        confirm("Revoke cloud access?") &&
                        action("revoke", { session: x.session })
                      }
                    >
                      Revoke
                    </button>
                  )}
                </article>
              ))}
            </section>
          </details>
          <details className="panel">
            <summary>Cloud backups</summary>
            <section>
              <button onClick={() => action("backup")}>Create backup</button>
              {info.backups.map((x: Info) => (
                <article key={x.id}>
                  {new Date(x.created_at).toLocaleString()} ·{" "}
                  {x.summary.customers} customers · {x.summary.sales} sales ·{" "}
                  {x.summary.payments} payments{" "}
                  {x.version === "2" ? "· Verified when saved" : ""}
                  <Form
                    submit={async (f) => {
                      check(!pending && !error, "Sync changes first");
                      await db.unlock(f.pin);
                      if (
                        confirm(
                          "Replace cloud records? Other devices will need to reload. All private links will be revoked. A recovery copy is kept.",
                        )
                      ) {
                        const ok = await action("restore", { id: x.id });
                        if (ok) {
                          await replica.download(
                            shop,
                            binding.actor,
                            undefined,
                            true,
                          );
                          location.reload();
                        }
                      }
                    }}
                  >
                    <Field
                      name="pin"
                      title="Confirm passcode"
                      type="password"
                    />
                    <button>Restore</button>
                  </Form>
                </article>
              ))}
            </section>
          </details>
          <details className="panel">
            <summary>Bills and reminders</summary>
            <section>
              <Form
                submit={async (f) => {
                  await action("preferences", {
                    prefs: {
                      grace: +f.grace,
                      every: +f.every,
                      min: paise(f.min),
                      cutoff: +f.cutoff,
                      hour: +f.hour,
                      retention: +f.retention,
                      allMonthly: !!f.all,
                      disabled: d.customers
                        .filter((c) => f[c.id])
                        .map((c) => c.id),
                    },
                  });
                }}
              >
                {Object.entries({
                  grace: ["Days after due date", 2],
                  every: ["Repeat every (days)", 7],
                  cutoff: ["Extra bill day (1–28, 0 off)", 0],
                  hour: ["Reminder hour (IST)", 10],
                  retention: ["Backup days", 30],
                }).map(([k, [title, v]]) => (
                  <Field
                    key={k}
                    title={String(title)}
                    type="number"
                    name={k}
                    value={info.prefs?.[k] ?? v}
                  />
                ))}
                <Field
                  title="Minimum due ₹"
                  name="min"
                  value={(info.prefs?.min ?? 100) / 100}
                />
                <label>
                  <input
                    type="checkbox"
                    name="all"
                    defaultChecked={info.prefs?.allMonthly}
                  />
                  Monthly bill for everyone
                </label>
                <details>
                  <summary>Skip reminders for</summary>
                  {d.customers.map((c) => (
                    <label key={c.id}>
                      <input
                        type="checkbox"
                        name={c.id}
                        defaultChecked={info.prefs?.disabled.includes(c.id)}
                      />
                      {label(c)}
                    </label>
                  ))}
                </details>
                <button>Save</button>
              </Form>
              <button onClick={() => action("bill")}>
                Issue completed periods
              </button>
              <p>{feedback}</p>
              {info.bills.map((b: Info) => (
                <article key={b.id}>
                  {b.body.name} · {b.body.a} – {b.body.b} · v{b.version} ·{" "}
                  {balance(b.body.end)}
                </article>
              ))}
            </section>
          </details>
          <details className="panel">
            <summary>Cloud notifications</summary>
            <section>
              <button
                onClick={async () => {
                  try {
                    const { config } = await provider();
                    check(config.push, "Push not configured");
                    const reg = await navigator.serviceWorker.ready,
                      existing = await reg.pushManager.getSubscription();
                    if (existing) {
                      await api("subscribe", shop);
                      await existing.unsubscribe();
                      alert("Push off");
                      return;
                    }
                    check(
                      (await Notification.requestPermission()) === "granted",
                      "Permission needed",
                    );
                    const sub = await reg.pushManager.subscribe({
                      userVisibleOnly: true,
                      applicationServerKey: config.push,
                    });
                    await api("subscribe", shop, { sub });
                    alert("Subscribed");
                  } catch (e) {
                    safe(e);
                  }
                }}
              >
                Turn push on or off
              </button>
              {info.messages.map((x: Info) => (
                <article key={x.id}>{x.body.text}</article>
              ))}
            </section>
          </details>
        </>
      )}
    </>
  );
}
