import * as webpush from "web-push";
import { scope, type Run } from "./store.js";
export async function dispatch(run: Run) {
  const {
    VAPID_PUBLIC_KEY: pub,
    VAPID_PRIVATE_KEY: priv,
    VAPID_CONTACT: contact,
  } = process.env;
  if (!pub || !priv || !contact) return "not configured";
  webpush.setVapidDetails(contact, pub, priv);
  const shops = await run((q) => q("select shop_id from tenants"));
  let accepted = 0;
  for (const { shop_id: s } of shops)
    await run(async (q) => {
      await scope(q, s);
      const hour = new Date(Date.now() + 19800000).getUTCHours();
      if (hour < 8 || hour >= 20) return;
      const jobs = await q(
        `select sub.id,sub.body,m.id::text||':'||sub.id::text as key from subscriptions sub join owner_devices dev on dev.session=sub.body->>'device' and not dev.revoked join messages m on m.customer_id is null and m.created_at>=sub.created_at left join deliveries d on d.key=m.id::text||':'||sub.id::text where coalesce(d.body->>'state','retry')='retry' and coalesce((d.body->>'tries')::int,0)<4 limit 20`,
      );
      for (const job of jobs) {
        let state = "retry";
        try {
          await webpush.sendNotification(
            job.body.sub,
            JSON.stringify({
              title: "DairyLedger",
              body: "Open your shop to see updates.",
            }),
            { timeout: 3000 },
          );
          state = "accepted";
          accepted++;
        } catch (e) {
          if ([404, 410].includes((e as { statusCode: number }).statusCode)) {
            state = "expired";
            await q("delete from subscriptions where id=$1", [job.id]);
          }
        }
        await q(
          "insert into deliveries(shop_id,key,body) values($1,$2,jsonb_build_object('state',$3::text,'tries',1)) on conflict(shop_id,key) do update set body=excluded.body||jsonb_build_object('tries',(deliveries.body->>'tries')::int+1)",
          [s, job.key, state],
        );
      }
    });
  return { accepted };
}
