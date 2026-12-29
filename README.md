# Tally

Offline-first travel budget tracker for iOS and Android. Log spending in local currency, see the NZD equivalent, share a trip with a partner via join code, and sync when you get wifi.

Built for a Europe trip with Expo (SDK 57), React Native, SQLite on device, and Supabase for auth + cloud sync.

## Features

- Trips as single-country or multi-country itineraries (legs drive country/currency defaults)
- Categories: Transport, Accommodation, Activity, Food, Souvenir, Material
- Live FX rates (ECB via frankfurter.dev, other currencies from open.er-api.com), cached offline and frozen per expense
- Budgets (trip + per category) with charts
- Partner sharing via join code / `tally://` deep link
- Excel (`.xlsx`) and CSV export
- Light / dark / system appearance
- Works fully offline; sync is wifi-only by default

## Setup

```bash
npm install
cp .env.example .env
```

Fill `.env` from your Supabase project (**Project Settings → API**):

```bash
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR_ANON_KEY
```

Leaving both blank is fine: the app runs as a local-only ledger with no sign-in or sharing.

### Supabase

1. Create a project (Sydney is a good region from NZ).
2. In the SQL Editor, run [`supabase/schema.sql`](supabase/schema.sql) end to end.
3. Under **Authentication → Sign In / Providers → Email**, turn **Confirm email** off (otherwise sign-up looks broken on travel wifi).

`schema.sql` is the only file to run, and it is idempotent: re-run the whole thing to upgrade an existing project. It is also the migration, so there is no patch order to remember and nothing older to apply afterwards.

### Keeping the project awake

Free-tier projects pause after ~7 days of inactivity and need a manual restore. Tally goes months between trips, so [`.github/workflows/supabase-keepalive.yml`](.github/workflows/supabase-keepalive.yml) calls the database and Auth every 6 hours to keep it awake.

Under **Settings → Secrets and variables → Actions → Variables**, add two repository variables (not secrets: the anon key is public):

| Variable | Value |
| --- | --- |
| `SUPABASE_URL` | `https://YOUR_PROJECT.supabase.co` (no trailing slash) |
| `SUPABASE_ANON_KEY` | the same anon key as `.env` |

Then run it once from the **Actions** tab to confirm it goes green. A red run means the project is already paused or the `anon` grant on `server_now()` is missing.

## Develop

```bash
npx expo start
```

Scan the QR code with Expo Go (SDK 57), or press `a` / `i` for a simulator. Env changes need a restart with `--clear`.

```bash
npm test          # unit tests
npm run typecheck
```

## Build

**[`RELEASING.md`](RELEASING.md) is the runbook** — building, shipping over the air, adding a travel partner, and a pre-trip checklist for when this has sat untouched for a few months. Start there.

Expo Go is enough for day-to-day testing; only a real build has the Tally icon, splash and `tally://join/…` links.

## How sync works

SQLite is the source of truth. The UI never waits on the network. When signed in and online (wifi by default), a background engine pushes dirty rows and pulls remote changes. Row Level Security scopes every table to trip members, and membership is the only key to a trip — it is written in the same transaction as the trip itself, by `upsert_own_trip`. Conflicts are last-write-wins on a server-stamped `updated_at`, and a row with unsent local edits is never overwritten; the reasons are in `src/lib/sync.ts` and `supabase/schema.sql`.

Signing out erases the trips and expenses on that phone, after a prompt that says how many changes are still waiting to sync — those are the ones that will not come back. Everything already synced returns on the next sign-in. Appearance, the wifi-only preference, and the cached FX rates stay, because they describe the phone rather than the person.

## Known issues

Never run `npm audit fix --force`: it downgrades Expo by several SDKs.
