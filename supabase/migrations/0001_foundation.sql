-- Phase 1: one shared household for Kathi and Kevin, profiles, and RLS helpers.

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Mäuschen & Herz',
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  household_id uuid not null references public.households (id) on delete cascade,
  display_name text not null,
  avatar_emoji text not null default '💗',
  color text not null default '#e11d48',
  push_subscription jsonb,
  created_at timestamptz not null default now()
);

-- The household of the signed-in user; used by every RLS policy.
create or replace function public.my_household_id()
returns uuid
language sql stable security definer set search_path = public
as $$ select household_id from public.profiles where id = auth.uid() $$;

alter table public.households enable row level security;
alter table public.profiles enable row level security;

create policy "household members read household" on public.households
  for select using (id = public.my_household_id());

create policy "household members read profiles" on public.profiles
  for select using (household_id = public.my_household_id());

create policy "users update own profile" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

alter publication supabase_realtime add table public.profiles;
