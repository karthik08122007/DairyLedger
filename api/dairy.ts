import { run } from "../server/database.js";
import { publish } from "../server/jobs.js";
import type { IncomingMessage, ServerResponse } from "node:http";
import { handler } from "../server/http.js";
const serve = handler(run, false, publish);
export default async function dairy(req: IncomingMessage, res: ServerResponse) {
  if (
    !process.env.DB_CA_BASE64 ||
    !process.env.DATABASE_URL ||
    !process.env.SUPABASE_URL ||
    !process.env.SUPABASE_PUBLISHABLE_KEY ||
    !process.env.APP_ORIGIN
  ) {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Type", "application/json");
    res.statusCode = 503;
    res.end(
      JSON.stringify({
        error: "Cloud is not configured. Local billing is available.",
      }),
    );
    return;
  }
  await serve(req, res);
}
