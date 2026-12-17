-- Run once AFTER creating both users in Supabase Auth (Dashboard > Authentication > Add user).
-- Replace the two emails, then run in the SQL editor.
with h as (insert into public.households default values returning id)
insert into public.profiles (id, household_id, display_name, avatar_emoji, color)
select u.id, h.id,
       case u.email when 'KATHI@EXAMPLE.COM' then 'Mäuschen' else 'Herz' end,
       case u.email when 'KATHI@EXAMPLE.COM' then '🐭' else '❤️' end,
       case u.email when 'KATHI@EXAMPLE.COM' then '#db2777' else '#e11d48' end
from auth.users u, h
where u.email in ('KATHI@EXAMPLE.COM', 'KEVIN@EXAMPLE.COM');
