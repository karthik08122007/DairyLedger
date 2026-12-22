import { type Data, check, now, uid } from "./model";
import { tables, apply, type Op, type Binding, type Patch } from "./delta";
import { validate } from "./validate";
import type { Repository } from "./db";
import type { Owner } from "./auth";
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- heterogeneous API envelopes
export type Info = Record<string, any>;
export async function call(body: Info, token = "", attempt = 0): Promise<Info> {
  const r = await fetch("/api/dairy", {
    method: "POST",
    cache: "no-store",
    credentials: token || body.action === "exchange" ? "omit" : "same-origin",
    referrerPolicy: "no-referrer",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(
      ["restore", "backup", "bill", "eraseLedger"].includes(body.action)
        ? 305000
        : 45000,
    ),
  });
  if (!r.headers.get("content-type")?.includes("application/json"))
    throw Error("Cloud unavailable. Local billing is available.");
  const result = await r.json();
  if (
    r.status === 503 &&
    result.busy === true &&
    attempt < 2 &&
    ["sync", "page", "info", "view", "list"].includes(body.action)
  ) {
    await new Promise((resolve) =>
      setTimeout(resolve, 1000 * 2 ** attempt + Math.random() * 1000),
    );
    return call(body, token, attempt + 1);
  }
  check(r.ok, result.error || "Request failed");
  return result;
}
// Retire only the old session keys. Leave shop data, passcodes and pending changes alone.
localStorage.removeItem("dairy.dev");
localStorage.removeItem("sb-vjlkfhwmguuhzdrjwuef-auth-token");
let config: Info | undefined;
let callback: Promise<Info> | undefined;
export async function provider() {
  config ??= await call({ action: "config" });
  const url = new URL(location.href),
    code = url.searchParams.get("code");
  if (code && !config.local) {
    callback ??= call({ action: "code", code });
    try {
      await callback;
    } finally {
      url.searchParams.delete("code");
      history.replaceState(
        history.state,
        "",
        url.pathname + url.search + url.hash,
      );
    }
  }
  return { config };
}
export async function api(action: string, shop = "", args: Info = {}) {
  await provider();
  return call({
    ...args,
    action,
    shop,
    name: navigator.userAgent.slice(0, 60),
  });
}
export async function logout() {
  await call({ action: "logout" });
  location.reload();
}
export async function login(
  action: string,
  email: string,
  password: string,
  phone = "",
  otp = "",
) {
  return call({ action, email, password, phone, otp });
}
export class Replica {
  db: Repository;
  constructor(db: Repository) {
    this.db = db;
  }
  async state() {
    const binding: Binding | undefined = await this.db
      .table("cloud")
      .toCollection()
      .first();
    const queue: Op[] = await this.db
      .table("pending")
      .orderBy("seq")
      .limit(30)
      .toArray();
    return { binding, queue, pending: await this.db.table("pending").count() };
  }
  async connect(d: Data, actor: string) {
    const revision = this.db.revision,
      data = validate(d),
      shop = data.shops[0].id;
    const previous = await this.db.table("migration").get(shop);
    const text = JSON.stringify(data);
    const run =
      previous?.text === text && previous.actor === actor
        ? previous.run
        : uid();
    await this.db
      .table("migration")
      .put({ shop, text, actor, run, created: now() });
    const parts = Math.ceil(text.length / 190000);
    for (let part = 0; part < parts; part++)
      await api("stage", shop, {
        run,
        part,
        chunk: text.slice(part * 190000, (part + 1) * 190000),
      });
    const result = await api("migrate", shop, { run, parts });
    check(
      JSON.stringify(validate(result.data)) === text,
      "Verification failed",
    );
    const binding = {
      shop,
      actor,
      device: uid(),
      cursor: result.cursor,
      epoch: result.epoch,
      last: now(),
    };
    return this.db.save(data, "Connected", undefined, undefined, {
      binding,
      revision,
      ack: [],
    });
  }
  async download(shop: string, actor: string, owner?: Owner, review = false) {
    const revision = this.db.revision;
    const copy: Info = Object.fromEntries(tables.map((k) => [k, []]));
    let next: Info = { table: 0, after: "0" },
      stamp: string | undefined,
      res: Info;
    do {
      res = await api("page", shop, { ...next, stamp });
      check(
        res.stamp && (!stamp || stamp === res.stamp),
        "Check sync. Try again.",
      );
      stamp = res.stamp;
      for (const row of res.rows) copy[tables[row.table]].push(row.body);
      next = res.next;
    } while (next);
    const data = validate(copy);
    check(data.shops[0].id === shop, "Wrong shop");
    return this.db.save(data, "Download", owner, undefined, {
      binding: {
        shop,
        actor,
        device: uid(),
        cursor: res.cursor,
        epoch: res.epoch,
        erased: res.erased,
        last: now(),
      },
      ack: [],
      revision,
      review,
    });
  }
  async exchange(d: Data) {
    const revision = this.db.revision;
    const { binding, queue, pending } = await this.state();
    if (!binding) return;
    check(binding.shop === d.shops[0].id, "Wrong shop");
    try {
      const { ack, changes, conflict, more, erase } = (await api(
        "sync",
        binding.shop,
        {
          ops: queue,
          cursor: binding.cursor,
          epoch: binding.epoch,
          erased: binding.erased || [],
        },
      )) as {
        erase?: string[];
        ack: string[];
        changes: { patch: Patch; revision: number; operation: string }[];
        conflict: string;
        more: boolean;
      };
      if (erase?.length) {
        await this.db.forget(d, erase, revision, binding);
        localStorage.setItem("dairy-erased", uid());
        location.reload();
        return;
      }
      if (conflict) throw Error(conflict);
      if (pending > queue.length) {
        // Only remove acknowledged work. Pull after the ordered queue has drained.
        await this.db.acknowledge(binding, binding, ack, revision);
        return { again: true };
      }
      const next = {
        ...binding,
        last: now(),
        cursor: changes.at(-1)?.revision ?? binding.cursor,
      };
      if (changes.every((c) => ack.includes(c.operation))) {
        await this.db.acknowledge(binding, next, ack, revision);
        return { again: more };
      }
      let result = d;
      for (const change of changes)
        if (!ack.includes(change.operation))
          result = apply(result, change.patch);
      const data = await this.db.save(validate(result), "Pull", undefined, d, {
        binding: next,
        ack,
        revision,
      });
      return { data, again: more };
    } catch (e) {
      for (const op of queue)
        await this.db
          .table("pending")
          .where("id")
          .equals(op.id)
          .modify({
            tries: op.tries + 1,
            error: e instanceof Error ? e.message : "Failed",
          });
      throw e;
    }
  }
}
