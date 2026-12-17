-- Phase 6: kisses, hugs and licks between partners, plus server-only secrets
create table public.connection_events (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household_id() references public.households (id) on delete cascade,
  from_user uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  to_user uuid not null references public.profiles (id) on delete cascade,
  type text not null check (type in ('kiss', 'hug', 'lick')),
  sent_at timestamptz not null default now(),
  seen_at timestamptz
);

create index connection_events_household_idx on public.connection_events (household_id, sent_at desc);
create index connection_events_to_user_idx on public.connection_events (to_user, seen_at);
create index connection_events_from_user_idx on public.connection_events (from_user);

alter table public.connection_events enable row level security;
create policy "household reads connection events" on public.connection_events for select to authenticated
  using (household_id = (select private.my_household_id()));
create policy "users send connection events" on public.connection_events for insert to authenticated
  with check (household_id = (select private.my_household_id()) and from_user = (select auth.uid())
    and to_user in (select id from public.profiles where household_id = (select private.my_household_id())));
create policy "recipients mark events seen" on public.connection_events for update to authenticated
  using (to_user = (select auth.uid())) with check (to_user = (select auth.uid()));

alter table public.connection_events replica identity full;
alter publication supabase_realtime add table public.connection_events;

-- Server-only key/value store (e.g. VAPID keys), not reachable through the API.
-- Values are inserted by hand in the SQL editor and never committed:
--   insert into private.app_secrets values ('vapid_public_key', '...'), ('vapid_private_key', '...');
create table private.app_secrets (
  name text primary key,
  value text not null
);
revoke all on private.app_secrets from public, anon, authenticated;
