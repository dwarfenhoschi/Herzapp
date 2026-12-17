-- Phase 2: shared checklists (Todo, Zu besprechen, Zu planen)
create table public.list_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household_id() references public.households (id) on delete cascade,
  list_kind text not null check (list_kind in ('todo', 'discuss', 'schedule')),
  text text not null check (length(trim(text)) > 0),
  position double precision not null default extract(epoch from now()),
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  completed_by uuid references public.profiles (id) on delete set null,
  completed_at timestamptz,
  updated_at timestamptz not null default now()
);

create index list_items_household_kind_idx on public.list_items (household_id, list_kind, position);
create index list_items_created_by_idx on public.list_items (created_by);
create index list_items_completed_by_idx on public.list_items (completed_by);

alter table public.list_items enable row level security;

create policy "household reads list items" on public.list_items
  for select to authenticated using (household_id = (select private.my_household_id()));
create policy "household adds list items" on public.list_items
  for insert to authenticated with check (household_id = (select private.my_household_id()) and created_by = (select auth.uid()));
create policy "household updates list items" on public.list_items
  for update to authenticated using (household_id = (select private.my_household_id()))
  with check (household_id = (select private.my_household_id()));
create policy "household deletes list items" on public.list_items
  for delete to authenticated using (household_id = (select private.my_household_id()));

create or replace function private.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

create trigger list_items_touch before update on public.list_items
  for each row execute function private.touch_updated_at();

alter table public.list_items replica identity full;
alter publication supabase_realtime add table public.list_items;
