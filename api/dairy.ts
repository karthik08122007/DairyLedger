import { Pool } from "pg";
import type { IncomingMessage, ServerResponse } from "node:http";
import { handler } from "../server/http.js";
import type { Run } from "../server/store.js";
for (const key of [
  "DATABASE_URL",
  "SUPABASE_URL",
  "SUPABASE_PUBLISHABLE_KEY",
  "APP_ORIGIN",
  "CRON_SECRET",
  "VAPID_PRIVATE_KEY",
  "VAPID_PUBLIC_KEY",
  "VAPID_CONTACT",
]) {
  if (process.env[key]) process.env[key] = process.env[key]!.trim();
}
const pool = new Pool({
  ssl: {
    ca: Buffer.from(process.env.DB_CA_BASE64 || "", "base64").toString("utf8"),
    rejectUnauthorized: true,
  },
  connectionString: process.env.DATABASE_URL,
  max: 3,
  connectionTimeoutMillis: 8000,
  idleTimeoutMillis: 10000,
});
const run: Run = async (fn) => {
  const db = await pool.connect();
  try {
    await db.query("begin");
    await db.query("set local search_path=dairy,pg_catalog");
    const result = await fn(
      async (sql, args) => (await db.query(sql, args)).rows,
    );
    await db.query("commit");
    return result;
  } catch (err) {
    await db.query("rollback");
    throw err;
  } finally {
    db.release();
  }
};
const serve = handler(run);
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
