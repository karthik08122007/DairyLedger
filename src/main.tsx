import {
  CloudNotice,
  CloudContext,
  CloudStatus,
  CloudPage,
  useReplica,
} from "./CloudUI";
import { Back, useNavigation } from "./navigation";
import { Portal } from "./Portal";
import { useState, useRef, useEffect, useMemo } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  Zap,
  BookOpen,
  Users,
  Wallet,
  Clock,
  Receipt,
  Tags,
  ChartColumn,
  Archive,
  Settings as Gear,
  Lock,
  Bell,
  Menu,
} from "lucide-react";
import { row, day, date, reverse, type Data } from "./model";
import { report, reuseHistory } from "./report";
import { Start, Brand } from "./start";
import { db, waiting, updateApp, Settings, Pricing } from "./Settings";
import { Context, type Session, demo, switchMode, safe } from "./ui";
import { Directory, Editor, Account } from "./Customers";
import { Reports, Register } from "./Reports";
import { Sale } from "./Sale";
import "@fontsource-variable/inter";
import "./style.css";
const pages = [
  "Dashboard",
  "Quick Sale",
  "Digital Register",
  "Customers",
  "Payments",
  "Outstanding Dues",
  "Monthly Bills",
  "Product Pricing",
  "Reports",
  "Archived Customers",
  "Settings",
  "More",
];
const titles = [
  "Home",
  "Quick Sale",
  "Register",
  "Customers",
  "Payments",
  "Money due",
  "Monthly bills",
  "Prices",
  "Reports",
  "Past customers",
  "Settings",
  "More",
];
const icons = [
  LayoutDashboard,
  Zap,
  BookOpen,
  Users,
  Wallet,
  Clock,
  Receipt,
  Tags,
  ChartColumn,
  Archive,
  Gear,
  Menu,
];
function App() {
  const [exists, E] = useState<boolean>(),
    [d, set] = useState<Data>(),
    [online, O] = useState(navigator.onLine),
    [update, U] = useState(waiting),
    [today, Y] = useState(day()),
    [notice, N] = useState<{ text: string; undo?: string }>(),
    { current: route, go, back } = useNavigation(),
    busy = useRef(false);
  const { page, id, edit } = route;
  const cloud = useReplica(d, set);
  const r = useMemo(() => d && report(d), [d, today]);
  function lock() {
    location.reload();
  }
  useEffect(() => {
    db.owner()
      .then((o) => E(!!o))
      .catch(safe);
    const change = () => O(navigator.onLine);
    window.addEventListener("online", change);
    window.addEventListener("offline", change);
    window.addEventListener("upgrade", () => U(true));
    window.addEventListener("storage", (e) => {
      if (e.key === "workspace" || e.key === "dairy-erased") lock();
    });
  }, []);
  useEffect(() => {
    if (!d) return;
    let last = Date.now();
    const test = () => {
      if (Date.now() - last >= d.settings[0].minutes * 60000) lock();
      Y(day());
    };
    const touch = () => {
      test();
      last = Date.now();
    };
    const key = (e: KeyboardEvent) => {
      if (e.altKey && ["s", "r", "p", "l"].includes(e.key)) {
        e.preventDefault();
        if (e.key === "l") lock();
        else go(pages[e.key === "s" ? 1 : e.key === "r" ? 2 : 4]);
      }
    };
    const timer = setInterval(test, 5000);
    window.addEventListener("keydown", key);
    window.addEventListener("keydown", touch);
    window.addEventListener("pointerdown", touch);
    document.addEventListener("visibilitychange", test);
    return () => {
      clearInterval(timer);
      window.removeEventListener("keydown", key);
      window.removeEventListener("keydown", touch);
      window.removeEventListener("pointerdown", touch);
      document.removeEventListener("visibilitychange", test);
    };
  }, [d]);
  useEffect(() => {
    const t = setTimeout(() => N(undefined), 6000);
    return () => clearTimeout(t);
  }, [notice]);
  if (exists === undefined) return <p>Opening local register…</p>;
  if (!d || !r) return <Start exists={exists} db={db} ready={set} />;
  const save: Session["save"] = async (
    action,
    change,
    after,
    owner,
    replace,
  ) => {
    if (busy.current) return;
    busy.current = true;
    try {
      const x =
          replace ||
          (Object.fromEntries(
            Object.entries(d).map(([k, rows]) => [
              k,
              ["settings", "shops", "customers", "serial_assignments"].includes(
                k,
              )
                ? structuredClone(rows)
                : rows.slice(),
            ]),
          ) as Data),
        op = change(x);
      const saved = await db.save(x, action, owner, replace ? undefined : d);
      if (!replace) reuseHistory(d, saved, r.all);
      set(saved);
      N({ text: action, undo: op && !edit ? op : undefined });
      after?.();
    } catch (e) {
      safe(e);
    } finally {
      busy.current = false;
    }
  };
  function nav(i: number) {
    const Icon = icons[i];
    return (
      <button
        key={i}
        className={pages[i] === page ? "current" : ""}
        onClick={() => go(pages[i])}
      >
        <Icon size={19} />
        {titles[i]}
      </button>
    );
  }
  const unread = r.notices.filter(
    (n) => !d.notifications.some((x) => x.key === n.key),
  );
  return (
    <CloudContext.Provider value={cloud}>
      <Context.Provider
        value={{
          fields: route.fields,
          d,
          r,
          page,
          id,
          edit,
          go,
          save,
          lock,
          online,
          update,
        }}
      >
        <aside className="side">
          <Brand />
          {[0, 1, 2, 3, 4, 11].map((i) => nav(i))}
        </aside>
        <main className="app">
          <header>
            <b>{d.shops[0].name}</b>
            {demo && <button onClick={switchMode}>Exit demo</button>}
            <CloudStatus />
            <button
              aria-label="Notifications"
              onClick={() => go("Notifications")}
            >
              <Bell size={18} />
              {unread.length > 0 && <i className="dot" />}
            </button>
            <button aria-label="Lock" onClick={lock}>
              <Lock size={18} />
            </button>
          </header>
          <div className="body">
            <CloudNotice />
            {update && (
              <button
                onClick={() =>
                  confirm("Reload to update? Unsaved changes will be lost.") &&
                  updateApp(true)
                }
              >
                New version available · Update
              </button>
            )}
            <div className="row heading">
              {page !== "Dashboard" && <Back onClick={back} />}
              <h2>
                {edit
                  ? "Correct transaction"
                  : titles[pages.indexOf(page)] || page.split("|")[0]}
              </h2>
              {notice && (
                <div className="toast" role="status">
                  {notice.text}{" "}
                  {notice.undo && (
                    <button
                      onClick={() =>
                        save("Undone", (x) => reverse(x, notice.undo!, "Undo"))
                      }
                    >
                      Undo
                    </button>
                  )}
                </div>
              )}
              {!notice && page !== "Quick Sale" && page !== "Payments" && (
                <span>{date(today)}</span>
              )}
            </div>
            <div key={page + id + edit?.ref}>
              {page === "More" ? (
                <section className="menu">
                  {[4, 5, 6, 7, 8, 9, 10].map((i) => nav(i))}
                  {!demo && (
                    <button onClick={() => go("Sync Centre")}>
                      Sync Centre
                    </button>
                  )}
                  {cloud.binding && (
                    <>
                      <button onClick={() => go("Complaints")}>
                        Complaints
                      </button>
                      <button onClick={() => go("Announcements")}>
                        Announcements
                      </button>
                    </>
                  )}
                </section>
              ) : ["Sync Centre", "Complaints", "Announcements"].includes(
                  page,
                ) ? (
                <CloudPage />
              ) : page === "Notifications" ? (
                <section>
                  {cloud.info?.messages
                    .slice(0, 10)
                    .map((m: { id: string; body: { text: string } }) => (
                      <article key={m.id}>{m.body.text}</article>
                    ))}
                  {!online && <p>Offline · Using local records</p>}
                  {update && <p>Update available</p>}
                  {!r.notices.length && <p>No reminders</p>}
                  {r.notices.map((n, i) => (
                    <article key={i}>
                      <button className="link" onClick={() => go(n.page, n.id)}>
                        {n.key}
                      </button>
                      {unread.includes(n) && (
                        <button
                          onClick={() =>
                            save("Read", (x) => {
                              x.notifications.push({ ...row(x), key: n.key });
                            })
                          }
                        >
                          Mark read
                        </button>
                      )}
                    </article>
                  ))}
                </section>
              ) : page === "Settings" ? (
                <Settings />
              ) : page === "Product Pricing" ? (
                <Pricing />
              ) : page === "Digital Register" ? (
                <Register />
              ) : page === "Reports" || page === "Dashboard" ? (
                <Reports />
              ) : page === "Quick Sale" || page === "Payments" ? (
                <Sale />
              ) : page === "Account" || page.startsWith("Statement") ? (
                <Account />
              ) : page.endsWith("customer") ? (
                <Editor />
              ) : (
                <Directory />
              )}
            </div>
          </div>
        </main>
        <nav>{[0, 2, 1, 3, 11].map((i) => nav(i))}</nav>
      </Context.Provider>
    </CloudContext.Provider>
  );
}
createRoot(document.getElementById("root")!).render(
  location.hash.startsWith("#customer") ? <Portal /> : <App />,
);
