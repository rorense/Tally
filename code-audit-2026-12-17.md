# Code audit: Tally (2026-12-17)

Scope: whole repo, commit `471d179` on `main`. Read-only audit; nothing edited, installed or committed.

**Status (2026-12-17, after the audit):** the findings below describe the code as it was at `471d179`. Since then:

- #2, #3, #4 done in `924e78b` (batch A). #5 skipped on purpose.
- #6 done in `7c74825` (batch B). #7 done in `54af6fa`: the box was dropped from Settings, and the Share screen keeps it.
- #8 done in `e7448a6` (batch C).
- #1 done in `3746ff6`, #9 in `d035692` (batch D).
- #10: no action, as recommended.

All of these shipped to both phones in EAS update group `8a0bddcb` (branch `trip`, built from `091a819`). None has been checked on a phone yet; the checks in section 4 still apply.

## 1. Summary

- Small Expo 57 / expo-router app: 77 tracked files, about 60 TS/TSX source files (~11.5k lines incl. `supabase/schema.sql`), SQLite local store synced to Supabase, 5 unit-test files (58 tests, all pass).
- `tsc --noEmit` is clean, and so is `tsc --noEmit --noUnusedLocals --noUnusedParameters`. Every component, route, repository function and npm dependency has a live caller or a config reason to exist. There is very little dead code.
- The one finding with real value is a **known divergence between the SQL and JS rules for legacy card cashback** (finding 1): Home/Charts/Cashback tiles and the Expenses tab/export can disagree for rows written by an older build. That is a correctness risk on a trip in live use, not a cleanup.
- Remaining items are small: a handful of `export` keywords that only the declaring file uses, two copy-pasted style blocks, and one 783-line screen. Safe wins total maybe 20 lines.

Tools run: `npx --no-install tsc --noEmit` (clean), `tsc --noEmit --noUnusedLocals --noUnusedParameters` (clean), `npm test` (58 pass, 0 fail). Not installed, so not run: `knip`, `ts-prune`, `depcheck`. Their job was approximated with a shell script that, for every `export function|const` outside `app/`, greps all production `.ts/.tsx` under `src/`, `app/`, `scripts/` (tests excluded) for the name as a whole word.

## 2. Findings

Sorted by the requested priority order: safe dead code, duplicates, redundant queries, legacy, complexity. Finding 1 is listed first anyway because it is the only one that can produce a wrong number on screen.

| # | Path : symbol | Category | Why | Evidence (search run / tool output) | Confidence | Effort | Risk / hidden deps | Action |
|---|---|---|---|---|---|---|---|---|
| 1 | `src/db/repository.ts:563` `SHOPBACK_STATUS` (used by `NET_NZD` :705, `cashbackSummary` :602, `cashbackByCategory` :664) vs `src/lib/cashback.ts:95` `cashbackClaims` | Tech debt (SQL/JS rule drift) | A legacy card claim (`shopback_type = 'card'`, `shopback_status` NULL) is read as **pending** by SQL (`COALESCE(shopback_status, 'pending')`) but **confirmed** by JS (`e.shopback_status ?? 'confirmed'`). So `totalSpentNzd`/`spentBy*` (Home, Charts) do not subtract it while `netExpenseNzd` (Expenses tab totals, `.xlsx`/CSV export) does. The `NET_NZD` doc comment (~:700) claims the two "agree"; the `cashbackByCategory` comment (:657) admits they do not. `cashbackClaims` comment says older partner builds still write this shape and migration 7 leaves server copies alone, so rows keep arriving. | Read both definitions; `grep -n "shopback_type = 'card'" src/db/migrations.ts` (local rewrite at :216 only); no test compares SQL totals with `netExpenseNzd` (`grep -n 'NET_NZD\|totalSpentNzd' src/lib/*.test.ts` → none). `pretrip.test.ts` shows the pattern for such a parity test (node:sqlite in-memory). | Checked 2026-12-17 in the Supabase SQL editor (project `oixlqylfxuvlfltzaapq`): of 10 live `public.expenses` rows, 0 have `shopback_type = 'card'`, 0 have it with a null status, NZD at stake 0. No wrong totals today. Still open: which build each phone runs, since an old build would start writing this shape. | M | Touches every money aggregate on a live trip. Change SQL and JS together or not at all (as the existing comment says). | Make `SHOPBACK_STATUS` a `CASE WHEN shopback_type = 'card' THEN COALESCE(shopback_status, 'confirmed') ELSE COALESCE(shopback_status, 'pending') END`, mirror the card-vs-shopback split in `cashbackSummary`/`cashbackByCategory`, then add a parity test (SQL `NET_NZD` sum vs `netExpenseNzd` over legacy, both-scheme and plain rows) like `pretrip.test.ts`. Fix the `NET_NZD` comment. |
| 2 | `src/db/repository.ts:21` `newId`, `:29` `generateJoinCode` | Dead code (unneeded export) | Exported, referenced only inside `repository.ts`. | Export scan: other production files = 0, tests = 0. `grep -rnw 'newId\|generateJoinCode' app src scripts` → only `repository.ts`. Not a route, not in `app.json`, scripts, CI or SQL. | Confirmed | S | None. `generateJoinCode` mirrors `private.unique_join_code()` in `supabase/schema.sql:215` (same alphabet, same `% 32`); that duplication is intentional (offline trip creation). | Drop the `export` keyword on both. |
| 3 | `src/lib/fx.ts:54` `fetchRates` | Dead code (unneeded export) | Only caller is `refreshRates` in the same file (:99). | Export scan: other production files = 0, tests = 0. | Confirmed | S | None. | Drop `export`. |
| 4 | `src/theme/theme.ts:56` `darkColors`, `:81` `lightColors` | Dead code (unneeded export) | Consumers go through `palettes` (:101), which wraps both. | Export scan: other production files = 0, tests = 0. | Confirmed | S | None. | Drop `export`. |
| 5 | Type-only exports: `repository.ts` `TripInput`, `ExpenseInput`, `ExpenseFilter`; `export.ts:10` `ExportData`; `xlsx.ts` `CellValue`, `SheetColumn`; `theme.ts:13` `CategoryName` | Dead code (unneeded export) | Exported, used only in the declaring file. | Export scan (including `type`/`interface`): other files = 0. | Confirmed | S | None, erased at compile time. Some are function-signature types that callers may want later. | Optional. Leave unless doing batch A anyway. |
| 6 | `sectionLabel` style in `app/(tabs)/cashback.tsx:320`, `app/expense/[id].tsx:753`, `app/trip/edit.tsx:393`; identical `subLabel` in `app/(tabs)/settings.tsx:426` | Duplicate | Same six-line style (`...type.label`, `textMuted`, `marginBottom: spacing.sm`, uppercase, `letterSpacing: 0.6`) pasted four times. | `grep -rn -A8 'sectionLabel: {' app src`, compared by eye; `settings.tsx` `subLabel` matches line for line. | Confirmed | S | Visual only. | Add a `SectionLabel` text component to `src/components/ui.tsx` beside `Caption`/`H2` (four call sites, so not a one-implementation abstraction) and replace the four styles. |
| 7 | `codeBox`/`code` styles + join-code box: `app/(tabs)/settings.tsx:189,445` and `app/trip/share.tsx:48,77` | Duplicate | Same bordered box showing `join_code`; differs only in `paddingVertical` (`lg` vs `xl`) and margin. Settings' "Share code" button already routes to `/trip/share`. | `grep -n 'codeBox\|join_code' app/(tabs)/settings.tsx app/trip/share.tsx`. | Confirmed | S | Visual only. | Either drop the box from Settings (the Share screen shows it) or keep both and accept it. Low value; product call. |
| 8 | `src/lib/sync.ts:231` loop calling `stampPushedRow` | Redundant writes | After each push, one `UPDATE` per pushed row, outside a transaction, so each is its own SQLite commit. | Read `pushTable`; `applyRemoteRows` (:251) already uses `withTransactionAsync`, push does not. `stampPushedRow` is guarded by `WHERE id = ? AND updated_at = ?`, so batching is safe semantically. | High (no profiling done; matters only for large first pushes) | S | Sync path on a live trip. A transaction holding the write lock during the loop is fine; do not change the guard. | Wrap the loop in `db.withTransactionAsync`. Low priority. |
| 9 | `app/expense/[id].tsx` (783 lines), save handler ~:300–460 | Complexity | Largest screen. The save handler validates, builds 11 cashback columns, resolves leg/country/currency and writes, all inline. The cashback-field building (:363–420) is pure and untested. | `wc -l`; read :355–420. `cashback.test.ts` covers `cashbackClaims`/`netExpenseNzd` but not the save-side mapping. | Confirmed (as a complexity observation) | M | Expense form is the most used screen. | Move the `cashbackFields` construction into a pure function in `src/lib/cashback.ts` next to `cashbackClaims`, and test that the two round-trip. Do it with finding 1, since both touch the same rules. |
| 10 | `src/db/repository.ts` (905 lines) | Complexity | One file holds trips, legs, members, expenses, cashback, aggregates, reference data, settings, sync state. Already sectioned with `// ----` banners. | `wc -l`; `grep -nE '^export (async )?function'` → 41 functions, all live. | Confirmed (observation) | M | Many importers; churn for little gain. | No action now. Split along the existing banners only if it keeps growing. |

## 3. Top 10 (value ÷ risk)

1. **#1** legacy card cashback SQL/JS drift: verify on Supabase first; then fix with a parity test. Only finding that can show a wrong total.
2. **#9** pull cashback-field mapping into `src/lib/cashback.ts` with a test (pairs with #1).
3. **#2** drop `export` on `newId`, `generateJoinCode`.
4. **#3** drop `export` on `fetchRates`.
5. **#4** drop `export` on `darkColors`, `lightColors`.
6. **#6** one `SectionLabel` in `ui.tsx` for four copies.
7. **#8** transaction around push stamping.
8. **#7** join-code box duplicated in Settings and Share (product call).
9. **#5** type-only exports (optional).
10. **#10** `repository.ts` size: watch, no action.

## 4. Cleanup order

- **Batch A: unneeded exports (#2, #3, #4, optionally #5).** Pure keyword removals. Test: `npm run typecheck`, `npm test`.
- **Batch B: `SectionLabel` (#6), optionally #7.** Test: `npm run typecheck`; open Cashback, Expense, Trip edit and Settings in light and dark and check the labels look unchanged.
- **Batch C: push stamping transaction (#8).** Test: `npm test`; on a dev build, log 5+ expenses offline, reconnect, confirm the pending count goes to 0 and the partner phone receives them.
- **Batch D: cashback rules (#1, then #9).** First the Supabase count query. Then one commit for the SQL/JS change plus parity test; a second for moving the field mapping. Test: `npm test`; compare Home total, Expenses tab total and exported workbook total on the live trip data (export on both phones). Ship via EAS update on branch `trip` with `--environment production` (see RELEASING.md), never the `production` channel.
- **Settings share card (#7).** Test: in Settings, the "Share this trip" card shows the caption, no code box, and a gap above the Share code button. The button opens the Share screen, which shows the code; Copy code and Share code both work.

## 5. Not flagged (looks dead, is live)

- **`app/join/[code].tsx`**: no `router.push` reaches it, but it is the target of `Linking.createURL('/join/...')` in `app/trip/share.tsx:30` (scheme `tally` in `app.json`). Deep link.
- **`app/sign-in.tsx`, `app/trip/join.tsx`, `app/trip/share.tsx`**: routed by file name, pushed from Settings, `AuthHeader`, `SyncBanner`, `JoinTripForm`.
- **Dependencies with no direct import**: `expo-constants`, `expo-updates`, `react-native-reanimated`, `react-native-screens`, `react-native-worklets`. Required by expo-router / victory-native / Skia as peers, or by the `updates` + `runtimeVersion` block in `app.json` (EAS Update). `@shopify/react-native-skia` is imported once (`matchFont` in charts) and is victory-native's renderer.
- **`src/lib/seed.ts` `seedRehearsalTrip`**: only reachable under `__DEV__` in Settings (:398). It exists for the pre-departure two-phone rehearsal. Candidate for deletion after the trip, not before.
- **Legacy-shape code**: migration 7 (`shopback_type = 'card'` rewrite, `src/db/migrations.ts:216`), the legacy branch in `cashbackClaims`, the `card_markup_pct` settings key (`src/lib/settings.ts:11`) and migration comments about markup. All still read data written by older builds or stored on disk. Migrations must never be deleted.
- **Dual pretrip rule** `isPretrip` / `IS_PRETRIP_SQL` (`src/lib/pretrip.ts`): deliberate SQL+JS pair, already guarded by a parity test in `pretrip.test.ts`.
- **Join-code generator in two languages** (`repository.ts:29`, `schema.sql:215`): client generates offline; server reassigns on collision. Same alphabet and modulus, checked.
- **`syncCodec.ts` `stripLocalColumns`, `xlsx.ts` `columnName`**: exported partly for tests; both also used in-file.
- **Per-row `upsert_own_trip` RPC and per-row resend fallback in `sync.ts`**: look like N+1 but are deliberate (RLS on new trips; isolating a `23xxx` row so one bad row does not block a table). Documented in place.
- **Home and Charts both calling `spentByCategory` / `conversionFeeSummary` on focus**: separate screens, local SQLite, cheap. Not worth caching.
- **`scripts/emit-sample-xlsx.ts`, `scripts/generate-icons.ts`**: wired to `npm run sample:xlsx` and `npm run icons`.
- **`.github/workflows/supabase-keepalive.yml`**: keeps the free Supabase project from pausing; recent (`471d179`).

Nothing was skipped for size; every tracked source file was in scope. `supabase/schema.sql` was read only where it touched a finding (join codes); RLS and RPC bodies were not audited.
