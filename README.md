# Mäuschen & Herz

Private, installable web app (PWA) for Kathi and Kevin: cooking and shopping, shared lists, RADAR check-ins, a relationship cheatsheet, and kisses, hugs and licks.

Stack: React + TypeScript + Vite, Tailwind CSS, vite-plugin-pwa, Supabase (auth, Postgres, realtime, storage), hosted on GitHub Pages.

## Develop

```bash
cp .env.example .env.local   # fill in Supabase URL and anon key
npm install
npm run dev
```

## Database

SQL migrations live in `supabase/migrations/`. `supabase/seed_users.sql` links the two auth users to one household.

## Deploy

Pushes to `main` build and deploy to GitHub Pages. Set repository variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
