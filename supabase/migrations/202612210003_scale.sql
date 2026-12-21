begin;
set local lock_timeout = '750ms';
set local statement_timeout = '8s';
set local search_path = pg_catalog;
create index if not exists logins_actor_idx on dairy.logins(actor);
create index if not exists owner_devices_actor_idx on dairy.owner_devices(shop_id,actor);
create index if not exists payments_sale_idx on dairy.payments(shop_id,sale_id);
create index if not exists portal_sessions_link_idx on dairy.portal_sessions(shop_id,link_id);
create index if not exists sale_items_product_idx on dairy.sale_items(shop_id,product_id);
create index if not exists sale_items_sale_idx on dairy.sale_items(shop_id,sale_id);

-- Check the same role, device and shop once per statement. A missing context
-- produces NULL and cannot match a tenant row. Preserve both read and write checks.
do $upgrade$
declare
  target text;
  predicate text := $policy$shop_id = (select case
    when dairy.allowed(nullif(current_setting('dairy.shop', true),'')::uuid)
    then nullif(current_setting('dairy.shop', true),'')::uuid end)$policy$;
  changed integer := 0;
begin
  for target in select tablename from pg_policies
    where schemaname='dairy' and policyname='scope' and cmd='ALL'
    and roles='{dairy_runtime}' and qual='dairy.allowed(shop_id)' and with_check=qual
    order by tablename
  loop
    execute format('alter policy scope on dairy.%I using (%s) with check (%s)',target,predicate,predicate);
    changed := changed+1;
  end loop;
  if changed <> 35 then raise exception 'Unexpected policy baseline (%). No changes applied.',changed; end if;
end
$upgrade$;
commit;
