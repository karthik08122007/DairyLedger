begin;
set local lock_timeout='750ms';
set local statement_timeout='8s';
set local search_path=pg_catalog;
-- Content is unique only inside a shop. No public API grants.
create table dairy.backup_blocks(
 shop_id uuid not null references dairy.tenants(shop_id),
 hash text not null,
 payload jsonb not null,
 primary key(shop_id,hash),
 check(jsonb_typeof(payload)='array')
);
alter table dairy.backup_blocks enable row level security;
create policy scope on dairy.backup_blocks to dairy_runtime
 using(shop_id=(select dairy.authorized_shop()))
 with check(shop_id=(select dairy.authorized_shop()));
revoke all on dairy.backup_blocks from public;
grant select,insert,delete on dairy.backup_blocks to dairy_runtime;
commit;
