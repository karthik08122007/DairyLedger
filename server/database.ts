import { attachDatabasePool } from "@vercel/functions";
import { bounded, Busy } from "./capacity.js";
import { Pool } from "pg";
import type { Run } from "./store.js";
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
  max: 2,
  connectionTimeoutMillis: 8000,
  idleTimeoutMillis: 10000,
});
attachDatabasePool(pool);
const transaction: Run = async (fn) => {
  const db = await pool.connect().catch((error) => {
    if (
      error.code === "53300" ||
      /timeout exceeded when trying to connect/.test(error.message)
    )
      throw new Busy();
    throw error;
  });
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

export const run = bounded(transaction);
