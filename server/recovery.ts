import { validate } from "../src/validate.js";
import { tables, summary } from "../src/delta.js";
import { type Data, check, uid, now } from "../src/model.js";
import { load, write, type SQL } from "./store.js";
import { digest } from "./portal.js";
const ancillary = [
  "bills",
  "complaints",
  "messages",
  "announcements",
  "preferences",
  "security_log",
  "conflicts",
];
function canonical(v: unknown): string {
  if (v instanceof Date) return JSON.stringify(v.toISOString());
  if (Array.isArray(v)) return "[" + v.map(canonical).join(",") + "]";
  if (v && typeof v === "object")
    return (
      "{" +
      Object.keys(v)
        .filter((k) => (v as Record<string, unknown>)[k] !== undefined)
        .sort()
        .map(
          (k) =>
            JSON.stringify(k) +
            ":" +
            canonical((v as Record<string, unknown>)[k]),
        )
        .join(",") +
      "}"
    );
  return JSON.stringify(v);
}
async function snapshot(q: SQL, shop: string, ledger?: Data) {
  const extra: Record<string, unknown[]> = {};
  for (const table of ancillary)
    extra[table] = await q(
      "select * from " + table + " where shop_id=$1 order by seq",
      [shop],
    );
  return { v: 1, data: validate(ledger ?? (await load(q, shop))), extra };
}
export async function backupShop(q: SQL, shop: string, ledger?: Data) {
  const copy = await snapshot(q, shop, ledger),
    id = uid();
  await q("insert into backups(shop_id,id,body) values($1,$2,$3)", [
    shop,
    id,
    JSON.stringify({
      copy,
      hash: digest(canonical(copy)),
      summary: summary(copy.data),
    }),
  ]);
  return id;
}
export async function restoreShop(
  q: SQL,
  shop: string,
  id: string,
  actor: string,
) {
  const [b] = await q("select body from backups where id=$1 and shop_id=$2", [
    id,
    shop,
  ]);
  check(
    b && b.body.copy.v === 1 && b.body.hash === digest(canonical(b.body.copy)),
    "Invalid backup",
  );
  const { copy } = b.body,
    data = validate(copy.data);
  check(data.shops[0].id === shop, "Wrong shop");
  const deleted = await removed(q, shop);
  check(
    !data.customers.some((c) => deleted.includes(c.id)),
    "Invalid backup contains deleted customer",
  );
  const before = await backupShop(q, shop);
  for (const table of [
    "portal_sessions",
    "links",
    "subscriptions",
    "deliveries",
    "changes",
    ...ancillary,
    ...tables.slice().reverse(),
  ])
    await q("delete from " + table + " where shop_id=$1", [shop]);
  await write(q, shop, data);
  for (const table of ancillary) {
    const rows = copy.extra[table];
    check(
      rows.every((x: { shop_id: string }) => x.shop_id === shop),
      "Foreign record",
    );
    const fields =
      "shop_id,id,seq,created_at,body" +
      (table === "bills"
        ? ",key,version"
        : table === "complaints"
          ? ",key,state"
          : table === "messages"
            ? ",key"
            : "");
    if (rows.length)
      await q(
        "insert into " +
          table +
          " (" +
          fields +
          ") overriding system value select " +
          fields +
          " from jsonb_populate_recordset(null::" +
          table +
          ",$1)",
        [JSON.stringify(rows)],
      );
  }
  check(
    canonical(await snapshot(q, shop)) === canonical(copy),
    "Verification failed",
  );
  await q(
    "update tenants set epoch=gen_random_uuid(),revision=0 where shop_id=$1",
    [shop],
  );
  await q("insert into security_log(shop_id,body) values($1,$2)", [
    shop,
    JSON.stringify({ actor, id, before, at: now(), action: "restore" }),
  ]);
  for (const target of deleted)
    if (!(await removed(q, shop)).includes(target))
      await q("insert into security_log(shop_id,body) values($1,$2)", [
        shop,
        JSON.stringify({ action: "eraseLedger", target }),
      ]);
  return { before };
}

import { erasePlan } from "../src/erase.js";
import { report } from "../src/report.js";
import { event, type Identity, type RecordRow } from "./store.js";

export async function removed(q: SQL, shop: string): Promise<string[]> {
  return (
    await q(
      "select body->>'target' as target from security_log where shop_id=$1 and body->>'action'='eraseLedger'",
      [shop],
    )
  ).map((x) => x.target);
}
function scrubExtra(extra: Record<string, RecordRow[]>, id: string) {
  const affected = new Set(
    extra.bills
      .filter((x) => x.body.customer === id)
      .map((x) => "owner:" + x.id),
  );
  const refs = extra.complaints
    .filter((x) => x.body.customer === id)
    .map((x) => x.body.reference);
  extra.messages = extra.messages.filter(
    (x) =>
      x.body.customer !== id &&
      !affected.has(x.key) &&
      !refs.some((ref) => ref && x.body.text?.includes(ref)),
  );
  for (const k of ["bills", "complaints"])
    extra[k] = extra[k].filter((x) => x.body.customer !== id);
  extra.conflicts = extra.conflicts.filter(
    (x) => !JSON.stringify(x.body).includes(id),
  );
  for (const x of extra.preferences)
    if (x.body.disabled)
      x.body.disabled = x.body.disabled.filter((v: string) => v !== id);
}
export async function eraseLedger(
  q: SQL,
  t: RecordRow,
  u: Identity,
  id: string,
  expected: number,
) {
  const shop = t.shop_id;
  const data = validate(await load(q, shop));
  const plan = erasePlan(data, id);
  check(plan.c?.archived, "Check that the customer is archived");
  check(
    report(data).bal(id) === expected,
    "Check the balance again before deleting",
  );
  const changes = await q(
    "select revision,patch from changes where shop_id=$1 order by revision",
    [shop],
  );
  for (const x of changes) plan.collect(x.patch);
  const next = plan.cleaned();
  // Redact old deltas without breaking the cursor or duplicate operation checks.
  for (const x of changes) {
    const clean = plan.prune(x.patch);
    if (JSON.stringify(clean) !== JSON.stringify(x.patch))
      await q("update changes set patch=$3 where shop_id=$1 and revision=$2", [
        shop,
        x.revision,
        JSON.stringify(clean),
      ]);
  }
  for (const x of await q("select id,body from backups where shop_id=$1", [
    shop,
  ])) {
    const copy = x.body.copy;
    check(
      copy?.v === 1 && digest(canonical(copy)) === x.body.hash,
      "Invalid backup",
    );
    const prior = erasePlan(validate(copy.data), id);
    for (const change of changes) prior.collect(change.patch);
    copy.data = prior.cleaned();
    scrubExtra(copy.extra, id);
    await q("update backups set body=$3 where shop_id=$1 and id=$2", [
      shop,
      x.id,
      JSON.stringify({
        copy,
        hash: digest(canonical(copy)),
        summary: summary(copy.data),
      }),
    ]);
  }
  await q(
    "delete from messages where shop_id=$1 and (customer_id=$2 or key in (select 'owner:'||id from bills where shop_id=$1 and customer_id=$2) or exists(select 1 from complaints c where c.shop_id=$1 and c.customer_id=$2 and strpos(messages.body->>'text',c.body->>'reference')>0))",
    [shop, id],
  );
  for (const k of [
    "portal_sessions",
    "links",
    "complaints",
    "bills",
    "subscriptions",
  ])
    await q("delete from " + k + " where shop_id=$1 and customer_id=$2", [
      shop,
      id,
    ]);
  await q(
    "update preferences set body=jsonb_set(body,'{disabled}',(body->'disabled')-$2::text) where shop_id=$1 and body ? 'disabled'",
    [shop, id],
  );
  for (const k of ["conflicts", "operations"])
    await q(
      "delete from " + k + " where shop_id=$1 and strpos(body::text,$2)>0",
      [shop, id],
    );
  for (const k of tables.slice().reverse()) {
    const keep = new Set(next[k].map((x) => x.id));
    const drop = data[k].filter((x) => !keep.has(x.id)).map((x) => x.id);
    if (drop.length)
      await q("delete from " + k + " where shop_id=$1 and id=any($2::uuid[])", [
        shop,
        drop,
      ]);
  }
  check(
    canonical(validate(await load(q, shop))) === canonical(next),
    "Check deletion failed",
  );
  await q("insert into security_log(shop_id,body) values($1,$2)", [
    shop,
    JSON.stringify({
      action: "eraseLedger",
      target: id,
      actor: u.actor,
      at: now(),
    }),
  ]);
  const cursor = await event(q, shop, u, {});
  return { cursor, deleted: id };
}
