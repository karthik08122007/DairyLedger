import { Queue } from "@vercel/queue";
import { day } from "../src/model.js";
export const queue = new Queue({ region: "bom1" });
export async function publish(shops: string[], send = queue.sendBatch) {
  const date = day();
  let failed = 0;
  for (let i = 0; i < shops.length; i += 50) {
    let pending = shops
      .slice(i, i + 50)
      .map((shop) => ({
        payload: { shop, date },
        idempotencyKey: date + "-" + shop,
      }));
    for (let attempt = 0; attempt < 3 && pending.length; attempt++) {
      if (attempt)
        await new Promise((resolve) => setTimeout(resolve, 250 * attempt));
      try {
        const results = await send("dairy-daily", pending);
        pending = pending.filter(
          (_, i) => !results[i] || results[i].status === "failed",
        );
      } catch {
        console.warn("Daily queue publish failed", attempt + 1);
      }
    }
    failed += pending.length;
  }
  if (failed) {
    console.error("Unqueued daily jobs", failed);
    throw Error("Daily queue incomplete");
  }
}
