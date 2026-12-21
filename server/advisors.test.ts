import { test, expect } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { bounded, Busy } from "./capacity.js";
import type { Run } from "./store.js";

test("queued checkouts release on failure and reject overflow without starting work", async () => {
  const direct: Run = (fn) => fn(async () => []);
  const run = bounded(direct, 1, 1000, 1);
  let release!: () => void;
  const hold = run(
    async () =>
      new Promise<void>((resolve) => {
        release = resolve;
      }),
  );
  const queued = run(async () => {
    throw new Error("test failure");
  });
  await expect(run(async () => 1)).rejects.toBeInstanceOf(Busy);
  release();
  await hold;
  await expect(queued).rejects.toThrow("test failure");
  expect(await run(async () => 2)).toBe(2);
});

test("legacy owner, kiosk and staff access remains equivalent for supported operations", async () => {
  const pg = new PGlite();
  try {
    await pg.exec(`
 create role anon;create role authenticated;create schema auth;
 create function auth.uid() returns int language sql stable as $$ select current_setting('test.id')::int $$;
 grant usage on schema auth to authenticated;
 create table staff(user_id int,owner boolean);
 create table shop_settings_private(owner_user_id int);
 create table shop_settings_public(id int);
 insert into staff values(1,true),(2,false);
 insert into shop_settings_private values(1),(2);
 insert into shop_settings_public values(1);
 create function is_owner() returns boolean security definer stable language sql as $$ select exists(select from public.staff where owner and user_id=auth.uid()) $$;
 alter table staff enable row level security;
 alter table shop_settings_private enable row level security;
 alter table shop_settings_public enable row level security;
 grant all on staff,shop_settings_private,shop_settings_public to authenticated;
 grant select on shop_settings_public to anon;
 create policy staff_owner_all on staff to authenticated using(is_owner()) with check(is_owner());
 create policy staff_self_select on staff for select to authenticated using(user_id=auth.uid());
 create policy shop_private_owner_update on shop_settings_private for update to authenticated using(owner_user_id=auth.uid()) with check(owner_user_id=auth.uid());
 create policy shop_settings_private_owner_only on shop_settings_private to authenticated using(owner_user_id=auth.uid() and is_owner()) with check(owner_user_id=auth.uid() and is_owner());
 create policy shop_public_owner_update on shop_settings_public for update to authenticated using(is_owner()) with check(is_owner());
 create policy shop_settings_public_owner_write on shop_settings_public to authenticated using(is_owner()) with check(is_owner());
 create policy shop_settings_public_anon_select on shop_settings_public for select to anon using(true);
 create table corrections(requested_by int);create table daily_close(closed_by int);create table entries(product_id int);
 create table payments(recorded_by int);create table price_history(changed_by int,product_id int);
 create type correction_status as enum ('pending');
 `);
    const functions = [
      "owner_change_pin(text)",
      "owner_delete_customer(uuid,uuid)",
      "owner_resolve_correction(uuid,public.correction_status)",
      "owner_save_onboarding(text,text,text,text,text)",
    ];
    for (const f of [
      ...functions,
      "rls_auto_enable()",
      "kiosk_lookup_customer(integer)",
      "kiosk_insert_entry(uuid,uuid,numeric,numeric,text)",
      "verify_owner_pin(text)",
    ]) {
      await pg.exec(
        "create function " +
          f +
          " returns int language sql as $$select 1$$; grant execute on function " +
          f +
          " to authenticated;",
      );
    }
    async function permissions() {
      const results = [];
      for (const id of [1, 2, 3]) {
        for (const [table, field] of [
          ["staff", "user_id"],
          ["shop_settings_private", "owner_user_id"],
          ["shop_settings_public", "id"],
        ]) {
          for (const statement of [
            "select * from " + table,
            "update " + table + " set " + field + "=" + field + " returning *",
            "delete from " + table + " returning *",
            "insert into " +
              table +
              "(" +
              field +
              ") values(" +
              id +
              ") returning *",
          ]) {
            await pg.exec(
              "begin;set local role authenticated;set local test.id='" +
                id +
                "'",
            );
            try {
              results.push((await pg.query(statement)).rows);
            } catch (e) {
              if ((e as { code: string }).code !== "42501") throw e;
              results.push("denied");
            } finally {
              await pg.exec("rollback");
            }
          }
        }
      }
      await pg.exec("begin;set local role anon");
      results.push((await pg.query("select * from shop_settings_public")).rows);
      await pg.exec("rollback");
      return results;
    }
    const before = await permissions();
    await pg.exec(readFileSync("supabase/legacy-advisors.sql", "utf8"));
    expect(await permissions()).toEqual(before);
    for (const f of functions) {
      expect(
        (
          await pg.query(
            "select has_function_privilege('anon',$1,'execute') as guest,has_function_privilege('authenticated',$1,'execute') as signed",
            [f],
          )
        ).rows[0],
      ).toEqual({ guest: false, signed: true });
    }
    for (const f of [
      "kiosk_lookup_customer(integer)",
      "kiosk_insert_entry(uuid,uuid,numeric,numeric,text)",
      "verify_owner_pin(text)",
    ]) {
      expect(
        (
          await pg.query(
            "select has_function_privilege('anon',$1,'execute') as guest",
            [f],
          )
        ).rows[0],
      ).toEqual({ guest: true });
    }
  } finally {
    await pg.close();
  }
}, 60000);
