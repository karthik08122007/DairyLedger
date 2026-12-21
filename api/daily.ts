import { z } from "zod";
import { run } from "../server/database.js";
import { queue } from "../server/jobs.js";
import { daily } from "../server/service.js";
import { dispatch } from "../server/push.js";
export default queue.handleNodeCallback(async (payload) => {
  const { shop, date } = z
    .object({ shop: z.string().uuid(), date: z.iso.date() })
    .parse(payload);
  await daily(run, shop, date);
  await dispatch(run, shop);
});
