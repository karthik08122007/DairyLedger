import { tables } from "../src/delta.js";
import { check, uid } from "../src/model.js";
import { digest } from "./portal.js";
import type { SQL, RecordRow } from "./store.js";

export const ancillary = [
  "bills",
  "complaints",
  "messages",
  "announcements",
  "preferences",
  "security_log",
  "conflicts",
];
const keys = [...tables, ...ancillary];
export const fields = (table: string) =>
  "shop_id,id,seq,created_at,body" +
  (table === "bills"
    ? ",key,version"
    : table === "complaints"
      ? ",key,state"
      : table === "messages"
        ? ",key"
        : "");
type Manifest = Record<string, string[]>;
const checksum = (shop: string, parts: Manifest) =>
  digest(JSON.stringify([shop, ...keys.map((k) => [k, parts[k]])]));

// Reconcile each posting, including reversed originals. Voids affect both sides equally.
export async function reconcile(q: SQL, shop: string) {
  const [bad] = await q(
    `with lines as (
 select sale_id,sum(amount) amount from sale_items where shop_id=$1 group by sale_id
 ), postings as (
 select id ref,customer_id,body->>'date' as dt,total as net, total is distinct from lines.amount as invalid
 from sales left join lines on sale_id=sales.id where shop_id=$1
 union all select id,customer_id,body->>'date',-amount,false from payments where shop_id=$1
 union all select id,customer_id,body->>'date',(body->>'amount')::bigint,false from adjustments where shop_id=$1
 ), totals as (
 select ref,customer_id,dt,sum(net) net,bool_or(invalid) invalid from postings group by ref,customer_id,dt
 )
 select 1 from totals t full join (select reference,customer_id,body from ledger_entries where shop_id=$1) e on t.ref=e.reference
 where invalid or t.ref is null or e.reference is null or t.customer_id is distinct from e.customer_id
 or t.dt is distinct from e.body->>'date' or t.net is distinct from (e.body->>'amount')::bigint limit 1`,
    [shop],
  );
  check(
    !bad,
    "Check ledger totals. Sales and payments do not match the register.",
  );
}

const hash = "encode(sha256(convert_to(payload::text,'UTF8')),'hex')";
export async function capture(q: SQL, shop: string) {
  const parts: Manifest = {},
    counts: Record<string, number> = {};
  for (const table of keys) {
    // Fixed boundaries make unchanged history reusable. Blocks stay in PostgreSQL.
    const source = ancillary.includes(table) ? "to_jsonb(t)" : "t.body";
    const list = await q(
      `with ordered as (
 select (row_number() over(order by seq)-1)/512 as part,seq,${source} as value from ${table} t where shop_id=$1
 ), chunks as (select part,jsonb_agg(value order by seq) payload,count(*)::int n from ordered group by part),
 hashed as materialized (select part,n,${hash} as hash,payload from chunks),
 saved as (insert into backup_blocks(shop_id,hash,payload) select $1,hash,payload from hashed on conflict do nothing)
 select part,n,hash from hashed order by part`,
      [shop],
    );
    parts[table] = list.map((r) => r.hash);
    counts[table] = list.reduce((n, r) => n + r.n, 0);
  }
  const [s] = await q(
    "select body->>'name' as name from shops where shop_id=$1",
    [shop],
  );
  const summary = {
    shop: s.name,
    customers: counts.customers,
    slots: counts.serial_slots,
    sales: counts.sales,
    payments: counts.payments,
    items: counts.sale_items,
  };
  return { version: 2, parts, hash: checksum(shop, parts), summary };
}
export async function verifyBlocks(q: SQL, shop: string, b: RecordRow) {
  check(
    b.version === 2 &&
      b.parts &&
      keys.every((k) => Array.isArray(b.parts[k])) &&
      b.hash === checksum(shop, b.parts),
    "Invalid backup manifest",
  );
  const values = [...new Set(keys.flatMap((k) => b.parts[k]))];
  const [ok] = await q(
    `select count(*)::int n from backup_blocks where shop_id=$1 and hash=any($2::text[]) and hash=${hash}`,
    [shop, values],
  );
  check(
    ok.n === values.length,
    "Invalid backup. A stored block is missing or damaged.",
  );
}
export async function saveBlocks(q: SQL, shop: string) {
  await reconcile(q, shop);
  const id = uid(),
    backup = await capture(q, shop);
  const [stored] = await q(
    "insert into backups(shop_id,id,body) values($1,$2,$3) returning body",
    [shop, id, JSON.stringify(backup)],
  );
  await verifyBlocks(q, shop, stored.body);
  await q(
    "delete from operations where shop_id=$1 and key='daily-backup-status'",
    [shop],
  );
  return id;
}
export async function pruneBlocks(q: SQL, shop: string) {
  await q(
    `delete from backup_blocks where shop_id=$1 and hash not in
 (select v from backups b cross join lateral jsonb_each(b.body->'parts') p
 cross join lateral jsonb_array_elements_text(p.value) as h(v) where b.shop_id=$1 and b.body->>'version'='2')`,
    [shop],
  );
}
const readParts = ` from unnest($2::text[]) with ordinality as a(h,i)
 join backup_blocks b on b.shop_id=$1 and b.hash=a.h
 cross join lateral jsonb_array_elements(b.payload) with ordinality as r(value,j)`;
// Used only for redaction of archived customers, never for normal backups.
export async function materialize(q: SQL, shop: string, b: RecordRow) {
  await verifyBlocks(q, shop, b);
  const data: RecordRow = {},
    extra: RecordRow = {};
  for (const k of keys)
    (ancillary.includes(k) ? extra : data)[k] = (
      await q("select r.value" + readParts + " order by i,j", [
        shop,
        b.parts[k],
      ])
    ).map((x) => x.value);
  return { v: 1, data, extra };
}
// Keep only matching, complete blocks. If a parent catalogue differs,
// rebuild everything in foreign-key order. Always hash the final result.
export async function restorePlan(
  q: SQL,
  shop: string,
  b: RecordRow,
  before: string,
) {
  const [current] = await q(
    "select body from backups where shop_id=$1 and id=$2",
    [shop, before],
  );
  const keep = new Map<string, number>();
  const source: Manifest = current.body.parts,
    target: Manifest = b.parts;
  if (
    ["customers", "products", "serial_slots"].some(
      (k) => JSON.stringify(source[k]) !== JSON.stringify(target[k]),
    )
  )
    return keep;
  for (const k of keys) {
    let count = 0;
    while (count < source[k].length && source[k][count] === target[k][count])
      count++;
    if (count) keep.set(k, count);
  }
  // A partial sales block can be referenced by a complete child block.
  // Shorten the retained child prefix to avoid dangling foreign keys.
  const sales = keep.get("sales") ?? 0;
  if (sales < source.sales.length) {
    for (const k of ["payments", "sale_items"]) {
      if (!keep.has(k)) continue;
      const [row] = await q(
        `with cutoff as (select seq from sales where shop_id=$1 order by seq offset $2 limit 1),
 first_child as (select min(c.seq) as pos from ${k} c join sales s on s.shop_id=c.shop_id and s.id=c.sale_id where c.shop_id=$1 and s.seq>=(select seq from cutoff))
 select (count(*)/512)::int n from ${k} where shop_id=$1 and seq<(select pos from first_child)`,
        [shop, sales * 512],
      );
      keep.set(k, Math.min(keep.get(k)!, row.n));
    }
  }
  return keep;
}
export async function restoreBlocks(
  q: SQL,
  shop: string,
  b: RecordRow,
  keep: Map<string, number>,
) {
  for (const k of keys) {
    const parts = b.parts[k].slice(keep.get(k) ?? 0);
    if (!parts.length) continue;
    if (ancillary.includes(k)) {
      const cols = fields(k);
      await q(
        `insert into ${k} (${cols}) overriding system value select ${cols
          .split(",")
          .map((c) => "x." + c)
          .join(",")}${readParts}
 cross join lateral jsonb_populate_record(null::${k},r.value) x order by i,j`,
        [shop, parts],
      );
    } else {
      await q(
        `insert into ${k}(shop_id,id,body) select $1,(r.value->>'id')::uuid,r.value${readParts} order by i,j`,
        [shop, parts],
      );
    }
  }
  await reconcile(q, shop);
  const restored = await capture(q, shop);
  check(
    restored.hash === b.hash,
    "Invalid backup. Restored records did not match.",
  );
}

export async function repack(
  q: SQL,
  shop: string,
  copy: RecordRow,
  summary: RecordRow,
) {
  const parts: Manifest = {};
  for (const table of keys) {
    const rows = ancillary.includes(table)
      ? copy.extra[table]
      : copy.data[table];
    parts[table] = [];
    for (let i = 0; i < rows.length; i += 512) {
      const [part] = await q(
        `with chunk as (select $2::jsonb as payload),
     saved as (insert into backup_blocks(shop_id,hash,payload) select $1,${hash},payload from chunk on conflict do nothing)
     select ${hash} as hash from chunk`,
        [shop, JSON.stringify(rows.slice(i, i + 512))],
      );
      parts[table].push(part.hash);
    }
  }
  const body = { version: 2, parts, hash: checksum(shop, parts), summary };
  await verifyBlocks(q, shop, body);
  return body;
}
