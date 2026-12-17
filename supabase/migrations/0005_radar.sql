-- Phase 4: RADAR check-ins (Review, Agenda, Discuss, Action points, Reconnect)
create table public.radar_topics (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household_id() references public.households (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  emoji text not null default '💬',
  position integer not null default 100,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.radars (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household_id() references public.households (id) on delete cascade,
  date date not null default current_date,
  step smallint not null default 0 check (step between 0 and 4),
  status text not null default 'in_progress' check (status in ('in_progress', 'done')),
  review_notes text not null default '',
  reconnect_notes text not null default '',
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  updated_at timestamptz not null default now()
);

create table public.radar_agenda (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household_id() references public.households (id) on delete cascade,
  radar_id uuid not null references public.radars (id) on delete cascade,
  topic_id uuid references public.radar_topics (id) on delete set null,
  title text not null,
  emoji text not null default '💬',
  position integer not null default 0,
  notes text not null default '',
  discussed boolean not null default false
);

create table public.radar_actions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household_id() references public.households (id) on delete cascade,
  radar_id uuid not null references public.radars (id) on delete cascade,
  text text not null check (length(trim(text)) > 0),
  owner_id uuid references public.profiles (id) on delete set null,
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  completed_by uuid references public.profiles (id) on delete set null,
  completed_at timestamptz
);

create index radar_topics_household_idx on public.radar_topics (household_id, position);
create index radars_household_idx on public.radars (household_id, date desc);
create index radars_created_by_idx on public.radars (created_by);
create index radar_agenda_radar_idx on public.radar_agenda (radar_id, position);
create index radar_agenda_household_idx on public.radar_agenda (household_id);
create index radar_agenda_topic_idx on public.radar_agenda (topic_id);
create index radar_actions_radar_idx on public.radar_actions (radar_id);
create index radar_actions_household_idx on public.radar_actions (household_id);
create index radar_actions_owner_idx on public.radar_actions (owner_id);
create index radar_actions_created_by_idx on public.radar_actions (created_by);
create index radar_actions_completed_by_idx on public.radar_actions (completed_by);

do $$
declare t text;
begin
  foreach t in array array['radar_topics', 'radars', 'radar_agenda', 'radar_actions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "household reads %1$s" on public.%1$I for select to authenticated using (household_id = (select private.my_household_id()))', t);
    execute format('create policy "household adds %1$s" on public.%1$I for insert to authenticated with check (household_id = (select private.my_household_id()))', t);
    execute format('create policy "household updates %1$s" on public.%1$I for update to authenticated using (household_id = (select private.my_household_id())) with check (household_id = (select private.my_household_id()))', t);
    execute format('create policy "household deletes %1$s" on public.%1$I for delete to authenticated using (household_id = (select private.my_household_id()))', t);
    execute format('alter table public.%I replica identity full', t);
    execute format('alter publication supabase_realtime add table public.%I', t);
  end loop;
end $$;

create trigger radars_touch before update on public.radars
  for each row execute function private.touch_updated_at();

-- Standard RADAR topics (after Multiamory), seeded for every household.
insert into public.radar_topics (household_id, name, emoji, position)
select h.id, t.name, t.emoji, t.position
from public.households h,
  (values ('Gemeinsame Zeit', '⏳', 1), ('Sex & Intimität', '🔥', 2), ('Gesundheit', '🩺', 3),
          ('Andere Beziehungen', '👥', 4), ('Streit & Konflikte', '⚡', 5), ('Geld', '💶', 6),
          ('Arbeit & Projekte', '💼', 7), ('Reisen', '✈️', 8), ('Familie', '👨‍👩‍👧', 9),
          ('Haushalt', '🏠', 10), ('Sonstiges', '✨', 11)) as t(name, emoji, position);
