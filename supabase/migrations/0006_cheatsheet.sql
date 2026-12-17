-- Phase 5: Spickzettel (cheatsheet) with categories, tools and media attachments
create table public.cheat_categories (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household_id() references public.households (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  emoji text not null default '💡',
  position double precision not null default extract(epoch from now()),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.cheat_tools (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household_id() references public.households (id) on delete cascade,
  category_id uuid not null references public.cheat_categories (id) on delete cascade,
  title text not null check (length(trim(title)) > 0),
  description text not null default '',
  position double precision not null default extract(epoch from now()),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.cheat_media (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default private.my_household_id() references public.households (id) on delete cascade,
  tool_id uuid not null references public.cheat_tools (id) on delete cascade,
  kind text not null check (kind in ('photo', 'video', 'link')),
  storage_path text,
  url text,
  caption text not null default '',
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check ((kind = 'link') = (url is not null) and (kind <> 'link') = (storage_path is not null))
);

create index cheat_categories_household_idx on public.cheat_categories (household_id, position);
create index cheat_categories_created_by_idx on public.cheat_categories (created_by);
create index cheat_tools_category_idx on public.cheat_tools (category_id, position);
create index cheat_tools_household_idx on public.cheat_tools (household_id);
create index cheat_tools_created_by_idx on public.cheat_tools (created_by);
create index cheat_media_tool_idx on public.cheat_media (tool_id);
create index cheat_media_household_idx on public.cheat_media (household_id);
create index cheat_media_created_by_idx on public.cheat_media (created_by);

do $$
declare t text;
begin
  foreach t in array array['cheat_categories', 'cheat_tools', 'cheat_media'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "household reads %1$s" on public.%1$I for select to authenticated using (household_id = (select private.my_household_id()))', t);
    execute format('create policy "household adds %1$s" on public.%1$I for insert to authenticated with check (household_id = (select private.my_household_id()))', t);
    execute format('create policy "household updates %1$s" on public.%1$I for update to authenticated using (household_id = (select private.my_household_id())) with check (household_id = (select private.my_household_id()))', t);
    execute format('create policy "household deletes %1$s" on public.%1$I for delete to authenticated using (household_id = (select private.my_household_id()))', t);
    execute format('alter table public.%I replica identity full', t);
    execute format('alter publication supabase_realtime add table public.%I', t);
  end loop;
end $$;

create trigger cheat_tools_touch before update on public.cheat_tools
  for each row execute function private.touch_updated_at();

-- Private bucket; files live under <household_id>/<tool_id>/<file>.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cheatsheet', 'cheatsheet', false, 52428800, array['image/*', 'video/*'])
on conflict (id) do nothing;

create policy "household reads cheatsheet files" on storage.objects for select to authenticated
  using (bucket_id = 'cheatsheet' and (storage.foldername(name))[1] = (select private.my_household_id())::text);
create policy "household uploads cheatsheet files" on storage.objects for insert to authenticated
  with check (bucket_id = 'cheatsheet' and (storage.foldername(name))[1] = (select private.my_household_id())::text);
create policy "household deletes cheatsheet files" on storage.objects for delete to authenticated
  using (bucket_id = 'cheatsheet' and (storage.foldername(name))[1] = (select private.my_household_id())::text);

-- Starter content, editable in the app.
do $$
declare h uuid; c uuid;
begin
  for h in select id from public.households loop
    insert into public.cheat_categories (household_id, name, emoji, position, created_by) values (h, 'Emotionale Überlastung', '🌊', 1, null) returning id into c;
    insert into public.cheat_tools (household_id, category_id, title, description, position, created_by) values
      (h, c, 'Erst atmen, dann reden', 'Gemeinsam 4 Sekunden einatmen, 6 Sekunden ausatmen, fünf Runden lang. Erst danach weitersprechen.', 1, null),
      (h, c, 'Was brauchst du gerade?', 'Fragt einander: Brauchst du gerade Nähe, Ruhe, Ablenkung oder Hilfe bei etwas Konkretem? Keine Lösungen anbieten, bevor die Antwort da ist.', 2, null);
    insert into public.cheat_categories (household_id, name, emoji, position, created_by) values (h, 'Streit', '⚡', 2, null) returning id into c;
    insert into public.cheat_tools (household_id, category_id, title, description, position, created_by) values
      (h, c, 'Auszeit mit Rückkehr-Zeit', 'Wer eine Pause braucht, sagt es und nennt eine Uhrzeit, zu der ihr weiterredet (mindestens 20 Minuten). In der Pause nicht weiter grübeln, sondern runterkommen.', 1, null),
      (h, c, 'Zuhören und spiegeln', 'Einer spricht, der andere fasst zusammen: „Ich habe verstanden, dass …“. Erst wenn das stimmt, wird gewechselt.', 2, null);
    insert into public.cheat_categories (household_id, name, emoji, position, created_by) values (h, 'Getrennt sein', '🌍', 3, null) returning id into c;
    insert into public.cheat_tools (household_id, category_id, title, description, position, created_by) values
      (h, c, 'Fester Anruf-Termin', 'Vereinbart eine feste Zeit am Tag für einen Anruf, auch wenn es nur fünf Minuten sind.', 1, null),
      (h, c, 'Kleine Zeichen', 'Schickt euch über den Tag ein Foto, eine Sprachnachricht oder einen Kuss aus der App.', 2, null);
  end loop;
end $$;
