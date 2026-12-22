import { type Data, uid, check } from "../src/model.js";
import { validate } from "../src/validate.js";
import {
  tables,
  mutable,
  diff,
  type Patch,
  apply,
  type Op,
} from "../src/delta.js";
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- JSONB boundary, validated by the operation schema
export type RecordRow = Record<string, any>;
export type SQL = (query: string, args?: unknown[]) => Promise<RecordRow[]>;
export type Run = <T>(fn: (q: SQL) => Promise<T>) => Promise<T>;
export type Identity = {
  actor: string;
  device: string;
  name: string;
  authenticatedAt?: number;
};
export async function scope(
  q: SQL,
  shop: string,
  user?: Identity,
  shared = false,
) {
  await q(
    "select set_config('dairy.shop',$1,true),set_config('dairy.actor',$2,true),set_config('dairy.device',$3,true),set_config('dairy.service',$4,true)",
    [shop, user?.actor || "", user?.device || "", user ? "no" : "yes"],
  );
  await q("set local role dairy_runtime");
  const [t] = await q(
    "select * from tenants where shop_id=$1 " +
      (shared ? "for share" : "for update"),
    [shop],
  );
  check(t, "Access denied");
  return t;
}
// Ordinary new sales need the catalogue and customer/serial state only.
const catalogue = [
  "shops",
  "settings",
  "products",
  "product_price_history",
  "serial_slots",
  "customers",
  "serial_assignments",
];
const additions = [
  "sales",
  "payments",
  "sale_items",
  "ledger_entries",
  "audit_logs",
  "sync_outbox",
];
export async function load(q: SQL, shop: string, metadataOnly = false) {
  const data: RecordRow = {};
  for (const k of tables) data[k] = [];
  const query =
    tables
      .filter((k) => !metadataOnly || catalogue.includes(k))
      .map(
        (k) =>
          "select '" +
          k +
          "' as source, seq, body from " +
          k +
          " where shop_id=$1",
      )
      .join(" union all ") + " order by source,seq";
  for (const row of await q(query, [shop])) data[row.source].push(row.body);
  return data as Data;
}
export async function write(q: SQL, shop: string, p: Patch) {
  for (const k of tables) {
    if (!p[k]?.length) continue;
    await q(
      "insert into " +
        k +
        "(shop_id,id,body) select $1,(x->>'id')::uuid,x from jsonb_array_elements($2) x " +
        (mutable.includes(k)
          ? "on conflict(shop_id,id) do update set body=excluded.body"
          : ""),
      [shop, JSON.stringify(p[k])],
    );
  }
  if (p.customers?.some((c) => c.archived)) {
    await q(
      "update links set revoked=true where shop_id=$1 and customer_id in (select id from customers where body->>'archived'='true')",
      [shop],
    );
    await q(
      "delete from portal_sessions where shop_id=$1 and link_id in (select id from links where revoked)",
      [shop],
    );
  }
}
export async function event(
  q: SQL,
  shop: string,
  identity: Identity,
  p: Patch,
  id: string = uid(),
) {
  await write(q, shop, p);
  const [t] = await q(
    "update tenants set revision=revision+1 where shop_id=$1 returning revision",
    [shop],
  );
  await q(
    "insert into changes(shop_id,revision,operation,actor,device,patch) values ($1,$2,$3,$4,$5,$6)",
    [shop, t.revision, id, identity.actor, identity.device, JSON.stringify(p)],
  );
  return t.revision as number;
}
export async function enroll(
  q: SQL,
  u: Identity,
  shop: string,
  shared = false,
) {
  await q(
    "insert into owner_devices(shop_id,actor,session,name) select shop_id,actor,$3,$4 from shop_memberships where shop_id=$1 and actor=$2 and role='owner' on conflict(shop_id,session) do update set last_seen=now()",
    [shop, u.actor, u.device, u.name],
  );
  return scope(q, shop, u, shared);
}
export async function migrate(q: SQL, u: Identity, input: unknown) {
  const data = validate(input),
    shop = data.shops[0].id;
  const inserted = await q(
    "insert into tenants(shop_id) values($1) on conflict do nothing returning shop_id",
    [shop],
  );
  if (inserted.length)
    await q("insert into shop_memberships(shop_id,actor) values ($1,$2)", [
      shop,
      u.actor,
    ]);
  const t = await enroll(q, u, shop);
  if (inserted.length) await write(q, shop, data);
  const echo = validate(await load(q, shop));
  check(
    JSON.stringify(echo) === JSON.stringify(data),
    "Cloud shop differs. Nothing overwritten.",
  );
  return { cursor: t.revision, epoch: t.epoch, data: echo };
}
export async function sync(
  q: SQL,
  u: Identity,
  t: RecordRow,
  ops: Op[],
  cursor: number,
  epoch: string,
  current?: { data?: Data; accounts?: Set<string>; added?: string[] },
) {
  const shop = t.shop_id;
  check(
    epoch === t.epoch && cursor <= t.revision,
    "Cloud restored. Review local data before reconnecting.",
  );
  const posting = ops.every(
    (op) =>
      op.patch &&
      Object.keys(op.patch).every((k) => additions.includes(k)) &&
      Array.isArray(op.patch.ledger_entries) &&
      op.patch.ledger_entries.length > 0 &&
      (!op.patch.audit_logs ||
        (Array.isArray(op.patch.audit_logs) &&
          op.patch.audit_logs.every((x: RecordRow) => !x?.original))),
  );
  if (current && posting) current.accounts = new Set();
  const ack: string[] = [];
  let conflict = "",
    data: Data | undefined;
  for (const op of ops) {
    check(
      op.shop === shop && op.actor === u.actor && op.base <= t.revision,
      "Wrong operation owner",
    );
    if (
      (
        await q("select 1 from changes where shop_id=$1 and operation=$2", [
          shop,
          op.id,
        ])
      ).length
    ) {
      ack.push(op.id);
      continue;
    }
    const others = posting
      ? []
      : await q(
          "select patch from changes where shop_id=$1 and revision>$2 and device<>$3",
          [shop, op.base, op.device],
        );
    await q("savepoint operation_write");
    try {
      for (const { patch } of others)
        for (const k of [
          ...mutable,
          "product_price_history",
        ] as (keyof Data)[]) {
          if (
            op.patch[k]?.some((r) =>
              patch[k]?.some((a: RecordRow) =>
                k === "product_price_history"
                  ? a.product === ("product" in r ? r.product : null)
                  : a.id === r.id,
              ),
            )
          )
            throw Error("Concurrent edit");
        }
      data ??= await load(q, shop, posting);
      const next = apply(data, op.patch, true);
      check(next.shops[0].id === shop, "Invalid shop");
      await event(
        q,
        shop,
        { ...u, device: op.device },
        diff(data, next),
        op.id,
      );
      await q("release savepoint operation_write");
      data = next;
      if (current) {
        (current.added ??= []).push(op.id);
        if (posting) {
          for (const e of op.patch.ledger_entries ?? [])
            if (e.customer) current.accounts!.add(e.customer);
        } else current.data = next;
      }
      ack.push(op.id);
    } catch (err) {
      await q("rollback to savepoint operation_write");
      if ((err as RecordRow).code && !(err as RecordRow).code.startsWith("23"))
        throw err;
      conflict =
        "Check serial number, price or correction. Your changes are kept on this device.";
      await q(
        "insert into conflicts(shop_id,id,body) values($1,$2,$3) on conflict do nothing",
        [shop, op.id, JSON.stringify(op)],
      );
      break;
    }
  }
  const changes = await q(
    "select revision,operation,patch from changes where shop_id=$1 and revision>$2 order by revision limit 100",
    [shop, cursor],
  );
  return { ack, changes, conflict, more: changes.length === 100 };
}
