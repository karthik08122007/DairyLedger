import { createContext, useContext, useState, type ReactNode } from "react";
import Papa from "papaparse";
import { type Data, type Customer, serial, day, shift, month } from "./model";
import type { report, Entry } from "./report";
import type { Owner } from "./auth";
export type Session = {
  d: Data;
  r: ReturnType<typeof report>;
  page: string;
  id: string;
  edit?: Entry;
  fields: Map<string, unknown>;
  go: (page: string, id?: string, edit?: Entry, replace?: boolean) => void;
  save: (
    action: string,
    change: (d: Data) => void | string,
    after?: () => void,
    owner?: Owner,
    replace?: Data,
  ) => Promise<void>;
  lock: () => void;
  online: boolean;
  update: boolean;
};
export const Context = createContext<Session>(null!),
  useApp = () => useContext(Context);
export function usePageField<T>(name: string, initial: T) {
  const { fields } = useApp();
  const [value, set] = useState<T>(() =>
    fields.has(name) ? (fields.get(name) as T) : initial,
  );
  return [
    value,
    (v: T) => {
      fields.set(name, v);
      set(v);
    },
  ] as const;
}
export const demo = localStorage.workspace === "demo";
export function switchMode() {
  localStorage.workspace = demo ? "real" : "demo";
  location.reload();
}
export function safe(error: unknown) {
  alert(
    error instanceof Error && error.name === "QuotaExceededError"
      ? "Storage full. This change was not saved. Free space without clearing DairyLedger data and retry."
      : error instanceof Error && error.name !== "ZodError"
        ? error.message
        : "Invalid data. Check fields, amounts and mobile numbers.",
  );
}
export function download(filename: string, text: string | Blob) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    text instanceof Blob
      ? text
      : new Blob([text], { type: "text/plain;charset=utf-8" }),
  );
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export function csv(name: string, rows: unknown[][]) {
  download(
    name + ".csv",
    "\ufeff" + Papa.unparse(rows, { escapeFormulae: true }),
  );
}
export const label = (c?: Customer) =>
  c
    ? serial(c.no) + " " + c.name + (c.archived ? " (archived)" : "")
    : "Walk-in";
export function Field({
  title,
  name,
  value = "",
  type = "text",
  optional = false,
}: {
  title: string;
  name: string;
  value?: number | string;
  type?: string;
  optional?: boolean;
}) {
  const [show, toggle] = useState(false);
  return (
    <label>
      {title}
      <span className="input">
        <input
          required={!optional}
          name={name}
          defaultValue={value}
          type={show ? "text" : type}
          inputMode={
            type === "password" || type === "tel"
              ? "numeric"
              : title.includes("₹")
                ? "decimal"
                : undefined
          }
          pattern={
            type === "tel"
              ? "[0-9]{10}"
              : type === "password"
                ? "[0-9]{6,}"
                : undefined
          }
          autoComplete={type === "password" ? "off" : undefined}
        />
        {type === "password" && (
          <button type="button" onClick={() => toggle(!show)}>
            {show ? "Hide" : "Show"}
          </button>
        )}
      </span>
    </label>
  );
}
export function Form({
  children,
  submit,
}: {
  children: ReactNode;
  submit: (f: Record<string, string>) => unknown;
}) {
  return (
    <form
      className="grid"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await submit(
            Object.fromEntries(
              [...new FormData(e.currentTarget)].map(([k, v]) => [
                k,
                String(v).trim(),
              ]),
            ),
          );
        } catch (err) {
          safe(err);
        }
      }}
    >
      {children}
    </form>
  );
}
export function Select<T extends string>({
  options,
  value,
  set,
  title,
}: {
  options: readonly T[];
  value: T;
  set: (s: T) => void;
  title?: string;
}) {
  return (
    <label>
      {title}
      <select
        aria-label={title || options[0]}
        value={value}
        onChange={(e) => set(e.target.value as T)}
      >
        {options.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </label>
  );
}
export function Tabs<T extends string>({
  options,
  value,
  set,
}: {
  options: readonly T[];
  value: T;
  set: (s: T) => void;
}) {
  return (
    <div className="tabs">
      {options.map((x) => (
        <button
          key={x}
          className={value === x ? "selected" : ""}
          onClick={() => set(x)}
        >
          {x === "Credit" ? "Pay later" : x === "Partial" ? "Part paid" : x}
        </button>
      ))}
    </div>
  );
}
export function Table({
  heads,
  rows,
}: {
  heads: string[];
  rows: ReactNode[][];
}) {
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {heads.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((x, j) => (
                <td key={j}>{x}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p>No matching records</p>}
    </div>
  );
}
export function Metrics({ data }: { data: Record<string, ReactNode> }) {
  return (
    <div className="metrics">
      {Object.entries(data).map(([k, v]) => (
        <div key={k}>
          {k}
          <strong>{v}</strong>
        </div>
      ))}
    </div>
  );
}
export function useRange(initial = "Today") {
  const t = day(),
    m = month(t),
    y = shift(t, -1),
    w = shift(t, -((new Date(t).getUTCDay() + 6) % 7));
  const ranges: Record<string, string[]> = {
    Today: [t, t],
    Yesterday: [y, y],
    "This week": [w, shift(w, 6)],
    "Last 7 days": [shift(t, -6), t],
    "This month": m,
    "Last month": month(shift(m[0], -1)),
    All: ["0001-01-01", t],
  };
  const [[a, b], set] = usePageField("range", ranges[initial]);
  return {
    a,
    b,
    within: (e: Entry) => a <= e.date && e.date <= b,
    controls: (
      <div className="row tools">
        <Select
          options={[...Object.keys(ranges), "Custom"]}
          value={
            Object.keys(ranges).find(
              (k) => ranges[k].join() === [a, b].join(),
            ) || "Custom"
          }
          set={(s) => set(ranges[s] || [y, t])}
        />
        <input
          aria-label="From"
          type="date"
          value={a}
          onChange={(e) =>
            e.target.value &&
            set([e.target.value, e.target.value > b ? e.target.value : b])
          }
        />
        <input
          aria-label="To"
          type="date"
          value={b}
          onChange={(e) =>
            e.target.value &&
            set([e.target.value < a ? e.target.value : a, e.target.value])
          }
        />
      </div>
    ),
  };
}
