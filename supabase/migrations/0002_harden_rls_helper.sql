-- Advisor fixes: private helper schema, (select auth.uid()) in policies, FK index.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.my_household_id()
returns uuid
language sql stable security definer set search_path = ''
as $$ select household_id from public.profiles where id = (select auth.uid()) $$;

revoke all on function private.my_household_id() from public, anon;
grant execute on function private.my_household_id() to authenticated;

alter policy "household members read household" on public.households
  to authenticated using (id = (select private.my_household_id()));
alter policy "household members read profiles" on public.profiles
  to authenticated using (household_id = (select private.my_household_id()));
alter policy "users update own profile" on public.profiles
  to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

revoke all on function public.my_household_id() from public, anon, authenticated;
create index if not exists profiles_household_id_idx on public.profiles (household_id);
