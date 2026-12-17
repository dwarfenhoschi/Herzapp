-- Phase 3: recipes, per-user tags, weekly meal plan, shopping list
create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household_id() references public.households (id) on delete cascade,
  title text not null check (length(trim(title)) > 0),
  source_url text,
  image_url text,
  servings integer not null default 2 check (servings > 0),
  instructions text not null default '',
  notes text not null default '',
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.recipe_ingredients (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household_id() references public.households (id) on delete cascade,
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  position integer not null default 0,
  amount numeric,
  unit text,
  name text not null,
  category text not null default 'Sonstiges'
);

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household_id() references public.households (id) on delete cascade,
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  created_at timestamptz not null default now(),
  unique (owner_id, name)
);

create table public.recipe_tags (
  household_id uuid not null default private.my_household_id() references public.households (id) on delete cascade,
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  tag_id uuid not null references public.tags (id) on delete cascade,
  primary key (recipe_id, tag_id)
);

create table public.meal_plan_entries (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household_id() references public.households (id) on delete cascade,
  iso_year integer not null,
  iso_week integer not null check (iso_week between 1 and 53),
  day smallint check (day between 1 and 7),
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  servings integer not null default 2 check (servings > 0),
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household_id() references public.households (id) on delete cascade,
  iso_year integer not null,
  iso_week integer not null check (iso_week between 1 and 53),
  name text not null check (length(trim(name)) > 0),
  amount numeric,
  unit text,
  category text not null default 'Sonstiges',
  source text not null default 'manual' check (source in ('plan', 'manual')),
  recipe_titles text[] not null default '{}',
  status text not null default 'none' check (status in ('none', 'have', 'will_buy', 'bought')),
  status_by uuid references public.profiles (id) on delete set null,
  status_at timestamptz,
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index recipes_household_idx on public.recipes (household_id);
create index recipes_created_by_idx on public.recipes (created_by);
create index recipe_ingredients_recipe_idx on public.recipe_ingredients (recipe_id, position);
create index recipe_ingredients_household_idx on public.recipe_ingredients (household_id);
create index tags_household_idx on public.tags (household_id);
create index recipe_tags_tag_idx on public.recipe_tags (tag_id);
create index recipe_tags_household_idx on public.recipe_tags (household_id);
create index meal_plan_week_idx on public.meal_plan_entries (household_id, iso_year, iso_week);
create index meal_plan_recipe_idx on public.meal_plan_entries (recipe_id);
create index meal_plan_created_by_idx on public.meal_plan_entries (created_by);
create index shopping_week_idx on public.shopping_items (household_id, iso_year, iso_week);
create index shopping_status_by_idx on public.shopping_items (status_by);
create index shopping_created_by_idx on public.shopping_items (created_by);

-- Shared tables: anyone in the household can read and write.
do $$
declare t text;
begin
  foreach t in array array['recipes', 'recipe_ingredients', 'meal_plan_entries', 'shopping_items'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "household reads %1$s" on public.%1$I for select to authenticated using (household_id = (select private.my_household_id()))', t);
    execute format('create policy "household adds %1$s" on public.%1$I for insert to authenticated with check (household_id = (select private.my_household_id()))', t);
    execute format('create policy "household updates %1$s" on public.%1$I for update to authenticated using (household_id = (select private.my_household_id())) with check (household_id = (select private.my_household_id()))', t);
    execute format('create policy "household deletes %1$s" on public.%1$I for delete to authenticated using (household_id = (select private.my_household_id()))', t);
  end loop;
end $$;

-- Tags: everyone sees all tags; only the owner creates, renames, deletes or applies their own tags.
alter table public.tags enable row level security;
create policy "household reads tags" on public.tags for select to authenticated
  using (household_id = (select private.my_household_id()));
create policy "owner adds tags" on public.tags for insert to authenticated
  with check (household_id = (select private.my_household_id()) and owner_id = (select auth.uid()));
create policy "owner updates tags" on public.tags for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "owner deletes tags" on public.tags for delete to authenticated
  using (owner_id = (select auth.uid()));

alter table public.recipe_tags enable row level security;
create policy "household reads recipe tags" on public.recipe_tags for select to authenticated
  using (household_id = (select private.my_household_id()));
create policy "owner applies own tags" on public.recipe_tags for insert to authenticated
  with check (household_id = (select private.my_household_id())
    and exists (select 1 from public.tags t where t.id = tag_id and t.owner_id = (select auth.uid())));
create policy "owner removes own tags" on public.recipe_tags for delete to authenticated
  using (exists (select 1 from public.tags t where t.id = tag_id and t.owner_id = (select auth.uid())));

create trigger recipes_touch before update on public.recipes
  for each row execute function private.touch_updated_at();
create trigger shopping_items_touch before update on public.shopping_items
  for each row execute function private.touch_updated_at();

-- Start tags for every user, now and for future profiles.
create or replace function private.seed_default_tags()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.tags (household_id, owner_id, name)
  values (new.household_id, new.id, 'Favoriten'), (new.household_id, new.id, 'Koche ich gern')
  on conflict do nothing;
  return new;
end $$;

create trigger profiles_seed_tags after insert on public.profiles
  for each row execute function private.seed_default_tags();

insert into public.tags (household_id, owner_id, name)
select p.household_id, p.id, n from public.profiles p, unnest(array['Favoriten', 'Koche ich gern']) n
on conflict do nothing;

do $$
declare t text;
begin
  foreach t in array array['recipes', 'recipe_ingredients', 'tags', 'recipe_tags', 'meal_plan_entries', 'shopping_items'] loop
    execute format('alter table public.%I replica identity full', t);
    execute format('alter publication supabase_realtime add table public.%I', t);
  end loop;
end $$;
