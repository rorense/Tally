# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v57.0.0/ before writing any code.

# Tally holds real data on two phones

- Ship JavaScript with `eas update --branch trip --environment production`. The `development` environment has no Supabase config, so publishing against it silently turns sync off.
- Never edit, reorder or delete an applied migration in `src/db/migrations.ts`; append a new one.
- Run `supabase/schema.sql` on the live project before shipping anything that adds a synced column.
- Read card cashback in both shapes. Rows from older builds keep it in `shopback_*` with `shopback_type = 'card'`.
- `RELEASING.md` is the runbook for builds, updates and the pre-trip checks.
