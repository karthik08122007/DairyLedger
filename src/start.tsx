import { checkBalances } from "./health";
import { Connect } from "./Connect";
import { useState } from "react";
import {
  names,
  unit,
  init,
  paise,
  day,
  add,
  item,
  post,
  type Data,
} from "./model";
import { Field, Form, switchMode, demo } from "./ui";
import { credential } from "./auth";
import type { Repository } from "./db";
export function Brand() {
  return (
    <div className="brand">
      <img width="38" src="/192.png" />
      DairyLedger
    </div>
  );
}
export function Start({
  exists,
  db,
  ready,
}: {
  exists: boolean;
  db: Repository;
  ready: (d: Data) => void;
}) {
  const [cloud, show] = useState(location.search.includes("code="));
  const [step, set] = useState(1),
    [info, store] = useState<Record<string, string>>({}),
    [busy, wait] = useState(false);
  if (cloud)
    return (
      <main className="portal">
        <Connect ready={ready} />
        <button onClick={() => show(false)}>Back to local shop</button>
      </main>
    );
  return (
    <main className="welcome">
      <aside>
        <Brand />
        <div>
          <h1>Your dairy register.</h1>
        </div>
        <svg viewBox="0 0 540 285" aria-hidden="true">
          <circle cx="385" cy="119" r="86" fill="#ffcd7c" />
          <path fill="#667eef" d="M0 80Q210 64 540 244V300H0" />
          <path fill="#4561da" d="M0 265Q330 90 540 110V300H0" />
          <path fill="#152f97" d="M0 168Q253 128 540 280V300H0" />
          <g stroke="#193691" strokeWidth="5" fill="#fff">
            <path d="M116 47h62v32c0 33 29 31 29 68v98q0 14-14 14h-92q-14 0-14-14v-98c0-37 29-35 29-68Z" />
            <rect x="107" y="30" width="80" height="24" rx="7" fill="#f9b85f" />
            <path d="M87 151h120v75H87" fill="#b6d7ff" />
            <path d="M147 163q-37 50 0 51q37-1 0-51" fill="#3151cc" />
            <path d="M178 169h116l-13 94h-90Z" fill="#e2eeff" />
            <path d="M182 196q26-11 54 0t54 0l-9 67h-90Z" />
          </g>
        </svg>
      </aside>
      <section>
        <div>
          <div className="mobile">
            <Brand />
          </div>
          <small>
            {demo ? "DEMO SHOP" : exists ? "" : "STEP " + step + " OF 2"}
          </small>
          <h2>
            {exists
              ? "Welcome back"
              : step === 1
                ? "Set up your dairy"
                : "Prices and passcode"}
          </h2>
          {step === 2 && <p>Choose a passcode with 6 or more digits.</p>}
          <Form
            key={step}
            submit={async (f) => {
              if (busy) return;
              if (!exists && step === 1) {
                store(f);
                set(2);
                return;
              }
              wait(true);
              try {
                navigator.storage?.persist?.().catch(() => {});
                if (exists) {
                  await db.unlock(f.pin);
                  const data = (await db.read())!;
                  try {
                    checkBalances(data);
                  } catch {
                    alert(
                      "Balances could not be verified. Check the register against a trusted backup before entering new sales.",
                    );
                  }
                  ready(data);
                  return;
                }
                const d = init(
                  info.shop,
                  info.owner,
                  info.mobile,
                  info.address,
                  +info.count,
                  names.map((_, i) => paise(f[i])),
                );
                const o = await credential(f.pin, f.repeat, d.shops[0].id);
                if (demo)
                  ["Karthik", "Ashrith", "Ramesh", "Suresh"]
                    .slice(0, +info.count)
                    .forEach((n, i) => {
                      const c = add(d, i + 1, n, i * 12500);
                      const p = d.products[i % 3];
                      const l = item(
                        p.id,
                        d.product_price_history[i % 3].rate,
                        1000,
                      );
                      post(d, c.id, day(), [l], i ? 0 : l.amount, "Cash");
                    });
                ready(await db.save(d, "Setup", o));
              } finally {
                wait(false);
              }
            }}
          >
            {!exists && step === 1 ? (
              <>
                <div className="wide">
                  <Field
                    name="shop"
                    title="Dairy shop name"
                    value={info.shop || (demo ? "Sunrise Dairy" : "")}
                  />
                </div>
                <Field
                  name="owner"
                  title="Owner name"
                  value={info.owner || (demo ? "Demo owner" : "")}
                />
                <Field
                  name="mobile"
                  title="Mobile number"
                  type="tel"
                  value={info.mobile || (demo ? "9000000000" : "")}
                />
                <details className="wide">
                  <summary>Address and serial numbers</summary>
                  <div className="grid">
                    {" "}
                    <Field
                      name="address"
                      title="Shop address (optional)"
                      optional
                      value={info.address}
                    />
                    <Field
                      name="count"
                      title="Serial numbers"
                      type="number"
                      value={info.count || 200}
                    />
                  </div>
                </details>
              </>
            ) : (
              <>
                {!exists &&
                  names.map((n, i) => (
                    <Field
                      key={n}
                      title={n + " (₹/" + unit(i) + ")"}
                      name={String(i)}
                      value={demo ? [80, 60, 100][i] : ""}
                    />
                  ))}
                <Field title="Owner passcode" type="password" name="pin" />
                {!exists && (
                  <Field
                    title="Confirm passcode"
                    type="password"
                    name="repeat"
                  />
                )}
              </>
            )}
            <button className="primary wide" disabled={busy}>
              {exists
                ? "Unlock"
                : step === 1
                  ? "Continue"
                  : demo
                    ? "Create demo shop"
                    : "Create empty shop"}
            </button>
          </Form>
          {step === 2 && (
            <button className="link" onClick={() => set(1)}>
              Back
            </button>
          )}
          <button className="link" onClick={switchMode}>
            {demo ? "Exit demo" : "Explore demo shop"}
          </button>
          {!exists && !demo && step === 1 && (
            <button className="link" onClick={() => show(true)}>
              Open cloud shop
            </button>
          )}
          <p className="hint">
            Saved on this device only. Back up regularly. Passcodes cannot be
            recovered.
          </p>
        </div>
      </section>
    </main>
  );
}
