import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import type { Run } from "./store.js";
export async function localDb(path?: string) {
  const db = new PGlite(path);
  if (
    !(await db.query("select 1 from pg_namespace where nspname='dairy'")).rows
      .length
  )
    await db.exec(
      readFileSync("supabase/migrations/202612190001_dairy.sql", "utf8"),
    );
  if (
    !(await db.query("select 1 from pg_roles where rolname='dairy_api'")).rows
      .length
  )
    await db.exec(
      readFileSync("supabase/migrations/202612190002_server.sql", "utf8"),
    );
  if (
    !(
      await db.query<{ idx: string | null }>(
        "select to_regclass('dairy.portal_sessions_link_idx') as idx",
      )
    ).rows[0]?.idx
  )
    await db.exec(
      readFileSync("supabase/migrations/202612210003_scale.sql", "utf8"),
    );
  if (
    !(
      await db.query(
        "select 1 from pg_proc where pronamespace='dairy'::regnamespace and proname='authorized_shop'",
      )
    ).rows.length
  )
    await db.exec(
      readFileSync("supabase/migrations/202612210004_scope.sql", "utf8"),
    );
  if (
    !(
      await db.query(
        "select 1 from pg_class where relnamespace='dairy'::regnamespace and relname='backup_blocks'",
      )
    ).rows.length
  )
    await db.exec(
      readFileSync("supabase/migrations/202612220005_reliability.sql", "utf8"),
    );
  const run: Run = (fn) =>
    db.transaction(async (tx) => {
      await tx.exec("set local search_path=dairy,public");
      return fn(
        async (sql, args = []) =>
          (await tx.query<Record<string, unknown>>(sql, args)).rows,
      );
    });
  return { db, run };
}
