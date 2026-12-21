begin;
set local lock_timeout='750ms';
set local statement_timeout='8s';
set local search_path=pg_catalog;
-- One uncorrelated lookup per statement. Never derive the identity from a row.
create function dairy.authorized_shop() returns uuid
language sql stable security invoker set search_path=pg_catalog as $scope$
  select case when dairy.allowed(active.id) then active.id end
  from (select nullif(current_setting('dairy.shop',true),'')::uuid as id) active
$scope$;
revoke all on function dairy.authorized_shop() from public;
grant execute on function dairy.authorized_shop() to dairy_runtime;
do $upgrade$
declare
  target text;
  changed integer:=0;
begin
  for target in select tablename from pg_policies
    where schemaname='dairy' and policyname='scope' and cmd='ALL'
      and roles='{dairy_runtime}' and qual=with_check
      and qual like '%dairy.allowed%' and qual like '%dairy.shop%'
    order by tablename
  loop
    execute format('alter policy scope on dairy.%I using (shop_id=(select dairy.authorized_shop())) with check (shop_id=(select dairy.authorized_shop()))',target);
    changed:=changed+1;
  end loop;
  if changed <> 35 then raise exception 'Unexpected policy baseline (%). No changes applied.',changed; end if;
end $upgrade$;
commit;
