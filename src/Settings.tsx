import { useEffect, useState } from "react";
import Papa from "papaparse";
import {
  useApp,
  safe,
  demo,
  switchMode,
  Form,
  Field,
  download,
  csv,
  Table,
  label,
} from "./ui";
import {
  row,
  price,
  day,
  money,
  date,
  unit,
  slots,
  add,
  paise,
  check,
  methods,
  cycles,
  statuses,
  type Data,
} from "./model";
import { credential } from "./auth";
import { backupFile, unpack, Repository } from "./db";
import { registerSW } from "virtual:pwa-register";
export const db = new Repository(demo ? "DairyLedger-demo" : "DairyLedger");
let promptEvent: (Event & { prompt?: () => Promise<void> }) | undefined;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  promptEvent = e;
});
export let waiting = false;
export const updateApp = registerSW({
  onNeedRefresh() {
    waiting = true;
    window.dispatchEvent(new Event("upgrade"));
  },
  onRegisteredSW(_, reg) {
    setInterval(() => reg?.update(), 3600000);
  },
});
export function Install() {
  return (
    <button
      onClick={() => {
        if (promptEvent?.prompt) {
          promptEvent.prompt();
          promptEvent = undefined;
        } else
          alert(
            "On iPhone use Safari → Share → Add to Home Screen. On Android or desktop open the Chrome or Edge menu and choose Install app or Add to Home screen if available. Use HTTPS or localhost.",
          );
      }}
    >
      Install app
    </button>
  );
}
export function Pricing() {
  const { d, save } = useApp();
  return (
    <>
      <section>
        {d.products.map((p, i) => (
          <article key={p.id}>
            <h3>
              {p.name} · {money(price(d, p.id, day()))}/{unit(i)}
            </h3>
            <Form
              submit={(f) =>
                save("Rate scheduled", (x) => {
                  check(f.date >= day(), "Choose today or later");
                  x.product_price_history.push({
                    ...row(x),
                    date: f.date,
                    rate: paise(f.rate),
                    product: p.id,
                  });
                })
              }
            >
              <Field title="New rate ₹" name="rate" />
              <Field
                title="Effective from"
                type="date"
                name="date"
                value={day()}
              />
              <button>Save rate</button>
            </Form>
          </article>
        ))}
      </section>
      <section>
        <h3>Price history</h3>
        <Table
          heads={["Product", "From", "Rate", "Recorded"]}
          rows={d.product_price_history
            .slice()
            .reverse()
            .map((p) => [
              d.products.find((x) => x.id === p.product)?.name,
              p.date === "0001-01-01" ? "Initial" : date(p.date),
              money(p.rate),
              date(p.created_at),
            ])}
        />
      </section>
    </>
  );
}
function StorageStatus() {
  const [protectedData, set] = useState<boolean>();
  useEffect(() => {
    navigator.storage
      ?.persisted?.()
      .then(set)
      .catch(() => {});
  }, []);
  return (
    <div>
      {protectedData
        ? "Device storage protected. Keep a separate backup."
        : "This browser may remove local data. Keep a separate backup."}{" "}
      {protectedData === false && navigator.storage?.persist && (
        <button
          type="button"
          onClick={async () => {
            try {
              const ok = await navigator.storage.persist();
              set(ok);
              if (!ok)
                alert(
                  "Storage protection was not granted. Keep a separate backup.",
                );
            } catch (e) {
              safe(e);
            }
          }}
        >
          Protect storage
        </button>
      )}
    </div>
  );
}
export function Settings() {
  const { d, save, go, r, lock, online, update } = useApp(),
    s = d.settings[0],
    shop = d.shops[0];
  function exportData() {
    download("DairyLedger-" + day() + ".json", backupFile(d, demo));
    return save("Backup exported", (x) => {
      x.backup_metadata.push(row(x));
    });
  }
  async function restore(file: File) {
    try {
      const b = JSON.parse(await file.text());
      check(b.demo === demo, "Demo and real backups must remain separate");
      const x: Data = unpack(b);
      if (confirm("Download existing records before restore?"))
        await exportData();
      if (
        confirm(
          "Replace all current records with " +
            x.shops[0].name +
            " from " +
            date(b.created) +
            "? " +
            x.customers.length +
            " customers, " +
            x.sales.length +
            " sales, " +
            x.payments.length +
            " payments. Current passcode stays.",
        )
      )
        await save(
          "Restored",
          () => {},
          () => go("Quick Sale"),
          undefined,
          x,
        );
    } catch (e) {
      safe(e);
    }
  }
  const template = ["serial", "name", "mobile", "due", "advance"];
  async function importFile(file: File) {
    try {
      const result = Papa.parse<Record<string, string>>(await file.text(), {
        header: true,
        skipEmptyLines: "greedy",
      });
      check(
        !result.errors.length &&
          result.meta.fields?.join() === template.join() &&
          result.data.length,
        "Use the CSV template",
      );
      await save("Imported", (x) => {
        for (const f of result.data) {
          const due = paise(f.due || "0"),
            advance = paise(f.advance || "0");
          check(
            !(due && advance) &&
              (!f.mobile ||
                !x.customers.some((c) => !c.archived && c.mobile === f.mobile)),
            "Duplicate mobile or conflicting balances",
          );
          add(x, +f.serial, f.name, due - advance, { mobile: f.mobile || "" });
        }
      });
    } catch (e) {
      safe(e);
    }
  }
  return (
    <>
      <details className="panel">
        <summary>Shop details</summary>
        <section>
          <Form
            submit={(f) =>
              save("Shop updated", (x) => {
                Object.assign(x.shops[0], f);
              })
            }
          >
            <Field name="name" title="Shop name" value={shop.name} />
            <Field name="owner" title="Owner" value={shop.owner} />
            <Field
              type="tel"
              name="mobile"
              title="Mobile"
              value={shop.mobile}
            />
            <Field
              optional
              name="address"
              title="Address"
              value={shop.address}
            />
            <button>Save shop</button>
          </Form>
          <p>
            {shop.initial} initial slots · {d.serial_slots.length} now
          </p>
          <button
            onClick={() => {
              const n = prompt("How many more serial numbers?");
              if (n) save("Slots added", (x) => slots(x, +n));
            }}
          >
            Add slots
          </button>
        </section>
      </details>
      <details className="panel">
        <summary>Sale settings</summary>
        <section>
          <div className="row">
            <button onClick={() => go("Product Pricing")}>
              Product pricing
            </button>
          </div>
          <Form
            submit={(f) =>
              save("Preferences saved", (x) => {
                Object.assign(x.settings[0], {
                  minutes: +f.minutes,
                  limit: paise(f.limit),
                  cycle: f.cycle,
                  status: f.status,
                  method: f.method,
                  presets: s.presets.map((_, i) => f[i].split(",").map(Number)),
                  detail: !!f.detail,
                  remind: !!f.remind,
                });
              })
            }
          >
            {Object.entries({
              cycle: cycles,
              method: methods,
              status: statuses,
            }).map(([k, v]) => (
              <label key={k}>
                Default {k}
                <select name={k} defaultValue={String(s[k as keyof typeof s])}>
                  {v.map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </select>
              </label>
            ))}
            <Field
              title="New account limit ₹"
              value={s.limit / 100}
              name="limit"
            />
            {s.presets.map((p, i) => (
              <Field
                key={i}
                title={["Milk (ml)", "Curd (g)", "Rupees"][i] + " presets"}
                name={String(i)}
                value={p.join(", ")}
              />
            ))}
            <Field
              name="minutes"
              type="number"
              title="Auto-lock minutes"
              value={s.minutes}
            />
            <label>
              <input type="checkbox" name="detail" defaultChecked={s.detail} />
              Detailed statements
            </label>
            <label>
              <input type="checkbox" name="remind" defaultChecked={s.remind} />
              In-app reminders
            </label>
            <button>Save preferences</button>
          </Form>
        </section>
      </details>
      <details className="panel">
        <summary>Change passcode</summary>
        <section>
          <Form
            submit={async (f) => {
              await db.unlock(f.old);
              const o = await credential(f.pin, f.repeat, shop.id);
              await save("Passcode changed", () => {}, lock, o);
            }}
          >
            <Field name="old" title="Current passcode" type="password" />
            <Field name="pin" title="New passcode" type="password" />
            <Field name="repeat" title="Confirm passcode" type="password" />
            <button>Change passcode</button>
          </Form>
          <button onClick={lock}>Lock now</button>
        </section>
      </details>
      <details className="panel">
        <summary>Backup and files</summary>
        <StorageStatus />
        <section>
          <p>
            {d.customers.length} accounts · {d.sales.length} sales · Last export{" "}
            {date(d.backup_metadata.at(-1)?.created_at || "")}
          </p>
          <p>
            Clearing site data or losing this device can erase all records.
            Store private backups securely. Files are unencrypted.
          </p>
          <div className="row">
            <button className="primary" onClick={exportData}>
              Export backup
            </button>
            <label>
              Restore JSON
              <input
                type="file"
                accept=".json"
                onChange={(e) => {
                  if (e.target.files?.[0]) restore(e.target.files[0]);
                  e.target.value = "";
                }}
              />
            </label>
          </div>
          <div className="row">
            <button onClick={() => csv("template", [template])}>
              CSV template
            </button>
            <label>
              Import customers
              <input
                type="file"
                accept=".csv"
                onChange={(e) => {
                  if (e.target.files?.[0]) importFile(e.target.files[0]);
                  e.target.value = "";
                }}
              />
            </label>
            <button
              onClick={() =>
                csv("customers", [
                  [
                    "ID",
                    "Serial",
                    "Name",
                    "Phone",
                    "Address",
                    "Cycle",
                    "Archived",
                    "Balance ₹",
                  ],
                  ...d.customers.map((c) => [
                    c.id,
                    c.no,
                    c.name,
                    c.mobile,
                    c.address,
                    c.cycle,
                    c.archived,
                    r.bal(c.id) / 100,
                  ]),
                ])
              }
            >
              Export customers
            </button>
            <button
              onClick={() =>
                csv("transactions", [
                  [
                    "ID",
                    "Date",
                    "Customer",
                    "Details",
                    "Sales ₹",
                    "Paid ₹",
                    "Method",
                    "Movement ₹",
                    "Reversed",
                  ],
                  ...r.all.map((e) => [
                    e.ref,
                    e.date,
                    label(e.person),
                    e.description,
                    e.total / 100,
                    e.paid / 100,
                    e.method,
                    e.amount / 100,
                    e.voided,
                  ]),
                ])
              }
            >
              Export transactions
            </button>
          </div>
        </section>
      </details>
      <details className="panel">
        <summary>App and demo</summary>
        <section>
          <h3>
            DairyLedger 1.0 · {online ? "Online" : "Offline"} ·{" "}
            {update ? "Update available" : "No pending update"}
          </h3>
          <div className="row">
            <Install />
            <button onClick={switchMode}>
              {demo ? "Exit demo" : "Explore demo shop"}
            </button>
          </div>
        </section>
      </details>
    </>
  );
}
