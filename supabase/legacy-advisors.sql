-- Only for the older milk-billing schema. Do not apply to new DairyLedger databases.
begin;
set local lock_timeout='750ms';
set local statement_timeout='8s';
set local search_path=pg_catalog;
-- Anonymous calls to these four functions already fail the internal role checks.
-- Keep existing explicit authenticated and service_role grants.
revoke execute on function public.owner_change_pin(text),public.owner_delete_customer(uuid,uuid),
  public.owner_resolve_correction(uuid,public.correction_status),
  public.owner_save_onboarding(text,text,text,text,text) from public,anon;
revoke execute on function public.rls_auto_enable() from public,anon,authenticated;

-- Preserve the exact union of permissive policies for each command.
drop policy shop_settings_private_owner_only on public.shop_settings_private;
alter policy shop_private_owner_update on public.shop_settings_private
 using(owner_user_id=(select auth.uid())) with check(owner_user_id=(select auth.uid()));
create policy private_owner_read on public.shop_settings_private for select to authenticated
 using(owner_user_id=(select auth.uid()) and (select public.is_owner()));
create policy private_owner_create on public.shop_settings_private for insert to authenticated
 with check(owner_user_id=(select auth.uid()) and (select public.is_owner()));
create policy private_owner_remove on public.shop_settings_private for delete to authenticated
 using(owner_user_id=(select auth.uid()) and (select public.is_owner()));

drop policy shop_public_owner_update on public.shop_settings_public;
alter policy shop_settings_public_owner_write on public.shop_settings_public
 using((select public.is_owner())) with check((select public.is_owner()));

drop policy staff_owner_all on public.staff;
alter policy staff_self_select on public.staff
 using(user_id=(select auth.uid()) or (select public.is_owner()));
create policy staff_owner_create on public.staff for insert to authenticated with check((select public.is_owner()));
create policy staff_owner_edit on public.staff for update to authenticated using((select public.is_owner())) with check((select public.is_owner()));
create policy staff_owner_remove on public.staff for delete to authenticated using((select public.is_owner()));

create index if not exists corrections_requested_by_idx on public.corrections(requested_by);
create index if not exists daily_close_closed_by_idx on public.daily_close(closed_by);
create index if not exists entries_product_idx on public.entries(product_id);
create index if not exists payments_recorded_by_idx on public.payments(recorded_by);
create index if not exists price_history_changed_by_idx on public.price_history(changed_by);
create index if not exists price_history_product_idx on public.price_history(product_id);
create index if not exists staff_user_idx on public.staff(user_id);
-- Abort the entire change if legitimate role grants are not preserved.
do $check$
declare fn text;
begin
  foreach fn in array array['public.owner_change_pin(text)','public.owner_delete_customer(uuid,uuid)',
    'public.owner_resolve_correction(uuid,public.correction_status)','public.owner_save_onboarding(text,text,text,text,text)']
  loop
    if has_function_privilege('anon',fn,'execute') or not has_function_privilege('authenticated',fn,'execute')
      then raise exception 'Owner function grant mismatch'; end if;
  end loop;
  if not has_function_privilege('anon','public.kiosk_lookup_customer(integer)','execute')
    or not has_function_privilege('anon','public.kiosk_insert_entry(uuid,uuid,numeric,numeric,text)','execute')
    then raise exception 'Kiosk permissions changed'; end if;
end $check$;
commit;
