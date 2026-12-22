import { pruneBlocks } from "./blocks.js";
import { tables } from "../src/delta.js";
import { z } from "zod";
import { type Data, day, check } from "../src/model.js";
import {
  type Run,
  type RecordRow,
  type Identity,
  enroll,
  load,
  migrate,
  sync,
  scope,
} from "./store.js";
import { localLogin, identify, throttle } from "./auth.js";
import { digest, portal, link } from "./portal.js";
import { notify, bills, respond } from "./billing.js";
import { eraseLedger, removed, backupShop, restoreShop } from "./recovery.js";
export async function request(
  run: Run,
  input: RecordRow,
  token: string,
  ip: string,
  local = false,
) {
  const action = z.string().max(40).parse(input.action);
  const customer = ["exchange", "view", "complain", "reply", "read"].includes(
    action,
  );
  if (customer) {
    await throttle(run, ip + ":portal", 1200);
    // Bound the number of counter rows even for invalid or rotating tokens.
    const bucket = parseInt(digest(token).slice(0, 6), 16) % 65536;
    await throttle(
      run,
      "portal:" + action + ":" + bucket,
      action === "exchange" ? 10 : 120,
    );
  } else {
    const login = ["login", "register"].includes(action);
    await throttle(run, ip + (login ? ":login" : ":api"), login ? 10 : 240);
  }
  if (local && ["login", "register"].includes(action))
    return run((q) => localLogin(q, input));
  if (customer) {
    if (action === "complain" || action === "reply")
      await throttle(run, token, 6);
    return run((q) => portal(q, token, input));
  }
  const u = await identify(
    run,
    token,
    String(input.name || "Browser").slice(0, 60),
    local,
  );
  return owner(run, u, input);
}
export async function owner(run: Run, u: Identity, input: RecordRow) {
  const { action } = input;
  return run(async (q) => {
    if (action === "list")
      return {
        actor: u.actor,
        shops: await q(
          "select m.shop_id,s.body->>'name' as name from shop_memberships m join shops s using(shop_id) where m.actor=$1 and m.role='owner' and not exists(select 1 from owner_devices d where d.shop_id=m.shop_id and d.session=$2 and d.revoked)",
          [u.actor, u.device],
        ),
      };
    if (action === "logout") {
      await q(
        "update owner_devices set revoked=true where actor=$1 and session=$2",
        [u.actor, u.device],
      );
      await q("delete from logins where digest=$1", [u.device]);
      return {};
    }
    const shop = z.string().uuid().parse(input.shop);
    if (action === "stage" || action === "migrate") {
      const runId = z.string().uuid().parse(input.run);
      if (action === "stage") {
        await q(
          "insert into staging(actor,shop_id,token,part,chunk) values($1,$2,$3,$4,$5) on conflict do nothing",
          [
            u.actor,
            shop,
            runId,
            z.number().int().min(0).max(500).parse(input.part),
            z.string().max(250000).parse(input.chunk),
          ],
        );
        return {};
      }
      const parts = await q(
        "select chunk from staging where actor=$1 and shop_id=$2 and token=$3 order by part",
        [u.actor, shop, runId],
      );
      check(parts.length === input.parts, "Missing migration batch");
      const d = JSON.parse(parts.map((p) => p.chunk).join(""));
      check(d.shops[0].id === shop, "Shop mismatch");
      await q(
        "delete from staging where actor=$1 and shop_id=$2 and token=$3",
        [u.actor, shop, runId],
      );
      return migrate(q, u, d);
    }
    if (action === "eraseLedger")
      await q("delete from staging where shop_id=$1 and actor=$2", [
        shop,
        u.actor,
      ]);
    const t = await enroll(
      q,
      u,
      shop,
      ["info", "download", "page"].includes(action) ||
        (action === "sync" && Array.isArray(input.ops) && !input.ops.length),
    );
    switch (action) {
      case "eraseLedger": {
        check(
          Date.now() - (u.authenticatedAt || 0) < 300000,
          "Sign in again. In More → Sync Centre, sign out and sign back in. Delete within five minutes.",
        );
        check(
          input.confirm === "DELETE" && input.actor === u.actor,
          "Access denied",
        );
        check(
          input.epoch === t.epoch && input.cursor === t.revision,
          "Check sync. Records changed. Review the balance and try again.",
        );
        return eraseLedger(
          q,
          t,
          u,
          z.string().uuid().parse(input.id),
          z.number().int().safe().parse(input.balance),
        );
      }
      case "page": {
        const erased = (await removed(q, shop)).sort();
        const stamp = digest(
          JSON.stringify([shop, t.epoch, t.revision, erased]),
        );
        const start = z
          .number()
          .int()
          .min(0)
          .max(tables.length - 1)
          .parse(input.table);
        const after = z
          .string()
          .regex(/^\d{1,18}$/)
          .parse(input.after);
        check(
          input.stamp === stamp || (!start && after === "0" && !input.stamp),
          "Check sync. Records changed during download. Try again.",
        );
        const rows: RecordRow[] = [];
        let bytes = 0;
        for (let i = start; i < tables.length; i++) {
          const key = tables[i];
          const page = await q(
            "select seq::text as pos,body from " +
              key +
              " where shop_id=$1 and seq>$2 order by seq limit $3",
            [shop, i === start ? after : "0", 3001 - rows.length],
          );
          for (const row of page) {
            bytes += Buffer.byteLength(JSON.stringify(row.body)) + 64;
            if (rows.length && (bytes > 1200000 || rows.length >= 3000)) {
              const last = rows.at(-1)!;
              return {
                stamp,
                rows,
                next: { table: last.table, after: last.pos },
              };
            }
            rows.push({ table: i, pos: row.pos, body: row.body });
          }
        }
        return { stamp, rows, erased, cursor: t.revision, epoch: t.epoch };
      }
      case "download":
        return {
          data: await load(q, shop),
          erased: await removed(q, shop),
          cursor: t.revision,
          epoch: t.epoch,
        };
      case "sync": {
        const ops = z
          .array(
            z.object({
              id: z.string().uuid(),
              shop: z.string().uuid(),
              actor: z.string().uuid(),
              base: z.number().int().min(0),
              device: z.string().uuid(),
              at: z.iso.datetime(),
              action: z.string(),
              tries: z.number(),
              patch: z.any(),
            }),
          )
          .max(30)
          .parse(input.ops);
        const erased = await removed(q, shop);
        if (erased.length) {
          check(
            Array.isArray(input.erased),
            "Check for an app update before syncing",
          );
          const missing = erased.filter((id) => !input.erased.includes(id));
          if (missing.length) return { erase: missing };
          for (const op of ops)
            check(
              !op.patch.customers?.some((c: RecordRow) =>
                erased.includes(c.id),
              ),
              "Check sync. This ledger was permanently deleted.",
            );
        }
        const current: {
          data?: Data;
          accounts?: Set<string>;
          added?: string[];
        } = {};
        const result = await sync(
          q,
          u,
          t,
          ops,
          z.number().int().min(0).parse(input.cursor),
          input.epoch,
          current,
        );
        if (current.added?.length) {
          for (const op of ops.filter((o) => current.added?.includes(o.id)))
            for (const p of op.patch.payments || [])
              if (p.customer)
                await notify(q, shop, p.customer, p.id, "Payment recorded");
          if (
            (current.data || current.accounts?.size) &&
            (await q("select 1 from bills where shop_id=$1 limit 1", [shop]))
              .length
          )
            await bills(
              q,
              shop,
              day(),
              current.data,
              current.accounts ? [...current.accounts] : undefined,
            );
        }
        return result;
      }
      case "info":
        return {
          devices: await q(
            "select name,session,last_seen,revoked,session=$1 as current from owner_devices order by last_seen desc",
            [u.device],
          ),
          links: await q(
            "select customer_id,last_seen,expires from links where not revoked and (expires is null or expires>now())",
          ),
          issues: await q(
            "select id,body,state,created_at from complaints order by seq desc limit 200",
          ),
          bills: await q(
            "select id,body,version,created_at from bills order by seq desc limit 1000",
          ),
          messages: await q(
            "select id,body from messages where customer_id is null order by seq desc limit 100",
          ),
          backupFailure: (
            await q(
              "select body->>'failedAt' as failed from operations where shop_id=$1 and key='daily-backup-status'",
              [shop],
            )
          )[0]?.failed,
          backups: await q(
            "select id,created_at,body->>'version' as version,body->'summary' as summary from backups order by seq desc",
          ),
          prefs: (await q("select body from preferences"))[0]?.body,
          announcements: await q(
            "select body from announcements order by seq desc limit 100",
          ),
        };
      case "revoke":
        await q("update owner_devices set revoked=true where session=$1", [
          input.session,
        ]);
        return {};
      case "link":
        return link(
          q,
          shop,
          z.string().uuid().parse(input.customer),
          z.number().int().min(0).max(3650).parse(input.days),
          !!input.revoke,
        );
      case "respond":
        await respond(q, shop, u, null, input);
        return {};
      case "bill":
        return { count: await bills(q, shop) };
      case "backup":
        return { id: await backupShop(q, shop) };
      case "restore":
        check(
          Date.now() - (u.authenticatedAt || 0) < 300000,
          "Sign in again before restoring a backup",
        );
        return restoreShop(q, shop, z.string().uuid().parse(input.id), u.actor);
      case "announce": {
        const body = z
          .object({
            text: z.string().trim().min(1).max(800),
            publish: z.iso.date(),
          })
          .parse(input);
        await q("insert into announcements(shop_id,body) values($1,$2)", [
          shop,
          JSON.stringify(body),
        ]);
        return {};
      }
      case "preferences": {
        const prefs = z
          .object({
            grace: z.number().int().min(0),
            every: z.number().int().positive(),
            min: z.number().int().nonnegative(),
            cutoff: z.number().int().min(0).max(28),
            hour: z.number().int().min(0).max(23),
            retention: z.number().int().min(1).max(365),
            disabled: z.array(z.string().uuid()),
            allMonthly: z.boolean(),
          })
          .parse(input.prefs);
        await q(
          "insert into preferences(shop_id,body) values($1,$2) on conflict(shop_id) do update set body=excluded.body",
          [shop, JSON.stringify(prefs)],
        );
        return {};
      }
      case "subscribe": {
        const key = digest(u.device);
        if (!input.sub) {
          await q("delete from subscriptions where key=$1", [key]);
          return {};
        }
        const sub = z
          .object({
            endpoint: z.string().url().max(2000),
            keys: z.object({
              p256dh: z.string().max(256),
              auth: z.string().max(256),
            }),
          })
          .parse(input.sub);
        const url = new URL(sub.endpoint);
        check(
          url.protocol === "https:" &&
            !url.port &&
            !url.username &&
            !url.password &&
            /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[\w-]+\.notify\.windows\.com)$/.test(
              url.hostname,
            ),
          "Unsupported push service",
        );
        await q(
          "insert into subscriptions(shop_id,key,body) values($1,$2,$3) on conflict(shop_id,key) do update set body=excluded.body",
          [shop, key, JSON.stringify({ sub, device: u.device })],
        );
        return {};
      }
      default:
        throw Error("Invalid action");
    }
  });
}
export async function schedule(
  run: Run,
  publish?: (shops: string[]) => Promise<void>,
) {
  const shops = (
    await run((q) => q("select shop_id from tenants order by shop_id"))
  ).map((x) => String(x.shop_id));
  if (publish) await publish(shops);
  else for (const shop of shops) await daily(run, shop);
  await run((q) =>
    q("delete from staging where created_at<now()-interval '24 hours'"),
  );
  return { shops: shops.length };
}
export async function daily(run: Run, s: string, date = day()) {
  try {
    await run(async (q) => {
      await scope(q, s);
      await bills(q, s, date);
      const prefs = (await q("select body from preferences"))[0]?.body;
      if (
        !(
          await q(
            "select 1 from backups where shop_id=$1 and created_at>=($2::date::timestamp at time zone 'Asia/Kolkata')",
            [s, date],
          )
        ).length
      ) {
        await backupShop(q, s);
        await notify(q, s, null, "backup:" + date, "Backup created");
        await q(
          "delete from backups where created_at<now()-$1::int*interval '1 day'",
          [prefs?.retention || 30],
        );
        await pruneBlocks(q, s);
      }
      for (const a of await q(
        "select id from announcements where body->>'publish'=$1",
        [date],
      ))
        await notify(q, s, null, a.id, "Announcement published");
      await q(
        "delete from operations where shop_id=$1 and key='daily-backup-status'",
        [s],
      );
    });
  } catch (error) {
    await run(async (q) => {
      await scope(q, s);
      await q(
        "insert into operations(shop_id,key,body) values($1,'daily-backup-status',jsonb_build_object('failedAt',now())) on conflict(shop_id,key) do update set body=excluded.body",
        [s],
      );
    }).catch(() => {});
    throw error;
  }
}
