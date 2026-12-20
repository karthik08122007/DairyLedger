import type { SupabaseClient } from "@supabase/supabase-js";
import { type Data, check, now, uid } from "./model";
import { apply, type Op, type Binding, type Patch } from "./delta";
import { validate } from "./validate";
import type { Repository } from "./db";
import type { Owner } from "./auth";
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- heterogeneous API envelopes
export type Info = Record<string, any>;
export async function call(body: Info, token = ""): Promise<Info> {
  const r = await fetch("/api/dairy", {
    method: "POST",
    cache: "no-store",
    credentials: "omit",
    referrerPolicy: "no-referrer",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(45000),
  });
  if (!r.headers.get("content-type")?.includes("application/json"))
    throw Error("Cloud unavailable. Local billing is available.");
  const result = await r.json();
  check(r.ok, result.error || "Request failed");
  return result;
}
let config: Info | undefined, client: SupabaseClient | undefined;
export async function provider() {
  config ??= await call({ action: "config" });
  if (!config.local && !client) {
    const { createClient } = await import("@supabase/supabase-js");
    client ??= createClient(config.url, config.key, {
      auth: { flowType: "pkce" },
    });
  }
  return { config, client };
}
async function bearer() {
  const { client } = await provider();
  const token = client
    ? (await client.auth.getSession()).data.session?.access_token
    : localStorage.getItem("dairy.dev");
  check(token, "Sign in again");
  return token;
}
export async function api(action: string, shop = "", args: Info = {}) {
  return call(
    { ...args, action, shop, name: navigator.userAgent.slice(0, 60) },
    await bearer(),
  );
}
export async function logout() {
  try {
    await api("logout");
  } finally {
    await client?.auth.signOut({ scope: "local" });
    localStorage.removeItem("dairy.dev");
    location.reload();
  }
}
export async function login(
  action: string,
  email: string,
  password: string,
  phone = "",
  otp = "",
) {
  const { config, client } = await provider();
  if (config.local) {
    const res = await call({ action, email, password });
    localStorage.setItem("dairy.dev", res.token);
    return;
  }
  check(client, "Cloud unavailable");
  const response =
    action === "reset"
      ? await client.auth.resetPasswordForEmail(email, {
          redirectTo: location.origin + "/",
        })
      : action === "register"
        ? await client.auth.signUp({
            email,
            password,
            options: { emailRedirectTo: location.origin + "/" },
          })
        : action === "phone"
          ? await client.auth.signInWithOtp({ phone })
          : action === "otp"
            ? await client.auth.verifyOtp({ phone, token: otp, type: "sms" })
            : action === "newPassword"
              ? await client.auth.updateUser({ password })
              : await client.auth.signInWithPassword({ email, password });
  if (response.error) throw response.error;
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
    const res = await api("download", shop);
    const data = validate(res.data);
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
        await this.db.table("pending").where("id").anyOf(ack).delete();
        return { again: true };
      }
      const next = {
        ...binding,
        last: now(),
        cursor: changes.at(-1)?.revision ?? binding.cursor,
      };
      if (!changes.length && !ack.length) {
        await this.db.table("cloud").update(binding.shop, { last: next.last });
        return;
      }
      let result = d;
      for (const change of changes)
        if (!ack.includes(change.operation))
          result = apply(result, change.patch);
      const data = await this.db.save(
        validate(result),
        "Pull",
        undefined,
        undefined,
        { binding: next, ack, revision },
      );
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
