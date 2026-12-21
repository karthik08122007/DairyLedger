import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { check, day, uid, item, qty, money } from "../src/model.js";
import { report } from "../src/report.js";
import { notify, respond } from "./billing.js";
import { tables } from "../src/delta.js";
import type { Data } from "../src/model.js";
import { scope, type SQL, type RecordRow } from "./store.js";
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
export const secret = () => randomBytes(32).toString("base64url");
export async function link(
  q: SQL,
  shop: string,
  id: string,
  days: number,
  revoke: boolean,
) {
  check(
    (
      await q(
        "select 1 from customers where shop_id=$1 and id=$2 and body->>'archived'='false'",
        [shop, id],
      )
    ).length,
    "Inactive account",
  );
  await q("update links set revoked=true where shop_id=$1 and customer_id=$2", [
    shop,
    id,
  ]);
  await q("delete from portal_sessions where shop_id=$1 and customer_id=$2", [
    shop,
    id,
  ]);
  if (revoke) return {};
  const token = secret();
  await q(
    "insert into links(shop_id,body,digest,expires) values($1,$2,$3,case when $4::int>0 then now()+$4::int*interval '1 day' end)",
    [shop, JSON.stringify({ customer: id }), digest(token), days],
  );
  return { token };
}
export async function portal(q: SQL, token: string, input: RecordRow) {
  const exchange = input.action === "exchange";
  const [access] = await q(
    exchange
      ? "select * from links where digest=$1"
      : "select l.* from portal_sessions s join links l on l.shop_id=s.shop_id and l.id=s.link_id and l.customer_id=s.customer_id where s.digest=$1 and s.expires>now()",
    [digest(token)],
  );
  check(access, "Link expired or revoked");
  const shop = access.shop_id,
    id = access.customer_id;
  await scope(
    q,
    shop,
    undefined,
    ["exchange", "view", "read"].includes(input.action),
  );
  check(
    (
      await q(
        "select 1 from links where id=$1 and not revoked and (expires is null or expires>now())",
        [access.id],
      )
    ).length,
    "Link expired or revoked",
  );
  const [customer] = await q(
    "select body from customers where shop_id=$1 and id=$2 and body->>'archived'='false'",
    [shop, id],
  );
  check(customer, "Account closed");
  const c = customer.body;
  if (exchange) {
    const session = secret();
    await q(
      "insert into portal_sessions(shop_id,body,digest,link_id,expires) values($1,$2,$3,$4,now()+interval '30 minutes')",
      [shop, JSON.stringify({ customer: id }), digest(session), access.id],
    );
    await q("update links set last_seen=now() where id=$1", [access.id]);
    return { session };
  }
  // report needs only this customer's transactions, products and shop settings.
  const data: RecordRow = {};
  for (const key of tables) data[key] = [];
  data.customers = [c];
  const sources = [
    "shops",
    "products",
    "settings",
    "sales",
    "adjustments",
    "payments",
    "ledger_entries",
    "audit_logs",
    "sale_items",
  ];
  const query =
    sources
      .map(
        (k) =>
          "select '" +
          k +
          "' as source,seq,body from " +
          k +
          " where shop_id=$1" +
          (["shops", "products", "settings"].includes(k)
            ? ""
            : k === "sale_items"
              ? " and sale_id in (select id from sales where shop_id=$1 and customer_id=$2)"
              : k === "audit_logs"
                ? " and body->>'original' in (select body->>'ref' from ledger_entries where shop_id=$1 and customer_id=$2)"
                : " and customer_id=$2"),
      )
      .join(" union all ") + " order by source,seq";
  for (const row of await q(query, [shop, id])) data[row.source].push(row.body);
  const d = data as Data;
  const r = report(d);
  if (input.action === "reply") await respond(q, shop, null, id, input);
  if (input.action === "complain") {
    const body = z
      .object({
        ref: z.string().uuid(),
        line: z.string().uuid().optional(),
        category: z.string().min(2).max(60),
        actual: z.number().int().min(0).max(10000000).optional(),
        description: z.string().trim().min(1).max(1800),
        image: z
          .string()
          .max(400000)
          .regex(/^data:image\/(jpeg|png);base64,[a-zA-Z0-9+/=]+$/)
          .optional(),
      })
      .parse(input);
    const e = r.account(id).find((x) => x.ref === body.ref);
    check(e, "Unknown purchase");
    const l = e.lines.find((x) => x.id === body.line);
    if (body.line) check(l, "Unknown line");
    const disputed =
      l && body.actual !== undefined
        ? l.amount -
          (body.actual ? item(l.product, l.rate, body.actual).amount : 0)
        : 0;
    const reference = "CMP-" + day().slice(0, 4) + "-" + uid().slice(0, 8);
    const details = {
      ...body,
      actual: body.actual ?? null,
      customer: id,
      reference,
      date: e.date,
      recorded: l || { paid: e.paid, total: e.total },
      disputed,
      history: [],
    };
    if (body.image) {
      const buf = Buffer.from(body.image.split(",")[1], "base64");
      check(
        body.image.startsWith("data:image/png")
          ? buf.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
          : buf.subarray(0, 3).toString("hex") === "ffd8ff",
        "Unsupported attachment",
      );
    }
    check(
      (
        await q(
          "insert into complaints(shop_id,key,state,body) values($1,$2,'Pending',$3) on conflict do nothing returning id",
          [
            shop,
            [id, e.ref, l?.id, body.category].join(":"),
            JSON.stringify(details),
          ],
        )
      ).length,
      "Already reported",
    );
    await notify(q, shop, null, reference, "New complaint · " + reference);
  }
  if (input.action === "read")
    await q(
      "update messages set body=body||'{\"read\":true}' where customer_id=$1 and id=$2",
      [id, input.id],
    );
  const entries = r.all
    .filter((e) => e.customer === id && !e.adj)
    .map((e) => ({
      ref: e.ref,
      date: e.date,
      at: e.created_at,
      total: e.total,
      paid: e.paid,
      method: e.method,
      voided: e.voided,
      lines: e.lines.map((l) => {
        const i = d.products.findIndex((p) => p.id === l.product);
        return {
          id: l.id,
          name: d.products[i].name,
          i,
          quantity: l.quantity,
          amount: l.amount,
          rate: l.rate,
          text:
            qty(i, l.quantity) +
            " · " +
            money(l.rate) +
            " / " +
            (i === 2 ? "kg" : "L"),
        };
      }),
    }));
  return {
    name: c.name,
    no: c.no,
    shop: d.shops[0].name,
    phone: d.shops[0].mobile,
    balance: r.bal(id),
    entries,
    bills: await q(
      "select id,body,version,created_at from bills where customer_id=$1 order by seq desc",
      [id],
    ),
    issues: await q(
      "select id,state,body,created_at from complaints where customer_id=$1 order by seq desc",
      [id],
    ),
    messages: await q(
      "select id,body from messages where customer_id=$1 and body->>'settled' is null order by seq desc limit 60",
      [id],
    ),
    announcements: await q(
      "select body from announcements where body->>'publish'<=$1 order by seq desc limit 10",
      [day()],
    ),
  };
}
