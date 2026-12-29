# Slop audit: Tally (2026-12-29)

Scope: the whole repo at commit `90331ce`. Read-only: no source file was changed. This file is uncommitted, and is itself a throwaway: delete it once you have worked through it.

## 1. Verdict

The code is not full of junk, but it is padded. About **1,490 of roughly 10,300 hand-maintained lines (14%) can go**, with every one of those items passing three separate attempts to refute it. Another 680 or so lines are arguable; one of three reviewers objected to each.

The largest source is comments: about a third of the comment lines (roughly 430 of 1,250) are history, repetition or rhetoric around a real reason. Of 368 comment blocks, 232 should stay as they are, 116 should be shortened and 20 deleted.

The bigger result is not slop. The sweep found several bugs that can lose or change an expense. Those should be fixed before any cleanup.

| Type of slop | Confirmed items | Net lines to remove | Contested items | Lines if you agree |
|---|---|---|---|---|
| Overlong, stale and storytelling comments | 72 | 408 | 11 | 28 |
| Stale and duplicated documents | 8 | 148 | 0 | 0 |
| Dead, duplicated and over-built code | 41 | 402 | 30 | 299 |
| React plumbing and copied styles | 20 | 180 | 8 | 29 |
| Tests that catch nothing or repeat each other | 12 | 156 | 3 | 7 |
| On-screen clutter and over-explaining (visible: owner's call) | 18 | 129 | 13 | 290 |
| Needless guards, fallbacks and casts | 18 | 36 | 16 | 12 |
| SQL and config leftovers | 4 | 34 | 5 | 11 |
| **Total** | **193** | **1492** | **86** | **677** |

Lines are net (after replacement code) and overlapping items are counted once, so treat the totals as good estimates, not exact figures.

## 2. What kind of slop this repo has

- **Comments that tell the story of a fix.** "This used to be...", "the old host now answers 301", the same cashback or fee rationale repeated in five files. Worst: `sync.ts`, `pretrip.ts` (29 comment lines over a one-line rule), `migrations.ts`, `syncCodec.ts`, `csv.ts`.
- **Comments that are false.** `countries.ts` says the table is editable in the app; nothing edits it. The `requestFullPull` comment says its flag survives a sync already in flight; it does not, which hides bug 3 below.
- **Machinery around a constant.** A context, provider, hook and query serve a country list already compiled into the app (59 lines). The workbook writer supports many sheets; the app writes one (57 lines).
- **Things nobody reads or passes.** `lastAttemptFailed`, `ready`, `currentCurrency`, `SyncResult.pushed`, `onJoined`, `DateField.disabled`, `ExpenseFilter.from/to`, `Screen.scroll`.
- **The same thing built twice.** `ChipRow`, `ProgressBar`, `Card` and `SectionLabel` each have hand-made copies in the screens.
- **Tests that cannot fail for a useful reason.** One tests JavaScript's own time-zone formatting, one tests the zip library, and several repeat their neighbours.
- **On-screen over-explaining.** Hints that restate their label, and alerts that repeat an error already on the screen.

Classic slop that is **absent**: TODO stubs, `@ts-ignore`, `as unknown as`, barrel files, commented-out code, emoji logging and mock data. There is one `any`.

## 3. Fix first: bugs found along the way

"Reproduced" means someone ran it in isolation on a computer. Nothing here was tested on a phone.

| # | Problem | Evidence | Fix size | Items |
|---|---|---|---|---|
| 1 | A sync that pulls rows resets an open expense form. A half-typed CHF 50 was saved as EUR 50. | Reproduced with the real screen and stubbed UI | S | cross-49 |
| 2 | Two overlapping database transactions can erase an expense that already reported "saved". Two sync passes can start together because the guard is set after an `await`. | Rollback reproduced with the same transaction logic | S, then M | sync-25, cross-53 |
| 3 | Joining a trip while a sync is running can leave the trip missing until you rejoin. | Reproduced with the real `sync.ts` and a fake server | M | cross-52, sync-24, ui-3 |
| 4 | On a pull of more than 500 rows, an edit made mid-pull can make one row be skipped for good. | Reproduced with the real `sync.ts` | S to M | sync-21 |
| 5 | Offline with an expired token, the app says "Not signed in". Signing out, the obvious response, deletes unsynced expenses. Sign-out also ignores its own error. | Auth library behaviour reproduced; screens read | S | r2-cross-13, cross-57, cross-56, sync-29 |
| 6 | Double-tapping "Add expense" can save it twice. | Handler reproduced | S | expense-13 |
| 7 | After logging a pretrip flight, the next new expense defaults to New Zealand and NZD instead of the trip country. | Reproduced on a copy | S | cross-51 |
| 8 | Editing a trip re-sends all six category budgets and can overwrite your partner's change. | Reproduced on SQLite | S | cross-50, tripedit-22 |
| 9 | Switching a trip to "One country" and saving deletes the other itinerary legs on both phones, with no warning. | Read | S | cross-60 |
| 10 | The README's update command omits `--environment production`, the mistake that can ship an app without sync. | Checked against RELEASING.md | S | infra-1 |
| 11 | RELEASING.md says forgetting `schema.sql` breaks nothing. A missing column stops every expense push. | Read | S | infra-2 |

Wrong numbers and smaller bugs:

- **Bulgaria** still defaults to the lev; it has used the euro since 1 January 2026. The rate feed still quotes the lev, so a euro price would silently convert at about half its value (data-17, cross-58).
- **Daily average** on Home includes pretrip flights and hotels (cross-64).
- **Conversion fee %** on Charts is understated: a 1.9% fee shows as 1.86% (home-8).
- **Percentages with three decimals** are read as thousands: 1.875 becomes 1875, then clamps to 15 (screens-34, cross-59).
- **Search** misses descriptions with accented capitals such as "CAFÉ" or "Österreich" (data-19).
- **Export** shows small exchange rates as 0.00, and omits the locked rate that Settings promises (exporting-14, exporting-13).
- **A member can move their own membership row to another trip** without the join code. Low exposure, because they would need the trip's id (infra-29).

## 4. Itinerary

Two dates matter: the Australia trip starts 22 January 2027 and the Europe trip 1 March 2027.

| Step | What | Net lines | Risk | When |
|---|---|---|---|---|
| 1 | Bugs 1 to 9, with tests for the sync ones, then the two-phone rehearsal | adds code | Medium | Before 22 January |
| 2 | Documents: README build section and stale facts, RELEASING.md line 178, live-data rules into AGENTS.md. Delete the old audit after its phone checks; decide on LICENSE | −148 | None | Now |
| 3 | Comments: apply the shorter texts in Appendix A | −408 | None | Any time, as one commit with no code changes |
| 4 | Tests: delete the empty and duplicate ones | −156 | None | Any time |
| 5 | Dead code, duplicates, React plumbing and guards | −618 | Low; a few medium | After step 1; one commit per file group; ship between trips |
| 6 | On-screen clutter: read Appendix A's list and strike what you like | −129 | Low, visible | With step 5 |
| 7 | SQL and config: check the live database first, then one run of `schema.sql` with the membership fix | −34 | Medium | Before 1 March, or leave |
| 8 | Contested items | up to −677 | Mixed | Only the ones you agree with |

Step 1 comes before step 5 because both touch the expense form and sync. In step 5, remove `DATABASE_VERSION` (data-2) before adding any migration, or phones may skip the new one.

## 5. Decisions only you can make

- Remove the Home trip strip and illustration (158 lines), the logo header on each tab (114) and the third trip switcher in Settings (36)? Reviewers called these taste.
- Keep the rehearsal seeder (119 lines) until you leave on 1 March? Recommended: keep it, then delete it.
- Should "Daily average" mean spending on the trip only?
- LICENSE is Expo's template and credits another company. Delete it, or put your name on it?

## 6. How this was done, and its limits

- Ten research angles produced 207 distinct patterns citing 259 web pages, some seen only as search results. One angle (existing anti-slop tools) failed at first and was repeated during the sweep.
- 19 agents hunted by pattern and 11 read every file in full. Findings were merged, then three skeptics tried to refute each one on facts, safety and value. A gap round followed. That took 114 agents in the sweep.
- **A flaw in the brief:** the agents were told the app was already in use during a six-month trip. Europe starts on 1 March 2027. Some "wait until after the trip" advice in the appendices is therefore too cautious, and at least 8 of the 86 contested items and 4 of the 7 rejections lean on it at least partly.
- Not checked: the live Supabase database, EAS builds, what each phone runs, and anything on a real device. Proposed edits were tried on scratch copies only in some cases, so run `npm run typecheck` and `npm test` after each batch.


## Appendix A. Confirmed slop, by type

Every item survived all three skeptics (facts, safety, value). The number is net lines removed. Items marked as overlapping are counted once in the totals.

### Overlong, stale and storytelling comments: 72 items, about 408 lines

- **sync-1** sync.ts docblocks run two to three times longer than the facts they hold (−49)
  - Where: [sync.ts:26](src/lib/sync.ts:26), [sync.ts:53](src/lib/sync.ts:53), [sync.ts:76](src/lib/sync.ts:76), [sync.ts:85](src/lib/sync.ts:85), [sync.ts:249](src/lib/sync.ts:249), [sync.ts:401](src/lib/sync.ts:401), and 2 more
  - Do: Keep only the constraint in each block.
- 26-43, 8 lines: two ids minted for one row, who mints them, the unique index rejects the second copy and wedges push and pull, syncing on this key collapses them.
- 53-61, 4 lines: PostgREST silently caps at max-rows, so a short page is not the last page; pull until one is empty.
- 76-80, 1 line: row identity, JSON so no separator can collide.
- 85-96, 8 lines: store the server's stamped updated_at; the old-updated_at guard protects an edit made mid-request.
- 249-256, 5 lines: last write wins, a dirty row is never overwritten.
- 401-409, 5 lines: the watermark describes one account only.
- 505-524, 8 lines: what is wiped, what stays and why, unsynced rows are lost, why sync_state goes.
- 556-570, 8 lines: a joined trip's rows predate the watermark; why it is a flag and not a cleared watermark.
  - Watch (facts): The 'two to three times longer' title is loose: 85-96 and 249-256 shrink only about 1.5 times.
- **cross-30** Comments that narrate what the code used to do (−26)
  - Where: [pretrip.ts:16](src/lib/pretrip.ts:16), [useRates.tsx:33](src/hooks/useRates.tsx:33), [useRates.tsx:73](src/hooks/useRates.tsx:73), [useRates.tsx:87](src/hooks/useRates.tsx:87), [useRates.tsx:101](src/hooks/useRates.tsx:101), [settings.tsx:320](app/%28tabs%29/settings.tsx:320), and 2 more
  - Do: Delete pretrip 16-21, useRates 87-88 and 101, and settings 320-323. useRates 33-37: 'After a failure, retry sooner: hotel wifi may come good in minutes.' 73-79: 'Do not gate on NetInfo: it reports null before settling and is wrong behind captive portals. The fetch itself fails fast when offline.' Cut the 'used to' clauses in repository.ts.
- **expense-8** Expense form comments repeat reasons given elsewhere or run longer than the code they describe (−26)
  - Where: [[id].tsx:41](app/expense/%5Bid%5D.tsx:41), [[id].tsx:105](app/expense/%5Bid%5D.tsx:105), [[id].tsx:195](app/expense/%5Bid%5D.tsx:195), [[id].tsx:239](app/expense/%5Bid%5D.tsx:239), [[id].tsx:250](app/expense/%5Bid%5D.tsx:250), [[id].tsx:262](app/expense/%5Bid%5D.tsx:262), and 2 more
  - Do: 41-45 becomes one line: the card is a separate switch, not a fourth mode, because one purchase can earn from both. 105-107 becomes one line: off by default, since cash, NZD spend and fee-free cards convert at mid-market. 195-199 becomes one line: a new expense's date change re-infers the country, while opening the form keeps the last one. 239-244 becomes one line: prefills from Settings, and a typed override survives being toggled off and on. 262-267 becomes two lines: keep the rate it was logged at, but drop it when the currency changes. Delete 250-254, 297-298 and 396.
  - Watch (value): Keep line 396 ('Frozen at entry time so past totals never shift'); trim the rest as proposed.
- **data-15** migrations.ts comments longer than the real reasons they hold (−19)
  - Where: [migrations.ts:12](src/db/migrations.ts:12), [migrations.ts:183](src/db/migrations.ts:183), [migrations.ts:222](src/db/migrations.ts:222), [migrations.ts:240](src/db/migrations.ts:240), [migrations.ts:245](src/db/migrations.ts:245)
  - Do: 12-23: /**
 * Ordered schema steps, each committed together with its `user_version` bump.
 *
 * SQLite rolls back DDL too, so an interrupted step leaves the database as it
 * was and is retried on next launch. Do not bump the version once at the end: a
 * half-applied run would replay from step 1, fail on `CREATE TABLE trips`, and
 * the app could never open its database again.
 */
183-195: /**
 * Card cashback gets its own columns, so one purchase can claim both schemes.
 *
 * Moving old card claims deliberately leaves `updated_at` and `dirty` alone. An
 * older partner build has no `card_*` columns, so it would see only an emptied
 * `shopback_*` and lose the claim. The server keeps the old shape until the
 * expense is next edited, so read paths must handle both.
 */
222-233: /**
 * The card's conversion fee, per purchase, replacing the global markup setting.
 *
 * Existing rows stay null, meaning "not recorded". Their `amount_nzd` includes
 * whatever the markup was when each was saved, which the row does not hold, so
 * a backfill would guess and rewrite a live trip's ledger.
 */
240-243: /** Runs on every app launch, as SQLiteProvider's `onInit`. */
245-247: // Cannot be set inside a transaction, so it is not a versioned step.
Net lines: 4 + 5 + 5 + 3 + 2.
  - Watch (value): In the step 7 text, state the link: marking the rows dirty would push the moved shape, and the older partner build would then see an emptied shopback_* and lose the claim.
- **ui-16** theme.ts token comments run long, and several claims are wrong (−16)
  - Where: [theme.ts:1](src/theme/theme.ts:1), [theme.ts:41](src/theme/theme.ts:41), [theme.ts:76](src/theme/theme.ts:76), [theme.ts:106](src/theme/theme.ts:106), [theme.ts:139](src/theme/theme.ts:139)
  - Do: Header (4 lines): design tokens; do not import a palette directly, because useTheme and useThemedStyles re-render on a scheme change; the loading screen is the exception, as it renders above ThemeProvider. Category (4 lines): identical in both schemes, because colour is how a category is tracked across rows and charts; fills only, never text. Light palette (4 lines): accent and status colours are darker, since the dark-scheme tints fall to between 1.8:1 and 3.4:1 on white. onFill: `/** Near-black or white text, whichever suits the fill. */`. Motion: `/** Milliseconds. A sheet deliberately leaves faster than it arrives. */`
- **data-18** types.ts repeats the two-schemes, legacy-card and fee rationale held elsewhere (−15)
  - Where: [types.ts:58](src/db/types.ts:58), [types.ts:70](src/db/types.ts:70), [types.ts:128](src/db/types.ts:128), [types.ts:138](src/db/types.ts:138)
  - Do: 58-67: /**
 * How cashback is calculated on an expense. `card` is a percentage from the
 * credit card's own rate, set in Settings.
 *
 * Never write `card` to `shopback_type`. It is only read there: older builds
 * stored card claims in the `shopback_*` columns, and a partner phone that has
 * not updated still sends them.
 */
70-74: /** Which scheme pays a claim. One purchase can earn from both at once. */
128-132: /** The credit card's own cashback. Always a percentage, so there is no `card_type`. */
138-149: /**
 * The card's currency conversion fee as a percentage, or null when none was
 * charged or recorded.
 *
 * Already included in `amount_nzd`; kept so the fee can be shown and the tick
 * restored on edit. Cashback ignores it: both schemes pay on the pre-fee spend.
 */
Net lines: 2 + 4 + 4 + 5.
  - Watch (facts): In the 58-67 text, 'set in Settings' is not exact: the card rate only defaults from Settings and can be edited per expense ([id].tsx:246 and 600). Say 'defaulting to the rate in Settings'.
  - Watch (value): In the 58-67 text, keep 'defaults to the rate in Settings' rather than 'set in Settings', because each expense stores its own card_value.
- **lib-3** pretrip.ts: 29 comment lines over a one-line rule and its SQL twin (−18)
  - Where: [pretrip.ts:3](src/lib/pretrip.ts:3), [pretrip.ts:30](src/lib/pretrip.ts:30)
  - Do: isPretrip:
/**
 * Whether an expense belongs to the pre-trip bucket, not to a day of the trip.
 *
 * One dated before the trip starts counts even without the flag: the charts' axis
 * begins at the start date, so it would vanish from them. The editor clamps its
 * dates, but moving the start date later, or a partner's row, still produces one.
 */
IS_PRETRIP_SQL:
/**
 * The same rule in SQL, for aggregates. Binds the trip start date once. Change it
 * with `isPretrip`: pretrip.test.ts checks that the two agree.
 */
- **lib-4** money.ts docblocks: old bug story, repeated fee rationale and rhetoric around three short helpers (−13)
  - Where: [money.ts:51](src/lib/money.ts:51), [money.ts:65](src/lib/money.ts:65), [money.ts:82](src/lib/money.ts:82)
  - Do: 51-59:
/**
 * `rateToNzd` is NZD per one unit of the foreign currency. `feePct` is the card's
 * conversion fee for this purchase, added to the mid-market rate; cash, NZD spend
 * and fee-free cards pass 0.
 */
65-73:
/**
 * The fee portion of a stored NZD total. Taken as the difference from the
 * mid-market value so fee and pre-fee amount always add back to `amount_nzd`;
 * rounding the percentage separately could leave them a cent apart.
 */
82-91:
/**
 * True when the digits before `index` could be a leading thousands group.
 * `1.234` is 1234, but no notation writes that group as `0` or as nothing, so
 * `0.005` stays a decimal instead of becoming 5.
 */
If lib-9 is also done, `index` becomes a `head` string, so reword the first line.
  - Watch (facts): The '750 of 2,999' figure depends on the rate: I got 748 to 753 at some rates but only 4 or 5 at others. The rounding reason is still real.
- **sync-2** Inline comments in the sync path repeat nearby docblocks or add rhetoric (−12)
  - Where: [sync.ts:181](src/lib/sync.ts:181), [sync.ts:227](src/lib/sync.ts:227), [sync.ts:270](src/lib/sync.ts:270), [sync.ts:347](src/lib/sync.ts:347), [sync.ts:356](src/lib/sync.ts:356), [sync.ts:450](src/lib/sync.ts:450), and 1 more
  - Do: Cut each to its constraint. Example for 478-486: 'Moves only once every pull has landed, so a failed pull is retried; failed pushes are tracked by the dirty flag. It must be the database's clock: a phone running fast would skip partner writes. Without a server clock it stays put and the next pass re-pulls this window.' Example for 347-351: 'Signing out erases this device, and a page already on the wire would put the rows back. Checked after the response, before the write, to catch that page.'
  - Watch (facts): 22 lines with the wording given, or 20 if 450-453 is kept.
  - Watch (safety): Only two replacement texts are given. In the other five keep: a new trip fails the UPDATE policy before membership; a rejected row marked clean is never resent; a dirty duplicate is skipped, not deleted; advance by rows received because max-rows may be lower.
  - Watch (value): Trim only 270-276 (4), 347-351 (3) and 478-486 (5). Leave 181-186, 227-233, 356-358 and 450-453. 356-358 is a site-specific warning about `from += data.length`.
- **ui-4** Component header comments that restate the JSX or list callers (−12)
  - Where: [BrandHeader.tsx:46](src/components/BrandHeader.tsx:46), [AuthHeader.tsx:8](src/components/AuthHeader.tsx:8), [AuthHeader.tsx:47](src/components/AuthHeader.tsx:47), [JoinTripForm.tsx:15](src/components/JoinTripForm.tsx:15), [ui.tsx:158](src/components/ui.tsx:158)
  - Do: Delete the BrandHeader and AuthHeader blocks. JoinTripForm: `/** Joins a partner's trip by code, pulls it down and makes it active. */`. ChipRow: `/** Horizontally scrolling single-select chip row. */`. Keep the TallyMark comment.
- **infra-18** Orphan-trip and old-policy history told across four comments in schema.sql (−11)
  - Where: [schema.sql:308](supabase/schema.sql:308), [schema.sql:343](supabase/schema.sql:343), [schema.sql:412](supabase/schema.sql:412), [schema.sql:442](supabase/schema.sql:442)
  - Do: 308-313 to 2 lines: 'The membership row is written in the same transaction: with a second round trip, a failed push would leave a trip that RLS hides from its own creator.' 343-349 to 4: 'A memberless trip may still be claimed, but only here: projects upgraded from the version that pushed membership separately can hold such orphans, and refusing would lock travellers out of their own trip. A claim needs the trip's uuid, which nothing hands out.' 412-416 to 3: 'Membership is the only key to a trip. Do not add an exception for trips with no members: it would show their join codes to every signed-in account and let any of them overwrite the rows.' 442-447 to 4: 'INSERT needs its own rule: checking only that the row names you would let anyone who knows a trip's id enrol themselves and skip the join code. The first membership comes only from join_trip_with_code or upsert_own_trip, which bypass RLS.'
  - Watch (facts): members_update_self also allows it: a member can set deleted_at on their own row and orphan the trip.
  - Watch (value): The new 442-447 wording, that first membership comes only from the two RPCs, is false until infra-29 is fixed. Apply infra-29 with it or soften the sentence.
- **cross-14** syncCodec comments name the wrong function and run longer than the reason (−10)
  - Where: [syncCodec.ts:24](src/lib/syncCodec.ts:24), [syncCodec.ts:62](src/lib/syncCodec.ts:62), [sync.test.ts:91](src/lib/sync.test.ts:91)
  - Do: 24-35: 'Fixed-width UTC, so string order is time order. Postgres sends `...12.123456+00:00`, the device writes `...12.123Z`, and applyRemoteRows compares them as SQL strings.' 62-68: 'True when `a` happened after `b`. Parsed, because rows pulled by early builds may still hold the Postgres spelling.' Fix the name in the test comment.
- **exporting-2** Three comments in buildExport are longer than their reason, or repeat another comment (−9)
  - Where: [export.ts:40](src/lib/export.ts:40), [export.ts:60](src/lib/export.ts:60), [export.ts:81](src/lib/export.ts:81)
  - Do: 40-44 becomes two lines: '// Oldest first, with every pretrip row in one block at the top. Must use the same test as `dayKey`, or rows dated before the start would split that block.' 60-64 becomes one line: '/** Null when no fee was recorded; older rows may have one baked into `amount_nzd`, unmarked. */' Delete 81-82.
  - Watch (facts): Do not claim that rows dated before the start would split the block. Use: '// Oldest first, with every pretrip row in one block at the top, by the same test `dayKey` uses.'
  - Watch (safety): Keep the prohibition in the one-liner: '/** Null when no fee was recorded. Older rows may have one baked in, so never infer it from the rate. */'
  - Watch (value): In the fee line, keep a few words saying the gap from the mid-market rate must not be reported as a fee, since that is the tempting wrong change.
- **infra-8** Keep-alive workflow comments are an incident diary plus an argument for variables (−9)
  - Where: [supabase-keepalive.yml:3](.github/workflows/supabase-keepalive.yml:3), [supabase-keepalive.yml:28](.github/workflows/supabase-keepalive.yml:28)
  - Do: Header, 6 lines: '# Free-tier Supabase projects pause after ~7 days idle, and un-pausing is a manual' / '# click in the dashboard. Tally can go months between trips.' / '#' / '# Do not reduce the schedule. Supabase still warned of inactivity when this ran twice a' / '# week (2026-10-11) and daily (2026-10-20). It does not publish what counts, so this' / '# guesses: more requests, to PostgREST and Auth, several times a day.' Env comment, 2 lines: '# Variables, not secrets: the anon key ships inside every installed copy of the' / '# app, and RLS is what scopes access.'
  - Watch (safety): If infra-7 is also applied, add one line to the env comment about not using environment secrets; the net is then 9.
  - Watch (value): Env comment should also carry the environment-secrets reason from README:53 if infra-7 is applied, which costs about one line.
- **data-14** repository.ts comments that tell old-code history, describe callers or repeat a rule (−15)
  - Where: [repository.ts:173](src/db/repository.ts:173), [repository.ts:365](src/db/repository.ts:365), [repository.ts:392](src/db/repository.ts:392), [repository.ts:596](src/db/repository.ts:596), [repository.ts:770](src/db/repository.ts:770)
  - Do: 173-176: /** The leg whose date range contains `date`; the earlier one when two legs share a border day. */
365-372: /**
 * Every country this trip has spending in, ignoring any active filter. Filter
 * chips built from the filtered list would collapse to the chosen country and
 * lose the "All" chip that clears it.
 */
392-398: /** Newest expenses only: `listExpenses` has no LIMIT and loads the whole ledger. */
596-598: delete.
770-774: /**
 * Spend on one calendar day of the trip. Takes the start date because a day
 * before it is pretrip, not a trip day with nothing in it.
 */
Net lines: 3 + 3 + 6 + 3 + 1.
  - Watch (value): Do not delete 596-598 entirely. Double counting there looks like a bug, so keep one line: // One row per claim: a purchase claiming both schemes counts twice on purpose.
- **data-16** Expense field comments in types.ts that newer rules made wrong or incomplete (−8)
  - Where: [types.ts:96](src/db/types.ts:96), [types.ts:105](src/db/types.ts:105), [types.ts:112](src/db/types.ts:112)
  - Do: local_date: drop lines 100-102.
is_pretrip: /**
 * 1 when flagged as bought before travel. Group with `isPretrip` instead, which
 * also counts dates before the trip start.
 */
shopback_type: /** Null when there is no ShopBack claim. Rows from older builds can hold `card`. */
Net lines: 3 + 1 + 7.
  - Watch (safety): Keep the constraint in the shopback_type doc: "Null when there is no ShopBack claim. Rows from older builds can hold `card`. Do not rename the shopback_* columns mid-trip: Postgres and the other phone's build share these names." That saves about 8 lines, not 11.
- **sync-3** upsertRows docblock retells an old bug and makes a false claim about RLS (−8)
  - Where: [sync.ts:124](src/lib/sync.ts:124)
  - Do: 'Sends a batch, falling back to one request per row when a single row caused the rejection. PostgREST applies a batch as one statement, so one bad row fails the rest, and the same batch is retried forever. / 23xxx is Postgres' integrity-violation class (unique, foreign key, not null, check), always one row's fault. An expired token or dropped connection fails every row alike, so those throw at once.' If sync-23 is fixed, name the added codes here too.
- **lib-7** cashback.ts: padded banner and small comments that repeat nearby text (−8)
  - Where: [cashback.ts:7](src/lib/cashback.ts:7), [cashback.ts:138](src/lib/cashback.ts:138), [cashback.ts:195](src/lib/cashback.ts:195), [cashback.ts:212](src/lib/cashback.ts:212), [cashback.ts:264](src/lib/cashback.ts:264)
  - Do: Delete 7-8, 212 and 264. Replace 138-140 with ` * through `cashbackClaims` so a legacy claim's state survives the move.` Replace 195-199 with:
// `cashbackClaims` again in SQL, for the aggregates that cannot call it. Change
// both together: cashback.test.ts runs them over the same rows.
Keep 204 and 207, which explain the legacy shape.
  - Watch (value): Keep line 212, which explains why the ShopBack default is 'pending' and the card default 'confirmed' where the SQL is written. Do the rest.
- **ui-19** useTheme.tsx comments explain things that do not happen (−8)
  - Where: [useTheme.tsx:13](src/theme/useTheme.tsx:13), [useTheme.tsx:50](src/theme/useTheme.tsx:50)
  - Do: Line 13: `/** Only an explicit 'light' counts; null and 'unspecified' fall back to dark, the app default. */`. Line 50: `/** Built stylesheets by factory, then scheme, so each mount does not rebuild its sheet. */`. Keep the module-scope note at 57-60.
- **exporting-7** The csvEscape comment is 13 lines over a 3-line body, with rhetoric and a wrong claim about Excel (−7)
  - Where: [csv.ts:1](src/lib/csv.ts:1)
  - Do: /**
 * Escapes one CSV field. Text starting with `=`, `+`, `-` or `@` would run as a
 * formula when opened, so it gets a leading apostrophe, which Excel shows in the
 * cell. Numbers are left alone so a negative amount stays numeric. The .xlsx
 * export writes inline strings, which are never parsed as formulas.
 */
- **sync-4** ensureSelfMembership comment is rhetorical and its reason is out of date (−7)
  - Where: [sync.ts:367](src/lib/sync.ts:367)
  - Do: 'Adds the signed-in user to every local trip that has no member yet. A trip created offline predates the account, and without a membership RLS would lock its creator out once it is pushed. / Trips that already have a member are skipped: a session can end without a wipe, and enrolling here would give the next account someone else's trips.'
  - Watch (value): The replacement keeps another stale claim. upsert_own_trip in schema.sql now writes the membership in the same transaction, so RLS would not lock the creator out. Say it records the creator as a local member before the push.
- **expense-10** Expenses list comments repeat the query doc, the day-total comment and the code (−7)
  - Where: [expenses.tsx:41](app/%28tabs%29/expenses.tsx:41), [expenses.tsx:66](app/%28tabs%29/expenses.tsx:66), [expenses.tsx:189](app/%28tabs%29/expenses.tsx:189)
  - Do: Delete these seven comment lines.
  - Watch (facts): 189-191 is not an exact repeat of 86-87. That one says gross so the day adds up to the rows; this one says gross so the row matches the receipt. If a one-line version is kept, the total is 6.
- **lib-6** fx.ts: retired-host note and a rhetorical fetchRates docblock (−6)
  - Where: [fx.ts:5](src/lib/fx.ts:5), [fx.ts:45](src/lib/fx.ts:45)
  - Do: 5-7: // Not api.frankfurter.app: it redirects here, one more request to fail on bad wifi.
45-53:
/**
 * Merges both sources. ECB (Frankfurter) wins where it has a value but publishes
 * only ~30 currencies, so er-api fills in the rest. If both fail the error names
 * both reasons, since nothing else records why.
 */
  - Watch (facts): Drop 'this repo never held the old one'; it did, until commit 9136828. The -S search missed the switch because the comment kept the string. This favours keeping the one-line warning over deleting it. README.md:11 also still names frankfurter.app.
  - Watch (safety): Keep the one-line host warning; do not take the variant that deletes all of 5-7.
- **screens-8** Ten-line essay over the tab bar height constant (−6)
  - Where: [_layout.tsx:9](app/%28tabs%29/_layout.tsx:9)
  - Do: /**
 * The bar is a fixed height with the safe area as padding inside it, so content that does not fit
 * spills over the home indicator. The stock 49 is too short for this larger glyph and label.
 */
- **screens-24** Sign-out docblock restates the dialog below it (−6)
  - Where: [settings.tsx:99](app/%28tabs%29/settings.tsx:99)
  - Do: /** Signing out clears this phone, so the dialog says how many unsynced changes would be lost. */
- **sync-28** useAuth comments are over-long and partly untrue (−5)
  - Where: [useAuth.tsx:30](src/hooks/useAuth.tsx:30), [useAuth.tsx:62](src/hooks/useAuth.tsx:62), [useAuth.tsx:68](src/hooks/useAuth.tsx:68)
  - Do: - 30-35: 'Holds the Supabase session. Screens do not gate on it: tokens expire hourly and refresh over the network, so gating would lock you out of your own expense list in poor signal.'
- 62-64: 'With Supabase's default "Confirm email" setting, no session is issued until the emailed link is clicked, so the screen has to say so.'
- 68-78: 'Wipes the account's data off the device, then ends the session. In that order, a failed wipe leaves the phone signed in to the account whose data it holds. Unsynced work is lost, so the caller must have confirmed first.'
  - Watch (value): Trim only 68-78, and keep the clause that the wipe lives here so no caller can sign out without it. The proposed text drops that design reason.
- **lib-10** settings.ts fxFeePct repeats the fee rationale (−5)
  - Where: [settings.ts:21](src/lib/settings.ts:21)
  - Do: /** The card's conversion fee. Prefills the expense form; never applied on its own. */
- **tripedit-19** TripSwitcherHeader docblock restates the component, and one note is told as a past bug (−5)
  - Where: [TripSwitcherHeader.tsx:11](src/components/TripSwitcherHeader.tsx:11), [TripSwitcherHeader.tsx:56](src/components/TripSwitcherHeader.tsx:56)
  - Do: Delete the docblock. Replace 56-57 with `// Dismiss first, so the sheet does not stay open while SQLite is read.`
- **tests-5** Fee add-back test uses an amount without the rounding case its comment claims (−5)
  - Where: [logic.test.ts:109](src/lib/logic.test.ts:109)
  - Do: Change line 112 to `const amount = 46.15;` and keep the comment, which becomes true. Then delete the zero-fee test (118-122: blank line plus test). Do not delete it without the amount change.
  - Watch (safety): Make the amount change and the deletion in the same edit.
- **sync-15** syncCodec comments: two repeat the code, three describe things that are not so (−17, overlaps another item)
  - Where: [syncCodec.ts:4](src/lib/syncCodec.ts:4), [syncCodec.ts:24](src/lib/syncCodec.ts:24), [syncCodec.ts:41](src/lib/syncCodec.ts:41), [syncCodec.ts:50](src/lib/syncCodec.ts:50), [syncCodec.ts:62](src/lib/syncCodec.ts:62)
  - Do: - 4-7: 'Nullable columns where a stray empty string is sent as null. NOT NULL text columns like `display_name` keep it.' Keep the guard itself.
- 24-35: 'One spelling per instant. Postgres renders `...12.123456+00:00` and `toISOString()` renders `...12.123Z`, and the conflict check in `applyRemoteRows` compares strings, where `+` and `Z` sort either side of the digits. Fixed-width UTC makes lexical order chronological.'
- Delete 41 and 50-53.
- 62-68: '/** True when `a` happened after `b`. Parsed, as a stored row may predate `canonicalInstant`. */'
  - Watch (facts): isNewerThan is also called directly in sync.test.ts, so 'only caller' means only app caller.
  - Watch (value): Fix the same wrong function name in sync.test.ts:91 at the same time.
- **data-12** conversionFeeSummary doc makes two false claims and is over-long (−4)
  - Where: [repository.ts:678](src/db/repository.ts:678)
  - Do: /**
 * The trip's conversion fees, and gross spend split by whether one was recorded.
 *
 * Rows logged before fees were tracked hold theirs inside `amount_nzd` with no
 * `fx_fee_pct`. They land in `without_fee_nzd`: reading the gap from the
 * mid-market rate as a fee would be a guess. Rounded per row like `fxFeeNzd`,
 * though SQL and JS can land a cent apart on an exact half-cent.
 */
- **cross-34** Instructions tell a signed-in partner to tap 'Join a trip', which only shows when signed out (−4)
  - Where: [settings.tsx:185](app/%28tabs%29/settings.tsx:185), [share.tsx:40](app/trip/share.tsx:40), [RELEASING.md:172](RELEASING.md:172), [settings.tsx:304](app/%28tabs%29/settings.tsx:304)
  - Do: Delete the Settings caption (185-188). Share: 'Your travel partner installs Tally, signs in, then opens New trip and picks Join with code.' Make RELEASING.md:172 match.
- **lib-11** budgetPaceNzd doc names its callers and explains one line of arithmetic (−4)
  - Where: [pace.ts:4](src/lib/pace.ts:4)
  - Do: /** What an even daily spread of the trip budget would have used by `elapsedDays`. */
- **home-9** breakdownRows docblock misquotes its own label and over-explains (−4)
  - Where: [index.tsx:126](app/%28tabs%29/index.tsx:126)
  - Do: // Conversion fees are already inside the headline number, so no minus sign.
- **sync-6** runSync credits push-before-pull with a protection that comes from elsewhere (−3)
  - Where: [sync.ts:430](src/lib/sync.ts:430)
  - Do: One line: '/** One full sync pass: push, then pull. `applyRemoteRows` never overwrites a dirty row. */'
- **lib-2** rateAgeLabel comment explains weekend staleness the function cannot measure (−3)
  - Where: [fx.ts:111](src/lib/fx.ts:111)
  - Do: /** Time since this phone last fetched the rate, phrased for the UI. */
- **screens-9** TabIcon docblock is longer than TabIcon (−3)
  - Where: [_layout.tsx:21](app/%28tabs%29/_layout.tsx:21)
  - Do: /** Text glyphs, not an icon font, to avoid a native dependency. */
  - Watch (facts): The comment gives two facts, bundle size and no native dependency, not one.
- **screens-15** Deep link doc restates the redirect (−3)
  - Where: [[code].tsx:3](app/join/%5Bcode%5D.tsx:3)
  - Do: /** Target of the `tally://join/EURO-4K7P` deep link that the Share screen sends. */
- **home-4** Cumulative chart comment retells a fixed bug (−3)
  - Where: [charts.tsx:113](app/%28tabs%29/charts.tsx:113)
  - Do: // Starts at pre-trip spend, not zero: it has no day on this axis, but the budget
// pays for it and the dashboard counts it.
- **home-5** dailyData docblock spends four lines on one fact and ends in an aphorism (−3)
  - Where: [charts.tsx:82](app/%28tabs%29/charts.tsx:82)
  - Do: // Every day of the trip so far, including days with no spending.
- **home-10** Four-line comment on the breakdown link, with a claim that is not true (−3)
  - Where: [index.tsx:228](app/%28tabs%29/index.tsx:228)
  - Do: {/* Opens the Cashback tab, so only a link when there is cashback. */}
- **tripedit-17** BottomSheet explains twice why an unmeasured sheet cannot be seen (−3)
  - Where: [BottomSheet.tsx:55](src/components/BottomSheet.tsx:55), [BottomSheet.tsx:76](src/components/BottomSheet.tsx:76)
  - Do: Line 55: `// Wait for a measured height, so the sheet travels exactly that far.` Line 76: `// Until measured, the window height also keeps it off screen.`
- **tripedit-20** DateField docblock restates the component (−3)
  - Where: [DateField.tsx:12](src/components/DateField.tsx:12)
  - Do: `/** Native date picker over a local YYYY-MM-DD string, which keeps it timezone-safe. */`
- **sync-7** clearAccountData reverses the table order for no effect, and its comment says so (−2)
  - Where: [sync.ts:527](src/lib/sync.ts:527)
  - Do: Delete the two comment lines and loop over `SYNCED_TABLES` directly.
- **expense-9** feeRow style comment describes a layout that does not exist (−2)
  - Where: [[id].tsx:712](app/expense/%5Bid%5D.tsx:712)
  - Do: Delete both comment lines.
- **screens-1** Cashback load comment argues against a query design that is gone (−2)
  - Where: [cashback.tsx:49](app/%28tabs%29/cashback.tsx:49)
  - Do: // Every claim on the trip, unfiltered; the filter chips narrow it in memory.
- **home-7** Comment claims the scale keeps the smaller fee bar readable; it does not (−2)
  - Where: [charts.tsx:153](app/%28tabs%29/charts.tsx:153)
  - Do: Delete both comment lines.
- **infra-20** Join code comment claims no bias, but the seventh character is biased (−2)
  - Where: [schema.sql:208](supabase/schema.sql:208), [schema.sql:230](supabase/schema.sql:230)
  - Do: Change line 230 to `get_byte(v_bytes, i + 8)`, which makes the claim true. Comment, 5 lines: '-- Typed by hand, so the alphabet omits easily confused characters (0/O, 1/I).' / '--' / '-- Anyone holding the code can join, so it needs strong randomness: gen_random_uuid()' / '-- (PG13+). Bytes 8-15 avoid the fixed version bits in byte 6, and 256 is a' / '-- multiple of 32, so the modulo adds no bias.' It takes effect when schema.sql is next re-run.
  - Watch (value): Practical risk is negligible, so do not re-run the live schema just for this.
- **infra-21** schema.sql header overstates the match with SQLite and warns about files that are gone (−2)
  - Where: [schema.sql:1](supabase/schema.sql:1)
  - Do: '-- Tally - Supabase schema.' / '--' / '-- Run this whole file in the Supabase SQL editor, for a new project or to upgrade an' / '-- existing one: every statement is idempotent.' / '--' / '-- The synced tables mirror src/db/migrations.ts, minus the local-only' / '-- `dirty` column.'
- **data-11** countries.ts says the table is editable in-app; nothing edits it (−1)
  - Where: [countries.ts:1](src/db/countries.ts:1)
  - Do: /**
 * Seed rows for the `countries` table, inserted once by migration 1. Changing one
 * here does not reach installed phones; that needs a new migration.
 */
- **screens-2** Claim ordering comment is backwards (−1)
  - Where: [cashback.tsx:80](app/%28tabs%29/cashback.tsx:80)
  - Do: // Keeps the listCashbackClaims order: pending first, newest first within each status.
  - Watch (facts): If screens-3 or screens-4 is applied and the comment is dropped entirely, the gain is 2, not 1.
- **home-6** Pace comment repeats budgetPaceNzd's docblock (−1)
  - Where: [charts.tsx:124](app/%28tabs%29/charts.tsx:124)
  - Do: Delete the comment line.
- **home-11** Orphaned comment: the 'trip has started' condition it explained has moved (−1)
  - Where: [index.tsx:117](app/%28tabs%29/index.tsx:117)
  - Do: Delete the line.
- **home-12** RECENT_LIMIT docblock repeats the constant's name (−1)
  - Where: [index.tsx:29](app/%28tabs%29/index.tsx:29)
  - Do: Delete line 29 and keep the constant.
- **tests-17** Parity test comment says the Expenses tab uses netExpenseNzd; it does not (−1)
  - Where: [cashback.test.ts:394](src/lib/cashback.test.ts:394)
  - Do: Replace both lines with `// Home and Charts total in SQL; the export uses netExpenseNzd. The figures must match.`
- **infra-23** Pull-index comment sits above an index it does not describe; two indexes match no query (−1)
  - Where: [schema.sql:142](supabase/schema.sql:142)
  - Do: Replace 142-143 with '-- Pulls order by (updated_at, id), so each idx_*_updated_id index carries both.' and place it directly above those indexes. Optional: replace the two *_trip_updated create lines with `drop index if exists` statements (no line change; the tables are tiny).
  - Watch (value): Do the comment only. Skip dropping the two indexes: no query plan was run and the gain on tiny tables is nil.
- **cross-31** conversionFeeSummary docblock describes a label the Charts screen does not use (−3, overlaps another item)
  - Where: [repository.ts:684](src/db/repository.ts:684), [charts.tsx:313](app/%28tabs%29/charts.tsx:313)
  - Do: Shorten to: 'Rows without a recorded fee count as `without_fee_nzd`: an older row may have a fee inside `amount_nzd`, but nothing says so.' Keep the footnote on screen.
- **data-13** getLatestExpense doc says most recently logged; the query sorts by purchase date
  - Where: [repository.ts:412](src/db/repository.ts:412)
  - Do: /** The latest-dated expense on a trip. The add form copies its country, currency and leg. */
- **exporting-4** SheetColumn.format has two values nothing uses and a comment describing behaviour that does not exist
  - Where: [xlsx.ts:20](src/lib/xlsx.ts:20)
  - Do: /** `money` shows two decimals; anything else is left as is. */
format?: 'money';
- **exporting-6** The buildXlsx doc repeats its name and return type (−1, overlaps another item)
  - Where: [xlsx.ts:137](src/lib/xlsx.ts:137)
  - Do: Delete the line.
- **exporting-9** Two facts in the icon script comments are wrong
  - Where: [generate-icons.ts:19](scripts/generate-icons.ts:19), [generate-icons.ts:80](scripts/generate-icons.ts:80)
  - Do: Line 19: '// Copied from src/theme/theme.ts, except GLOW, which only the icons use.' Line 80: 'FOREGROUND_SCALE, the 66dp-of-108dp safe circle of an Android adaptive icon.'
- **cross-32** fx_fee_pct docs omit that null also means not recorded
  - Where: [types.ts:139](src/db/types.ts:139), [schema.sql:120](supabase/schema.sql:120)
  - Do: Add 'or the row predates fee tracking' to the null clause in both places.
  - Watch (safety): Edit the comment in schema.sql only; no need to re-run it.
- **cross-33** README names an old rate host and an old ping schedule
  - Where: [README.md:11](README.md:11), [README.md:44](README.md:44)
  - Do: Change them to frankfurter.dev and 'every 6 hours'.
- **lib-5** useRates.tsx comments describe an earlier design and past bugs (−9, overlaps another item)
  - Where: [useRates.tsx:33](src/hooks/useRates.tsx:33), [useRates.tsx:73](src/hooks/useRates.tsx:73), [useRates.tsx:87](src/hooks/useRates.tsx:87), [useRates.tsx:101](src/hooks/useRates.tsx:101)
  - Do: 33-37: /** After a failure, retry sooner: hotel wifi often comes good within minutes. */
73-79:
/**
 * Do not gate this on connectivity. NetInfo reports `null` before it settles and
 * is wrong behind captive portals, so a bad reading would skip the fetch
 * silently. The fetch fails fast when truly offline.
 */
Delete 87-88 and 101.
- **screens-32** Comment tells how the rate error used to be invisible (−3, overlaps another item)
  - Where: [settings.tsx:320](app/%28tabs%29/settings.tsx:320)
  - Do: {/* Shown so rates that never arrived do not pass for fresh ones. */}
- **screens-33** Export caption promises a locked rate per expense that the export does not contain
  - Where: [settings.tsx:377](app/%28tabs%29/settings.tsx:377)
  - Do: 'Every expense on this trip. The Excel file also has the latest rate per currency, the trip total and category totals.' Or add a Rate column so the promise is true.
  - Watch (safety): Apply only the caption change. Do not add a Rate column tonight; it shifts the CSV and workbook columns.
- **ui-15** useCountries comments recount old behaviour and repeat the type (−9, overlaps another item)
  - Where: [useCountries.tsx:8](src/hooks/useCountries.tsx:8), [useCountries.tsx:17](src/hooks/useCountries.tsx:17)
  - Do: Line 8: `/** A Map lookup, so a list does not scan the table once per row. */`. Line 17: `/** The country table, read once: migration 1 seeds it and nothing writes it afterwards. */`
- **tests-4** isNewerThan test claims to catch string comparison but passes with it
  - Where: [sync.test.ts:63](src/lib/sync.test.ts:63)
  - Do: Replace line 66 with `// One instant in two spellings is a tie; as strings the 'Z' one looks newer.` and line 69 with `assert.equal(isNewerThan(sqlite, '2027-01-05T09:53:12.5+00:00'), false);`
- **infra-2** RELEASING says forgetting schema.sql breaks nothing; it can stop every expense push
  - Where: [RELEASING.md:178](RELEASING.md:178)
  - Do: Replace line 178 with: 'Run it before shipping a build or update that adds a synced column. The phone pushes every column it has, so a column Postgres lacks makes every expense push fail until the file is run; the rows stay on the phone and retry. Row Level Security, the `updated_at` triggers and join-code collision handling also exist only once it has been run.'
- **infra-3** README facts that no longer match the repo: ping rate, FX sources, test list
  - Where: [README.md:11](README.md:11), [README.md:44](README.md:44), [README.md:68](README.md:68)
  - Do: Line 44: 'calls the database and Auth every 6 hours to keep it awake'. Line 11 (only if the list in infra-4 is kept): 'Live FX rates (ECB via frankfurter.dev, other currencies from open.er-api.com), cached offline and frozen per expense'. Line 68: '# unit tests'.
  - Watch (facts): The merge comment is at fx.ts:45-48. Line 68 lists topics, not suites: dates and money are both in logic.test.ts.
  - Watch (value): Line 11 needs the fix, because infra-4 (deleting the feature list) should not go ahead.
- **infra-9** README npm audit paragraph is reported out of date
  - Where: [README.md:113](README.md:113)
  - Do: Replace line 115 with: 'Never run `npm audit fix --force`: it downgrades Expo by several SDKs.' Deleting the section outright would remove about 4 lines but lose that warning.
- **r2-sync-2** currentUserId's comment says it reads the local session store, but it can make a network call and null can mean a failed refresh
  - Where: [sync.ts:312](src/lib/sync.ts:312)
  - Do: Replace the one-line comment with a short accurate one, for example: `/** The signed-in user's id. Null can also mean a failed token refresh, so treat it as "stop", not "signed out". */` (wrap it if the line is too long). Leave the code alone.
  - Watch (facts): The error is dropped at line 315, not 316. The suggested comment is about 115 characters, and wrapping it would add lines. To stay at net 0 use one line: /** The signed-in user's id. Null can also mean a token refresh failed, not only a sign-out. */
  - Watch (value): Lowest priority: do it only in the same edit as r2-sync-1. The existing comment is incomplete more than wrong, since getSession does read local storage first. Suggested text: `/** The signed-in user's id. May refresh the token, so null can also mean that refresh failed. */`

### Stale and duplicated documents: 8 items, about 148 lines

- **infra-13** Finished code audit report still at the repo root (−77)
  - Where: [code-audit-2026-12-17.md:1](code-audit-2026-12-17.md:1)
  - Do: First do or explicitly drop the section 4 phone checks and confirm each phone's build. Then delete the file; git keeps it. Keep it only if section 5 is wanted as a standing 'looks dead, is live' list.
  - Watch (safety): Apply infra-32 first, so AGENTS.md holds the migrations rule and the legacy partner-build shape. Keep the gate on the section 4 phone checks and each phone's build; do not delete tonight.
  - Watch (value): Delete only after the section 4 phone checks are done or explicitly dropped. Until then it meets the clause for open findings.
- **infra-1** README Build section duplicates RELEASING.md, gives an update command that can kill sync, and contradicts it on iOS (−22)
  - Where: [README.md:76](README.md:76)
  - Do: Do this first. Replace lines 76-98 with one line: 'Expo Go is enough for day-to-day testing; only a real build has the Tally icon, splash and `tally://join/...` links.' If the section is kept, line 85 must at least become `eas update --branch trip --environment production --message "what changed"`.
- **infra-14** LICENSE is the Expo template's, crediting 650 Industries (−21)
  - Where: [LICENSE:1](LICENSE:1)
  - Do: Owner's choice: delete it, or, if the repo should be openly licensed, replace the copyright line with the owner's own.
  - Watch (value): Owner's decision; replacing the copyright line instead would remove 0 lines.
- **infra-5** README project layout tree repeats folder names (−12)
  - Where: [README.md:116](README.md:116)
  - Do: Delete lines 116-127, including the blank line before the heading.
- **infra-6** README sync internals repeat comments in sync.ts and schema.sql (−7)
  - Where: [README.md:104](README.md:104), [README.md:111](README.md:111)
  - Do: Delete 111-112. Also delete 104-108 and append to line 102: 'Conflicts are last-write-wins on a server-stamped `updated_at`, and a row with unsent local edits is never overwritten; the reasons are in `src/lib/sync.ts` and `supabase/schema.sql`.' Keep 102 and 109.
  - Watch (safety): Condition: the one-clock reason in schema.sql:155-160 (as reworded in infra-22) and the max-rows reason at PULL_PAGE_SIZE must stay, because they become the only copies.
  - Watch (value): The one-clock reason in schema.sql:155-160 must stay intact, since the README would now point to it.
- **infra-10** 'First iOS build only' section describes a step already done (−5)
  - Where: [RELEASING.md:156](RELEASING.md:156)
  - Do: Delete lines 156-161. If the listing name matters, add to the TestFlight section: 'The App Store Connect record already exists (`ascAppId` in `eas.json`); its listing name differs from Tally because that name was taken.'
  - Watch (value): Keep the one-line note about the existing record and listing name, so net 5 rather than 6.
- **infra-7** README keep-alive section repeats the workflow comment and the release checklist (−4)
  - Where: [README.md:53](README.md:53), [README.md:57](README.md:57)
  - Do: Delete 53-54 and 57-58. Add to line 46: '(variables, not secrets: the anon key is public)'. If wanted, move the environment-secrets reason into the workflow comment.
  - Watch (safety): Moving the environment-secrets reason is required, not 'if wanted'. Add to the workflow comment: 'Repository-level, not environment: an approval rule on an environment would leave scheduled runs waiting on a human.'
  - Watch (value): Moving the environment-secrets reason is required, not optional: add to the workflow comment that an environment approval rule would block scheduled runs.
- **infra-11** 'Update or rebuild' quick check needs a release tag that does not exist
  - Where: [RELEASING.md:38](RELEASING.md:38)
  - Do: Use `git diff <commit of the installed build> --stat -- package.json app.json` and add '`eas build:list` shows the commit each build was made from'. Deleting 38-45 is the acceptable alternative.
  - Watch (safety): Include the lockfile: `git diff <commit of the installed build> --stat -- package.json package-lock.json app.json`.

### Dead, duplicated and over-built code: 41 items, about 402 lines

- **cross-16** Workbook writer supports many sheets, any sheet name and unused formats; the app writes one sheet called 'finances' (−57)
  - Where: [xlsx.ts:20](src/lib/xlsx.ts:20), [xlsx.ts:50](src/lib/xlsx.ts:50), [xlsx.ts:137](src/lib/xlsx.ts:137), [xlsx.test.ts:20](src/lib/xlsx.test.ts:20), [xlsx.test.ts:51](src/lib/xlsx.test.ts:51), [xlsx.test.ts:98](src/lib/xlsx.test.ts:98), and 1 more
  - Do: Change to buildXlsx(sheet: Sheet) with literal sheet1.xml, rId1 and rId2. Delete safeSheetName and its two tests, reduce the two-sheet test to one sheet, and make the format type 'money' only. Compare an exported file before and after.
  - Watch (facts): scripts/emit-sample-xlsx.ts:36 also calls buildXlsx([finances]). Do cross-17 first or update that call, otherwise tsc breaks.
  - Watch (safety): Keep one line on Sheet.name: no : \ / ? * [ ] and at most 31 characters, or Excel reports corruption. Do cross-17 first or update that script, otherwise tsc fails.
- **r2-cross-1** Cashback runs two aggregate queries over claims it has already loaded (−55)
  - Where: [cashback.tsx:8](app/%28tabs%29/cashback.tsx:8), [cashback.tsx:13](app/%28tabs%29/cashback.tsx:13), [cashback.tsx:45](app/%28tabs%29/cashback.tsx:45), [cashback.tsx:55](app/%28tabs%29/cashback.tsx:55), [cashback.tsx:60](app/%28tabs%29/cashback.tsx:60), [cashback.tsx:62](app/%28tabs%29/cashback.tsx:62), and 6 more
  - Do: Derive the three status totals and confirmed-by-category from `claims` in cashback.tsx. Delete cashbackByCategory and the CashbackSummary type. Cut cashbackSummary to one row for Home: TOTAL(CASE WHEN status = 'pending' THEN nzd END), and the same for confirmed. Drop the then-unread `category` from CASHBACK_CLAIMS_SQL and correct the parity test's comment. Keep CASHBACK_CLAIMS_SQL and its parity test, because Home still uses them.
  - Watch (value): Sum with round2, as the old code did not need to guard float sums built in JS.
- **data-4** setCategoryBudget and upsertMember hand-write select-then-update-or-insert, and return ids nobody reads (−30)
  - Where: [repository.ts:249](src/db/repository.ts:249), [repository.ts:289](src/db/repository.ts:289)
  - Do: One INSERT ... ON CONFLICT(trip_id, category) or (trip_id, user_id) DO UPDATE SET value = excluded.value, deleted_at = NULL, updated_at = excluded.updated_at, dirty = 1. Return nothing and drop `id?` from the member argument. Optional behaviour change for budgets, suggested by two hunters: add `WHERE budget_nzd <> excluded.budget_nzd OR deleted_at IS NOT NULL`, since saving a trip currently marks all six budgets dirty even when unchanged.
  - Watch (facts): The functions start at 243 and 287, not 249 and 289; the member signature at 289 changes too.
  - Watch (safety): The optional WHERE is a deliberate sync behaviour change. Apply it to budgets only, and ship it as its own commit.
  - Watch (value): Keep the optional WHERE clause for unchanged budgets out of this cleanup; it changes sync behaviour and should be decided separately.
- **home-2** Charts rebuilds the shared ProgressBar three times, inside three copies of the same label/bar/value row (−26)
  - Where: [charts.tsx:276](app/%28tabs%29/charts.tsx:276), [charts.tsx:299](app/%28tabs%29/charts.tsx:299), [charts.tsx:314](app/%28tabs%29/charts.tsx:314), [charts.tsx:352](app/%28tabs%29/charts.tsx:352), [charts.tsx:363](app/%28tabs%29/charts.tsx:363)
  - Do: In all three places replace the track/fill pair with `<View style={{ flex: 1 }}><ProgressBar value max color /></View>` (color={colors.warning} for 'Fee charged'). Delete countryBarTrack, countryBarFill and the unused `radius` import. Point LegendKey at styles.legendItem and delete legendKey. Bars become 2px thinner.
  - Watch (value): Leave legendKey alone or treat it as optional: R24's Legit clause covers styles with one or two properties. Look at the card on a device after the change.
- **expense-1** Expense save recomputes the fee and the NZD total the preview already holds, under a comment that says it does not (−19)
  - Where: [[id].tsx:276](app/expense/%5Bid%5D.tsx:276), [[id].tsx:326](app/expense/%5Bid%5D.tsx:326), [[id].tsx:340](app/expense/%5Bid%5D.tsx:340), [[id].tsx:376](app/expense/%5Bid%5D.tsx:376), [[id].tsx:398](app/expense/%5Bid%5D.tsx:398)
  - Do: Compute `unchanged` and `nzdPreview` once as plain consts above handleSave, without useMemo and without the redundant currency test. Save `amount_nzd: nzdPreview` and `fx_fee_pct: feePct`. Extend the guard at 326 to `effectiveRate === null || nzdPreview === null`. Delete `savedFeePct` and the second `unchanged`. Cut the 276-280 comment to one line. Keep the legacy-row reason from 376-380 in two lines above `unchanged`: rows from before the fee was recorded have a null fee with the old markup inside `amount_nzd`, and recomputing would drop it. Check by hand: re-save an untouched old expense, one with a fee, and one with a changed currency.
  - Watch (value): Ship separately from the other form changes and do the three manual re-save checks, since no test covers this screen.
- **r2-expense-1** handleSave re-checks fee, card and ShopBack figures that the previews have already checked (−19)
  - Where: [[id].tsx:56](app/expense/%5Bid%5D.tsx:56), [[id].tsx:75](app/expense/%5Bid%5D.tsx:75), [[id].tsx:332](app/expense/%5Bid%5D.tsx:332), [[id].tsx:342](app/expense/%5Bid%5D.tsx:342)
  - Do: Fee: `if (feeOn && (feePct === null || feePct > MAX_FEE_PCT))` with the message `Enter a percentage above 0, up to ${MAX_FEE_PCT}.` Card: `if (cardOn && !cardPreview)` with 'Enter a percentage above 0, up to 100.' ShopBack: `if (sbType && !sbPreview)`, keeping the flat-amount message and using the same percentage text otherwise. Inline overHundred into previewClaim and move its comment there. Limits and alert titles stay the same. Leave line 340 (savedFeePct) alone.
- **cross-11** stripLocalColumns is a one-item Set, a loop, an export and a test to drop one key (−17)
  - Where: [syncCodec.ts:1](src/lib/syncCodec.ts:1), [syncCodec.ts:41](src/lib/syncCodec.ts:41), [syncCodec.ts:55](src/lib/syncCodec.ts:55), [sync.test.ts:10](src/lib/sync.test.ts:10), [sync.test.ts:40](src/lib/sync.test.ts:40)
  - Do: In normaliseForPostgres use `const { dirty: _dirty, ...out } = row;` with a one-line note that dirty is local only. Delete the Set, the helper and its test.
  - Watch (safety): The one-line note must say dirty must never be sent, because Postgres has no such column and every push would fail.
- **exporting-1** buildExport types its 17 ledger headers twice and hard-codes 17 as well (−16)
  - Where: [export.ts:147](src/lib/export.ts:147), [export.ts:156](src/lib/export.ts:156), [export.ts:182](src/lib/export.ts:182)
  - Do: Define one `ledgerColumns: SheetColumn[]` with the 17 entries. Use `ledgerColumns.map((c) => c.header).join(',')` for the CSV header row, `[...ledgerColumns, <two side-panel columns>]` for the sheet, and `ledgerColumns.map(() => '')` for emptyLedger. Compare a CSV and an xlsx before and after.
  - Watch (facts): csvHeaders runs 156-174. Import SheetColumn from ./xlsx as well.
- **exporting-10** The icon script writes CRC32 by hand although node:zlib exports it (−16)
  - Where: [generate-icons.ts:30](scripts/generate-icons.ts:30)
  - Do: Use `import { crc32, deflateSync } from 'node:zlib';` and delete CRC_TABLE and crc32. Run `npm run icons` and confirm there is no git diff.
  - Watch (value): No Node version concern: the icons script already needs --experimental-strip-types (Node 22.6+), and those versions have zlib.crc32. The installed @types/node declares it too.
- **sync-16** SyncBanner: single-use hook, conditions that cannot matter and a dead ternary (−15)
  - Where: [SyncBanner.tsx:25](src/components/SyncBanner.tsx:25), [SyncBanner.tsx:56](src/components/SyncBanner.tsx:56), [SyncBanner.tsx:60](src/components/SyncBanner.tsx:60), [SyncBanner.tsx:80](src/components/SyncBanner.tsx:80), [SyncBanner.tsx:85](src/components/SyncBanner.tsx:85)
  - Do: Call useApp() and useSync() directly with `const wifiBlocked = settings.wifiOnlySync && online && !onWifi && pending > 0;`. Drop wifiBlocked from tint and canForce, use `onPress={() => syncNow('manual')}`, render plain `Sync`, and delete useSyncStatus.
- **cross-7** Field renders two near-identical inputs, switched by a prop that always accompanies secureTextEntry (−13)
  - Where: [ui.tsx:64](src/components/ui.tsx:64), [ui.tsx:263](src/components/ui.tsx:263), [sign-in.tsx:114](app/sign-in.tsx:114)
  - Do: Drop revealable. Build one input element with secureTextEntry && !revealed, wrap it in the Show/Hide row when secureTextEntry is set, and replace inputBare with inputInRow: { flex: 1, borderWidth: 0, backgroundColor: 'transparent' }.
  - Watch (safety): Check the masked state, the toggle and password autofill on both platforms before shipping.
- **data-7** updateCashbackStatus has two copies of one UPDATE and selects a column it never reads (−12)
  - Where: [repository.ts:522](src/db/repository.ts:522)
  - Do: Drop shopback_type from the SELECT and row type. Set `const prefix = inCardColumns ? 'card' : 'shopback';` and run one UPDATE using `${prefix}_status` and `${prefix}_confirmed_at`. Keep the comment at 519-521.
- **lib-8** fetchRates has the same try/catch block twice, plus a derived flag and an unreachable message (−12)
  - Where: [fx.ts:54](src/lib/fx.ts:54)
  - Do: Loop over [['er-api', ER_API], ['frankfurter', FRANKFURTER]] in that order, keeping the comment that ECB goes last so it wins. In the try: fetch, throw new Error('unexpected response') if !data?.rates, Object.assign(results, invert(data.rates)). In the catch: push `${name}: ${describe(err)}`. After the loop, throw the joined failures if failures.length === sources.length. If lib-16 is taken, write the parallel version instead of the loop.
  - Watch (safety): Keep the er-api guard: treat its reply as 'unexpected response' unless result === 'success', for example `if (!data?.rates || (name === 'er-api' && data.result !== 'success')) throw ...`. Costs about one line.
- **data-1** ExpenseFilter.from / .to: a date-range filter no caller passes (−10)
  - Where: [repository.ts:325](src/db/repository.ts:325), [repository.ts:346](src/db/repository.ts:346)
  - Do: Delete the `from` and `to` members and their two `if` blocks.
- **screens-3** statusFromFilter reverses a label helper the file already imports, inside a needless useMemo (−9)
  - Where: [cashback.tsx:30](app/%28tabs%29/cashback.tsx:30), [cashback.tsx:78](app/%28tabs%29/cashback.tsx:78), [cashback.tsx:82](app/%28tabs%29/cashback.tsx:82)
  - Do: Delete statusFromFilter. Use `const items = filter === 'All' ? claims : claims.filter((c) => cashbackStatusLabel(c.status) === filter);` as a plain const and drop useMemo from the import. Lines 80-81 are counted in screens-2.
  - Watch (facts): useMemo can only leave the import if screens-4 is also applied; line 85 still uses it.
  - Watch (value): Avoid tying the filter to cashbackStatusLabel. Use `c.status === filter.toLowerCase()`; line 214 already lower-cases filter the same way.
- **sync-9** SyncResult.pushed is counted through the push code and never read (−8)
  - Where: [sync.ts:66](src/lib/sync.ts:66), [sync.ts:172](src/lib/sync.ts:172), [sync.ts:187](src/lib/sync.ts:187), [sync.ts:209](src/lib/sync.ts:209), [sync.ts:234](src/lib/sync.ts:234), [sync.ts:241](src/lib/sync.ts:241), and 5 more
  - Do: Drop `pushed` from SyncResult and every literal, make pushTable return Promise<void>, and remove both counters. Leave stamping, the dirty guard and the error handling untouched.
- **lib-9** parseAmount repeats the thousands-or-decimal rule for commas and for dots (−8)
  - Where: [money.ts:92](src/lib/money.ts:92), [money.ts:100](src/lib/money.ts:100), [money.ts:112](src/lib/money.ts:112)
  - Do: One branch for either separator:
} else if (lastComma >= 0 || lastDot >= 0) {
  // Several separators, or one with exactly three digits after it, are thousands.
  // `12.5` / `12,50` / `0.005` keep the decimal point.
  const parts = cleaned.split(lastComma >= 0 ? ',' : '.');
  const thousands =
    parts.length > 2 || (parts[1].length === 3 && looksLikeThousandsGroup(parts[0]));
  cleaned = parts.join(thousands ? '' : '.');
}
looksLikeThousandsGroup takes the head string. Line 100 becomes `if (!cleaned) return null;`.
  - Watch (safety): Add the lib-17 parseAmount assertions first, then make this change.
  - Watch (value): Add the lib-17 parseAmount assertions first.
- **cross-2** Props no caller passes: JoinTripForm onJoined and DateField disabled (−11)
  - Where: [JoinTripForm.tsx:21](src/components/JoinTripForm.tsx:21), [JoinTripForm.tsx:24](src/components/JoinTripForm.tsx:24), [JoinTripForm.tsx:78](src/components/JoinTripForm.tsx:78), [DateField.tsx:23](src/components/DateField.tsx:23), [DateField.tsx:31](src/components/DateField.tsx:31), [DateField.tsx:47](src/components/DateField.tsx:47), and 5 more
  - Do: Remove onJoined. Remove disabled with its early return, accessibilityState, conditional styles and two style entries, and render the chevron unconditionally.
- **ui-1** JoinTripForm's onJoined callback is never passed (−7)
  - Where: [JoinTripForm.tsx:19](src/components/JoinTripForm.tsx:19), [JoinTripForm.tsx:32](src/components/JoinTripForm.tsx:32), [JoinTripForm.tsx:78](src/components/JoinTripForm.tsx:78)
  - Do: Signature becomes `export function JoinTripForm({ initialCode = '' }: { initialCode?: string }) {`. Delete `onJoined?.();`. Use `useState(normalizeJoinCode(initialCode))`.
- **tripedit-7** saveLeg merges a patch field by field instead of spreading it (−7)
  - Where: [edit.tsx:167](app/trip/edit.tsx:167)
  - Do: `await upsertLeg(db, { ...leg, ...patch });`
- **cross-10** Typed-date validation left over from before the native picker (−6)
  - Where: [[id].tsx:323](app/expense/%5Bid%5D.tsx:323), [[id].tsx:404](app/expense/%5Bid%5D.tsx:404), [edit.tsx:84](app/trip/edit.tsx:84), [edit.tsx:377](app/trip/edit.tsx:377), [edit.tsx:382](app/trip/edit.tsx:382), [DateField.tsx:34](src/components/DateField.tsx:34), and 3 more
  - Do: Delete both alerts, save local_date: date, call onChange directly in LegRow, and have DateField use parseLocalDate(value) and formatLongDate(value) without the placeholder. Keep the end-before-start check.
  - Watch (facts): isValidDate stays imported in the expense form, because lines 202 and 232 still use it.
  - Watch (safety): Keep the isValidDate guards on minimumDate/maximumDate and in applyLegForDate.
  - Watch (value): Delete only the two alerts and LegRow's isValidDate wrappers. Keep DateField's own handling and the fallback at expense line 404.
- **ui-17** CategoryName is a hand-typed second copy of Category (−6)
  - Where: [theme.ts:13](src/theme/theme.ts:13), [theme.ts:38](src/theme/theme.ts:38), [theme.ts:47](src/theme/theme.ts:47)
  - Do: Delete CategoryName, add `import type { Category } from '../db/types';`, and use Record<Category, string> in both places.
- **r2-cross-10** Cashback maps claim status to colour twice (−6)
  - Where: [cashback.tsx:201](app/%28tabs%29/cashback.tsx:201), [cashback.tsx:243](app/%28tabs%29/cashback.tsx:243), [cashback.ts:253](src/lib/cashback.ts:253)
  - Do: Before maxCat add const tints: Record<Filter, string> = { Pending: colors.warning, Confirmed: colors.success, Cancelled: colors.textFaint, All: colors.accent }. Then use colorFor={(v) => tints[v]} and style={[styles.statusBadge, { color: tints[cashbackStatusLabel(status)] }]}. Remove ': string' from cashbackStatusLabel. No visible change.
  - Watch (value): Key the map by CashbackStatus and use statusFromFilter for the chips. Do not drop the ': string' annotation or index colours by display label. Saves roughly 6 lines.
- **data-3** touch() wraps nowIso() and its comment promises a guarantee nothing provides (−4)
  - Where: [repository.ts:46](src/db/repository.ts:46), [repository.ts:72](src/db/repository.ts:72)
  - Do: Delete touch() and its comment. Use `const now = nowIso();` at each call site, and write `updated_at: now, dirty: 1` in createTrip. Minimum alternative (0 lines): change the comment to say the SQL must set `dirty = 1` itself or the row is never pushed.
  - Watch (value): Take the minimum alternative only: keep touch() and reword the comment to say it supplies the timestamp, and that each statement must set dirty = 1 itself or the row is never pushed.
- **ui-14** Start-up and every refresh query the active trip that was just listed (−4)
  - Where: [useApp.tsx:48](src/hooks/useApp.tsx:48)
  - Do: Replace lines 48-52 with `const active = allTrips.find((t) => t.id === loaded.activeTripId) ?? allTrips[0] ?? null;`. Keep the fallback comment, and keep getTrip in setActiveTrip, where the trip may be newer than the list.
- **infra-28** tsconfig has an unused @/* alias and an exclude that narrows Expo's (−4)
  - Where: [tsconfig.json:9](tsconfig.json:9), [tsconfig.json:14](tsconfig.json:14)
  - Do: Delete the paths block and the exclude line, with the commas before them. Keep types and allowImportingTsExtensions.
- **data-2** DATABASE_VERSION repeats the last migration's number and can silently skip a new step (−3)
  - Where: [migrations.ts:4](src/db/migrations.ts:4), [migrations.ts:252](src/db/migrations.ts:252)
  - Do: Delete `const DATABASE_VERSION = 8;` with its blank line, and `if (version >= DATABASE_VERSION) return;`. Do this before adding any migration 9 (see data-17).
- **screens-10** Tab header options that are duplicated or ignored (−3)
  - Where: [_layout.tsx:34](app/%28tabs%29/_layout.tsx:34), [_layout.tsx:45](app/%28tabs%29/_layout.tsx:45)
  - Do: Delete lines 34, 45 and 46 and keep headerRight in screenOptions.
  - Watch (facts): headerTitleStyle goes only to the title, not to the side buttons or search.
- **infra-15** Three function grants issued twice in schema.sql (−3)
  - Where: [schema.sql:484](supabase/schema.sql:484)
  - Do: Delete lines 484-486. Keep 481-483. Permissions do not change, so nothing needs re-running on the live project.
- **cross-9** Styles and navigator options that restate what is already set (−4, overlaps another item)
  - Where: [_layout.tsx:46](app/%28tabs%29/_layout.tsx:46), [_layout.tsx:48](app/%28tabs%29/_layout.tsx:48), [ui.tsx:147](src/components/ui.tsx:147), [ui.tsx:282](src/components/ui.tsx:282)
  - Do: Delete these four lines.
- **screens-5** Cashback setStatus reloads by hand after refresh() already triggers a reload (−1)
  - Where: [cashback.tsx:104](app/%28tabs%29/cashback.tsx:104)
  - Do: Delete `await load();`.
- **ui-9** Screen's scroll prop and non-scrolling branch are never used (−1)
  - Where: [ui.tsx:16](src/components/ui.tsx:16)
  - Do: `export function Screen({ children }: { children?: ReactNode }) {` and delete line 18.
- **screens-22** nzdSample holds the EUR rate (−2, overlaps another item)
  - Where: [settings.tsx:59](app/%28tabs%29/settings.tsx:59), [settings.tsx:317](app/%28tabs%29/settings.tsx:317)
  - Do: Delete the variable and its blank line, and inline `rateAgeLabel(rates.get('EUR')?.fetched_at)`.
- **cross-8** Field-label style pasted into CountryPicker and DateField (−12, overlaps another item)
  - Where: [CountryPicker.tsx:35](src/components/CountryPicker.tsx:35), [CountryPicker.tsx:84](src/components/CountryPicker.tsx:84), [DateField.tsx:67](src/components/DateField.tsx:67), [DateField.tsx:126](src/components/DateField.tsx:126)
  - Do: Render <SectionLabel>{label}</SectionLabel> in both, importing it from './ui', and delete the two styles.
- **cross-43** The 15% fee cap is a constant in one screen and a bare 15 in another
  - Where: [settings.tsx:142](app/%28tabs%29/settings.tsx:142), [[id].tsx:61](app/expense/%5Bid%5D.tsx:61)
  - Do: Export MAX_FEE_PCT from src/lib/money.ts and use it in both screens.
- **cross-44** One thing, two names: nzdSample holds the EUR rate, and 'cancelled' cashback is also 'declined'
  - Where: [settings.tsx:59](app/%28tabs%29/settings.tsx:59), [settings.tsx:317](app/%28tabs%29/settings.tsx:317), [expenses.tsx:175](app/%28tabs%29/expenses.tsx:175), [expenses.tsx:204](app/%28tabs%29/expenses.tsx:204), [cashback.tsx:136](app/%28tabs%29/cashback.tsx:136), [cashback.tsx:265](app/%28tabs%29/cashback.tsx:265)
  - Do: Rename nzdSample to eurRate. Use one word on screen; 'cancelled' matches the stored value, which must not change. Print 'claim' when the count is 1.
- **cross-75** Sign-in effect repeats the useState initialiser (−4, overlaps another item)
  - Where: [sign-in.tsx:22](app/sign-in.tsx:22)
  - Do: Delete the effect and the useEffect import after checking Create account from Settings opens in the right mode.
- **cross-77** Comment restates the RECENT_LIMIT constant (−1, overlaps another item)
  - Where: [index.tsx:29](app/%28tabs%29/index.tsx:29)
  - Do: Delete the comment.
- **home-1** Dash.currentCurrency is written on every load and never read (−2, overlaps another item)
  - Where: [index.tsx:39](app/%28tabs%29/index.tsx:39), [index.tsx:79](app/%28tabs%29/index.tsx:79)
  - Do: Delete `currentCurrency: string | null;` and `currentCurrency: leg?.currency_code ?? null,`.
- **ui-13** App context field `ready` is set but never read (−4, overlaps another item)
  - Where: [useApp.tsx:24](src/hooks/useApp.tsx:24), [useApp.tsx:35](src/hooks/useApp.tsx:35), [useApp.tsx:56](src/hooks/useApp.tsx:56), [useApp.tsx:90](src/hooks/useApp.tsx:90)
  - Do: Delete the interface field, the state, setReady(true), the value property and the memo dependency.
- **tripedit-2** DateField `disabled` prop that no caller passes (−12, overlaps another item)
  - Where: [DateField.tsx:23](src/components/DateField.tsx:23), [DateField.tsx:31](src/components/DateField.tsx:31), [DateField.tsx:47](src/components/DateField.tsx:47), [DateField.tsx:70](src/components/DateField.tsx:70), [DateField.tsx:73](src/components/DateField.tsx:73), [DateField.tsx:75](src/components/DateField.tsx:75), and 3 more
  - Do: Delete the prop, its type, the early return, `disabled=`, accessibilityState, triggerDisabled and triggerTextDisabled. Always render the chevron, use `style={styles.trigger}`, and collapse the text style array to one line.

### React plumbing and copied styles: 20 items, about 180 lines

- **cross-1** Countries context, provider, hook and SQL query serve a constant already in the bundle (−59)
  - Where: [useCountries.tsx:1](src/hooks/useCountries.tsx:1), [repository.ts:793](src/db/repository.ts:793), [countries.ts:1](src/db/countries.ts:1), [_layout.tsx:12](app/_layout.tsx:12), [_layout.tsx:86](app/_layout.tsx:86), [CountryPicker.tsx:9](src/components/CountryPicker.tsx:9), and 10 more
  - Do: In src/db/countries.ts export COUNTRIES (Country shape, sorted by name) and a Map-backed countryFor(code). Import them in the five screens and CountryPicker, dropping its countries prop. Delete useCountries.tsx, listCountries and the provider wrapper, and correct the header comment. Leave migration 1, COUNTRY_SEED and the table alone.
  - Watch (safety): Sort with a plain < comparison so the order stays as SQLite's.
- **r2-cross-7** Home tiles, Cashback stat boxes and claim cards re-declare the shared Card's box (−22)
  - Where: [index.tsx:439](app/%28tabs%29/index.tsx:439), [index.tsx:267](app/%28tabs%29/index.tsx:267), [cashback.tsx:303](app/%28tabs%29/cashback.tsx:303), [cashback.tsx:131](app/%28tabs%29/cashback.tsx:131), [cashback.tsx:337](app/%28tabs%29/cashback.tsx:337), [cashback.tsx:225](app/%28tabs%29/cashback.tsx:225), and 1 more
  - Do: Use <Card style={...}> for the six boxes. tile: { flex: 1, alignItems: 'center', marginBottom: 0 }; stat: { flex: 1, marginBottom: 0 }; claim: { marginTop: spacing.md, marginBottom: 0 }. Drop the unused radius import in cashback.tsx. No visible change. Conflict to resolve: the hunter notes that another finding (cross-6 in the first round) proposes removing Card's unused style prop. Do one or the other, not both.
  - Watch (safety): Keep Card's style prop; drop the first-round finding that removes it.
  - Watch (value): Keep Card's style prop; this replaces any finding that proposes removing it.
- **expense-2** Date change goes through an effect, a `loaded` flag and a guard ref instead of the date field's onChange (−15)
  - Where: [[id].tsx:92](app/expense/%5Bid%5D.tsx:92), [[id].tsx:114](app/expense/%5Bid%5D.tsx:114), [[id].tsx:164](app/expense/%5Bid%5D.tsx:164), [[id].tsx:175](app/expense/%5Bid%5D.tsx:175), [[id].tsx:184](app/expense/%5Bid%5D.tsx:184), [[id].tsx:188](app/expense/%5Bid%5D.tsx:188), and 2 more
  - Do: Delete `loaded`, `lastAppliedDate` and the effect. Make `applyLegForDate` a plain async function. Use `onChange={(next) => { setDate(next); if (isNew && next !== date) applyLegForDate(next); }}`. The comment at 195-199 is handled in expense-8.
  - Watch (facts): There is a second behaviour difference. A sync that pulls rows replaces activeTrip and re-runs the loader, which resets lastAppliedDate to today. The old effect could then re-apply the leg on a later Pretrip toggle, or skip it when the date returns to today. The new version does neither.
  - Watch (safety): Lines 114-116 and 195-199 hold the only note that opening a fresh form keeps the last-used country. If this ships without expense-8, still keep that one-line comment.
- **r2-cross-8** 'Paid by' is a hand-built copy of ChipRow (−15)
  - Where: [[id].tsx:651](app/expense/%5Bid%5D.tsx:651), [[id].tsx:717](app/expense/%5Bid%5D.tsx:717), [ui.tsx:159](src/components/ui.tsx:159)
  - Do: Add labelFor?: (v: T) => string to ChipRow and render labelFor?.(opt) ?? opt. Pass the member user_ids as options, and drop the payer* styles and the Pressable and onFill imports. Visible change: the row gains 4px above and below, and scrolls sideways instead of wrapping. Apply the ChipRow keyboard fix (r2-cross-12) first, or the payer chips inherit that problem. These lines count only if the picker is kept; deleting it under r2-cross-5 replaces this item.
  - Watch (safety): Make r2-cross-12 a hard prerequisite: today's payer chips respond to the first tap, and ChipRow's would not without it. Keep the 'Traveller' fallback and '(you)' suffix in labelFor.
  - Watch (value): Only if the picker stays, and only after the ChipRow keyboard fix (r2-cross-12).
- **tripedit-1** CountryPicker and DateField paste the label style that SectionLabel already provides (−12)
  - Where: [CountryPicker.tsx:35](src/components/CountryPicker.tsx:35), [CountryPicker.tsx:84](src/components/CountryPicker.tsx:84), [DateField.tsx:67](src/components/DateField.tsx:67), [DateField.tsx:126](src/components/DateField.tsx:126)
  - Do: Render `<SectionLabel>{label}</SectionLabel>` in both files, import it from './ui', and delete both `label` styles.
- **home-3** Four useMemos over tiny data, with repeated no-trip guards (−9)
  - Where: [charts.tsx:4](app/%28tabs%29/charts.tsx:4), [charts.tsx:70](app/%28tabs%29/charts.tsx:70), [charts.tsx:86](app/%28tabs%29/charts.tsx:86), [charts.tsx:118](app/%28tabs%29/charts.tsx:118), [charts.tsx:125](app/%28tabs%29/charts.tsx:125), [charts.tsx:200](app/%28tabs%29/charts.tsx:200)
  - Do: Compute pieData, dailyData and cumulativeData as plain consts after the `!activeTrip` and `total === 0` returns, and make tick selection a small module function xTicks(n). Drop the useMemo import and both `if (!activeTrip) return []` guards. The `end < start_date` guard can go too, since dateRange already returns [] there.
  - Watch (safety): Keep the short pre-trip starting-point comment from home-4 when moving cumulativeData.
  - Watch (value): pieData is the weakest case: PieChart's own useMemo does depend on its data array. The recompute is trivial, so removal is still fine. Check both charts on a device before shipping.
- **sync-18** SyncProvider hand-rolls useNetInfo, fetches the state twice and recomputes online (−7)
  - Where: [useSync.tsx:1](src/hooks/useSync.tsx:1), [useSync.tsx:40](src/hooks/useSync.tsx:40), [useSync.tsx:46](src/hooks/useSync.tsx:46), [useSync.tsx:56](src/hooks/useSync.tsx:56), [useSync.tsx:104](src/hooks/useSync.tsx:104)
  - Do: Use `const net = useNetInfo();` and delete the state and the effect. Read `online` in the reconnect effect with deps `[online, syncNow]`, and drop settings.activeTripId from the status effect. Keep the NetInfo default import for the fetch in syncNow.
  - Watch (value): Ship with or after sync-25 and check reconnect on a phone.
- **screens-4** Memoised arithmetic on Cashback forces five `analytics!` assertions (−7)
  - Where: [cashback.tsx:85](app/%28tabs%29/cashback.tsx:85), [cashback.tsx:98](app/%28tabs%29/cashback.tsx:98), [cashback.tsx:115](app/%28tabs%29/cashback.tsx:115), [cashback.tsx:151](app/%28tabs%29/cashback.tsx:151), [cashback.tsx:153](app/%28tabs%29/cashback.tsx:153), [cashback.tsx:157](app/%28tabs%29/cashback.tsx:157), and 2 more
  - Do: Guard with `if (!summary || claims.length === 0)`, then compute settled, confirmRate, expectedNzd, grossSpend and cashbackRate as plain consts below it. Keep the net-of-cashback comment at line 92.
- **screens-14** Join screen copies a route param into state with an effect (−7)
  - Where: [join.tsx:2](app/trip/join.tsx:2), [join.tsx:6](app/trip/join.tsx:6), [join.tsx:10](app/trip/join.tsx:10), [join.tsx:29](app/trip/join.tsx:29)
  - Do: `const { code } = useLocalSearchParams<{ code?: string }>();` and `<JoinTripForm key={code} initialCode={code} />`. Drop the state, the effect and both imports.
- **screens-16** Share screen re-queries a trip that is already in context (−6)
  - Where: [share.tsx:4](app/trip/share.tsx:4), [share.tsx:8](app/trip/share.tsx:8), [share.tsx:14](app/trip/share.tsx:14), [share.tsx:17](app/trip/share.tsx:17), [share.tsx:20](app/trip/share.tsx:20)
  - Do: `const { trips } = useApp(); const trip = trips.find((t) => t.id === params.id);` and delete the db handle, state, effect and their imports.
- **ui-5** BrandHeaderTitle nests two near-identical row Views (−6)
  - Where: [BrandHeader.tsx:54](src/components/BrandHeader.tsx:54), [BrandHeader.tsx:70](src/components/BrandHeader.tsx:70)
  - Do: Keep one View with styles.row and accessibilityRole="header", add maxWidth: 220 to `row`, and delete `wrap`. Look at the header once on a phone.
  - Watch (value): Skip as separate work if ui-6 is ever adopted, since it rewrites the same block.
- **home-15** Style keys that restate flexbox defaults (−5)
  - Where: [index.tsx:360](app/%28tabs%29/index.tsx:360), [index.tsx:376](app/%28tabs%29/index.tsx:376)
  - Do: Use `tripBubbles: { paddingHorizontal: spacing.lg, gap: spacing.md },` and delete the justifyContent line.
- **screens-19** Sign-in re-copies params.mode into state right after initialising from it (−4)
  - Where: [sign-in.tsx:2](app/sign-in.tsx:2), [sign-in.tsx:22](app/sign-in.tsx:22)
  - Do: Delete the effect and its trailing blank line, and drop useEffect from the import.
- **lib-1** lastAttemptFailed is rates context state that nobody reads (−3)
  - Where: [useRates.tsx:23](src/hooks/useRates.tsx:23), [useRates.tsx:44](src/hooks/useRates.tsx:44), [useRates.tsx:63](src/hooks/useRates.tsx:63), [useRates.tsx:119](src/hooks/useRates.tsx:119)
  - Do: Delete the interface field (23), the useState (44) and the setter call (63), and drop the name from the memo value and dependency list (119-120). Keep the `failed` ref and `lastError`.
- **screens-12** Root SafeAreaProvider repeats the one expo-router already mounts (−3)
  - Where: [_layout.tsx:7](app/_layout.tsx:7), [_layout.tsx:80](app/_layout.tsx:80), [_layout.tsx:98](app/_layout.tsx:98)
  - Do: Delete the import and the two JSX lines, then dedent. Check the header, tab bar and bottom sheet insets on both phones.
  - Watch (safety): Keep the device check of header, tab bar and bottom sheet insets before publishing the update.
- **ui-11** buttonTextPrimary sets the colour buttonText already has (−2)
  - Where: [ui.tsx:147](src/components/ui.tsx:147), [ui.tsx:282](src/components/ui.tsx:282)
  - Do: Delete both lines.
- **ui-20** useThemedStyles memoises a lookup that is already cached (−2)
  - Where: [useTheme.tsx:63](src/theme/useTheme.tsx:63)
  - Do: Run the lookup directly in the hook body and return the sheet. Keep the WeakMap. ThemeProvider still needs the useMemo import.
- **cross-3** State and fields written but never read: lastAttemptFailed and currentCurrency (−5, overlaps another item)
  - Where: [useRates.tsx:23](src/hooks/useRates.tsx:23), [useRates.tsx:44](src/hooks/useRates.tsx:44), [useRates.tsx:63](src/hooks/useRates.tsx:63), [useRates.tsx:119](src/hooks/useRates.tsx:119), [index.tsx:39](app/%28tabs%29/index.tsx:39), [index.tsx:79](app/%28tabs%29/index.tsx:79)
  - Do: Delete both, with the setter and the context value and dependency entries. Keep the failed ref and lastError.
- **tripedit-4** useMemo around filtering 39 countries (−3, overlaps another item)
  - Where: [CountryPicker.tsx:25](src/components/CountryPicker.tsx:25), [CountryPicker.tsx:1](src/components/CountryPicker.tsx:1)
  - Do: `const q = query.trim().toLowerCase();` then a plain `const filtered = countries.filter(...)`. Drop the useMemo import.
- **cross-4** useApp computes `ready` but nothing waits for it
  - Where: [useApp.tsx:24](src/hooks/useApp.tsx:24), [useApp.tsx:35](src/hooks/useApp.tsx:35), [useApp.tsx:56](src/hooks/useApp.tsx:56), [useApp.tsx:90](src/hooks/useApp.tsx:90), [_layout.tsx:38](app/_layout.tsx:38), [index.tsx:92](app/%28tabs%29/index.tsx:92), and 1 more
  - Do: Gate rendering on ready: in Themed (app/_layout.tsx) show <Loading /> until ready. Set ready in a finally block so a failed settings load cannot leave the app blank. If you do not want the gate, delete the flag instead (4 lines).
  - Watch (facts): The gate adds a few lines, so the true net is slightly negative rather than 0.
  - Watch (safety): In the finally block set ready only when the effect was not cancelled. Never reset it to false on refresh(), or every sync would unmount open forms.

### Tests that catch nothing or repeat each other: 12 items, about 156 lines

- **tests-16** Cashback fixture hand-lists its columns twice and carries a category nobody asserts (−36)
  - Where: [cashback.test.ts:268](src/lib/cashback.test.ts:268), [cashback.test.ts:355](src/lib/cashback.test.ts:355)
  - Do: Drop category from Shape and every shape, and insert 'food'. Build the cashback columns from Object.keys(row()), the placeholders from the count, and the values by mapping those columns over s.cb.
  - Watch (safety): Keep a category column in the table, since CASHBACK_CLAIMS_SQL selects it.
- **tests-7** Five one-line pretrip tests repeat the fixture table, with comments retelling old call sites (−35)
  - Where: [pretrip.test.ts:8](src/lib/pretrip.test.ts:8)
  - Do: Add `pretrip: true/false` to each row. Test 1 loops isPretrip over the rows with r.id as the message. Test 2 checks IS_PRETRIP_SQL and NOT IS_PRETRIP_SQL against the same expected values. Keep the NOT check, which catches lost parentheses, and the 'charts clamp the far end' comment.
  - Watch (safety): Keep the pretrip.ts doc comment, which becomes the only record of the drift. Its line saying the test compares row for row with isPretrip should then say both are checked against the same expected values.
- **tests-1** The 'evening in Rome' test exercises Intl only, no app code (−28)
  - Where: [logic.test.ts:20](src/lib/logic.test.ts:20)
  - Do: Delete lines 20-47 (test plus trailing blank line).
  - Watch (safety): Keep the dates.ts header comment (lines 1-6), which becomes the only record of the reason.
- **tests-8** 'canonical timestamps compare by time' is covered by the tests around it (−15)
  - Where: [sync.test.ts:90](src/lib/sync.test.ts:90)
  - Do: Delete lines 90-104 (test plus trailing blank line).
  - Watch (safety): Do not also trim that reason from syncCodec.ts:24-35; it becomes the only record.
- **tests-9** Three small cashback rule tests are repeated by the save tests (−13)
  - Where: [cashback.test.ts:42](src/lib/cashback.test.ts:42), [cashback.test.ts:13](src/lib/cashback.test.ts:13)
  - Do: Delete lines 42-53 and the import on line 13. Then drop `export` from initialCashbackStatus (cashback.ts:249).
- **tests-10** SQL half of the legacy card test repeats the parity test (−7)
  - Where: [cashback.test.ts:408](src/lib/cashback.test.ts:408)
  - Do: Delete lines 412-418, keep 409-411, and retitle to 'a legacy card claim with no status comes off the spend'.
- **tests-3** The 8:30pm toLocalDate test is weaker than the near-midnight test (−6)
  - Where: [logic.test.ts:14](src/lib/logic.test.ts:14)
  - Do: Delete lines 14-19 (test plus trailing blank line).
- **tests-12** ZIP magic number test checks fflate, not the app (−6)
  - Where: [xlsx.test.ts:124](src/lib/xlsx.test.ts:124)
  - Do: Delete lines 124-129 (blank line plus test).
- **tests-13** Zero-fee test and one assertion repeat the convertToNzd checks beside them (−5)
  - Where: [logic.test.ts:105](src/lib/logic.test.ts:105), [logic.test.ts:102](src/lib/logic.test.ts:102)
  - Do: Delete lines 105-108 (test plus blank line) and line 102.
- **tests-15** Assertions already implied by a stricter one beside them (−3)
  - Where: [xlsx.test.ts:88](src/lib/xlsx.test.ts:88), [xlsx.test.ts:95](src/lib/xlsx.test.ts:95), [cashback.test.ts:244](src/lib/cashback.test.ts:244), [cashback.test.ts:260](src/lib/cashback.test.ts:260)
  - Do: Delete these seven lines.
  - Watch (facts): cashback 244-247 is not strictly implied: 240-243 never assert card_value or card_amount_nzd. The new-card save test at 172-185 pins those, so deletion is still safe.
  - Watch (value): Delete only xlsx.test.ts 88 and 95 and cashback.test.ts 260. Keep cashback.test.ts 244-247: it alone proves a migrated legacy claim still reads back as a card claim.
- **tests-6** 'worth nothing, not NaN' test passes without the null guard, and the SQL guard is untested (−3)
  - Where: [cashback.test.ts:146](src/lib/cashback.test.ts:146), [cashback.test.ts:353](src/lib/cashback.test.ts:353)
  - Do: Delete lines 146-154. Before line 353 add a one-line reason and the shape `{ id: 'no-amounts', cb: row({ shopback_type: 'flat', shopback_status: 'confirmed', card_value: 1 }) }` (with a category if tests-16 is not done). Net count is 9 lines out, 5 in.
  - Watch (facts): The COALESCE in the legacy branch of CARD_NZD_SQL (cashback.ts:220) stays untested after this fix: removing it still passes. Covering it needs a second shape with shopback_type 'card' and no amount. With categories kept, the net is 3.
  - Watch (safety): The legacy branch (`ELSE COALESCE(shopback_amount_nzd, 0)` in CARD_NZD_SQL) stays unguarded: that mutant still passes. Also add `{ id: 'legacy-no-amount', cb: row({ shopback_type: 'card' }) }`, the shape an older build could send. Net falls to about 3.
- **tests-11** stripLocalColumns test repeats the normaliseForPostgres dirty check (−6, overlaps another item)
  - Where: [sync.test.ts:40](src/lib/sync.test.ts:40), [sync.test.ts:10](src/lib/sync.test.ts:10)
  - Do: Delete lines 40-44 and the import on line 10. Then drop `export` from stripLocalColumns (syncCodec.ts:42).

### On-screen clutter and over-explaining (visible: owner's call): 18 items, about 129 lines

- **screens-28** Appearance selector is a hand-built copy of ChipRow (−30)
  - Where: [settings.tsx:21](app/%28tabs%29/settings.tsx:21), [settings.tsx:217](app/%28tabs%29/settings.tsx:217), [settings.tsx:440](app/%28tabs%29/settings.tsx:440)
  - Do: <ChipRow options={Object.values(SCHEME_LABELS)} value={SCHEME_LABELS[settings.themePreference]} onChange={(v) => updateSetting('themePreference', v.toLowerCase() as ThemePreference)} /> and delete the five segment styles. Drop the radius and Pressable imports if screens-25 is also done.
  - Watch (safety): ChipRow exposes no selected state either. If screens-27 is also applied, add accessibilityState to ChipRow's chips.
  - Watch (value): Avoid the toLowerCase cast. Map the label back through THEME_PREFERENCES.find((p) => SCHEME_LABELS[p] === v), which keeps the import. Add a small spacer if the caption goes too.
- **ui-7** Permanent signed-in account chip in every tab header (−30)
  - Where: [AuthHeader.tsx:17](src/components/AuthHeader.tsx:17), [AuthHeader.tsx:30](src/components/AuthHeader.tsx:30), [AuthHeader.tsx:76](src/components/AuthHeader.tsx:76)
  - Do: Use `if (!configured || session) return null;` and then return only the Sign in pill. Delete the account branch, the accountHit and accountLabel styles, and `email` from the destructuring.
  - Watch (value): Visible change, so get the owner's agreement first.
- **cross-21** Join instructions written twice, under a heading that repeats the nav title (−13)
  - Where: [join.tsx:19](app/trip/join.tsx:19), [edit.tsx:200](app/trip/edit.tsx:200), [JoinTripForm.tsx:40](src/components/JoinTripForm.tsx:40), [JoinTripForm.tsx:87](src/components/JoinTripForm.tsx:87)
  - Do: Put one Caption in JoinTripForm: 'Enter the code from the person who created the trip. You need to be online.' Delete join.tsx's H1, spacers and caption and the copy in edit.tsx. Replace lines 40-41 with `if (!supabase || !session) return;`.
- **screens-31** Failed 'Refresh rates now' raises an alert repeating the inline error (−12)
  - Where: [settings.tsx:341](app/%28tabs%29/settings.tsx:341)
  - Do: onPress={refreshRates}. The value returned by refresh in useRates then has no reader and could become void (not counted here).
- **cross-41** Empty states repeat a visible button, the chips above, or what empty means (−14)
  - Where: [index.tsx:95](app/%28tabs%29/index.tsx:95), [expenses.tsx:137](app/%28tabs%29/expenses.tsx:137), [charts.tsx:143](app/%28tabs%29/charts.tsx:143), [cashback.tsx:118](app/%28tabs%29/cashback.tsx:118), [cashback.tsx:213](app/%28tabs%29/cashback.tsx:213)
  - Do: Titles only on Home, Charts and the filtered Cashback list. Expenses: 'No matching expenses' or 'No expenses yet'. Cashback: 'Add card or ShopBack cashback on an expense.' Keep the 'Create a trip to...' subtitles on tabs with no create button.
- **cross-40** Hints that restate the field label or the selected control (−9)
  - Where: [[id].tsx:630](app/expense/%5Bid%5D.tsx:630), [settings.tsx:371](app/%28tabs%29/settings.tsx:371), [settings.tsx:212](app/%28tabs%29/settings.tsx:212)
  - Do: Delete the three hints/captions and drop scheme from the useTheme destructure in settings.tsx.
  - Watch (facts): In System mode the Appearance caption also says which scheme is currently active, so it is not purely a repeat.
  - Watch (safety): When deleting the Appearance caption, add accessibilityRole="button" and accessibilityState={{ selected: settings.themePreference === option }} to the segments. The other two hints can simply go.
- **screens-17** Share screen has a whole card about the join-code alphabet (−8)
  - Where: [share.tsx:64](app/trip/share.tsx:64), [share.tsx:87](app/trip/share.tsx:87)
  - Do: Delete the Card with the blank line above it, the `note` style, and `type` from the theme import.
- **cross-39** Fee, cashback, date and export hints explain mechanics at length (−7)
  - Where: [settings.tsx:335](app/%28tabs%29/settings.tsx:335), [settings.tsx:359](app/%28tabs%29/settings.tsx:359), [settings.tsx:377](app/%28tabs%29/settings.tsx:377), [[id].tsx:485](app/expense/%5Bid%5D.tsx:485), [[id].tsx:549](app/expense/%5Bid%5D.tsx:549)
  - Do: Settings fee: 'Filled in when you turn on Conversion fee for an expense.' Cashback: 'Filled in when you turn on Credit card for an expense. Counts as confirmed straight away.' Export: 'Every expense on this trip, with the rate each was locked at.' Expense fee: 'Adds your card’s foreign transaction fee to the NZD total.' Date: 'Changing the date can change the country.'
- **screens-21** Sign-in caption explains why there is no magic link (−3)
  - Where: [sign-in.tsx:78](app/sign-in.tsx:78)
  - Do: Delete the Caption and drop Caption from the ui import.
  - Watch (safety): Delete the caption, but keep a one-line comment by signIn in useAuth.tsx: password, not magic link, so sign-in works without email access while travelling.
- **screens-30** Failed 'Sync now' raises an alert repeating the error printed above the button (−3)
  - Where: [settings.tsx:278](app/%28tabs%29/settings.tsx:278)
  - Do: onPress={async () => { await syncNow('manual'); refresh(); }} over four lines. Keep the inline error.
  - Watch (facts): The inline error is cut at four lines (numberOfLines={4}); the alert shows the full text, so a very long error would lose its tail.
  - Watch (safety): Also remove numberOfLines={4} from the inline sync error so the full message stays readable.
  - Watch (value): The inline text is capped at 4 lines while the alert shows it all; raise numberOfLines if long errors matter.
- **home-13** With only pending cashback, 'Before cashback' repeats the headline total (−2)
  - Where: [index.tsx:133](app/%28tabs%29/index.tsx:133)
  - Do: Wrap the 'Before cashback' and 'Confirmed cashback' rows together in `cashbackConfirmed > 0`, and make 'Pending cashback' a sibling condition. This removes the outer hasCashback fragment. Keep hasCashback for the link test on line 232.
  - Watch (safety): Keep hasCashback on the Pressable test so pending-only cashback still links to the tab.
- **screens-26** Settings share caption repeats the screen its button opens (−5, overlaps another item)
  - Where: [settings.tsx:185](app/%28tabs%29/settings.tsx:185)
  - Do: Delete the Caption and the spacer after it. Keep the Share screen's version.
  - Watch (safety): Update the section 4 check in code-audit-2026-12-17.md, which expects this caption. Fix the Share screen wording from screens-36 at the same time, since it becomes the only instruction.
  - Watch (value): Keep one spacer between the card title and the button, and update the section 4 check in code-audit-2026-12-17.md, which expects this caption.
- **tripedit-13** Itinerary caption is long and says the leg pre-fills new expenses, but usually it does not (−1)
  - Where: [edit.tsx:259](app/trip/edit.tsx:259)
  - Do: 'New expenses start with your last country. Changing the date switches to that day's leg.' If the prefill behaviour is changed to use the leg, say 'Sets the country and currency for expenses on those dates.' instead.
  - Watch (facts): A date change switches country only when a leg covers that day.
- **expense-11** ShopBack value hint restates its own label (−5, overlaps another item)
  - Where: [[id].tsx:630](app/expense/%5Bid%5D.tsx:630)
  - Do: Delete the hint prop.
- **expense-12** Date hint describes the prefill logic under the wrong field (−4, overlaps another item)
  - Where: [[id].tsx:549](app/expense/%5Bid%5D.tsx:549)
  - Do: hint={isNew ? 'Changing the date can change the country and currency.' : undefined}
- **screens-20** Sign-up notice tells the traveller to change a Supabase dashboard setting
  - Where: [sign-in.tsx:48](app/sign-in.tsx:48)
  - Do: 'Account created. Open the confirmation link in your email, then sign in here.'
- **screens-27** Appearance caption restates the selected segment (−4, overlaps another item)
  - Where: [settings.tsx:212](app/%28tabs%29/settings.tsx:212)
  - Do: Delete the Caption and drop `scheme` from the useTheme destructure on line 45, its only use here.
  - Watch (safety): Delete the caption and add accessibilityState={{ selected: settings.themePreference === option }} to the segment Pressable, or to ChipRow's chips if screens-28 is applied.
- **tripedit-12** 'Add leg' on a new trip is a button that can only show an error
  - Where: [edit.tsx:149](app/trip/edit.tsx:149), [edit.tsx:256](app/trip/edit.tsx:256)
  - Do: On a new trip, replace the caption and button with 'Save the trip, then add countries from Trip settings.' Show Add leg only when !isNew, and reduce the guard to `if (!tripId) return;`. The larger alternative is to stay on the screen after creating the trip.
  - Watch (facts): The button appears only after 'Several countries' is chosen on a new trip.
  - Watch (safety): Apply only the hide-the-button version now. The stay-on-screen alternative changes the create flow and needs its own testing.
  - Watch (value): Use only the small version: replace the caption and hide the button on new trips. Do not take on staying on the screen after creation as part of a slop cleanup.

### Needless guards, fallbacks and casts: 18 items, about 36 lines

- **data-9** TripInput and upsertLeg's parameter restate Trip and TripLeg by hand (−13)
  - Where: [repository.ts:63](src/db/repository.ts:63), [repository.ts:193](src/db/repository.ts:193), [repository.ts:424](src/db/repository.ts:424), [repository.ts:24](src/db/repository.ts:24)
  - Do: Import SyncColumns and drop the TripType import. `export type TripInput = Omit<Trip, keyof SyncColumns | 'id' | 'join_code'>;` and `leg: Omit<TripLeg, keyof SyncColumns | 'id'> & { id?: string }`. Use SyncColumns in ExpenseInput too.
- **tripedit-3** Null checks on a picker date that is always supplied, and a default display option (−5)
  - Where: [DateField.tsx:52](src/components/DateField.tsx:52), [DateField.tsx:55](src/components/DateField.tsx:55), [DateField.tsx:114](src/components/DateField.tsx:114)
  - Do: `onValueChange: (_event, date) => onChange(toLocalDate(date)),` for Android and `onValueChange={(_event, date) => setIosDraft(date)}` for iOS. Delete `display: 'default',`.
- **screens-23** Export has an unreachable fallback that reports a cache file path (−4)
  - Where: [settings.tsx:81](app/%28tabs%29/settings.tsx:81), [settings.tsx:89](app/%28tabs%29/settings.tsx:89)
  - Do: Call Sharing.shareAsync directly and remove the isAvailableAsync if/else.
- **tripedit-8** No-op `cat as Category` cast and the import it needs (−5)
  - Where: [edit.tsx:289](app/trip/edit.tsx:289), [edit.tsx:21](app/trip/edit.tsx:21)
  - Do: Use `colors.category[cat]` and `import { CATEGORIES, type TripLeg, type TripType } from '../../src/db/types';`.
- **sync-19** console.warn for a sync error the app already shows (−3)
  - Where: [useSync.tsx:85](src/hooks/useSync.tsx:85)
  - Do: Delete the three-line if block.
  - Watch (facts): Settings shows lastError only in its signed-in section, which is the only state where a sync can set it.
- **cross-20** Join code normalised in the screen, on mount, on every keystroke and again on submit (−8, overlaps another item)
  - Where: [join.tsx:2](app/trip/join.tsx:2), [join.tsx:6](app/trip/join.tsx:6), [join.tsx:10](app/trip/join.tsx:10), [join.tsx:29](app/trip/join.tsx:29), [JoinTripForm.tsx:32](src/components/JoinTripForm.tsx:32), [JoinTripForm.tsx:42](src/components/JoinTripForm.tsx:42), and 1 more
  - Do: In join.tsx read `const { code } = useLocalSearchParams<{ code?: string }>()` and render <JoinTripForm key={code} initialCode={code} />. In the form use useState(() => normalizeJoinCode(initialCode)), delete line 42 and use code.
- **expense-4** Date validation left over from a typed date field (−4, overlaps another item)
  - Where: [[id].tsx:202](app/expense/%5Bid%5D.tsx:202), [[id].tsx:232](app/expense/%5Bid%5D.tsx:232), [[id].tsx:323](app/expense/%5Bid%5D.tsx:323), [[id].tsx:403](app/expense/%5Bid%5D.tsx:403)
  - Do: Drop the alert at 323-325 and the isValidDate checks at 202 and 232 (232 becomes a plain else). Save `local_date: date`, delete the comment at 403 and remove the isValidDate import.
- **cross-23** `as Category` casts on values already typed Category (−1)
  - Where: [edit.tsx:23](app/trip/edit.tsx:23), [edit.tsx:289](app/trip/edit.tsx:289), [expenses.tsx:116](app/%28tabs%29/expenses.tsx:116)
  - Do: Remove the three casts and the import.
- **sync-12** Account change requests a full pull twice, and '' becomes null in two places (−1)
  - Where: [sync.ts:417](src/lib/sync.ts:417), [sync.ts:464](src/lib/sync.ts:464), [sync.ts:468](src/lib/sync.ts:468)
  - Do: Delete line 418. Use `const since = fullPull ? null : await getLastPulledAt(db);` at 464 and pass `since` at 468.
  - Watch (safety): Keep the `|| null` conversion (via getLastPulledAt) in the same edit, and keep the order: clear the watermark before writing LAST_USER_KEY.
  - Watch (value): Only delete line 418. Leave 464 and 468 alone: `since || null` is what turns the empty watermark into a full pull, and moving it is churn.
- **sync-27** useAuth asks for the session the listener already delivers (−1)
  - Where: [useAuth.tsx:43](src/hooks/useAuth.tsx:43)
  - Do: Delete line 43; the subscription on the next line covers both the signed-in and signed-out cases.
- **tripedit-6** handleSave needs three non-null assertions because it branches on isNew instead of the id (−1)
  - Where: [edit.tsx:104](app/trip/edit.tsx:104), [edit.tsx:115](app/trip/edit.tsx:115), [edit.tsx:118](app/trip/edit.tsx:118)
  - Do: `let id = tripId; if (id) { await updateTrip(db, id, payload); } else { id = (await createTrip(db, payload)).id; await setActiveTrip(id); }`. In the loop: `await setCategoryBudget(db, id, cat, parseAmount(categoryBudgets[cat] ?? '') ?? 0);`
  - Watch (facts): Only 1 line is certain if tripedit-22 rewrites the loop.
  - Watch (value): Count only the branch change (1 line). The tripedit-22 fix rewrites the budget loop, so do not claim those 2 lines as well.
- **cross-22** CategoryName is a hand-typed copy of Category (−6, overlaps another item)
  - Where: [theme.ts:13](src/theme/theme.ts:13), [theme.ts:38](src/theme/theme.ts:38), [theme.ts:47](src/theme/theme.ts:47)
  - Do: Add `import type { Category } from '../db/types';` and use Record<Category, string> on both lines.
- **cross-29** Empty checks before code that already handles empty input (−3, overlaps another item)
  - Where: [charts.tsx:102](app/%28tabs%29/charts.tsx:102), [edit.tsx:119](app/trip/edit.tsx:119)
  - Do: Delete charts.tsx line 102. In edit.tsx use `await setCategoryBudget(db, id!, cat, parseAmount(categoryBudgets[cat] ?? '') ?? 0);`.
- **cross-42** Button titles for the loading state are never displayed
  - Where: [settings.tsx:275](app/%28tabs%29/settings.tsx:275), [settings.tsx:338](app/%28tabs%29/settings.tsx:338), [settings.tsx:383](app/%28tabs%29/settings.tsx:383), [settings.tsx:389](app/%28tabs%29/settings.tsx:389), [edit.tsx:303](app/trip/edit.tsx:303)
  - Do: Pass the plain title at all five call sites, for example title="Save trip" loading={saving}. Keep the 'waiting' count on Sync now.
- **expense-5** Dead fallback: `isPretrip ? currency || 'NZD' : currency`
  - Where: [[id].tsx:395](app/expense/%5Bid%5D.tsx:395)
  - Do: Replace with `currency,`.
- **expense-7** No-op casts on the category filter chips
  - Where: [expenses.tsx:114](app/%28tabs%29/expenses.tsx:114)
  - Do: options={['All', ...CATEGORIES]}; onChange={(v) => setCategory(v === 'All' ? null : v)}; colorFor={(v) => (v === 'All' ? colors.accent : colors.category[v])}.
- **tripedit-5** Template literal wrapped around a plain string
  - Where: [CountryPicker.tsx:38](src/components/CountryPicker.tsx:38)
  - Do: `{selected ? selected.name : 'Select a country'}`
- **r2-sync-1** runSync drops getSession's error and tells a signed-in user 'Not signed in' when the token refresh failed
  - Where: [sync.ts:437](src/lib/sync.ts:437)
  - Do: Read the error as well: `const { data, error } = await supabase.auth.getSession(); const session = data.session;` and return `error: error?.message ?? 'Not signed in'` in the `!session` branch. No try/catch is needed. The hunter claimed 1 line saved by nesting the destructuring on one line; counted here as 0 because the plain form is like-for-like.
  - Watch (facts): After a cold start with an expired token and no working network, useAuth's own getSession also returns null, so the 'Sign in' banner shows instead. This bug therefore applies when the token expires while the app is still running. The 25 s figure was not rerun, but it fits the 30 s retry limit in the source.
  - Watch (safety): Do not show raw error.message. On a 5xx from the auth server, auth-js sets it to JSON.stringify(Response): '{}' in my 503 run under Node, and possibly a dump of response fields on React Native. Use fixed text instead: `error: error ? 'Could not refresh your sign-in. Try again with a better connection.' : 'Not signed in'`. Net lines stay about 0 (perhaps +1 to +4 if the return is wrapped).
  - Watch (value): This is a dropped-error bug, not really the E16 envelope pattern: callers do read `error`, so the result shape itself should stay. List it as a small fix alongside the audit, not as slop to delete.

### SQL and config leftovers: 4 items, about 34 lines

- **infra-17** is_preflight rename block guards a column name that lasted 19 minutes (−15)
  - Where: [schema.sql:125](supabase/schema.sql:125)
  - Do: First confirm the live expenses table has is_pretrip and not is_preflight. Then replace lines 125-140 with `alter table public.expenses add column if not exists is_pretrip integer not null default 0;`. Leave SQLite migrations 5 and 6 alone.
  - Watch (safety): The information_schema check on the live project is mandatory before the edit, not advisory.
  - Watch (value): Conditional on first confirming the live expenses table has is_pretrip and no is_preflight.
- **infra-16** Three RLS write policies that no client uses (−11)
  - Where: [schema.sql:429](supabase/schema.sql:429), [schema.sql:462](supabase/schema.sql:462)
  - Do: Delete the three create policy statements but keep their `drop policy if exists` lines (419, 420, 451), so a re-run removes them from the live project. Keep members_update_self, which the member upsert needs. Re-run schema.sql, then sync a trip edit and a trip delete from both phones. Waiting until after the trip is reasonable.
  - Watch (value): Do it after the trip. It changes the live database and brings no benefit that justifies a mid-trip re-run.
- **infra-25** eas.json: a development profile that lacks its package, plus options set to defaults (−8)
  - Where: [eas.json:7](eas.json:7), [eas.json:18](eas.json:18), [eas.json:36](eas.json:36)
  - Do: Delete the development block (5), the preview ios block (3) and the production android block (3), fixing trailing commas. Keep preview's buildType apk, which `trip` inherits. Check with `eas config --profile trip` before the next build.
  - Watch (value): Drop only the development block and the preview ios block. Keep production's app-bundle: its default was not verified, and stating it beside preview's apk override is reasonable.
- **r2-cross-5** The 'Paid by' choice is saved and synced but shown nowhere outside the expense form
  - Where: [[id].tsx:94](app/expense/%5Bid%5D.tsx:94), [[id].tsx:104](app/expense/%5Bid%5D.tsx:104), [[id].tsx:130](app/expense/%5Bid%5D.tsx:130), [[id].tsx:151](app/expense/%5Bid%5D.tsx:151), [[id].tsx:166](app/expense/%5Bid%5D.tsx:166), [[id].tsx:406](app/expense/%5Bid%5D.tsx:406), and 3 more
  - Do: Preferred: restore the 'Paid by' column in export.ts using listMembers. This adds roughly 8 lines, so nothing is removed. Alternative if who paid does not matter: delete the picker, net 43 lines on the hunter's copy (confirmed by diff, tsc reported clean). In that case save `paid_by: existing ? existing.paid_by : userId`, so editing never erases a recorded payer, and skip r2-cross-8, whose 15 lines are inside the same block. Never drop the database column.
  - Watch (safety): Ask Ryan first. If restored, put 'Paid by' last, after the side panel in the workbook and after Day Total in the CSV, so existing columns do not move. If it goes inside the ledger, also change emptyLedger from 17 to 18 and update both header lists. Fall back to 'Traveller' for an unknown member.
  - Watch (value): Present it as the owner's choice, since the column removal may have been deliberate. Restoring it also means updating the 17-wide emptyLedger, the csvHeaders and the sheet columns.

## Appendix B. Contested

One skeptic of three argued against each of these. The default is to leave them alone unless you agree.

### Overlong, stale and storytelling comments

- **infra-22** Small over-long or repeated comments in schema.sql (−7)
  - Where: [schema.sql:29](supabase/schema.sql:29), [schema.sql:100](supabase/schema.sql:100), [schema.sql:155](supabase/schema.sql:155), [schema.sql:241](supabase/schema.sql:241), [schema.sql:298](supabase/schema.sql:298)
  - Do: Delete 29 (-1). 100-102 (-1): 'create table if not exists skips an existing table, so every column added after the first release also needs its own statement here.' 155-160 to 4 lines (-2): 'updated_at decides every conflict and drives the pull watermark, so it must come from one clock. A fast phone clock would win every conflict; a slow one would stamp rows behind the partner's watermark, where they are never pulled. The client stores the stamped value from the response.' 241-243 (-1): 'Security definer because a non-member cannot select the trip by its code: the policy only shows trips you already belong to.' 298-301 (-2): 'Also granted to anon so the keep-alive workflow can call it without an account. Nothing leaks: the server clock is already in every response's Date header.'
  - **Against (value):** These are mostly accurate why-comments on conflict clocks, anon grants and security definer, which C26 protects. Five separate rewordings to save seven lines, from one hunter, is polish and not worth the churn.
- **exporting-8** The icon script header argues for drawing icons in code (−5)
  - Where: [generate-icons.ts:1](scripts/generate-icons.ts:1)
  - Do: /**
 * Draws the Tally mark, four uprights crossed by a rising diagonal, and writes
 * every icon slot app.json points at. Run: npm run icons
 */
  - **Against (value):** C14 exempts defences with checkable grounds, and this gives two: six variants stay in agreement, and real transparency for the Android slots. It records why hand-exported art was rejected. Nine lines on a 261-line script is reasonable.
- **exporting-5** The xlsx.ts header pads a good reason with a story (−4)
  - Where: [xlsx.ts:3](src/lib/xlsx.ts:3)
  - Do: /**
 * A minimal .xlsx writer, used instead of SheetJS: its npm version is stuck at
 * 0.18.5 with unpatched advisories, and newer builds install only from the
 * vendor's CDN.
 *
 * Strings are written inline, so there is no shared string table.
 */
  - **Against (value):** Meets C05's exception: each sentence is a distinct non-obvious fact, including the rejected alternative and why a CDN install is unacceptable. The trim drops that last reason. Eleven lines heading a 196-line hand-written format writer is proportionate; saving four is taste.
- **tripedit-18** BottomSheet docblock can keep every constraint in half the lines (−4)
  - Where: [BottomSheet.tsx:16](src/components/BottomSheet.tsx:16)
  - Do: Keep three facts: `animationType="slide"` moves the whole modal and drags the backdrop up as a black rectangle; the native driver keeps the exit smooth while the caller re-renders; `visible` is the caller's intent, and the sheet stays mounted until its exit finishes. Drop the first and last sentences.
  - Watch (facts): The title says 'half the lines', but the counted saving is 4 of 12, a third. Say 'about two thirds of the lines'.
  - **Against (value):** C05 targets essays over tiny code. This block covers a 70-line component and records why animationType slide was rejected, why the native driver is used and how mounting works. Only about two sentences are spare, so rewriting a good comment gains little.
- **tests-19** Two test comments retell the doc comment on the function under test (−3)
  - Where: [logic.test.ts:142](src/lib/logic.test.ts:142), [logic.test.ts:159](src/lib/logic.test.ts:159)
  - Do: Delete lines 142-143 and 159. Keep every assertion and the comments on 148, 164 and 166-167.
  - Watch (safety): Do not also cut the bug account in money.ts:82-91 or the reason in csv.ts:4-9; each becomes the only record.
  - **Against (value):** C22 protects comments explaining the real bug prevented, and lines 142-143 do that: 0.005 read as 5. Line 159 gives the reason for the guard. Hunters disagreed, and three short lines are not worth the churn.
- **sync-5** 'A total order is what makes paging safe' overclaims (−2)
  - Where: [sync.ts:335](src/lib/sync.ts:335)
  - Do: '// `id` breaks ties, so rows sharing an `updated_at` cannot swap between pages.'
  - **Against (value):** The comment gives a correct, non-obvious reason for the id tiebreak: tied rows swap and get dropped or repeated. The complaint is about one phrase, saves 2 lines, and a sync-21 fix would rewrite it anyway.
- **sync-20** useSync comments narrate a past change and an effect (−2)
  - Where: [useSync.tsx:89](src/hooks/useSync.tsx:89), [useSync.tsx:101](src/hooks/useSync.tsx:101)
  - Do: Replace 89-90 with '// Not gated on result.ok: a pass can pull rows and still fail a push.' Delete 101.
  - **Against (value):** Both comments carry a reason: why refresh is not gated on ok, and the real-world case the reconnect trigger serves. Rewording to drop 'now' and save two lines is taste.
- **lib-12** cashbackClaims doc: 'not just history' framing (hunters disagree) (−2)
  - Where: [cashback.ts:62](src/lib/cashback.ts:62)
  - Do: /**
 * Every claim on a purchase, at most one per scheme.
 *
 * Also reads the legacy shape, a card claim in the `shopback_*` columns with
 * `shopback_type = 'card'`: a partner phone on an older build still writes it,
 * and the migration left the server's copy of old rows alone.
 */
  - **Against (value):** The comment documents a live legacy shape. 'Not just history' answers what a reader would really assume before deleting that branch, which is C20's exception. Hunters disagreed, and two lines is not worth the churn.
- **cross-35** Itinerary copy says the leg pre-fills country and currency; the last expense usually does
  - Where: [edit.tsx:259](app/trip/edit.tsx:259), [repository.ts:173](src/db/repository.ts:173)
  - Do: Decide cross-51 first. If the behaviour stays, say: 'The first expense uses the leg covering that day; later ones start from your last country, and changing the date re-checks the itinerary.'
  - Watch (facts): On the expense form, findLegForDate also runs when Pretrip is switched off with no remembered country (line 233).
  - **Against (value):** It depends on cross-51, which may make the current copy true. The replacement explains mechanics at more length, the very pattern cross-39 trims elsewhere.
- **sync-8** Clock-failure message says the next sync re-checks everything
  - Where: [sync.ts:491](src/lib/sync.ts:491)
  - Do: 'Could not read the server clock, so the next sync will repeat this check.'
  - **Against (value):** Taste. The message shows only when server_now fails, and 're-check everything' tells a traveller accurately enough that nothing is lost. The replacement is no clearer to a user and saves no lines.
- **tests-18** Fixture comment refers to 'the old SQL'
  - Where: [cashback.test.ts:306](src/lib/cashback.test.ts:306)
  - Do: `// An older build can still send this: a legacy card claim with no status is confirmed.`
  - **Against (value):** A like-for-like rewording that saves nothing. The comment explains why this fixture row exists and which real SQL/JS mismatch it guards, which C22 lists as legitimate. Older builds can still send the shape, so the history is still relevant.

### Dead, duplicated and over-built code

- **cross-18** Pre-departure rehearsal seeder, available only in dev builds (−119)
  - Where: [seed.ts:1](src/lib/seed.ts:1), [settings.tsx:14](app/%28tabs%29/settings.tsx:14), [settings.tsx:395](app/%28tabs%29/settings.tsx:395), [RELEASING.md:190](RELEASING.md:190)
  - Do: Delete seed.ts, the Settings card and import, and the bracketed sentence in RELEASING.md:190. Ask Ryan first whether he still seeds trips in a dev build.
  - **Against (value):** Project notes date the Europe trip from 1 March 2027, so the pre-departure rehearsal this tool supports is still ahead. A05 protects manual tools with a stated purpose, and it is absent from shipped builds. Delete it after departure.
- **cross-17** Sample workbook script no longer matches the real export (−38)
  - Where: [emit-sample-xlsx.ts:1](scripts/emit-sample-xlsx.ts:1), [package.json:46](package.json:46)
  - Do: Delete the script and the sample:xlsx entry, unless Ryan still opens the sample by hand.
  - **Against (value):** It meets the A05 and I02 clauses: wired to package.json, with a stated purpose of opening writer output in a real spreadsheet app. That needs a valid workbook, not matching columns, and helps check cross-16 and cross-65.
- **data-6** createExpense and updateExpense spell the same 25 columns four times, aligned by position (−28)
  - Where: [repository.ts:429](src/db/repository.ts:429), [repository.ts:469](src/db/repository.ts:469)
  - Do: Add `const EXPENSE_COLUMNS = [...] as const satisfies readonly (keyof ExpenseInput)[]` and build the column list, placeholders, SET clause and parameters from it. Add a node:sqlite test that the array equals the table's columns minus id, updated_at, deleted_at and dirty, because the type does not catch a missing column.
  - Watch (facts): The match is by set, not order: in the table is_pretrip comes after the shopback columns. The proposed test must compare sorted names or sets. The 28 assumes data-5 is already applied.
  - Watch (safety): Land the test in the same commit. Put EXPENSE_COLUMNS in a module Node can import, such as src/db/types.ts: repository.ts imports expo-crypto and extensionless paths, so a node test cannot load it. The test also needs data-20's './countries.ts' import change.
  - **Against (value):** The explicit SQL is correct today and greppable. This rewrites the most important money write path during a live trip, at medium risk, and needs a new test to be safe, which eats into the 28 lines. The gain is speculative.
- **r2-cross-3** Charts queries pretrip spend, which is its category total minus its daily total (−19)
  - Where: [charts.tsx:10](app/%28tabs%29/charts.tsx:10), [charts.tsx:41](app/%28tabs%29/charts.tsx:41), [charts.tsx:50](app/%28tabs%29/charts.tsx:50), [charts.tsx:54](app/%28tabs%29/charts.tsx:54), [charts.tsx:60](app/%28tabs%29/charts.tsx:60), [charts.tsx:138](app/%28tabs%29/charts.tsx:138), and 1 more
  - Do: Move `total` above cumulativeData and add `const pretripTotal = round2(total - byDay.reduce((s, d) => s + d.total, 0));` with a short comment on why it is rounded. Delete pretripSpentNzd, its state and its call. Keep IS_PRETRIP_SQL: spentByDay, spentOnDay and pretrip.test.ts still use it.
  - Watch (safety): Keep round2, and compute both values above the early returns so cumulativeData can depend on pretripTotal.
  - **Against (value):** The finding itself says keeping the query is defensible. A named, documented pretrip query is clearer than a subtraction that needs rounding and a comment explaining float residue. One local aggregate costs nothing noticeable.
- **cross-47** Android icon background image is a flat fill of the colour app.json already sets (−13)
  - Where: [app.json:23](app.json:23), [generate-icons.ts:7](scripts/generate-icons.ts:7), [generate-icons.ts:228](scripts/generate-icons.ts:228), [generate-icons.ts:251](scripts/generate-icons.ts:251)
  - Do: Remove the backgroundImage key, assets/android-icon-background.png, plate() and its write call, and change 'six variants' to 'five'. This is native config, so ship it with the next Android build and check the icon on a device.
  - **Against (value):** Native config that needs a rebuild and a device check to remove 13 lines of an icon script and a tiny PNG. No native build was tried, and a full adaptive icon set is conventional.
- **r2-cross-2** Home and Cashback query the trip total although the category totals already add up to it (−12)
  - Where: [index.tsx:16](app/%28tabs%29/index.tsx:16), [index.tsx:33](app/%28tabs%29/index.tsx:33), [index.tsx:58](app/%28tabs%29/index.tsx:58), [index.tsx:73](app/%28tabs%29/index.tsx:73), [index.tsx:105](app/%28tabs%29/index.tsx:105), [cashback.tsx:10](app/%28tabs%29/cashback.tsx:10), and 3 more
  - Do: Home: `const spent = round2(data?.byCategory.reduce((sum, c) => sum + c.total, 0) ?? 0);`, then drop Dash.total and the call (net 4). Cashback: call spentByCategory and store its sum, then delete totalSpentNzd (net 8 more). If the 'Confirmed vs trip spend' row is removed under another finding, Cashback needs no spend query at all.
  - Watch (facts): index.tsx line 20 (the money import) also changes, to add round2.
  - Watch (safety): The round2 on Home is required, not optional: a plain reduce wrongly showed 'over' in 83 of 400 exactly-on-budget trips.
  - **Against (value):** A24 targets per-item queries or whole-table loads; this is one cheap named aggregate for the app's headline number. On Cashback the swap is still a query, only less direct. Twelve lines does not justify touching the main total mid-trip. The rounding edge is a separate one-word fix.
- **exporting-11** The icon script passes size 1024 everywhere, on a grid that is already 1024 (−12)
  - Where: [generate-icons.ts:162](scripts/generate-icons.ts:162), [generate-icons.ts:172](scripts/generate-icons.ts:172), [generate-icons.ts:178](scripts/generate-icons.ts:178), [generate-icons.ts:218](scripts/generate-icons.ts:218), [generate-icons.ts:239](scripts/generate-icons.ts:239)
  - Do: Remove size from Options, render and write. Loop to GRID, set `const unitsPerPixel = 1 / scale`, and drop the 'at any size' comment. All but one of the write calls then fit on one line.
  - **Against (value):** Size is a natural parameter of a rasteriser and PNG writer, so A14's general-utility exception fits. Most saved lines are formatter wraps. Rewriting the geometry of a finished, rarely run dev script changes nothing for users.
- **cross-15** getLatestExpense is listRecentExpenses with a limit of 1 (−12)
  - Where: [repository.ts:412](src/db/repository.ts:412), [[id].tsx:13](app/expense/%5Bid%5D.tsx:13), [[id].tsx:169](app/expense/%5Bid%5D.tsx:169)
  - Do: Only if the function's query stays as it is: delete it and use `const [latest] = await listRecentExpenses(db, activeTrip.id, 1);`.
  - Watch (safety): If cross-51 is done, keep getLatestExpense and save 0 lines. Never put the pretrip filter in listRecentExpenses, or the Home Recent card would lose rows.
  - **Against (value):** cross-51 fixes a real bug by giving this query its own pretrip filter, after which it is no longer a duplicate. By the finding's own terms the saving is then zero.
- **tripedit-21** Drag handle on the trip sheet although the sheet cannot be dragged (−10)
  - Where: [TripSwitcherHeader.tsx:43](src/components/TripSwitcherHeader.tsx:43), [TripSwitcherHeader.tsx:97](src/components/TripSwitcherHeader.tsx:97)
  - Do: Delete the View and the sheetHandle style, and add `paddingTop: spacing.lg` to `sheet` so the title keeps its spacing.
  - Watch (facts): Spacing is not identical: the title sits 16 points down instead of 28 (12 + 4 + 12).
  - **Against (value):** A grey pill is also a common visual mark for a bottom sheet. Removing it is a visible design change based on taste, with no sign that either user tried to drag it. The owner should decide this, not a slop cleanup.
- **cross-13** normaliseForSqlite handles booleans and objects no synced column can hold (−9)
  - Where: [syncCodec.ts:80](src/lib/syncCodec.ts:80), [syncCodec.ts:82](src/lib/syncCodec.ts:82), [sync.test.ts:73](src/lib/sync.test.ts:73)
  - Do: Remove both branches and the 'stores booleans as 0/1' test. Keep the null handling and canonicalInstant.
  - **Against (value):** This is the boundary where server JSON enters SQLite, which both the E07 and X23 clauses protect. The live schema was not queried. Two one-line branches cost nothing, and removal gains 9 lines, mostly test.
- **r2-screens-1** Four copies of the claim status button block on Cashback (−9)
  - Where: [cashback.tsx:255](app/%28tabs%29/cashback.tsx:255)
  - Do: Add a module-level CLAIM_ACTIONS: Record<CashbackStatus, { title; to; variant? }[]>. pending: Confirm, then Didn't land (secondary). confirmed: Mark pending (secondary). cancelled: Mark pending (secondary), then Confirm instead. Render one actions View that maps CLAIM_ACTIONS[status] to a keyed flex:1 View and a Button calling setStatus(expense.id, source, action.to). Same buttons, order and variants.
  - Watch (safety): Keep today's fallthrough for an unknown synced status by mapping (CLAIM_ACTIONS[status] ?? CLAIM_ACTIONS.confirmed). The server column is unchecked text, and a bare lookup would crash the tab. Key by action.to. With the fallback the file is still net 9 lines shorter. Not run on a device.
  - **Against (value):** Read lines 255-289: four small buttons in one file, readable as an explicit per-status branch. A02 targets longer blocks repeated across files. The table needs an optional variant field, moves actions away from the JSX, and crashes on an unknown status. Nine lines isn't worth churning a live screen.
- **r2-expense-3** shopbackType is a five-line function for one two-way translation, called once (−6)
  - Where: [[id].tsx:50](app/expense/%5Bid%5D.tsx:50), [[id].tsx:274](app/expense/%5Bid%5D.tsx:274)
  - Do: Delete shopbackType and its blank line. Line 274 becomes `const sbType = sbMode === 'Flat' ? 'flat' : sbMode === '%' ? 'percent' : null;`. Keep sbMode, SHOPBACK_MODES, the ShopbackMode type and the comment above it.
  - **Against (value):** Taste. The function is a clear label-to-database mapping whose return type records that 'card' is excluded, and it keeps a nested ternary out of a very long component. A07 says single use alone is not a reason to inline. Saving 6 lines is not worth it.
- **sync-10** stampPushedRow takes a generic column bag that only ever holds join_code (−4)
  - Where: [sync.ts:102](src/lib/sync.ts:102), [sync.ts:204](src/lib/sync.ts:204)
  - Do: Replace `extraColumns` with `joinCode?: string` and one `if (joinCode)` block. Call `stampPushedRow(db, table, row, stamped.updated_at ?? null, stamped.join_code)`. Keep the WHERE guard and the null fallback.
  - **Against (value):** Four lines saved by reshaping a working helper that decides when rows become clean, in an app in live use. The generic bag is small, private and readable. The gain does not justify touching this path.
- **cross-5** Three tabs copy the Screen component's styles while its scroll option has no caller (−5)
  - Where: [ui.tsx:16](src/components/ui.tsx:16), [cashback.tsx:300](app/%28tabs%29/cashback.tsx:300), [cashback.tsx:109](app/%28tabs%29/cashback.tsx:109), [charts.tsx:345](app/%28tabs%29/charts.tsx:345), [charts.tsx:132](app/%28tabs%29/charts.tsx:132), [expenses.tsx:229](app/%28tabs%29/expenses.tsx:229), and 1 more
  - Do: Use <Screen> and <Screen scroll={false}> in Cashback, Charts and Expenses and delete the copied styles. If you decide against that, delete the scroll option instead.
  - Watch (facts): Only Cashback and Charts gain keyboardShouldPersistTaps. Expenses would use scroll={false}, which renders a plain View.
  - Watch (safety): Keep the no-trip and empty Charts states and the Expenses tab on scroll={false}.
  - **Against (value):** A02's clause allows two or three short copies. This rewrites the render root of three working tabs, changes keyboard-tap behaviour and is unviewed on a device, all to save about five lines of two-line styles.
- **data-5** createExpense returns an id no caller uses (−2)
  - Where: [repository.ts:426](src/db/repository.ts:426), [repository.ts:464](src/db/repository.ts:464)
  - Do: Return Promise<void> and pass newId() inline in the insert.
  - **Against (value):** Returning the new id from a create function is ordinary API shape, matching createTrip and upsertLeg. It is a return value, not an unused option or branch as A13 describes. Two lines is taste, not worth the edit.
- **r2-expense-4** New-expense load repeats applyLegForDate by hand (−5, overlaps another item)
  - Where: [[id].tsx:177](app/expense/%5Bid%5D.tsx:177), [[id].tsx:200](app/expense/%5Bid%5D.tsx:200)
  - Do: Replace lines 177-183 with `await applyLegForDate(today); if (cancelled) return;`. If done alone, move applyLegForDate and its comment above the load effect and add it to the effect's dependencies. The move itself removes no lines. The hunter says to combine this with expense-2 (which makes applyLegForDate a plain function), and to fold it into cross-51 if that rewrites this branch; in that case do not count these 5 lines twice.
  - Watch (facts): The late setters after a trip change are not always brief: if the new trip has no expenses and no leg for today, nothing overwrites the old trip's leg. Very narrow window; low risk stands.
  - Watch (safety): Keep applyLegForDate wrapped in useCallback if it is in the load effect's dependencies. Making it a plain function, as the expense-2 combination suggests, would re-run the load on every render and wipe edits in progress. If it becomes plain, leave it out of the dependency list.
  - **Against (value):** Two short copies, which A02 allows. Merging moves the cancelled check after the setters, so a stale trip's leg could be applied. It also means relocating a callback and widening the load effect's dependencies. The saving is 5 lines, and it may be absorbed by cross-51 anyway.
- **cross-19** touch() promises to guard `dirty`, but no write uses its `dirty` (−12, overlaps another item)
  - Where: [repository.ts:46](src/db/repository.ts:46), [repository.ts:71](src/db/repository.ts:71), [edit.tsx:106](app/trip/edit.tsx:106), [seed.ts:21](src/lib/seed.ts:21)
  - Do: Use `const now = nowIso()` in each write. Have createTrip return the new id as a string, like createExpense, and update its callers.
  - Watch (safety): Keep a one-line note: every local write must set updated_at and dirty = 1, or sync never sends it. updateCashbackStatus must use the same now for confirmed_at and updated_at. Best left until after the trip.
  - **Against (value):** About 107 changed lines across every write function, for 13 net lines and no behaviour change, in the file that holds the ledger. The finding itself notes the poor ratio.
- **cross-6** Options and defaults that only ever take one value (−1)
  - Where: [ui.tsx:29](src/components/ui.tsx:29), [ui.tsx:44](src/components/ui.tsx:44), [ui.tsx:234](src/components/ui.tsx:234), [BrandHeader.tsx:9](src/components/BrandHeader.tsx:9), [TripIllustration.tsx:12](src/components/TripIllustration.tsx:12), [BottomSheet.tsx:33](src/components/BottomSheet.tsx:33), and 3 more
  - Do: Drop Card's style, make Body muted by default and remove the prop at its four uses, and make the defaulted parameters required.
  - **Against (value):** Nets one line for about 18 changed lines across many files. Defaults for size, style, muted and date are ordinary component and utility signatures, which A13 and A14 list as legitimate.
- **sync-14** SyncTrigger has four members but only 'manual' is ever tested (−1)
  - Where: [sync.ts:365](src/lib/sync.ts:365), [useSync.tsx:72](src/hooks/useSync.tsx:72), [useSync.tsx:105](src/hooks/useSync.tsx:105)
  - Do: Move the type into useSync.tsx as `'manual' | 'auto'` and merge the two early returns into one without the unused strings.
  - **Against (value):** The four names document each call site at no cost. The proposal saves one line and moves a type between files. The item itself concedes the gain is small. This is taste.
- **data-8** cashbackSummary copies three statuses through an if/else ladder with null fallbacks that cannot fire (−8, overlaps another item)
  - Where: [repository.ts:600](src/db/repository.ts:600), [repository.ts:620](src/db/repository.ts:620)
  - Do: Type `status` as CashbackStatus, then `for (const { status, total, count } of rows) { summary[`${status}_nzd` as const] = total; summary[`${status}_count` as const] = count; }`. Keep the zero-filled object. At minimum drop the three `?? 0`.
  - **Against (value):** A flat ladder over a closed three-value union is A10's 'Legit when' case. Computed template-literal keys with a const assertion are harder to read and search. Dropping the three `?? 0` saves no lines. Taste.
- **exporting-12** The dev seed writes 11 null cashback columns by hand (−9, overlaps another item)
  - Where: [seed.ts:77](src/lib/seed.ts:77), [seed.ts:81](src/lib/seed.ts:81)
  - Do: Spread `...cashbackColumns(null, { card: null, shopback: null }, s.amount, placeholderRate, nowIso())`, keep `fx_fee_pct: null`, and use nowIso() for spent_at. Skip this if the seed is deleted.
  - Watch (facts): The spread line is exactly 100 characters wide, so it only just stays on one line.
  - **Against (value):** Explicit nulls in a dev-only fixture are clear and checked by the compiler. A five-argument call with dummy values just to obtain nulls is harder to read. Nobody trial-applied it, and the seed is already a candidate for deletion.
- **cross-27** Unreachable fallback text and a redundant flag in the rate fetcher (−3, overlaps another item)
  - Where: [fx.ts:57](src/lib/fx.ts:57), [fx.ts:64](src/lib/fx.ts:64), [fx.ts:77](src/lib/fx.ts:77), [fx.ts:86](src/lib/fx.ts:86)
  - Do: Drop the fallback string. Optionally replace sawAny with `if (failures.length === 2)`.
  - **Against (value):** sawAny states the intent, while `failures.length === 2` silently breaks if a third source is added. The unreachable string costs nothing. Three lines is not a gain here.
- **cross-45** Label, hint and Switch row written out four times
  - Where: [[id].tsx:482](app/expense/%5Bid%5D.tsx:482), [[id].tsx:528](app/expense/%5Bid%5D.tsx:528), [[id].tsx:582](app/expense/%5Bid%5D.tsx:582), [settings.tsx:257](app/%28tabs%29/settings.tsx:257)
  - Do: Optional: add SwitchRow({ label, hint, value, onValueChange, style }) to ui.tsx when one of these rows next needs changing.
  - Watch (facts): The Settings row uses Caption for its hint and its own switchRow style without a bottom margin, so it is close but not identical.
  - **Against (value):** Marked optional, with no lines saved. The rows differ in margins and hint component, so the shared version needs style props. Four short blocks of plain JSX are fine.
- **cross-74** Web branches in an app that builds only for iOS and Android
  - Where: [supabase.ts:3](src/lib/supabase.ts:3), [supabase.ts:16](src/lib/supabase.ts:16), [supabase.ts:27](src/lib/supabase.ts:27)
  - Do: Use `storage: AsyncStorage` and `if (supabase)`, and drop the Platform import.
  - **Against (value):** Saves no lines and edits the live auth client setup. The web check is harmless boilerplate, and nothing is misled or slowed by it.
- **sync-13** displayName = '' defaults hide a required argument
  - Where: [sync.ts:171](src/lib/sync.ts:171), [sync.ts:434](src/lib/sync.ts:434)
  - Do: Type both as `displayName: string`.
  - **Against (value):** Zero lines saved. There is one caller of each function and both already pass the name. The harm is a hypothetical future caller, and a blank name is already a legal value (the setting defaults to '').
- **sync-30** Web branches in supabase.ts for a platform the app does not build
  - Where: [supabase.ts:3](src/lib/supabase.ts:3), [supabase.ts:16](src/lib/supabase.ts:16), [supabase.ts:27](src/lib/supabase.ts:27)
  - Do: Use `storage: AsyncStorage,` and `if (supabase) {`, and import only AppState.
  - **Against (value):** Saves zero lines. The two checks are standard Supabase React Native boilerplate, always true and harmless. Editing client setup during a live trip for no reduction is not worth the churn.
- **ui-10** Body's muted prop is always passed (−1, overlaps another item)
  - Where: [ui.tsx:44](src/components/ui.tsx:44), [ui.tsx:234](src/components/ui.tsx:234)
  - Do: Give the body style color c.textMuted, delete the prop and bodyMuted, and drop `muted` at the four call sites.
  - **Against (value):** Saves one line but edits four call sites across three screens plus ui.tsx. A muted variant on a shared text primitive is a meaningful visual prop, and folding it in makes a component named Body silently always muted.
- **ui-12** Default sizes that no caller ever uses
  - Where: [BrandHeader.tsx:9](src/components/BrandHeader.tsx:9), [TripIllustration.tsx:9](src/components/TripIllustration.tsx:9)
  - Do: Drop both defaults and make size, and TripIllustration's active, required.
  - **Against (value):** Zero lines saved and no behaviour change. A13's legit clause explicitly covers meaningful visual prop defaults, and a default size on an icon component is the ordinary case. Pure taste.
- **tripedit-15** Create form left un-indented inside its wrapping fragment
  - Where: [edit.tsx:209](app/trip/edit.tsx:209)
  - Do: Indent lines 209-310 by four more spaces in a formatting-only commit, after the other edits to this file.
  - **Against (value):** Re-indenting about 100 lines removes nothing, changes no behaviour and muddies blame. It is not naming or convention drift as A25 describes. It can be fixed in passing if that block is ever restructured.
- **tripedit-16** BottomSheet closeLabel default never used, and an event type TypeScript already infers (−1, overlaps another item)
  - Where: [BottomSheet.tsx:5](src/components/BottomSheet.tsx:5), [BottomSheet.tsx:33](src/components/BottomSheet.tsx:33), [BottomSheet.tsx:40](src/components/BottomSheet.tsx:40), [BottomSheet.tsx:92](src/components/BottomSheet.tsx:92)
  - Do: Make closeLabel required with no default. Write `onLayout={(e) => ...}` and remove the LayoutChangeEvent import.
  - **Against (value):** 'Close' is a sensible accessible fallback for any sheet, and the explicit event type is harmless and common. The change saves one line and fixes no problem, so it is not worth the churn.

### React plumbing and copied styles

- **r2-cross-9** Currency code pill is written three times with small drift (−12)
  - Where: [[id].tsx:460](app/expense/%5Bid%5D.tsx:460), [[id].tsx:693](app/expense/%5Bid%5D.tsx:693), [edit.tsx:361](app/trip/edit.tsx:361), [edit.tsx:420](app/trip/edit.tsx:420), [CountryPicker.tsx:40](src/components/CountryPicker.tsx:40), [CountryPicker.tsx:104](src/components/CountryPicker.tsx:104)
  - Do: Add CurrencyTag({ code }) to ui.tsx using type.label, paddingHorizontal spacing.sm and paddingVertical 2, and use it in all three places. Visible changes: the expense badge padding goes from 12/4 to 8/2, the leg badge loses 1px top and bottom, and the picker tag text goes from 12 to 13.
  - **Against (value):** Three small text styles, each used once, differ in size and padding for different contexts: beside a large amount, in a leg row, inside a picker field. Merging changes all three visibly and adds a component to save 12 lines. That is taste.
- **r2-expense-2** Pretrip saves and restores country and leg, although the save ignores both while Pretrip is on (−10)
  - Where: [[id].tsx:117](app/expense/%5Bid%5D.tsx:117), [[id].tsx:219](app/expense/%5Bid%5D.tsx:219)
  - Do: Replace the ref with `const currencyBeforePretrip = useRef<string | null>(null)`. In setPretrip: when switching on, remember currency and set 'NZD'; when switching off, restore the remembered currency, or call applyLegForDate(date) if there is none; then setIsPretrip(next). Keep a short comment saying country and leg are left alone because the picker is hidden and the save ignores them. Do this only after the mid-edit reload fix the hunter refers to as cross-49.
  - Watch (facts): The reload gap is real: useSync.tsx line 91 calls refresh() after a pull, which gives activeTrip a new object and re-runs the load effect. Keep the stated ordering after cross-49.
  - Watch (safety): Keep the mid-edit reload fix (cross-49) as a hard prerequisite. Also set `currencyBeforePretrip.current = null` in the load effect wherever it sets currency, so a reload can never pair a remembered currency with a reloaded country and leg; switching off then falls back to applyLegForDate(date).
  - **Against (value):** R03 is about boolean flag piles; this is one coherent snapshot and restore, correct on sight. The replacement depends on a hidden rule that needs a comment, has an admitted country/currency mismatch on reload, and waits on another fix. Not worth 11 lines in a live money form.
- **r2-expense-5** Expense form builds its own no-trip message instead of using EmptyState (−3)
  - Where: [[id].tsx:435](app/expense/%5Bid%5D.tsx:435), [[id].tsx:728](app/expense/%5Bid%5D.tsx:728)
  - Do: Replace the Card with `<EmptyState title="No trip yet" subtitle="Create a trip before logging expenses." />`, import EmptyState and delete the noTrip style.
  - Watch (facts): The import line becomes 105 characters, not 104. It need not wrap, so the saving of 3 holds.
  - Watch (safety): Use `<EmptyState title="Create a trip before logging expenses." />` with no subtitle. The title uses heading size and textMuted (contrast 5.32 light, 7.30 dark), so the instruction stays readable.
  - **Against (value):** The style has three properties and one use, not a block copied across screens (R24). Home and Expenses return early without a trip, before their add buttons, so this guard is rarely seen. Restyling it for 3 lines is a visible change with almost no benefit.
- **tripedit-10** Create/join chip kept as a named mode type and translated to and from its labels (−2)
  - Where: [edit.tsx:34](app/trip/edit.tsx:34), [edit.tsx:46](app/trip/edit.tsx:46), [edit.tsx:191](app/trip/edit.tsx:191), [edit.tsx:197](app/trip/edit.tsx:197)
  - Do: Delete the type. Use `const [joining, setJoining] = useState(false)`, `value={joining ? 'Join with code' : 'Create trip'}`, `onChange={(v) => setJoining(v === 'Join with code')}` and `{joining ? (`.
  - **Against (value):** A named create/join mode reads clearly, and both members are set and rendered. Replacing it with a boolean still translates to and from the same chip labels. Two lines saved is a matter of taste.
- **home-17** Country name stored in state although it can be derived at render (−1)
  - Where: [index.tsx:38](app/%28tabs%29/index.tsx:38), [index.tsx:70](app/%28tabs%29/index.tsx:70), [index.tsx:78](app/%28tabs%29/index.tsx:78), [index.tsx:84](app/%28tabs%29/index.tsx:84), [index.tsx:217](app/%28tabs%29/index.tsx:217)
  - Do: Store `leg: TripLeg | null` in Dash, compute `const currentCountry = countryFor(data?.leg?.country_code)?.name` at render, and drop countryFor from load's dependencies.
  - **Against (value):** Saves one line. The claimed double load is speculative: CountriesProvider runs one query from mount, while AppProvider awaits settings, trips and the active trip first, so countries usually arrive earlier. The local queries are cheap.
- **tripedit-9** `load` is wrapped in useCallback only so one effect can call it (−1)
  - Where: [edit.tsx:57](app/trip/edit.tsx:57), [edit.tsx:3](app/trip/edit.tsx:3)
  - Do: Define `async function load()` inside one `useEffect(..., [db, tripId])`, call it there, and drop the useCallback import.
  - **Against (value):** This meets R11's 'Legit when' clause: the function is a dependency of another hook. A useCallback load plus an effect is standard and lint-clean. Saving one line is not worth restructuring the loader.
- **home-16** Charts repeats the shared Screen component's scroll view and styles (−2, overlaps another item)
  - Where: [charts.tsx:132](app/%28tabs%29/charts.tsx:132), [charts.tsx:142](app/%28tabs%29/charts.tsx:142), [charts.tsx:162](app/%28tabs%29/charts.tsx:162), [charts.tsx:329](app/%28tabs%29/charts.tsx:329), [charts.tsx:345](app/%28tabs%29/charts.tsx:345)
  - Do: Use `<Screen>` for the main view and `<Screen scroll={false}>` for the empty states, then delete the `screen` and `content` styles. Leave the dashboard's main view alone: it needs refreshControl, which Screen does not accept.
  - **Against (value):** Each duplicated style has two properties, which R24's Legit clause exempts. It nets two lines, and Home must keep its own copy for refreshControl, so the duplication would remain anyway.
- **ui-8** Sign-in label colour is set inline although its stylesheet already has the palette
  - Where: [AuthHeader.tsx:15](src/components/AuthHeader.tsx:15), [AuthHeader.tsx:27](src/components/AuthHeader.tsx:27), [AuthHeader.tsx:72](src/components/AuthHeader.tsx:72)
  - Do: Add `color: onFill(c.accent)` to signInLabel, use style={styles.signInLabel}, and drop the useTheme call and import.
  - **Against (value):** Zero lines saved. R25 exempts values computed from the theme and says a single one-off property is not worth moving. The present code is correct and readable, so this is pure churn.

### Tests that catch nothing or repeat each other

- **tests-14** Test of a two-word label ternary (−6)
  - Where: [cashback.test.ts:155](src/lib/cashback.test.ts:155), [cashback.test.ts:8](src/lib/cashback.test.ts:8)
  - Do: Delete lines 155-159 and the import on line 8. Keeping it does no harm.
  - Watch (safety): Optional; keeping the test is equally safe.
  - **Against (value):** By the item's own evidence this is the only test that catches swapped labels, which would misstate who pays on two tabs. The item also says keeping it does no harm. Six lines is not worth losing the only check.
- **cross-76** Two initialCashbackStatus tests repeat what the save tests already pin (−9, overlaps another item)
  - Where: [cashback.test.ts:13](src/lib/cashback.test.ts:13), [cashback.test.ts:46](src/lib/cashback.test.ts:46), [cashback.ts:249](src/lib/cashback.ts:249)
  - Do: Delete both tests and the import, and drop the export keyword.
  - **Against (value):** X20's clause allows a unit test of the rule beside tests that it is wired in. These two names state the business rule plainly, and A21 allows exporting an internal for a test. Nine lines is no burden.
- **tests-20** sync.test.ts does not test sync.ts
  - Where: [sync.test.ts:1](src/lib/sync.test.ts:1)
  - Do: Rename it to syncCodec.test.ts and move the join-code and budget-pace tests (13-38) into logic.test.ts, or into their own files at the cost of a few import lines. No assertions change.
  - Watch (safety): Check that the total test count is the same before and after the move.
  - **Against (value):** Zero lines saved and no assertion changes: only file organisation. X28 concerns test names that overclaim, not file names. The codec is part of sync, and the imports show at once what is covered. Moving tests costs blame history for a matter of taste.

### On-screen clutter and over-explaining (visible: owner's call)

- **cross-48** Home trip strip duplicates the header switcher, and its illustration carries little information (−158)
  - Where: [index.tsx:6](app/%28tabs%29/index.tsx:6), [index.tsx:182](app/%28tabs%29/index.tsx:182), [index.tsx:359](app/%28tabs%29/index.tsx:359), [TripIllustration.tsx:1](src/components/TripIllustration.tsx:1), [TripSwitcherHeader.tsx:9](src/components/TripSwitcherHeader.tsx:9), [TripSwitcherHeader.tsx:61](src/components/TripSwitcherHeader.tsx:61)
  - Do: Ask the owner. If agreed, delete the strip, its styles and import; then delete TripIllustration.tsx and its use in the switcher row. Keep the header switcher and Settings' New trip button. Leave the react-native-svg dependency until the next native build.
  - **Against (value):** Removes a feature the owner added deliberately, on taste alone and at medium risk. Two trips are in use, so switching from Home is useful. U18's clause says ask before deleting a feature.
- **cross-37** Every tab header shows a logo tile and 'Tally' larger than the screen name (−114)
  - Where: [BrandHeader.tsx:1](src/components/BrandHeader.tsx:1), [_layout.tsx:29](app/%28tabs%29/_layout.tsx:29)
  - Do: Ask first. If agreed, use native titles ('Expenses', 'Charts' and so on) and delete BrandHeader.tsx. A smaller option is to drop only the markWell tile.
  - Watch (safety): Do not combine with the navigator half of cross-9: headerTitleStyle becomes live again.
  - **Against (value):** A taste call at low confidence against a header the owner added deliberately. The line count is an estimate, and branding in a personal app is not junk.
- **screens-25** Settings holds a third trip switcher (−36)
  - Where: [settings.tsx:158](app/%28tabs%29/settings.tsx:158), [settings.tsx:424](app/%28tabs%29/settings.tsx:424)
  - Do: Ask the owner. If agreed, delete the card and its five styles (tripRow, tripRowActive, tripName, tripMeta, activeTag). If it stays, use formatShortDate.
  - **Against (value):** A plain trip list in Settings is a normal, live feature on phones in use, and U18 says to ask before deleting one. It is a low-confidence product choice that also conflicts with screens-36.
- **screens-6** Cashback Analytics re-adds the two tiles above it and shows a skewed confirmation rate (−13)
  - Where: [cashback.tsx:89](app/%28tabs%29/cashback.tsx:89), [cashback.tsx:149](app/%28tabs%29/cashback.tsx:149)
  - Do: Ask the owner first. Then delete both rows plus settled, confirmRate and expectedNzd, and drop round2 from the import. Keep 'Confirmed vs trip spend' and Cancelled. The count is on top of screens-4.
  - Watch (facts): The 15 assumes screens-4 is done first, as the item says.
  - Watch (safety): Also render the Analytics card only when cashbackRate is not null, cancelled_count > 0 or byCategory is non-empty. That costs about two lines.
  - **Against (value):** Analytics was added on purpose (fed617d names it), which meets U18's 'was requested' clause. 'Expected' is a sum the user would otherwise do by hand. Removing visible figures mid-trip is a product choice, not slop.
- **tripedit-14** Trip type options carry detail lines that repeat or oversell the title (−6)
  - Where: [edit.tsx:223](app/trip/edit.tsx:223), [edit.tsx:229](app/trip/edit.tsx:229), [edit.tsx:319](app/trip/edit.tsx:319), [edit.tsx:324](app/trip/edit.tsx:324), [edit.tsx:333](app/trip/edit.tsx:333), [edit.tsx:404](app/trip/edit.tsx:404)
  - Do: Remove the `detail` prop: two uses, the parameter, its type, its Text and the typeDetail style. Keep the corrected Itinerary caption from tripedit-13.
  - Watch (safety): Only do this if an accurate Itinerary caption is kept.
  - **Against (value):** This is a copy preference, and the hunters disagreed. The 'Several countries' line explains a consequence the title does not give: an itinerary places each expense. That is U02's 'non-obvious effect' exception, on a choice made once per trip.
- **cross-38** Signed-out screens ask for sign-in two to four times (−3)
  - Where: [SyncBanner.tsx:1](src/components/SyncBanner.tsx:1), [SyncBanner.tsx:30](src/components/SyncBanner.tsx:30), [AuthHeader.tsx:19](src/components/AuthHeader.tsx:19), [settings.tsx:156](app/%28tabs%29/settings.tsx:156), [settings.tsx:291](app/%28tabs%29/settings.tsx:291)
  - Do: In SyncBanner use `if (!configured || !session) return null;` and delete the signed-out branch and the router import. If the Home prompt is wanted, hide the banner only in Settings.
  - Watch (facts): Expenses, Charts and Cashback show the prompt only once, in the header. 'Two to four times' applies to Home and Settings.
  - Watch (safety): Hide the signed-out banner only in Settings, where a Sign in button already exists. Keep it on Home.
  - **Against (value):** Removing the signed-out branch everywhere takes away Home's plainest sign that sync has stopped, in an app where silent sync loss is the main risk. Hunters disagreed, and the state is rare once both phones are signed in.
- **cross-36** Unconfigured-build text names Supabase credentials and environment variables (−2)
  - Where: [settings.tsx:242](app/%28tabs%29/settings.tsx:242), [sign-in.tsx:66](app/sign-in.tsx:66)
  - Do: Use: 'Sync is switched off in this version of the app. Expenses are saved on this phone only.' in both places.
  - **Against (value):** This state mainly appears after an update published with the wrong EAS environment, a known hazard here. The person holding a phone is the developer, and naming the missing variables is the diagnosis. U05 allows actionable diagnostics.
- **sync-17** 'cellular' tag repeats the banner label, and guesses the connection type (−2)
  - Where: [SyncBanner.tsx:79](src/components/SyncBanner.tsx:79), [SyncBanner.tsx:112](src/components/SyncBanner.tsx:112)
  - Do: Delete line 79 and the `meta` style at 112.
  - Watch (facts): The label says 'On cellular' only when not syncing and there is no lastError, since those take priority.
  - Watch (safety): With wifi-only on and nothing waiting, the tag is the banner's only hint that automatic pulls are paused. To keep that, extend the label for that state (for example 'On cellular, sync paused') when deleting the tag.
  - **Against (value):** wifiOnlySync defaults to true. On cellular with nothing pending, automatic pulls are blocked but wifiBlocked is false, so the label reads 'Synced 3d ago'. The tag is then the only hint why, so it answers a different question.
- **infra-12** RELEASING.md opens with rhetoric and ends a checklist item with colour (−2)
  - Where: [RELEASING.md:3](RELEASING.md:3), [RELEASING.md:187](RELEASING.md:187)
  - Do: Delete line 3 and the blank line after it. Cut ', with no way to fix it from a beach' from line 187.
  - Watch (facts): The evidence quotes only line 3's second sentence. The first, 'Tally gets used in bursts - one trip, then months of nothing', would also go; README:44 already says it.
  - **Against (value):** Pure taste. Line 3 tells the reader who the runbook is for and why it is so explicit, and the beach phrase stresses a real mid-trip failure. One low-confidence hunter, two lines, no misleading fact.
- **home-14** ' · NZD' is appended to amounts that already read NZ$ (−1)
  - Where: [index.tsx:225](app/%28tabs%29/index.tsx:225), [charts.tsx:165](app/%28tabs%29/charts.tsx:165), [charts.tsx:188](app/%28tabs%29/charts.tsx:188)
  - Do: Delete index.tsx line 225. Drop ' · NZD' from charts.tsx lines 165 and 188. On line 189 use a real fallback such as 'No trip days yet' rather than an empty string.
  - Watch (facts): On charts.tsx:188 the suffix follows a date range, not an amount. It is redundant there because the y-axis labels already read NZ$.
  - Watch (safety): Use the non-empty fallback on charts.tsx line 189, as the proposal says, or the subtitle can start with ' · excludes'.
  - **Against (value):** The suffixes came from a commit whose stated purpose was clearer NZD totals, in an app that handles many currencies. Removing them is copy taste, saves one line, and forces new fallback wording for the empty case.
- **ui-6** Every tab repeats the logo and 'Tally', with the screen name as a small uppercase line (−31, overlaps another item)
  - Where: [BrandHeader.tsx:50](src/components/BrandHeader.tsx:50), [BrandHeader.tsx:56](src/components/BrandHeader.tsx:56), [BrandHeader.tsx:80](src/components/BrandHeader.tsx:80), [BrandHeader.tsx:98](src/components/BrandHeader.tsx:98), [_layout.tsx:29](app/%28tabs%29/_layout.tsx:29)
  - Do: Owner's call. Show the mark and 'Tally' on Home only, without the tile, and give the other four tabs the native title. Drop the `section` prop, the section, textCol and markWell styles, and the brandHeader() helper; move headerTitleAlign into screenOptions.
  - Watch (facts): The 7 in the tabs layout includes keeping an explicit title: 'Tally' on Home.
  - Watch (safety): Each tab must keep an explicit title ('Expenses', 'Charts', 'Cashback', 'Settings'), because the tab-bar label comes from it. Keep title 'Tally', tabBarLabel 'Trip' and accessibilityRole="header" on Home. headerRight is already in screenOptions.
  - **Against (value):** Taste. Commit b42b2b6 branded the tab headers deliberately. The caps line is the screen's only name, not an eyebrow over a separate title, so U01's legit clause fits. Restyling five headers mid-trip for 31 lines is a redesign, not slop removal.
- **screens-7** Cashback empty state explains the whole claim lifecycle
  - Where: [cashback.tsx:120](app/%28tabs%29/cashback.tsx:120)
  - Do: subtitle="Turn on Credit card or ShopBack when you add an expense."
  - **Against (value):** Zero lines saved. This is a first-run state where the next step is not visible, U12's legit case, and the ShopBack sentence says why the user must come back to this tab. Copy taste.
- **screens-29** Wifi-only toggle sells the setting before stating the useful fact
  - Where: [settings.tsx:260](app/%28tabs%29/settings.tsx:260)
  - Do: 'Pull to refresh and Sync now still use mobile data.'
  - **Against (value):** Zero lines saved. 'Protects a limited eSIM plan' is a cost consequence, which U03 allows, and the caption already states the non-obvious bypass. Rewording it is taste.

### Needless guards, fallbacks and casts

- **cross-28** Invalid-timestamp branches and an unreachable 'Using cached rate' label (−4)
  - Where: [fx.ts:118](src/lib/fx.ts:118), [fx.ts:132](src/lib/fx.ts:132), [[id].tsx:473](app/expense/%5Bid%5D.tsx:473)
  - Do: Delete both Number.isNaN lines and use `Rate ${ageLabel}`. Keep the !fetchedAt checks, which cover a missing rate.
  - **Against (value):** E07's clause covers SQLite rows typed by a cast. Four lines go, and in exchange a surprise would show 'Rate null' or 'NaN days old' beside the converted amount.
- **sync-11** Five repeated supabase null checks below runSync's own check (−4)
  - Where: [sync.ts:146](src/lib/sync.ts:146), [sync.ts:173](src/lib/sync.ts:173), [sync.ts:314](src/lib/sync.ts:314), [sync.ts:326](src/lib/sync.ts:326), [sync.ts:424](src/lib/sync.ts:424)
  - Do: Pass the narrowed client from runSync as a `client: SupabaseClient` parameter to pushTable, upsertRows, pullTable, currentUserId and serverNow, and delete the guards. This is cosmetic in the sync path, so do it only alongside sync-9, which touches the same signatures.
  - **Against (value):** `supabase` really is `SupabaseClient | null`, so these guards narrow a real union, which E07 lists as legitimate. The proposal swaps them for an extra parameter on five functions, and the item itself calls it cosmetic.
- **lib-15** Guards for impossible states, an unused default and an assign-once variable (−2)
  - Where: [fx.ts:118](src/lib/fx.ts:118), [fx.ts:132](src/lib/fx.ts:132), [dates.ts:9](src/lib/dates.ts:9), [dates.ts:33](src/lib/dates.ts:33), [dates.ts:49](src/lib/dates.ts:49), [useRates.tsx:82](src/hooks/useRates.tsx:82)
  - Do: Delete fx.ts:118 and 132. Drop the default parameter on dates.ts:9. Use `new Date(y, m - 1, d)` on dates.ts:33. Return directly in formatShortDate. Drop the `> 0` clause on useRates.tsx:82. Do it only when already editing these files.
  - Watch (safety): Keep the NaN check in isRateStale (fx.ts:132), since it fails towards showing the warning. The rest is safe.
  - **Against (value):** E07 exempts SQLite rows typed by a cast and array indexing without noUncheckedIndexedAccess, which covers the NaN and `??` guards. The rest is taste. The item calls itself optional and saves three lines across three files.
- **ui-18** onFill guards against non-hex colours that no caller passes (−1)
  - Where: [theme.ts:113](src/theme/theme.ts:113)
  - Do: Delete the line.
  - **Against (value):** The parameter is a plain string and the palette does hold an rgba token, so the types do not rule this out. The line makes the fallback explicit instead of relying on NaN comparing false. One line is not worth it.
- **expense-6** 'Using cached rate' text cannot be reached (−2)
  - Where: [[id].tsx:471](app/expense/%5Bid%5D.tsx:471)
  - Do: Use `keptRate !== null ? 'Locked at the rate from when this was logged' : `Rate ${ageLabel}``.
  - **Against (value):** rateAgeLabel is declared string | null, so this fallback narrows a real union, which E07 lists as legit. fetched_at also comes from cast SQLite rows. Saves two lines and swaps sensible text for a possible 'Rate null'.
- **home-18** Number() and Math.round() around axis values that are already integers or numbers (−1)
  - Where: [charts.tsx:203](app/%28tabs%29/charts.tsx:203), [charts.tsx:215](app/%28tabs%29/charts.tsx:215)
  - Do: Use `const row = dailyData[value];` in place of lines 204-205 and `formatYLabel: formatNzdCompact` on 215. Keep the `row ?` guard.
  - **Against (value):** Saves one line. The values come back from a chart library's scale, and rounding before indexing an array is a harmless guard against blank labels. Not worth touching a working live chart.
- **ui-2** Join submit repeats guards the disabled button already covers, plus one narration comment (−2, overlaps another item)
  - Where: [JoinTripForm.tsx:40](src/components/JoinTripForm.tsx:40), [JoinTripForm.tsx:74](src/components/JoinTripForm.tsx:74)
  - Do: Replace lines 40-41 with `if (!supabase) return;` and delete line 74. Keep the comments at 54-55 and 70-71, which hold real reasons.
  - **Against (value):** The supabase check must stay for narrowing, so this only swaps a clear message for a silent return. Real gain is one unreachable session line plus one comment that states ordering intent. Not worth touching the join path of a live app.
- **cross-25** Annotations and type arguments the compiler already infers (−1)
  - Where: [BottomSheet.tsx:5](src/components/BottomSheet.tsx:5), [BottomSheet.tsx:92](src/components/BottomSheet.tsx:92), [seed.ts:29](src/lib/seed.ts:29), [useTheme.tsx:37](src/theme/useTheme.tsx:37), [charts.tsx:105](app/%28tabs%29/charts.tsx:105), [[id].tsx:684](app/expense/%5Bid%5D.tsx:684), and 1 more
  - Do: Drop them when next editing those files. Not worth a commit alone.
  - **Against (value):** The finding says it is not worth a commit alone. Explicit annotations are style, and one location disappears with other work. One line is not worth touching six files.
- **exporting-3** Net NZD is rounded twice
  - Where: [export.ts:142](src/lib/export.ts:142)
  - Do: Change `round2(netExpenseNzd(e))` to `netExpenseNzd(e)`.
  - **Against (value):** Removes zero lines and changes no output. Every money cell in that row is wrapped in round2, so the uniform call is harmless and protects the cell if netExpenseNzd changes. Not worth the churn.
- **cross-24** Redundant `as const` in the type scale and inline ChipRow options
  - Where: [theme.ts:150](src/theme/theme.ts:150), [edit.tsx:190](app/trip/edit.tsx:190), [cashback.tsx:198](app/%28tabs%29/cashback.tsx:198), [expenses.tsx:114](app/%28tabs%29/expenses.tsx:114)
  - Do: Remove them when next editing those files. Keep the outer `as const` in theme.ts, SHOPBACK_MODES and headerTitleAlign.
  - **Against (value):** Zero lines saved and no behaviour or safety gain. The proposal itself defers to the next edit. An inline `as const` on options is harmless style.
- **cross-26** Fallbacks and conversions on values that are always present or already the right type
  - Where: [[id].tsx:395](app/expense/%5Bid%5D.tsx:395), [charts.tsx:26](app/%28tabs%29/charts.tsx:26), [charts.tsx:204](app/%28tabs%29/charts.tsx:204), [charts.tsx:215](app/%28tabs%29/charts.tsx:215), [repository.ts:622](src/db/repository.ts:622), [repository.ts:625](src/db/repository.ts:625), and 3 more
  - Do: Use the plain values. Tidy only: do it when next editing these files.
  - **Against (value):** Zero lines saved over five files. E09's clause names SQL sums, and the other fallbacks are harmless. The finding itself calls it tidy only.
- **lib-13** Two empty .catch handlers drop the failure that the third one records
  - Where: [useRates.tsx:96](src/hooks/useRates.tsx:96), [useRates.tsx:104](src/hooks/useRates.tsx:104)
  - Do: Add `const noteFailure = useCallback((err: unknown) => setLastError(err instanceof Error ? err.message : String(err)), []);`, pass it to all three .catch calls, add it to the effect dependencies, and drop the redundant `void`.
  - Watch (facts): The handler exceeds 100 columns on one line, so formatted it adds about five lines, not three. There is still no saving.
  - Watch (safety): This adds lines: about 5 net in my scratch version, not 0.
  - **Against (value):** refreshRates already converts network and save errors, so only a failed local SQLite read straight after a successful write is lost. That is speculative, never observed, and the fix adds about three lines.
- **lib-14** fetchJson returns Promise<any>, so neither rate parser is type-checked
  - Where: [fx.ts:33](src/lib/fx.ts:33)
  - Do: Return `Promise<{ result?: string; rates?: Record<string, number> } | null>`. If lib-8 is done, `result` is no longer read and can be left out, which also keeps the signature on one line.
  - Watch (safety): Keep `result?: string` in the type, because lib-8 should keep the er-api success check.
  - **Against (value):** This is untrusted network JSON with two property reads, both behind truthiness checks, and invert() checks each value. The new type would be an unchecked assertion. It removes no lines and fixes no fault.
- **home-19** Fallback after a Platform.select that already has a default
  - Where: [charts.tsx:26](app/%28tabs%29/charts.tsx:26)
  - Do: `fontFamily: Platform.select({ ios: 'Helvetica', default: 'sans-serif' }),`
  - **Against (value):** The fallback is redundant, but removing it saves no lines, changes no behaviour and clears up no confusion. Not worth a change on its own.
- **home-20** Guards against values the elapsed clamp already rules out
  - Where: [index.tsx:255](app/%28tabs%29/index.tsx:255), [index.tsx:273](app/%28tabs%29/index.tsx:273), [index.tsx:278](app/%28tabs%29/index.tsx:278)
  - Do: Use `{tripDays - elapsed}` and `formatNzdCompact(elapsed > 0 ? spent / elapsed : 0)`. Changing `elapsed <= 0` to `=== 0` is optional.
  - Watch (safety): Leave `elapsed <= 0` as it is. For a synced trip with an end date before its start, elapsed can be negative, and `=== 0` would show 'On track' instead of 'Not started'.
  - **Against (value):** Zero lines saved. Trip dates also arrive by sync, not only through the edit form, so cheap clamps around them are reasonable. The rest is expression style.
- **tripedit-11** New leg falls back to a hard-coded France/EUR
  - Where: [edit.tsx:154](app/trip/edit.tsx:154)
  - Do: `const first = countries[0]; if (!first) return;` then use first.country_code and first.currency_code.
  - Watch (safety): Prefer a short alert over a silent return when countries are not loaded, so the button does not look dead.
  - **Against (value):** countries[0] is an index lookup, which E09 allows. It is itself an arbitrary placeholder the user must change, so FR/EUR in a brief load window is hardly worse. The fix adds a line and makes the button silently do nothing.

### SQL and config leftovers

- **infra-26** app.json keys that restate defaults (−4)
  - Where: [app.json:36](app.json:36), [app.json:47](app.json:47), [app.json:49](app.json:49), [app.json:59](app.json:59)
  - Do: Delete the four keys with the next planned native build, not mid-trip. RELEASING.md:58 quotes checkAutomatically, so reword it to 'on launch (the default)'.
  - **Against (value):** I04 allows defaults stated on purpose. Explicit update settings are useful in an app that depends on OTA updates, and the runbook quotes checkAutomatically. Four lines do not justify a native config change.
- **infra-27** Config plugins listed without options do nothing (−3)
  - Where: [app.json:30](app.json:30), [app.json:44](app.json:44)
  - Do: Remove expo-sqlite, expo-sharing and @react-native-community/datetimepicker from plugins and keep the packages. Batch with the next native build, then check date picking and export there.
  - **Against (value):** Listing a package's config plugin is the conventional Expo setup and does no harm. Removing three lines needs a new native build plus date-picker and export checks. The hunter called it fine to skip.
- **cross-46** react-native-url-polyfill replaces a URL class Expo already installs (−2)
  - Where: [_layout.tsx:8](app/_layout.tsx:8), [package.json:31](package.json:31)
  - Do: After the trip, remove the import and the dependency and refresh the lock file. Test sign-in, token refresh, a full sync and joining on both platforms before shipping.
  - Watch (safety): Do not ship it during the trip. Ship it separately from cross-73 so a sign-in or sync regression has one cause.
  - **Against (value):** Two lines saved against an untested change under sign-in, token refresh and sync on both platforms. Nobody has run Supabase on a phone without it, and the import is harmless.
- **r2-infra-1** .gitignore un-ignores .env.example, which nothing ignores (−1)
  - Where: [.gitignore:36](.gitignore:36)
  - Do: Delete line 36, `!.env.example`. Keep `.env` and `.env*.local`. Trivial, so only worth doing alongside another .gitignore edit.
  - **Against (value):** Verified inert today, but it is a conventional guard that keeps the tracked example visible if `.env` is ever widened to `.env*`. I07 itself says tidy, do not agonise. One harmless line in a 43-line file; the proposal admits it is trivial. Not worth the churn.
- **r2-infra-2** predictiveBackGestureEnabled: false restates Expo's default (−1)
  - Where: [app.json:26](app.json:26)
  - Do: Delete line 26 and the comma that ends line 25. The generated manifest is unchanged on the installed SDK, so this needs no native build by itself. Do it with the other app.json cleanup (the hunter cites infra-26 from the earlier round) at the next planned build, not as its own change during the trip.
  - Watch (safety): Safe on the installed SDK 57 only. If the Expo SDK is upgraded, re-check the default first, because a changed default would alter Android back behaviour.
  - **Against (value):** Default confirmed in the installed SDK, but I04's legit clause covers stating a default on purpose. It explicitly pins Android back behaviour, which a later SDK could change. Deleting saves one line with no behaviour gain, on a live app's native config. No evidence of intent either way, so refute.

## Appendix C. Bugs, risks and other wins

Some entries describe the same problem from two hunters; section 3 groups the important ones.

### Confirmed

- **data-17** (bug) Bulgaria is seeded with the lev, but it adopted the euro on 1 January 2026
  - Where: [countries.ts:27](src/db/countries.ts:27)
  - Evidence: The seed maps BG to BGN, and picking Bulgaria pre-fills that on legs and expenses, so a price typed in euros converts at about half its value. One hunter reports confirming the date from an ECB press release and finding that open.er-api.com still quotes BGN, so no missing-rate warning would appear; I did not repeat those lookups. The other six relied on general knowledge. Migration 1 has already run on both phones, so editing the seed alone does not reach them. The currency can still be changed per expense.
  - Do: Change the seed to EUR for new installs and append migration 9: `UPDATE countries SET currency_code = 'EUR' WHERE country_code = 'BG'`. Do data-2 first, or raise DATABASE_VERSION, or phones will skip it. If countries are later read from the constant instead of the table, the seed edit alone is enough. Keep the BGN symbol in money.ts for old rows. Check for existing Bulgarian legs or expenses saved as BGN.
  - Watch (facts): Migration 9 changes only the countries table. Existing Bulgarian legs keep BGN and still pre-fill it until the country is re-picked.
  - Watch (safety): Existing Bulgarian legs keep currency_code BGN and still pre-fill it, as does copying the latest expense. Correct those legs in the trip editor, not by SQL in the migration, so they sync normally. Without data-2, DATABASE_VERSION must become 9.
  - Watch (value): The migration matters only if the trip includes Bulgaria; ask the user. The seed edit is right either way.
- **data-19** (bug) Expense search misses text containing accented capitals
  - Where: [repository.ts:354](src/db/repository.ts:354)
  - Evidence: The search term is lowered in JS (full Unicode) but the column with SQLite LOWER(), which handles ASCII only. Re-run on node:sqlite: 'Österreich' does not find 'Österreich ticket', and 'CAFÉ' or 'café' does not find 'CAFÉ Central'. The phones' SQLite build was not tested. Likely to come up on a European trip.
  - Do: Drop the SQL clause and filter the returned rows in JS with `e.description.toLowerCase().includes(q)`. This also stops % and _ in the search box acting as wildcards.
- **data-20** (test-gap) No test runs the SQLite migrations
  - Where: [migrations.ts:24](src/db/migrations.ts:24)
  - Evidence: migrateDbIfNeeded is not referenced by any of the five test files. A small node:sqlite shim ran all 8 steps in my scratch copy, so a test is practical. A broken step 9 would stop the app opening on both phones, and data-17 may need one.
  - Do: Add migrations.test.ts: v0 to latest; a v6 database with a shopback_type = 'card' row checked after step 7 (moved, with dirty and updated_at unchanged); and a second run that does nothing. The './countries' import needs its .ts extension for Node, as other tested files already do.
  - Watch (safety): MIGRATIONS is not exported, so reach the v6 state by making the shim fail at step 7, or by exporting the array. Do not change any applied step to suit the test.
  - Watch (value): Limit it to v0 to latest, previous version to latest, and a no-op second run. Skip the v6 to v7 case: that step has already run on both phones and must not change.
- **exporting-13** (bug) Exports leave out each expense's locked rate, although Settings says they include it
  - Where: [export.ts:74](src/lib/export.ts:74), [export.ts:126](src/lib/export.ts:126), [settings.tsx:378](app/%28tabs%29/settings.tsx:378)
  - Evidence: The Settings copy says 'Every expense on this trip, including the rate each one was locked at'. The ledger row at 126-144 has no rate_to_nzd. The workbook gives one rate per currency, taken from the latest expense, and the CSV gives none. The NZD column therefore cannot be reproduced from either file.
  - Do: Add a 'Rate to NZD' column after Currency, without the money format so the decimals show. This is one extra column entry and one row value once exporting-1 is done. Otherwise, correct the Settings copy.
  - Watch (safety): Do exporting-1 first, or also change Array(17) to 18 and both header lists. Inserting after Currency moves every later column, which could break anything pasted by position; correcting the Settings copy is the zero-risk option.
  - Watch (value): If the ledger should keep matching the hand workbook, correcting the Settings copy is the cheaper valid fix.
- **exporting-14** (bug) Exchange rates in the workbook show as 0.00 for low-value currencies
  - Where: [export.ts:84](src/lib/export.ts:84), [export.ts:201](src/lib/export.ts:201)
  - Evidence: The side panel's value column has format 'money', which is #,##0.00 (xlsx.ts:117), and the FX rates share that column with the totals. The hunter ran a HUF expense at 0.0047: the cell stored 0.0047 with the money style, which displays as 0.00. EUR 1.9663 would display as 1.97. Only the display is wrong; the stored value is right.
  - Do: Drop `format: 'money'` from the last column, since the totals are already rounded to two decimals. To keep thousands separators on the totals, add a rate style for the FX rows instead.
  - Watch (safety): Totals in that column will lose trailing zeros and thousands separators (1978.9 rather than 1,978.90). Use a separate rate style if that matters.
  - Watch (value): Prefer a separate rate style: dropping the format from the whole column would show totals such as 1234.5 without two decimals.
- **exporting-17** (test-gap) buildExport has no test, although it produces the money totals people keep
  - Where: [export.ts:32](src/lib/export.ts:32)
  - Evidence: A search finds buildExport used only in app/(tabs)/settings.tsx, and no test file imports export.ts. It mixes two database reads with about 170 lines of pure layout and totals. The hunter could run it in scratch only with a resolver hook and a stubbed repository, because its extensionless imports stop Node's test runner loading it.
  - Do: Split out a pure layoutExport(expenses, budgets, trip) that buildExport calls. Add one test with a pretrip row, a fee, a legacy card claim and both cashback schemes, checking the day, category and grand totals. This would also protect exporting-1 and exporting-13.
  - Watch (safety): Put layoutExport in its own file that does not import the repository, with explicit .ts extensions on its value imports (including ../db/types.ts for CATEGORIES). Compare a CSV and xlsx before and after the move.
  - Watch (value): Put layoutExport in its own file using .ts import extensions, as cashback.ts does for money.ts; tsconfig already allows this, so no resolver hook is needed.
- **cross-49** (data-risk) A background sync resets the open expense form and can save the wrong currency
  - Where: [[id].tsx:127](app/expense/%5Bid%5D.tsx:127), [[id].tsx:200](app/expense/%5Bid%5D.tsx:200), [useApp.tsx:39](src/hooks/useApp.tsx:39), [useSync.tsx:89](src/hooks/useSync.tsx:89)
  - Evidence: The load effect depends on the activeTrip object, and every refresh() stores a new one. syncNow calls refresh() whenever pulled > 0, and a pass also pulls back this phone's own pushes. Editing: every field reverts to the stored row. Adding: country, currency, leg and payer reset while the typed amount stays. One hunter ran the real screen and useApp with stubbed UI: Switzerland/CHF 50 was saved as EUR 50 in France. The others found it by reading. Not tried on a phone. Reported by the most hunters of any win.
  - Do: Ship this first. Depend on activeTrip?.id instead of activeTrip in the load effect and applyLegForDate; both use only the id. userId in the deps can also re-run the effect when a token refreshes (see cross-57). Test by editing an expense while the other phone syncs a change.
  - Watch (safety): Known trade-off: an edit form left open no longer picks up the partner's newer version, so saving wins over it.
- **cross-50** (data-risk) Saving the trip editor re-sends all six category budgets and can overwrite the partner's change
  - Where: [edit.tsx:118](app/trip/edit.tsx:118), [repository.ts:243](src/db/repository.ts:243)
  - Evidence: handleSave calls setCategoryBudget for every category, and the UPDATE always sets updated_at and dirty = 1. Push runs before pull and dirty rows are never overwritten, so renaming a trip on a phone that has not pulled yet replaces a budget the partner changed. Two hunters confirmed on SQLite copies that a guarded write leaves an unchanged row clean. One notes updateTrip has the same problem for the trip row.
  - Do: Have setCategoryBudget return early when budget_nzd is equal and the row is not deleted. Optionally skip updateTrip when its fields are unchanged.
  - Watch (safety): Write only categories the user changed from the loaded value, and do not insert a 0 row when none exists locally.
- **cross-51** (bug) A new expense can default to New Zealand after a pretrip booking, or to the last country after a border crossing
  - Where: [repository.ts:412](src/db/repository.ts:412), [[id].tsx:165](app/expense/%5Bid%5D.tsx:165)
  - Evidence: getLatestExpense does not exclude pretrip rows, which are saved with country NZ and no leg. When any row comes back, lastAppliedDate is set to today, so today's leg is never consulted. On a copy with one pretrip flight and a France leg it returned NZ/NZD. All four agree on skipping pretrip rows. Two also want today's leg to win after a border crossing, with different rules, while keeping the sticky country added in 18d84ff for repeat entries.
  - Do: Exclude pretrip rows from getLatestExpense. Then choose the border rule: copy the latest expense only if it is dated today, or use today's leg when the latest expense predates that leg. This decides cross-15 and cross-35.
  - Watch (safety): Filter on is_pretrip = 0 in getLatestExpense only, not in listRecentExpenses.
  - Watch (value): Do the pretrip exclusion now. Leave the border-crossing rule as a separate question for the owner.
- **cross-52** (data-risk) Joining a trip while a sync is running can lose the trip row
  - Where: [JoinTripForm.tsx:70](src/components/JoinTripForm.tsx:70), [useSync.tsx:65](src/hooks/useSync.tsx:65), [sync.ts:463](src/lib/sync.ts:463), [sync.ts:566](src/lib/sync.ts:566)
  - Evidence: syncNow returns at once when a pass is in flight, and JoinTripForm ignores the result. The first pass after sign-in is itself a full pull, so line 489 clears the flag the join just set and moves the watermark past the trip. Two hunters reproduced it with the real sync.ts and a fake server: after three more syncs the phone still had 0 trips. The comment at 566-569 says the flag survives this. Joining again, or signing out and in, recovers.
  - Do: Store a unique token in full_pull_pending, treat any non-empty value as pending, and clear it only if unchanged since the pass began. Have a manual syncNow wait for the running pass and then run again. Show an error in the form when the pull failed, and add a test for the overlap.
  - Watch (safety): Clear with one SQL statement guarded on the token value. resetWatermarkOnAccountChange must write a token too. A pull failure must not hide that the server join succeeded.
- **cross-53** (data-risk) Overlapping transactions on the shared connection can discard a just-saved expense
  - Where: [repository.ts:801](src/db/repository.ts:801), [repository.ts:141](src/db/repository.ts:141), [sync.ts:235](src/lib/sync.ts:235), [sync.ts:265](src/lib/sync.ts:265)
  - Evidence: withTransactionAsync runs plain BEGIN/COMMIT on one connection, and the rate refresh and the sync both start on launch. Both hunters forced the overlap in simulation with Expo's transaction code: the second BEGIN failed, its ROLLBACK undid the first transaction, and an expense whose createExpense had resolved was gone. Not reproduced on a phone; the window is short.
  - Do: First make saveFxRates one multi-row INSERT ... ON CONFLICT, which needs no transaction and removes the longest window. Then queue the remaining transactions behind one small lock. Do not just switch to withExclusiveTransactionAsync: its docs say other writes then fail with 'database is locked'.
  - Watch (safety): Ship only the saveFxRates change now. Any lock must release in finally. Plain writes such as createExpense can still land inside a sync transaction and be rolled back, so they need the queue too.
  - Watch (value): Do the single-statement saveFxRates first. Add the lock as a separate, tested step.
- **cross-55** (data-risk) One row refused by row-level security blocks its whole table's push
  - Where: [sync.ts:135](src/lib/sync.ts:135), [schema.sql:466](supabase/schema.sql:466)
  - Evidence: The row-by-row fallback runs only for 23xxx codes, and the comment says an RLS refusal would fail identically per row. The policies are evaluated per row through is_trip_member(trip_id), so one refused trip's rows can take other trips' rows down with them on every pass. By reading; it needs a rejected trip or a lost membership.
  - Do: Use the row-by-row fallback for code 42501 too, correct the comment, and add a test.
- **cross-56** (bug) Sign-out ignores Supabase's error, so the phone can be wiped but stay signed in
  - Where: [useAuth.tsx:68](src/hooks/useAuth.tsx:68), [settings.tsx:122](app/%28tabs%29/settings.tsx:122)
  - Evidence: auth.signOut returns { error } and the result is dropped. The installed _signOut returns a session error without removing the session, which happens offline with an expired token; one hunter ran this case. DISAGREEMENT: one would keep the order and throw on error; the other would sign out first and wipe only on success, which contradicts the docblock's stated reason for wiping first. Consolidator note: with an unexpired token, _signOut removes the session and still returns the network error, so throwing on every error would report a failure that did not happen.
  - Do: Read the result and report a failure when the session is still present afterwards. Settings already shows 'Could not sign out' for a throw. Decide the wipe order separately.
  - Watch (safety): Treat it as failed when signOut returns an error and no SIGNED_OUT event fired, or when getSession() also returns an error. Do not test for a non-null session.
- **cross-57** (bug) Offline with an expired token, a signed-in user looks signed out
  - Where: [useAuth.tsx:43](src/hooks/useAuth.tsx:43), [useAuth.tsx:87](src/hooks/useAuth.tsx:87), [[id].tsx:166](app/expense/%5Bid%5D.tsx:166), [[id].tsx:193](app/expense/%5Bid%5D.tsx:193)
  - Evidence: getSession gives null when the refresh fails, though the session stays in storage. New expenses are then saved with paid_by null and the banner says 'Sign in to sync'. When the token later refreshes, userId changes and the expense form reloads over unsaved edits. One hunter ran the installed auth-js with failing fetch; the other traced the source.
  - Do: Fall back to the stored last_user_id for userId until a real SIGNED_OUT event, show an offline state instead of the sign-in prompt, and take userId out of the form's loading effect.
  - Watch (safety): Use the fallback only when getSession() returns an error (AuthRetryableFetchError). A null session with no error means signed out, so keep the sign-in prompt. Keep sync gated on a real session.
- **cross-58** (bug) Bulgaria still defaults to BGN although it uses the euro since 1 January 2026
  - Where: [countries.ts:27](src/db/countries.ts:27), [migrations.ts:120](src/db/migrations.ts:120), [edit.tsx:365](app/trip/edit.tsx:365), [[id].tsx:558](app/expense/%5Bid%5D.tsx:558)
  - Evidence: Picking Bulgaria sets the currency to BGN on a leg or an expense, so a euro price converts at about half its value. All four hunters rely on general knowledge for the euro date; nobody looked it up. Editing the seed alone does not reach phones that already ran migration 1, unless cross-1 is done, which makes the app read the constant.
  - Do: Change the seed to EUR. Without cross-1, also add migration 9: UPDATE countries SET currency_code = 'EUR' WHERE country_code = 'BG', and bump DATABASE_VERSION. Re-pick the country on any existing Bulgaria leg. Keep the BGN symbol for old rows.
  - Watch (safety): With cross-1 done, skip migration 9; the app no longer reads the table.
- **cross-60** (data-risk) Switching a trip to 'One country' and saving deletes the rest of the itinerary without warning
  - Where: [edit.tsx:113](app/trip/edit.tsx:113), [repository.ts:114](src/db/repository.ts:114)
  - Evidence: syncSingleCountryLeg rewrites the first leg to the full trip dates and soft-deletes every other leg, which then syncs to the other phone. There is no confirmation and no undo. The user must also pick a country first.
  - Do: When tripType is 'single' and legs.length > 1, show a destructive confirmation naming how many legs will be removed.
  - Watch (safety): Ask before any write, so Cancel leaves the trip row and budgets unsaved too.
- **cross-61** (bug) A leg can be saved with its end before its start and then never matches an expense
  - Where: [edit.tsx:374](app/trip/edit.tsx:374), [repository.ts:177](src/db/repository.ts:177)
  - Evidence: The From and To pickers save on every change with no bounds, and findLegForDate needs start_date <= date and end_date >= date. DateField already supports minimumDate and maximumDate.
  - Do: Pass minimumDate={leg.start_date} to the To picker. When From moves past the end date, include end_date in the same patch.
  - Watch (safety): For a leg already saved backwards, clamp the To picker's starting value to the minimum so Done cannot save the old bad date.
- **cross-62** (bug) Settings keeps a stale display name and can write it back
  - Where: [settings.tsx:50](app/%28tabs%29/settings.tsx:50), [settings.tsx:249](app/%28tabs%29/settings.tsx:249), [JoinTripForm.tsx:49](src/components/JoinTripForm.tsx:49), [sync.ts:533](src/lib/sync.ts:533)
  - Evidence: displayName is seeded once and the tab stays mounted. JoinTripForm can change the stored name and sign-out deletes it, but the field keeps the old text and saves it on the next blur. Found by reading, not reproduced.
  - Do: Move the name field into a small component keyed by settings.displayName, so it reseeds when the stored value changes.
- **cross-63** (bug) Changing 'Your name' does not update trips you are already in
  - Where: [settings.tsx:249](app/%28tabs%29/settings.tsx:249), [sync.ts:382](src/lib/sync.ts:382)
  - Evidence: The field only writes the setting. upsertMember's only caller is ensureSelfMembership, which skips trips that already have a member. The server name changes only on a join or when the trip row itself is pushed, so both phones keep the old name or 'Traveller'.
  - Do: On blur, when the name changed and a session exists, call upsertMember for the user's own row in each trip they belong to, then refresh.
  - Watch (safety): Skip blank names, and update only existing, non-deleted membership rows for this user. upsertMember would otherwise insert or revive a membership.
- **cross-64** (bug) Daily average on Home includes pretrip flights and hotels
  - Where: [index.tsx:271](app/%28tabs%29/index.tsx:271), [repository.ts:662](src/db/repository.ts:662)
  - Evidence: The tile is spent / elapsed. totalSpentNzd has no pretrip filter, while the Today tile beside it uses spentOnDay, which excludes pretrip. Early in a trip the average is far above real daily spending.
  - Do: Subtract pretripSpentNzd before dividing. Confirm with the owner that the tile should mean on-trip spending.
- **cross-65** (bug) Exports can break on control characters or garble accents
  - Where: [xlsx.ts:30](src/lib/xlsx.ts:30), [export.ts:175](src/lib/export.ts:175)
  - Evidence: Two separate findings. escapeXml leaves characters XML forbids: a pasted U+000B made the .NET XML parser reject the sheet. The CSV has no byte-order mark, so Excel commonly reads it in the local code page and garbles 'Café'. Neither file was opened in Excel.
  - Do: Strip [\u0000-\u0008\u000B\u000C\u000E-\u001F] in escapeXml, with one test. Prefix the CSV with '\uFEFF' and check one export in Excel.
  - Watch (safety): Any script that reads the CSV must accept a BOM on the first header.
  - Watch (value): Lead with the CSV byte-order mark. The control-character case is much rarer.
- **cross-68** (ux) Buttons, chips and the + button lack screen-reader roles and states, and one label hides figures
  - Where: [index.tsx:237](app/%28tabs%29/index.tsx:237), [TripSwitcherHeader.tsx:30](src/components/TripSwitcherHeader.tsx:30), [ui.tsx:128](src/components/ui.tsx:128), [ui.tsx:181](src/components/ui.tsx:181), [expenses.tsx:220](app/%28tabs%29/expenses.tsx:220), [[id].tsx:655](app/expense/%5Bid%5D.tsx:655)
  - Evidence: The + button's only content is '+'. ChipRow and the payer chips show selection by colour alone. Button loses its text while loading. On Home, accessibilityLabel='Open Cashback' replaces the breakdown figures inside the Pressable (reported as slop U23). The trip switcher label adds 'Tap to switch.', which the button role already implies.
  - Do: Label the + button 'Add expense'. Add role and selected state to chips, and role, busy state and accessibilityLabel={title} to Button. On Home use accessibilityHint='Opens Cashback'. Shorten the switcher label to `Switch trip, ${activeTrip.name}`.
  - Watch (safety): Give the Settings appearance segments and TypeOption cards the same role and selected state.
- **cross-69** (ux) Small display gaps: empty states before loading, dates without a year, and an over-budget bar that looks normal
  - Where: [cashback.tsx:115](app/%28tabs%29/cashback.tsx:115), [charts.tsx:138](app/%28tabs%29/charts.tsx:138), [DateField.tsx:41](src/components/DateField.tsx:41), [dates.ts:54](src/lib/dates.ts:54), [theme.ts:52](src/theme/theme.ts:52), [theme.ts:71](src/theme/theme.ts:71), and 1 more
  - Evidence: Three findings from three hunters. Cashback and Charts say 'No cashback yet' and 'Nothing to chart yet' before the first load finishes. formatLongDate prints no year, so a trip start in the wrong year looks right. In dark mode danger is #F2545B, exactly the Souvenir colour, so its over-budget bar does not change.
  - Do: Render a blank screen until the first load. Show the year in DateField when it differs from the current year. On Home, also mark an over-budget category in its amount text.
  - Watch (safety): Set the loaded flag in a finally block. Add the year inside DateField only, not in the shared formatLongDate.
  - Watch (value): Do the DateField year first.
- **cross-71** (test-gap) Sync, repository, migrations and export have no tests, though they run on node:sqlite
  - Where: [sync.ts:97](src/lib/sync.ts:97), [sync.ts:257](src/lib/sync.ts:257), [migrations.ts:1](src/db/migrations.ts:1), [migrations.ts:244](src/db/migrations.ts:244), [cashback.test.ts:355](src/lib/cashback.test.ts:355)
  - Evidence: No test imports sync.ts, repository.ts, migrations.ts or export.ts. Two hunters ran the real code in scratch with a small SQLite adapter, one including a fake Supabase. Removing the updated_at guard in stampPushedRow or the dirty = 0 guard in applyRemoteRows broke that prototype, while every current test stays green. The cashback parity test uses a hand-typed table.
  - Do: Add one shared helper (SQLite adapter plus fake client) and about six tests: an edit during a push survives, a pull never overwrites a dirty row, duplicate natural keys converge, one 23xxx row does not block the batch, migrations reach version 8 from an older version with a legacy card row, and a failed server clock leaves the watermark alone.
  - Watch (safety): Resolve extensionless imports and expo-crypto in a test loader rather than editing sync.ts, repository.ts or migrations.ts for the tests.
- **cross-72** (test-gap) Existing date, cashback-parity and isNewerThan tests miss the bugs they are named for
  - Where: [logic.test.ts:53](src/lib/logic.test.ts:53), [cashback.test.ts:341](src/lib/cashback.test.ts:341), [cashback.test.ts:443](src/lib/cashback.test.ts:443), [sync.test.ts:63](src/lib/sync.test.ts:63)
  - Evidence: Found by mutation. new Date(string) in parseLocalDate passes under UTC and Auckland, and floor in daysBetween passes in every zone tried. Dropping deleted_at IS NULL from the card half of the claims SQL, the outer parentheses of HAS_ANY_CLAIM_SQL, or COALESCE around the NZD amounts also stays green. All four isNewerThan assertions hold for plain string comparison (re-checked here), so the comment on line 66 is false. The current code is correct in every case.
  - Do: Set process.env.TZ in date tests (Europe/Rome, Pacific/Auckland, America/New_York) and cross a clock change. Give the 'deleted' shape a card claim, add two shapes with no NZD amount, and query the any-claim SQL after a trip_id condition. Add an isNewerThan pair with a non-UTC offset.
- **sync-21** (data-risk) Offset paging can permanently skip a row that another edit shifts mid-pull
  - Where: [sync.ts:328](src/lib/sync.ts:328)
  - Evidence: Pages use .range(from, ...) ordered by updated_at. If a row on an already-fetched page is edited before the next request, it moves to the end and every later row shifts back one, so one row is never fetched. The watermark then moves past it. Four hunters found this. Three simulated it with 500-row pages and missed row 500; one of those ran the real sync.ts and reports the row stayed missing after three more syncs. It needs more than one page in a table, so mainly a join or fresh sign-in late in the trip.
  - Do: Page by key: continue from the last raw server (updated_at, id) instead of an offset, for example `.or('updated_at.gt.X,and(updated_at.eq.X,id.gt.Y)')`. Use the unrounded server timestamp, not the canonicalInstant one. The idx_*_updated_id indexes (schema.sql:145-151) already fit. Effort M.
  - Watch (safety): Take the cursor from the raw response's last row, keep the `since` filter, stop only on an empty page, and double-quote the timestamp inside .or(). Test against a real PostgREST with several pages before shipping; do not ship untested.
  - Watch (value): A smaller fix may do: order by `id` alone, not (updated_at, id). Edits then cannot shift rows, rows only ever enter the `since` filter, and late arrivals are stamped after startedAt so the next pass gets them. Effort S. Rewrite the 335-337 comment.
- **sync-22** (ux) The banner says 'Synced' after a failed pull
  - Where: [SyncBanner.tsx:9](src/components/SyncBanner.tsx:9), [SyncBanner.tsx:42](src/components/SyncBanner.tsx:42), [SyncBanner.tsx:73](src/components/SyncBanner.tsx:73)
  - Evidence: Both the 'Sync failed' label and the error text require pending > 0. If a pull fails with nothing waiting to push, the banner reads 'Synced 3d ago' with an amber dot and a Sync action, and Home gives no reason. That is the state in which the partner's expenses stop arriving. Settings does show the error. Before the first pull it reads 'Synced never'. Found by reading, not on a device.
  - Do: Show 'Sync failed' whenever lastError is set, adding the waiting count only above zero, and show the error text with it. Put the offline wording first when being offline is the cause. Show 'Not synced yet' when lastPulledAt is null. Effort S.
- **sync-24** (data-risk) Joining a trip during a full sync can lose the request for its older rows
  - Where: [sync.ts:463](src/lib/sync.ts:463), [sync.ts:566](src/lib/sync.ts:566), [useSync.tsx:66](src/hooks/useSync.tsx:66)
  - Evidence: If a pass that began as a full pull is running when a trip is joined, line 489 clears FULL_PULL_KEY at the end and loses the new request. JoinTripForm's syncNow('manual') returns at once because a sync is in flight, so nothing retries. The comment at 566-569 says the flag survives an in-flight pass, which is true only of an incremental one. One hunter reported it in full; two others noted the same gap in passing. Found by reading; not reproduced.
  - Do: Store a token in the flag and clear it only if it is unchanged, and queue one more run when syncNow is called during a sync. sync-12 removes the most likely trigger, the first pass after sign-in. Effort S.
  - Watch (safety): Treat any non-empty flag as pending, so a stored '1' still counts. A rollback to the old bundle would ignore a token, so consider a separate key. The queued run must keep its original trigger so automatic runs respect wifi-only, and must run at most once.
  - Watch (value): Deleting line 418 (sync-12) covers the likeliest case. Add the queued re-run with sync-25. The token is only needed for a join during another join's full pull.
- **sync-25** (data-risk) Two sync passes can start together and roll back each other's writes
  - Where: [useSync.tsx:42](src/hooks/useSync.tsx:42), [sync.ts:235](src/lib/sync.ts:235), [sync.ts:265](src/lib/sync.ts:265)
  - Evidence: Line 66 checks inFlight, line 73 awaits NetInfo.fetch(), and only line 80 sets it, so two automatic triggers close together both pass. The installed expo-sqlite runs BEGIN, COMMIT and ROLLBACK on the shared connection, with BEGIN inside the try. The second BEGIN therefore fails and its ROLLBACK undoes the first pass's open transaction. In hunters' simulations, both passes ran at once and an unrelated insert made in that window was lost after reporting success. Not reproduced on a phone; most likely at cold start or reconnect.
  - Do: Set `inFlight.current = true` straight after the check and move the NetInfo gate inside the try/finally, so every early return clears it. Keep setSyncing(true) after the gate. A manual sync tapped while an automatic one is at the gate would then be dropped, so pair it with the queued re-run in sync-24. Ship before the cosmetic items. Effort S.
  - Watch (safety): Safer version: leave the first check, and re-check `inFlight.current` straight after the NetInfo gate, immediately before setting it true. No await sits between, so it closes the race, never drops a manual sync, and a hung NetInfo.fetch cannot block all syncing.
- **sync-29** (data-risk) Sign-out ignores the returned error, and an in-flight page can land after the wipe
  - Where: [useAuth.tsx:79](src/hooks/useAuth.tsx:79), [sync.ts:347](src/lib/sync.ts:347)
  - Evidence: auth.signOut returns { error } instead of throwing. In the installed source, an expired token that cannot refresh offline returns that error without removing the session, so the phone is wiped, still signed in, and shows no alert. A page whose session check passed before the wipe can also be written back after it. That window is narrower than the hunter described: the client is built with processLock, so getSession queues behind a running signOut. Found by reading; not reproduced.
  - Do: Check the returned error and throw, so the 'Could not sign out' alert appears, but only if a session still exists. With a valid token offline, auth-js removes the session and returns an error anyway. Run clearAccountData again after a successful signOut to close the write-back window. Effort S.
  - Watch (safety): A plain getSession() check fails here: with an expired token offline it returns session null plus an error, though storage still holds the session. Throw when signOut errored and getSession returns a session or an error. Run the second wipe only when both are null.
  - Watch (value): Do only the error check, throwing when a session still exists afterwards. Drop the second clearAccountData: the write-back window is very narrow and unproven.
- **lib-17** (test-gap) Money parsing, formatting and pace have untested branches
  - Where: [money.ts:30](src/lib/money.ts:30), [money.ts:92](src/lib/money.ts:92), [pace.ts:14](src/lib/pace.ts:14)
  - Evidence: The hunter reported surviving mutants: formatMoney losing its minus sign, the `commas > 1` and `dots > 1` rules, not stripping '-' before the leading-zero check, and budgetPaceNzd without its past-the-end clamp. No existing test covers a negative formatMoney or a day past the end. One suggested assertion does not work: with `commas > 1` removed, '1,234,567' still parses to 1234567 because the three-digit rule catches it. '1,234,56' and '1.234.56' do catch those mutants (123456 becomes null), and '-0.005' catches the minus one (it becomes -5).
  - Do: Add single assertions to existing tests: formatMoney(-5, 'EUR') starts with '-'; parseAmount('1,234,56') and parseAmount('1.234.56') are 123456; parseAmount('-0.005') is -0.005; budgetPaceNzd(3000, '2027-01-01', '2027-01-30', 40) is 3000. Add these before doing lib-9.
- **expense-13** (data-risk) Double tap on Add expense can save it twice, and a failed save says nothing
  - Where: [[id].tsx:410](app/expense/%5Bid%5D.tsx:410), [[id].tsx:670](app/expense/%5Bid%5D.tsx:670)
  - Evidence: handleSave awaits createExpense and then goes back, with no in-progress guard. The button gets no `loading` or `disabled` prop, although Button supports both and trip/edit.tsx passes `loading={saving}`. createExpense makes a new id on every call, so a second tap before the screen closes inserts a second row, which syncs to both phones. There is no catch either, so a failed write shows no message. One hunter called the real handler twice in a harness and got two identical rows and two router.back() calls. Nobody reproduced it on a phone. The window is normally short.
  - Do: Add a saving ref and state, set after validation passes. Return early if already saving, pass `loading={saving}` to the button, and on failure show an Alert and reset it.
  - Watch (facts): The fix adds lines.
  - Watch (safety): Wrap only the create/update await in the try. Reset the ref on failure only, never after success, so a tap during the closing animation cannot save again.
  - Watch (value): The fix adds a handful of lines; it is not a line-neutral change.
- **expense-14** (bug) Every new expense opens with a false 'No rate for EUR' warning
  - Where: [[id].tsx:462](app/expense/%5Bid%5D.tsx:462), [[id].tsx:283](app/expense/%5Bid%5D.tsx:283)
  - Evidence: nzdPreview is null both when the amount is blank and when no rate exists, and the JSX treats both as a missing rate. parseAmount('') returns null (money.ts:98-100), so a blank amount shows the warning-coloured 'No rate for <currency>' text even with a fresh cached rate. Confirmed by reading.
  - Do: Show the warning only when `effectiveRate === null`. Show the NZD figure when it is non-null, and nothing otherwise.
  - Watch (facts): The text names whichever currency was prefilled from the last expense or leg, not always EUR.
- **expense-15** (bug) Opening an expense the partner deleted gives a blank edit form whose save is lost
  - Where: [[id].tsx:135](app/expense/%5Bid%5D.tsx:135), [[id].tsx:411](app/expense/%5Bid%5D.tsx:411)
  - Evidence: getExpense filters out deleted rows, and the loader simply returns when it finds none, so the form stays in edit mode with default values. If the user fills it in and saves, updateExpense updates by id without touching deleted_at. The row stays deleted and the screen goes back as if the save worked. Found by reading, not reproduced; it needs the row to be deleted between listing it and opening it.
  - Do: If the row is missing, show 'This expense was deleted' and go back.
  - Watch (facts): The save is also lost when the partner's delete syncs in while the form is already open. That window is longer than the one described, and there the form keeps its values instead of being blank.
  - Watch (safety): Set a ref in handleDelete before deleting, and skip the missing-row alert and back when it is set. Otherwise go back once, from the alert's OK button.
  - Watch (value): Describe the realistic case as a partner delete arriving while the form is open. Related: the same re-run also resets typed edits (or a new form's country and currency) whenever a sync pulls rows; worth its own check.
- **screens-34** (bug) Typing 1.125 as the card cashback rate silently saves 100%
  - Where: [settings.tsx:140](app/%28tabs%29/settings.tsx:140)
  - Evidence: parseAmount (src/lib/money.ts) reads exactly three decimals after a non-zero head as thousands, so '1.125' becomes 1125 and clamps to 100 for cashback or 15 for the fee. Blank or invalid text saves 0. The rate prefills card expenses, whose cashback starts confirmed, so at 100% they would net to zero. Confirmed by reading; the hunter also ran it with '1.875'.
  - Do: Parse percentages with a plain decimal parser (comma to dot, then Number). On blank or out-of-range input, restore the previous setting. One shared helper can replace both save functions.
  - Watch (facts): Not fully silent: the field text changes to 100 (or 15) on blur, but there is no warning.
  - Watch (safety): Check for blank before calling Number, keep an explicit 0 valid, tolerate a trailing %, leave parseAmount itself alone, and use the same percent parser for the percentage fields in app/expense/[id].tsx.
  - Watch (value): Not fully silent: the field shows 100 after blur. Keep blank meaning 0, a fair way to turn the rate off. The expense form parses its percentages with parseAmount too. The fix adds a few lines.
- **screens-35** (bug) 'Your name' in Settings goes stale and can overwrite the real name
  - Where: [settings.tsx:50](app/%28tabs%29/settings.tsx:50), [settings.tsx:249](app/%28tabs%29/settings.tsx:249)
  - Evidence: displayName is seeded once and the tab stays mounted. JoinTripForm.tsx:51 can change the setting and clearAccountData (sync.ts) deletes it on sign-out, but this field keeps the old text, and blurring it writes that back, possibly under another account. Found by reading, not reproduced on a device.
  - Do: Hold only a draft: useState<string | null>(null), show `nameDraft ?? settings.displayName`, and on blur save a non-null draft and reset it to null.
  - Watch (safety): Save the draft before resetting it to null, and also clear the draft when signing out, so an unsaved name cannot carry over to the next account.
- **screens-36** (ux) Sharing text sends a signed-in partner to a 'Join a trip' button that Settings then hides
  - Where: [settings.tsx:185](app/%28tabs%29/settings.tsx:185), [settings.tsx:304](app/%28tabs%29/settings.tsx:304), [share.tsx:40](app/trip/share.tsx:40)
  - Evidence: The Settings join button renders only while signed out. After sign-in the route is Home 'Create or join a trip', or New trip then 'Join with code'. RELEASING.md:172 also says Settings → Join a trip. The proposed fix conflicts with deleting the Trips card (screens-25), and the Settings caption would go under screens-26, leaving only the Share screen wording to correct.
  - Do: Either show the 'Join a trip with a code' button whether or not the user is signed in, or change the wording to the route that exists: New trip, then Join with code.
  - Watch (safety): Prefer the wording fix if screens-25 or screens-26 is applied, and update RELEASING.md line 172 to match.
  - Watch (value): Do the wording only: point to New trip, then Join with code, on the Share screen and in RELEASING.md:172. Do not add a button.
- **screens-37** (ux) Cashback says 'No cashback yet' while it is still loading
  - Where: [cashback.tsx:115](app/%28tabs%29/cashback.tsx:115)
  - Evidence: `!summary` is true until the first queries finish and shares a branch with the genuinely empty case, so the empty text can flash on first open even when claims exist.
  - Do: Return a blank `<View style={styles.screen} />` when summary is null and keep the empty state for zero claims. Do it together with screens-4, which edits the same guard.
  - Watch (value): Only worth doing together with screens-4, since both edit the same guard.
- **screens-38** (ux) Cashback tiles say '1 claims'
  - Where: [cashback.tsx:136](app/%28tabs%29/cashback.tsx:136), [cashback.tsx:143](app/%28tabs%29/cashback.tsx:143)
  - Evidence: Both tiles render `{count} claims` with no singular form, while the sign-out dialog in Settings handles one versus many.
  - Do: Use `{n} {n === 1 ? 'claim' : 'claims'}` in both places.
  - Watch (facts): Written inline, each line passes 100 columns and wraps to three, so expect about 4 added lines rather than 0.
- **home-8** (bug) Conversion fee percentage on Charts is understated, which also makes its comment false
  - Where: [charts.tsx:156](app/%28tabs%29/charts.tsx:156), [charts.tsx:294](app/%28tabs%29/charts.tsx:294)
  - Evidence: with_fee_nzd is SUM(amount_nzd) (repository.ts:702), and amount_nzd already includes the fee because convertToNzd multiplies by 1 + fee. A uniform 1.9% fee therefore shows 1.86%, 2.5% shows 2.44% and 3% shows 2.91%. The comment on 156-157 and commit 1328bac both say the figure equals the per-expense rate when every purchase used the same one. Display only; stored amounts are unaffected. Both hunters reported this twice, as a false comment and as a bug. It is one fix, so it is one item.
  - Do: Use `(fees.fees_nzd / (fees.with_fee_nzd - fees.fees_nzd)) * 100`. The comment is then true and can stay.
  - Watch (safety): Change the guard to `fees.with_fee_nzd > fees.fees_nzd`, so a cent-sized expense whose rounded fee equals its total cannot divide by zero and show Infinity%. The label's '% of the spend' then means spend before the fee.
  - Watch (value): The subtitle says '% of the spend that carried one', which describes the gross ratio. Reword it slightly, for example 'on top of the spend that carried one', so label and formula agree.
- **home-21** (ux) 'Daily average' on Home includes pre-trip flights and hotels, unlike 'Today' beside it
  - Where: [index.tsx:271](app/%28tabs%29/index.tsx:271)
  - Evidence: The tile is spent / elapsed, and totalSpentNzd counts pretrip rows. spentOnDay (the Today tile) excludes them, and Charts' daily bars say they do too. With NZ$5,000 of flights, day 5 shows at least NZ$1,000 a day. All four hunters note it may be intended, so it is the owner's call.
  - Do: Decide which meaning is wanted. For day-to-day spending, also load pretripSpentNzd (already used by Charts) and divide (spent - pretrip) by elapsed. Otherwise relabel the tile. Leave the budget pace line alone, since it counts pre-trip spend on purpose.
  - Watch (safety): Do not apply it without the owner choosing the meaning. If excluding pre-trip spend, load pretripSpentNzd in the same Promise.all and keep the elapsed > 0 guard. Relabelling is the lower-risk option.
  - Watch (value): Prefer excluding pretrip, which matches Today and the Charts daily bars. Confirm the meaning with the owner first.
- **home-23** (bug) The 'Today' tile can show yesterday's spend after the phone wakes
  - Where: [index.tsx:54](app/%28tabs%29/index.tsx:54), [charts.tsx:64](app/%28tabs%29/charts.tsx:64)
  - Evidence: load() reads today's date when it runs, and it runs only on tab focus, a dependency change or a revision bump. The foreground handler in useSync calls refresh() only when rows were pulled (useSync.tsx:91), and the one in useRates never bumps the revision. If the app stays in memory overnight on Home, Today and 'Currently in' keep the old day until something else triggers a load. The Charts end date is memoised on activeTrip and byDay, so it goes stale the same way. Found by reading, not reproduced on a phone.
  - Do: In AppProvider, listen for AppState 'active' and call refresh() when todayLocal() differs from the last seen day. One listener covers every screen. If home-3 is applied, Charts recomputes its end date on any render but still needs this to trigger one.
  - Watch (safety): Do not call refresh(). Keep a `today` string in AppProvider, update it on AppState 'active', expose it in context, and use it only in the Home and Charts load dependencies. That leaves revision and activeTrip alone. The existing refresh() after a sync pull already carries the same form-reset hazard.
  - Watch (value): This adds roughly 8 to 10 lines. Reproduce it on a phone first (background overnight or change the device date).
- **ui-3** (bug) Joining a trip ignores a failed or skipped sync and lands on Home with no message
  - Where: [JoinTripForm.tsx:74](src/components/JoinTripForm.tsx:74)
  - Evidence: syncNow returns { ok, error } and returns ok:false at once if a pass is in flight (useSync.tsx:66). join() ignores that, so setActiveTrip finds no local row and Home shows another trip or none. A later sync repairs it. The collision can come from the form itself: saving a new display name (line 51) changes syncNow's identity, which re-runs the startup sync effect (useSync.tsx:116-118). The hunters' fixes differ: one checks result.ok, the other checks that the trip exists locally. The second is safer, because a pass can pull the trip and still return ok:false for a push failure (useSync.tsx:89-91).
  - Do: After the sync, check that the joined trip exists locally. If not, stay on the form and show a message such as 'Joined. The trip has not downloaded yet; it will appear after the next sync.' The full-pull flag already makes the next pass complete. This adds a few lines.
  - Watch (safety): Still call setActiveTrip(data) and refresh() when the trip is missing, so the stored id takes effect once it arrives. Do not promise the next pass is complete: a full pull already in flight (typical right after first sign-in) clears the flag and advances the watermark. Let the user press Join again; the RPC is idempotent and sets the flag again. Ideally wait for the in-flight pass, then set the flag and sync.
  - Watch (value): The full-pull flag is not a sure safety net. A pass that began with fullPull true clears the flag when it ends (sync.ts:489), including a request join() made meanwhile. Waiting for the in-flight pass and then syncing again is safer than only showing a message.
- **ui-21** (ux) textFaint is too low-contrast for the text it is used on
  - Where: [theme.ts:64](src/theme/theme.ts:64), [theme.ts:89](src/theme/theme.ts:89)
  - Evidence: Recomputed ratios on background, surface and raised surface: light 2.79, 3.02 and 2.69; dark 3.58, 3.26 and 2.95. All are below the 4.5:1 guideline. It is used for hints, dates, list metadata, placeholders and inactive tab labels, mostly at 11 to 16px. Both hunters reported the same problem.
  - Do: Darken the light value and lighten the dark one until both reach 4.5:1 on surface, or use textMuted for text people need to read and keep textFaint for placeholders. Effort S; a visible change.
  - Watch (safety): Ship it with ui-22, or recheck the Cancelled chip in cashback.tsx:207. Measure against the hardest background, not only surface: placeholders sit on surfaceRaised, where contrast is lower.
  - Watch (value): Light textMuted is only 5.75:1 on white, so lifting textFaint to 4.5 nearly merges the two. Moving must-read text to textMuted may keep the hierarchy better.
- **ui-23** (ux) Shared Button and ChipRow give screen readers no role, busy or selected state
  - Where: [ui.tsx:128](src/components/ui.tsx:128), [ui.tsx:181](src/components/ui.tsx:181)
  - Evidence: Neither Pressable sets accessibilityRole, though the smaller header controls do. While loading, Button renders only a spinner, so it loses its name. ChipRow marks the selected chip by colour alone. Both hunters reported Button; only read:ui reported ChipRow.
  - Do: Button: accessibilityRole="button", accessibilityLabel={title}, accessibilityState={{ disabled: isDisabled, busy: loading }}. Chip: accessibilityRole="button" and accessibilityState={{ selected: active }}. Adds about 5 lines. Effort S.
  - Watch (value): Low priority; adds about 5 lines.
- **tripedit-22** (data-risk) Any trip edit re-sends all six category budgets
  - Where: [edit.tsx:118](app/trip/edit.tsx:118)
  - Evidence: handleSave calls setCategoryBudget for every category, and that function always sets a new updated_at and dirty = 1, even when the amount is unchanged. sync.ts pushes before it pulls (comment at 431) and resolves conflicts by last write. Renaming a trip on one phone can therefore overwrite budgets the partner changed since the last pull. Confirmed by reading the code, not reproduced. It overlaps the loop in tripedit-6, so make both edits together.
  - Do: Write only the budgets whose amount differs from the loaded value.
  - Watch (facts): The fix must keep the loaded amounts to compare against, so expect it to add a few lines.
  - Watch (safety): Skip unchanged budgets only when editing an existing trip. On a new trip still write all six rows. Compare parsed amounts, not strings, against the values loaded on this screen.
  - Watch (value): Compare parsed amounts with the loaded amounts, treating a missing row as 0, so new trips also stop writing zero rows.
- **tripedit-23** (bug) On iPhone, Done can save a date outside the allowed range
  - Where: [DateField.tsx:61](src/components/DateField.tsx:61), [DateField.tsx:97](src/components/DateField.tsx:97)
  - Evidence: openPicker sets the draft to the current value without limiting it to min and max. A new expense defaults to today and passes the trip dates as limits (expense/[id].tsx 96, 547-548), so before or after the trip the value is out of range. The library reports a change only on UIControlEventValueChanged, so if the wheel shows the nearest allowed date and is not moved, Done stores the old value. The save path checks only that the date is valid, not its range. Inferred from the code; not run on a device.
  - Do: In openPicker, limit the draft: `min && selected < min ? min : max && selected > max ? max : selected`.
  - Watch (facts): The unclamped date is also saved if the picker is never opened, so clamping the draft alone does not cover every out-of-range save.
  - Watch (safety): Test editing an existing expense dated outside the trip: Done will now move it into range, which can change its pretrip grouping. That matches the wheel, but it is a visible change.
- **tripedit-24** (ux) The dimmed backdrop does not extend behind the sheet
  - Where: [BottomSheet.tsx:83](src/components/BottomSheet.tsx:83), [BottomSheet.tsx:102](src/components/BottomSheet.tsx:102)
  - Evidence: The backdrop is `flex: 1` and the sheet is its sibling in the same column, inside React Native's Modal container. The backdrop therefore covers only the area above the sheet. While the sheet slides, the strip it will occupy should show the undimmed screen, and the rounded top corners should do so permanently. Read from the layout; not run on a device.
  - Do: Give the backdrop StyleSheet.absoluteFill and pin the sheet with `position: 'absolute', left: 0, right: 0, bottom: 0`. Check the 70% maxHeight on both phones.
  - Watch (safety): Check both sheets on both phones before sending the update.
  - Watch (value): Cosmetic and low priority. Confirm it on a phone before changing the layout.
- **tripedit-25** (ux) Country picker ignores the safe area and keeps the last search
  - Where: [CountryPicker.tsx:113](src/components/CountryPicker.tsx:113), [CountryPicker.tsx:43](src/components/CountryPicker.tsx:43), [CountryPicker.tsx:66](src/components/CountryPicker.tsx:66)
  - Evidence: The full-screen modal uses a fixed top padding of spacing.xxl + spacing.lg (48 points per the hunter) and no bottom inset, while DateField and TripSwitcherHeader use useSafeAreaInsets. The query clears only when a row is picked (69). Closing with Done or back and reopening shows a filtered list. Not run on a device.
  - Do: Use `paddingTop: insets.top + spacing.lg` and add a bottom inset to the list. Use one close() that clears the query for Done, back and row taps.
  - Watch (value): The safe-area padding is the main fix; clearing the query on close is optional.
- **infra-29** (bug) A member can move their own membership row onto another trip and skip the join code
  - Where: [schema.sql:457](supabase/schema.sql:457)
  - Evidence: members_update_self checks only user_id = auth.uid() in USING and WITH CHECK, and authenticated has UPDATE on all tables (line 482). An account with one membership could set its trip_id to another trip's uuid and then pass is_trip_member. A soft-deleted member could also clear deleted_at. The comment at 442-447 says this is closed, but only INSERT enforces it. It needs the target uuid, so exposure is low. Read from the SQL by four hunters and by me; not run, as there is no local Postgres.
  - Do: Change the WITH CHECK to `(user_id = (select auth.uid()) and private.is_trip_member(trip_id))`, matching the insert policy. Test a display-name sync, a join and a rejoin on a scratch project before re-running schema.sql on the live one. Effort S.
  - Watch (value): Exposure is low because the target uuid is needed. Batch it with the next schema.sql run rather than treating it as urgent.
- **infra-31** (test-gap) Nothing makes the tests or type check run before an update ships
  - Where: [RELEASING.md:46](RELEASING.md:46)
  - Evidence: RELEASING.md never mentions npm test or typecheck; only README:68-69 does. The only workflow is the Supabase keep-alive. node:test strips types without checking them, so a type error passes npm test. Updates go straight to two phones in use. config-infra timed the suite at about 1.3 seconds (67 tests).
  - Do: Put `npm run typecheck` and `npm test` first in the 'Shipping an update' command block. A CI workflow is optional. Effort S.
  - Watch (facts): The suite took about 3.8 seconds in my run, not 1.3.
  - Watch (value): Skip the optional CI workflow.
- **infra-32** (data-risk) AGENTS.md omits the facts that stop an agent harming live data
  - Where: [AGENTS.md:1](AGENTS.md:1)
  - Evidence: The file holds only the Expo docs link. It does not say the app is live on two phones, that updates need --environment production, that applied migrations must not be edited, that schema.sql must run before a column-adding build, or that an older partner build may send the legacy cashback shape. Those facts are only in RELEASING.md and code comments.
  - Do: Add three or four one-line bullets with those facts and a pointer to RELEASING.md. Keep it that short. Effort S.
  - Watch (facts): Some of these facts are also in code-audit-2026-12-17.md, so if infra-13 deletes it, add the bullets first.
- **r2-cross-12** (ux) With the keyboard open, the first tap on any chip only closes the keyboard
  - Where: [ui.tsx:173](src/components/ui.tsx:173), [[id].tsx:454](app/expense/%5Bid%5D.tsx:454), [[id].tsx:512](app/expense/%5Bid%5D.tsx:512)
  - Evidence: ChipRow's horizontal ScrollView does not set keyboardShouldPersistTaps, so it uses the default 'never'. In the installed React Native, ScrollView.js _handleStartShouldSetResponderCapture (1474-1519) then takes the touch when the keyboard is dismissible and the target is not a text input. The outer Screen sets 'handled', but the inner scroll view captures the tap itself. A new expense autofocuses Amount, so picking a category straight after typing the amount should need two taps. Found by reading the code, not tested on a phone.
  - Do: Add keyboardShouldPersistTaps="handled" to the ScrollView in ChipRow. One added line covers the category, currency, ShopBack and filter chips. Check it on a phone by typing an amount and then tapping a category once. Effort: small.
  - Watch (safety): Side effect to expect: the keyboard stays open after tapping a chip.
  - Watch (value): Not tested on a phone; confirm there before and after.
- **r2-cross-13** (data-risk) 'Not signed in' on weak signal can push a traveller into signing out, which deletes unsynced expenses
  - Where: [sync.ts:437](src/lib/sync.ts:437), [SyncBanner.tsx:42](src/components/SyncBanner.tsx:42), [settings.tsx:106](app/%28tabs%29/settings.tsx:106)
  - Evidence: runSync reads only `data` from getSession and drops `error`. In the installed auth-js, an expired token whose refresh fails on the network returns session null plus an error while the session stays stored, so runSync reports 'Not signed in'. The failure is cached for 60 s, so it can persist briefly after signal returns. Manual sync skips the connectivity check (useSync.tsx 72), and the banner shows 'Sync failed, N waiting' with that text. The sign-out dialog does warn that N changes will be lost, but its remedy, 'Tap Sync now first', fails with the same message. Scope: this applies when the app was already open and signed in. After a cold start with an expired token and no signal, useAuth itself holds a null session, so the banner says 'Sign in to sync' and syncNow returns before runSync. The no-signal case was run against auth-js by the hunter; the captive-portal case and the UI steps come from reading code only.
  - Do: In runSync, also take `error` from getSession. When there is no session but there is an error, return a message that names the network, for example 'Could not reach the server, your changes are safe on this phone', and keep 'Not signed in' for a null session with no error. The raw report calls this a separate line from cross-57 and suggests doing both together. Adds a line or two. Effort: small.
  - Watch (facts): A rejected refresh token also returns a null session plus an error. Show the network message only for retryable fetch errors (isAuthRetryableFetchError); keep 'Not signed in' for other errors.
  - Watch (safety): Show the network message only when the error is retryable (isAuthRetryableFetchError(error), or error.name === 'AuthRetryableFetchError'). Keep 'Not signed in' for every other null session, including a rejected refresh token.
  - Watch (value): Use the network wording only for retryable fetch errors; a genuinely rejected refresh token also returns an error and should still ask the user to sign in.
- **r2-infra-3** (data-risk) credentials.json is not ignored by git
  - Where: [.gitignore:12](.gitignore:12)
  - Evidence: Confirmed: `git check-ignore credentials.json` finds no match. The Native block covers the key files themselves (*.jks, *.p8, *.p12, *.key, *.mobileprovision) but not this file. From general knowledge, not verified here: `eas credentials` can download signing files and write credentials.json with keystore and certificate passwords in plain text. RELEASING.md line 186 tells the user to run `eas credentials`, though only to view the certificate expiry. The hunter reports no such file in the repo or its history, so this is preventive.
  - Do: Add one line, `credentials.json`, to the Native block of .gitignore. Effort S; adds 1 line.
  - Watch (value): Preventive only: no such file exists or is tracked now. Adds 1 line.

### Contested

- **exporting-15** (data-risk) A control character in a description makes the workbook invalid XML
  - Where: [xlsx.ts:30](src/lib/xlsx.ts:30)
  - Evidence: escapeXml handles only & < > and quotes. The hunter built a sheet containing U+000B and U+0000, and both came through raw in sheet1.xml. XML 1.0 forbids them, so Excel is likely to report the file as corrupt; nobody tested that in Excel. It needs pasted text with a stray control character, so it is rare, but one such row would spoil the whole export.
  - Do: Strip them first in escapeXml with `.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')`, and add one test.
  - Watch (facts): The untested part is now settled: Excel's Workbooks.Open fails on such a file. The interactive repair prompt was not tested.
  - **Against (value):** Speculative: descriptions are typed into a phone text field, nobody has seen such a character, and the Excel failure was not tested. No stored data is at risk and the CSV export would still work, so 'data-risk' is overstated.
- **exporting-16** (ux) The workbook's autofilter covers the side panel as well as the ledger
  - Where: [xlsx.ts:111](src/lib/xlsx.ts:111), [export.ts:149](src/lib/export.ts:149)
  - Evidence: The filter range runs from A1 to the last column, so it includes the FX and totals panel, which shares rows with unrelated expenses. Sorting would shuffle the panel, and filtering by category would hide panel rows. Dates appear only on the first row of each day (export.ts:116-117), so filtering by date misses the rest. This comes from reading the code; nobody tried it in Excel. No test checks the filter.
  - Do: Remove the autoFilter line. Limiting its range to the ledger columns would fix sorting but would still hide panel rows when filtering.
  - Watch (facts): Pretrip rows are the exception on dates: every one is labelled 'Pretrip'.
  - Watch (safety): This is a visible loss of a working feature, so ask the user first. If they use the filter, limit its range to the 17 ledger columns instead: that stops sorting from shuffling the panel.
  - **Against (value):** Deletes a useful feature (filtering the ledger by category or currency) on an untested reading. Hidden side-panel rows return when the filter is cleared. If sorting matters, limit the range rather than remove it.
- **exporting-18** (ux) Export file names lose accented letters and gain stray dashes
  - Where: [export.ts:209](src/lib/export.ts:209)
  - Evidence: The replace keeps only a-z and 0-9 and does not trim. The hunter ran it with a trip named 'Été 2027!' and got '-t-2027--finances'. A name entirely in a non-Latin script would become '--finances'.
  - Do: Normalise with NFD and strip the combining marks before the replace, trim leading and trailing dashes, and fall back to 'trip' when nothing is left.
  - Watch (safety): Strip marks with the plain range [\u0300-\u036f] rather than \p{M}, so it does not depend on Hermes Unicode property support.
  - **Against (value):** Cosmetic and speculative: the examples are invented trip names, and the resulting files still save, share and open. Normalising, stripping, trimming and a fallback add more code than the harm justifies.
- **cross-54** (data-risk) The pull watermark has no margin for writes still committing
  - Where: [sync.ts:463](src/lib/sync.ts:463), [schema.sql:161](supabase/schema.sql:161)
  - Evidence: The trigger stamps updated_at with now(), the transaction start. A partner write that starts before server_now() but commits after this phone reads the table is stamped before the saved watermark, and gt(updated_at, since) never returns it until it is edited. The window is one request long. All three reasoned it from the code; none reproduced it.
  - Do: Pull from the stored watermark minus about 60 seconds. Re-pulled rows are harmless, because applyRemoteRows only writes newer ones. It may make pulled > 0 more often, so fix cross-49 first.
  - Watch (safety): Do cross-49 first, as stated. Subtract the margin when querying, and store the watermark unshifted.
  - **Against (value):** Speculative and not reproduced. To be missed, a write must start before server_now yet still be uncommitted when its table is read, at least a round trip later and about five for expenses. Small upserts commit far sooner.
- **cross-59** (bug) A three-decimal percentage is read as thousands: a fee of 1.875 is saved as 15%
  - Where: [money.ts:119](src/lib/money.ts:119), [settings.tsx:140](app/%28tabs%29/settings.tsx:140), [[id].tsx:271](app/expense/%5Bid%5D.tsx:271)
  - Evidence: Re-run by the consolidator: parseAmount('1.875') is 1875 and parseAmount('1.125') is 1125. Settings then clamps the fee to 15 and card cashback to 100 on blur, with no alert beyond the changed field. The expense form refuses the same input as over the limit. Values starting with 0 are fine.
  - Do: Add parsePercent in money.ts that treats a single comma or dot as the decimal separator, use it for the percentage inputs but not flat ShopBack amounts, and test 1.875 and 1,875.
  - Watch (safety): In the ShopBack field use parsePercent only when the mode is %, and parseAmount for Flat.
  - **Against (value):** Needs a percentage typed with exactly three decimals, which is rare for card fees. The field visibly changes to 15 on blur and the expense form rejects it. A second parser with tests is more than that warrants.
- **cross-66** (performance) Every write or sync loads each focused tab two or three times
  - Where: [useApp.tsx:39](src/hooks/useApp.tsx:39), [index.tsx:86](app/%28tabs%29/index.tsx:86), [expenses.tsx:60](app/%28tabs%29/expenses.tsx:60), [charts.tsx:64](app/%28tabs%29/charts.tsx:64), [cashback.tsx:72](app/%28tabs%29/cashback.tsx:72), [cashback.tsx:101](app/%28tabs%29/cashback.tsx:101)
  - Evidence: refresh() bumps revision (one load), then AppProvider stores a new activeTrip object, which changes load (a second). One hunter saw two loads per refresh by running the real useApp.tsx. Cashback also awaits load() itself. The queries are local SQLite, so the cost is small. DISAGREEMENT on the fix: drop revision from the screens' deps; keep the old activeTrip object when id and updated_at are unchanged; key loaders on trip id and dates; or publish both in one update. The first two must not be combined, or screens would stop reloading.
  - Do: In AppProvider keep the previous activeTrip object when id and updated_at are unchanged, and leave revision in the screens' deps. Delete the extra await load() in Cashback. Low priority after cross-49.
  - Watch (facts): Net saving is 0, not 1: deleting `await load()` is offset by the extra lines needed to keep the previous activeTrip object.
  - Watch (safety): Also add revision to the deps of the listMembers focus effect in app/(tabs)/settings.tsx (line 56).
  - **Against (value):** The finding calls the cost small and the priority low, and nobody measured a slowdown. Two of the suggested fixes together would stop screens reloading, a worse outcome than an extra local query.
- **cross-67** (ux) Home always shows a 'Synced' pill, and its Add expense button is at the very bottom
  - Where: [index.tsx:180](app/%28tabs%29/index.tsx:180), [SyncBanner.tsx:42](src/components/SyncBanner.tsx:42), [index.tsx:344](app/%28tabs%29/index.tsx:344), [expenses.tsx:220](app/%28tabs%29/expenses.tsx:220)
  - Evidence: Two findings from one hunter about Home's layout. In the healthy state the pill is not pressable and only says 'Synced just now' (reported as slop U06, low confidence). The main action needs a scroll on Home, while the Expenses tab uses a floating + for it.
  - Do: Ask the owner first, since the reassurance may be wanted mid-trip. Options: hide the pill on Home when nothing is pending, failed or offline; and share the floating button between both tabs.
  - Watch (facts): On mobile data the healthy pill also shows 'cellular'.
  - Watch (safety): Also keep it visible when lastError is set with nothing pending, and when signed out.
  - **Against (value):** U06's clause accepts a quiet sync line where sync failure costs data, which is exactly this app. Moving the add button is a layout preference, and the proposal itself says to ask first.
- **cross-70** (test-gap) Cent rounding: the SQL fee total and the export can differ, and round2 does less than its test says
  - Where: [repository.ts:681](src/db/repository.ts:681), [repository.ts:699](src/db/repository.ts:699), [export.ts:65](src/lib/export.ts:65), [money.ts:74](src/lib/money.ts:74), [logic.test.ts:153](src/lib/logic.test.ts:153)
  - Evidence: The comment says the SQL ROUND 'agrees to the cent' with fxFeeNzd. Sweeps by three hunters found one-cent differences on exact half-cents (78 of 300,000; 323 of 99,995; 2 of 12,858). Re-run here: round2(8.325) is 8.32 and round2(10.075) is 10.07. DISAGREEMENT: soften the comment and leave the code; sum the fee rows in JS; or add a parity test, which would need a tolerance or would fail on half-cents. The effect is at most a cent a row.
  - Do: Change the comment to 'agrees except on exact half-cents' and retitle the round2 test. If the two figures must always match, select the fee rows and sum them with fxFeeNzd. Leave the round2 formula alone, since stored amounts use it.
  - **Against (value):** The difference is at most a cent a row, on exact half-cents, seen in 0.3% or less of swept values. The proposal changes only a comment and a test title, so nothing a user sees improves.
- **cross-73** (dependency) supabase-js marks the custom lock option deprecated
  - Where: [supabase.ts:2](src/lib/supabase.ts:2), [supabase.ts:20](src/lib/supabase.ts:20)
  - Evidence: One hunter would remove `lock: processLock`, quoting a note that it can be safely dropped. Consolidator check: the installed auth-js types say a custom lock still opts into a legacy path that wraps every auth operation, kept for v2 and removed in v3. So removing it changes behaviour rather than deleting a no-op.
  - Do: After the trip, remove the option and import, then test sign-in, token refresh and a sync on each phone. Do it together with cross-46.
  - Watch (safety): Ship it separately from cross-46, not together, so an auth regression has one cause. Not during the trip.
  - **Against (value):** One line saved by changing how auth operations are serialised, at medium risk and with no current fault. The option keeps working through v2, so handle it in a v3 upgrade.
- **sync-23** (data-risk) One trip the server rejects can block every other trip's rows in the same batch
  - Where: [sync.ts:135](src/lib/sync.ts:135)
  - Evidence: Only 23xxx errors are resent row by row. RLS is checked per trip, so if one trip fails upsert_own_trip or its membership is gone, its child rows fail with 42501. The whole mixed batch then throws on every pass. Bad-value errors (22xxx) would do the same. One hunter reported it as a bug; another noted separately that the comment's RLS claim is false. Found by reading; not run against Postgres.
  - Do: Also resend row by row for code 42501 and codes starting with '22', and correct the comment (sync-3). Effort S.
  - Watch (safety): 42501 is also Postgres' 'permission denied for table', which can fail every row alike. Stop the row-by-row loop if the session has ended, or resend grouped by trip_id, so a large backlog does not become hundreds of doomed requests per pass.
  - **Against (value):** Speculative. No app flow removes a membership, sign-out wipes local trips, and upsert_own_trip writes membership with the trip. A permanent 42501 needs a state nobody has shown to be reachable. Correcting the comment (sync-3) is enough.
- **sync-26** (data-risk) A row committed just after our read can fall behind the watermark
  - Where: [sync.ts:463](src/lib/sync.ts:463)
  - Evidence: The trigger stamps updated_at with now(), which is the transaction's start time. A partner row stamped before our server_now() call but committed after we read its table is missed, and the watermark then moves past it. One hunter reproduced this with the real sync.ts in a harness. The window is one short transaction, so it needs unlucky timing, but it does not need a large pull.
  - Do: Save the watermark as server time minus about two minutes. Re-pulled rows are harmless because the upsert only applies newer ones. Count only rows that changed, so refresh() does not fire on every pass. Do it together with sync-21. Effort M.
  - Watch (safety): Do not store the reduced value: the banner displays LAST_PULLED_KEY, so it would read 'Synced 2m ago' right after a sync. Store the server time as now and subtract two minutes only when computing `since`. Count applied changes so refresh() does not fire every pass.
  - **Against (value):** server_now runs before any table read, so the partner's transaction must stay open across at least one network round trip, several for expenses. These are millisecond upserts. Effort M, medium risk and repeated re-pulls are not justified.
- **sync-31** (dependency) processLock is deprecated in the installed Supabase client
  - Where: [supabase.ts:2](src/lib/supabase.ts:2), [supabase.ts:20](src/lib/supabase.ts:20)
  - Evidence: auth-js marks processLock @deprecated and says passing it has no effect. The installed code disagrees with its own docs: it still takes a legacy lock path, marked 'TODO(v3): remove', whenever a lock is passed. Removing it therefore changes behaviour slightly, including how getSession queues behind signOut (sync-29).
  - Do: Leave it during the trip. Remove the import and the `lock` option at the next client upgrade, after testing sign-in, sign-out and token refresh on a phone. Effort S.
  - **Against (value):** The proposal is to do nothing now. The option still takes effect in the installed code, removing it changes lock behaviour, and the item recommends leaving it. That is an upgrade note, not a win.
- **lib-16** (performance) The two rate sources are fetched one after the other
  - Where: [fx.ts:59](src/lib/fx.ts:59)
  - Evidence: Each fetchJson has its own 12-second timeout, and the second request starts only after the first ends. On wifi that accepts connections but never answers, a refresh can take up to 24 seconds to report. This comes from reading the code, not from timing it. The requests are independent; only the merge order matters. It covers the same lines as lib-8, so no lines are counted here.
  - Do: Start both together with Promise.allSettled, then merge er-api first and Frankfurter on top so ECB still wins. Do it in the same edit as lib-8.
  - Watch (safety): Merge in a fixed order after both settle, not as each arrives, and keep the er-api success check from lib-8.
  - **Against (value):** Untimed and speculative. Refreshes mostly run in the background while cached rates stay usable, so the worst case is a longer spinner on the Settings button on dead wifi. No reported problem justifies changing untested fetch code.
- **expense-16** (performance) Expenses search re-reads the country list on every keystroke and can show stale results
  - Where: [expenses.tsx:48](app/%28tabs%29/expenses.tsx:48)
  - Evidence: `load` depends on `search`, so each letter awaits listUsedCountryCodes, which depends only on the trip, and then listExpenses. Nothing cancels an older run, so a slower earlier query could overwrite a newer one. Two hunters reported the extra query; one of them also reported the stale-result risk. Found by reading, not measured.
  - Do: Load used countries in a separate focus effect keyed on the trip and `revision`. Ignore results from a load that has been superseded.
  - **Against (value):** Speculative and unmeasured. These are two tiny local SQLite reads over one trip's expenses, with no reported lag or observed stale result. The fix adds a second focus effect and cancellation logic for no demonstrated benefit.
- **expense-17** (ux) Tapping a currency chip moves it to the front of the row
  - Where: [[id].tsx:571](app/expense/%5Bid%5D.tsx:571), [[id].tsx:682](app/expense/%5Bid%5D.tsx:682)
  - Evidence: currencyOptions rebuilds the list with the current currency first on every render. Picking a chip far along the horizontal row moves it to position one, and nothing scrolls the row back, so the selected chip can leave the visible area. Found by reading, not seen on a device.
  - Do: Pin the currency the form opened with, or the one the country picker set, instead of the live selection. Or use a fixed order and scroll to the active chip.
  - Watch (safety): Keep the live currency in the option set, appended if missing, and pin only the first position. Otherwise the saved currency could have no visible chip.
  - **Against (value):** Current-first ordering is deliberate and documented. Currency normally follows the country picker, the common currencies sit in the first five chips, and the Amount card shows the selection. Not seen on a device; the fix adds state or scroll handling for a rare case.
- **expense-18** (ux) Country filter survives a trip switch and can show an empty list
  - Where: [expenses.tsx:45](app/%28tabs%29/expenses.tsx:45), [expenses.tsx:120](app/%28tabs%29/expenses.tsx:120)
  - Evidence: `countryCode` is never cleared when activeTrip changes. After a switch to a trip with no spending in that country, the list says 'No expenses match those filters.' and no country chip is highlighted. The 'All' chip still shows because of `|| countryCode` at 120, so the user can clear the filter by hand. Found by reading.
  - Do: Reset countryCode when activeTrip?.id changes, or ignore it when usedCountries does not include it.
  - Watch (safety): Key the reset on activeTrip?.id, not the activeTrip object. The object is replaced on every refresh, so keying on it would clear the filter after each save or sync.
  - **Against (value):** Needs a trip switch with a filter still set, while the app is used for one six-month trip. The screen already says the filters match nothing and keeps the All chip to clear them. Not worth another effect.
- **expense-19** (ux) Pretrip section stays above today's spending for the whole trip
  - Where: [expenses.tsx:78](app/%28tabs%29/expenses.tsx:78)
  - Evidence: Days sort newest first, but the comparator forces the pretrip group to the top, so bookings made before the trip push the latest entries down on every visit. The code is deliberate, so this is a product choice for the owner and not a defect.
  - Do: Ask the owner. To put it last, swap the two return values (1 and -1).
  - **Against (value):** The item itself says the ordering is deliberate, not a defect, and its action is 'leave'. Pure product taste with nothing to delete or fix.
- **home-22** (ux) Screen readers hear only 'Open Cashback' instead of the spend breakdown
  - Where: [index.tsx:233](app/%28tabs%29/index.tsx:233)
  - Evidence: A Pressable is one accessible element, and an explicit accessibilityLabel replaces the text of its children. The before, confirmed, pending and fee amounts are therefore not announced. Based on documented React Native behaviour; neither hunter tested it on a device.
  - Do: Replace `accessibilityLabel="Open Cashback"` with `accessibilityHint="Opens Cashback"`.
  - **Against (value):** The app runs on two known phones and nothing suggests either user relies on a screen reader. The effect was not tested on a device. The benefit is speculative here, though the change itself is harmless.
- **home-24** (ux) Before the first load finishes, screens show zeros and 'Nothing logged yet'
  - Where: [index.tsx:104](app/%28tabs%29/index.tsx:104), [index.tsx:307](app/%28tabs%29/index.tsx:307), [index.tsx:339](app/%28tabs%29/index.tsx:339), [charts.tsx:138](app/%28tabs%29/charts.tsx:138)
  - Evidence: While data is null the dashboard renders NZ$0.00 and 'Nothing logged yet.' twice, and Charts renders 'Nothing to chart yet'. load() is not awaited and has no error handling, so a failed first query would leave those false zeros on screen. After a trip switch, the new trip's budget is shown against the old trip's spend until the load finishes. Read from the code, not observed on a device.
  - Do: Keep the trip id with the loaded data and render only the background until it matches activeTrip.id. On the dashboard that also makes most `data?.x ?? 0` fallbacks unnecessary.
  - Watch (safety): Gate only the figures and empty-state messages on the matching trip id. Always render the ScrollView, RefreshControl, SyncBanner, trip bubbles and buttons. Catch load() errors and show a message, and ignore results from a trip that is no longer active.
  - **Against (value):** These are local SQLite reads that should finish within a brief flash. The failed-query case is hypothetical and nothing was observed on a device. Gating both screens on a loaded trip id is more change than the benefit supports.
- **ui-22** (ux) onFill picks white text where dark text is much easier to read
  - Where: [theme.ts:118](src/theme/theme.ts:118)
  - Evidence: Recomputed, white against #0B0E14: dark-scheme accent 3.19 vs 6.06, danger and Souvenir 3.39 vs 5.70, Accommodation 3.11 vs 6.21. White wins only because the cut-off is 0.4; the two are equal at a luminance of about 0.19. The light accent and danger (about 0.15) would stay white. The light warning colour sits right at the crossover (4.38 vs 4.41).
  - Do: Change the threshold to about 0.19. Dark-scheme primary buttons and several chips turn to dark text, so confirm the look with the owner. Effort S.
  - Watch (facts): Transport, Accommodation and Souvenir chips would also turn to dark text in the light scheme, since category colours are shared.
  - Watch (safety): The light scheme changes too: Transport, Accommodation and Souvenir chips and the Cancelled chip also turn to dark text, since category colours are shared. Tell the owner that, not only about dark-scheme buttons.
  - **Against (value):** The 'much easier to read' claim is disputed. By the APCA contrast formula, white beats dark on these fills: about 64 vs 45 on the accent and 66 vs 43 on danger. It would restyle every dark-scheme primary button for a speculative gain.
- **tripedit-26** (simplification) Editing a one-country trip starts in the several-countries state until it loads
  - Where: [edit.tsx:51](app/trip/edit.tsx:51)
  - Evidence: `useState(isNew ? null : 'multi')` guesses a type before load() sets the real one, so a one-country trip can briefly show the Itinerary card. null already means unknown and renders neither card. tsc clean in a scratch copy.
  - Do: `useState<TripType | null>(null)`
  - **Against (value):** This swaps one brief flash for another. With null, multi-country trips would see the Itinerary card pop in after loading, and that is the trip in use. The load is a fast local read, so the gain is speculative.
- **tests-2** (test-gap) Real time-zone test for toLocalDate in place of the Rome test
  - Where: [logic.test.ts:20](src/lib/logic.test.ts:20)
  - Evidence: I ran the replacement in a scratch copy on this Windows machine: setting process.env.TZ at runtime works, and toLocalDate gives 2027-01-14 for Rome and 2027-01-15 for Auckland. The gap is narrow. With toLocalDate changed to return the UTC day, the current suite fails under Auckland time (this machine's zone), but all 19 logic tests pass when TZ=UTC. So it matters mainly on a UTC machine such as a CI runner.
  - Do: Optional. For 2027-01-14T19:30:00Z, set process.env.TZ to 'Europe/Rome' and assert toLocalDate gives '2027-01-14', then 'Pacific/Auckland' and '2027-01-15', then restore TZ. Adds about 8 lines, hence the negative count; tests-1 already counts the deletion.
  - Watch (safety): TZ is normally unset here. Restore with `if (before === undefined) delete process.env.TZ; else process.env.TZ = before;`, since assigning undefined stores the string 'undefined'. Put the restore in a finally block so a failure does not leak into later tests. About 12 to 14 lines added, not 8.
  - **Against (value):** Speculative win. The only GitHub workflow is a Supabase keepalive, so no UTC CI runs these tests. On the maintainer's Auckland machine the existing suite already fails if toLocalDate uses UTC. It adds 8 lines and process-wide TZ changes for a machine that does not exist.
- **infra-30** (data-risk) The table grant still allows hard deletes the app never performs
  - Where: [schema.sql:482](supabase/schema.sql:482)
  - Evidence: The client only soft-deletes. Beyond the policies in infra-16, line 482 grants DELETE on every table and the legs, budgets and expenses policies are FOR ALL (467-479), so any trip member could remove rows permanently through the API with no tombstone. The live server was not queried.
  - Do: After the trip, take delete out of the table grant. Dropping the word from the GRANT does not undo an earlier grant, so the live project also needs `revoke delete on all tables in schema public from authenticated;`. Effort S.
  - Watch (safety): Put the revoke in schema.sql after the grant, so a later re-run keeps it.
  - **Against (value):** Speculative. It needs a trusted trip partner to craft raw API deletes, and no client does so. Revoking grants on the live database guards against an event with no realistic path. infra-16 covers the unused policies.
- **infra-33** (dependency) npm audit reports fixable command-injection advisories in build tooling
  - Where: [README.md:113](README.md:113)
  - Evidence: From the hunter's audit of a copied lockfile: 27 entries, with the two criticals (cross-spawn 7.0.0-7.1.0 and shell-quote) reporting fixAvailable: true without a major bump. Development here runs on Windows. I did not re-run it.
  - Do: Try plain `npm audit fix` on a branch, then typecheck, tests and a build. Do not use --force. Not urgent for the installed phones. Effort M.
  - Watch (safety): Do not merge it mid-trip or publish `eas update` from it if any package with native code moved. Ship that change with a new build and an app.json version bump.
  - **Against (value):** The advisories are in local build tooling, not the shipped app, and were not reproduced. Lockfile churn on a live app mid-trip needs a build and retest, at effort M, for no shown exposure.
- **infra-34** (other) The 60-day workflow cutoff is only checked before a trip, but this trip lasts six months
  - Where: [README.md:57](README.md:57), [RELEASING.md:184](RELEASING.md:184)
  - Evidence: Both docs say to look at the Actions tab before a trip. Sixty days with no commits mid-trip would turn the pings off. The hunter understands the rule covers public repositories only and did not check this repo's visibility. Regular syncing from the phones would lessen the effect.
  - Do: Confirm whether the repo is public. If so, add 'and again every two months during a long trip' to RELEASING:184. If private, delete the caveat there. infra-7 already removes the README copy. Effort S.
  - Watch (safety): If the repo is private, delete only the 60-day clause and keep 'check the Actions tab shows recent green runs'.
  - **Against (value):** The benefit is speculative. During the trip two phones sync regularly, which already keeps the project awake. Repo visibility, on which the claim depends, was not checked. The pre-trip check covers the idle period that matters.
- **infra-35** (simplification) The production build profile is a trap the runbook has to warn about
  - Where: [eas.json:32](eas.json:32), [RELEASING.md:56](RELEASING.md:56), [RELEASING.md:73](RELEASING.md:73), [RELEASING.md:129](RELEASING.md:129)
  - Evidence: RELEASING.md:56 says no phone builds on the production channel, so an update sent there reaches nobody, and line 129 warns against the profile for iOS trip builds. Its stated use is a store release (line 73), and the hunter found no sign of one planned. submit.production is used by the TestFlight steps and must stay. Lines 36-38 are already counted in infra-25.
  - Do: Ask Ryan whether a public store release is planned. If not, delete build.production and its table row, and shorten the two warnings. No lines are counted because it depends on that answer. Effort S.
  - Watch (safety): When shortening RELEASING:56, keep the statement that updates use the production environment on the trip branch.
  - **Against (value):** A documented store-release profile is legitimate under I06 even if rarely used. The proposal rests on an unasked question about release plans, and the runbook already warns clearly about the channel.
- **r2-home-1** (bug) Home can show 'NZ$0.00 over' in red when spend exactly equals the budget
  - Where: [index.tsx:105](app/%28tabs%29/index.tsx:105), [index.tsx:111](app/%28tabs%29/index.tsx:111), [index.tsx:249](app/%28tabs%29/index.tsx:249), [repository.ts:662](src/db/repository.ts:662)
  - Evidence: Confirmed by reading the code. totalSpentNzd returns the raw SQL SUM (repository.ts:663-667), Home stores it as `spent` (index.tsx:105), and `remaining = budget - spent` (index.tsx:111) is compared with 0 at 249-252. A tiny negative remainder therefore picks the red 'over' branch and formats as NZ$0.00. The hunter reported 11 of 400 simulated trips. My own run on desktop SQLite 3.53.3, summing random cent amounts with the budget set to the exact total, gave 10 of 1,000. That run summed plain amounts, not the app's net-of-cashback SQL, and not on a phone. In a separate plain-JS simulation of 20,000 trips, rounding the total with round2 left no nonzero remainder. It only happens when spend matches the budget to the cent, so it is rare and cosmetic, and no stored data is affected. The neighbouring conversionFeeSummary already rounds its sums with round2 (repository.ts:710-712).
  - Do: Round the total once. The hunter suggests doing it where `spent` is defined (index.tsx:105), which needs a round2 import there. The alternative is `return round2(row?.total ?? 0)` at repository.ts:667, where round2 is already imported; that also covers the other caller, app/(tabs)/cashback.tsx:64. Do only one of the two. The hunter says another Home finding already makes this change; that finding was not in this batch, so check for overlap when merging.
  - Watch (facts): Prefer the repository.ts:667 fix: round2 is already imported there, whereas index.tsx:21 does not import it. The rate is about 1-2% of trips whose spend equals the budget to the cent, not of all trips. Not tested on a phone.
  - Watch (safety): Prefer the repository.ts:667 variant, `return round2(row?.total ?? 0)`: round2 is already imported there and it covers both callers. Do not also round at index.tsx:105. Leave NET_NZD_SQL alone, because it is parity-tested against the JS rule.
  - **Against (value):** Real but negligible. The 1-3% rate applies only if net spend lands on the budget to the cent; with roughly $50 expenses that is about 1 in 5,000, so about 1 in 200,000 trips. Result: a cosmetic label until the next expense. No lines saved; it may duplicate another Home finding.
- **r2-exporting-1** (ux) Exports no longer say which country an expense was in
  - Where: [export.ts:126](src/lib/export.ts:126), [export.ts:147](src/lib/export.ts:147), [export.ts:156](src/lib/export.ts:156), [export.ts:182](src/lib/export.ts:182)
  - Evidence: Checked against the code. src/lib/export.ts never mentions country_code: not in the ledger row (126-144), the CSV headers (156-174) or the sheet columns (182-199). The field is required on Expense (src/db/types.ts:88) and is shown elsewhere: the Expenses list and filter (app/(tabs)/expenses.tsx:120-124, 162, 184), the 'By country' chart (app/(tabs)/charts.tsx:269-284) and the Home rows (app/(tabs)/index.tsx:331). The first export had a Country column with full names; `git show fed617d -- src/lib/export.ts` shows it removed along with 'Rate to NZD' and 'Paid by'. That commit's message is about ShopBack tracking and does not mention dropping columns. Points against calling it a plain bug: the same commit re-laid the export to mirror the hand-kept Finances tab (comment at 28-30), so the omission may be deliberate, and the Settings copy (app/(tabs)/settings.tsx:378-379) does not promise a country. This is a missing feature, not junk code, so nothing is deleted. Overlap: 'Rate to NZD' is the hunter's round 1 exporting-13 and the repeated header list is exporting-1; neither is counted here.
  - Do: If the owner wants to split the spreadsheet by country, add a Country column (name, falling back to the code) to the ledger row, CSV headers and sheet columns, and change the hard-coded 17 at line 147 to match. Names need listCountries (src/db/repository.ts:793), which this file no longer loads. Leave the cell blank for flagged pretrip rows: app/expense/[id].tsx:391 stores a placeholder 'NZ' for them, so exporting it would present flights and bookings as New Zealand spend. A new column also moves the later columns and the side panel one to the right, which matters if the export is pasted into the hand workbook; putting Country last in the ledger moves only the side panel. Do it in the same edit as the locked rate, after the header list is written once. Adds a few lines.
  - Watch (facts): Minor addition: fed617d also removed the per-country spend totals from the old Summary sheet, not just the Country column.
  - Watch (safety): Make Country the last ledger column, after 'Day Total', so existing CSV columns keep their positions. Blank it only when e.is_pretrip === 1. Do not use isPretrip() or dayKey: those also match unflagged rows dated before the trip starts, which hold a real country. Change the 17 at line 147 to 18 (or derive it from the header list): neither tsc nor any existing test covers it, and a miss would shift the side panel left on rows below the ledger. The change is optional and needs the owner's yes, since the sheet deliberately mirrors the hand-kept Finances tab.
  - **Against (value):** Speculative feature, conditional on "if the owner wants". fed617d rebuilt the export to mirror the hand-kept Finances tab, dropping Country with its helpers and totals; Settings promises that layout. country_code is used in the app, so not write-only. It adds lines, shifts columns and needs pretrip blanking. No demand shown.
- **r2-infra-4** (other) Keep-alive skips its own error message when it cannot connect
  - Where: [supabase-keepalive.yml:44](.github/workflows/supabase-keepalive.yml:44)
  - Evidence: The step runs under `set -euo pipefail` (line 37), so a curl connection failure inside `status=$(curl ...)` (lines 44-49) ends the step before the check on line 57 and its ::error:: hint on line 58. Reproduced locally with a refused connection: under `bash -e` the script exits 7 and never reaches the next line; with `|| status=000` it continues and `000` tests as less than 200. The hunter also ran a copy of the step against mocks: HTTP 503 did print the hint and exit 1. The run goes red either way, so only the explanation is lost.
  - Do: Optional: end the first curl (line 49) with `|| status=000`, so the existing check reports the failure and still exits 1. `cat response.txt` on line 52 also needs `|| true`, because on a refused connection curl may not have created the file and `set -e` would stop the step there. Test with a manual workflow run. Do not change the traffic. Effort S.
  - Watch (safety): Apply both parts together, and use exactly `|| status=000`, not `|| true`: on a mid-body timeout curl still reports 200, so `|| true` would turn a failed run green.
  - **Against (value):** The run already goes red, and `curl -sS` prints its own specific error (host not resolved, refused, timeout) to the log. The hint would add only a guess after "HTTP 000". Gaining it needs two more failure-masking `||` clauses and a manual test run. Not worth it.

## Appendix D. Proposed, then rejected

- **cross-12** Empty-string-to-null push rule for values nothing is known to have written. Not safe tonight and not settleable here: neither phone's database was checked, and an ad-hoc build gives no easy way to check. One '' in a uuid or timestamptz column fails that table's whole push. The rule costs nothing. The proposal itself says not now and depends on an unchecked fact about two phones. E07's clause covers older app data. One leftover '' would block a whole table's push, which far outweighs 27 tidy lines.
- **expense-3** The form tracks a leg id that nothing ever reads. Changes stored data. Every new expense, and every old one re-saved, would write leg_id null, mark the row dirty and sync the loss to Supabase and the other phone. A picker override versus an inferred leg cannot be fully rebuilt. Ten lines do not justify that mid-trip. Not R18: the state is read into the save payload and persisted to a synced column. Saving null erases existing leg links on every re-save during a live trip, and manual overrides cannot be exactly rebuilt. Ten lines do not justify discarding data; single medium-confidence report.
- **screens-13** GestureHandlerRootView with no gestures under it that need it. On Android the outer root view currently disables victory-native's nested ones. Removing it activates one per chart inside the ScrollView, changing touch dispatch. That cannot be settled without a device, and the proposal itself says to wait. Three lines do not justify it mid-trip. Three lines saved for medium risk to charts on two phones in live use, not run on any device. The root wrapper is the library's standard setup. The proposal itself says to wait. Not worth the churn.
- **screens-18** Join code sits in a bordered box inside a bordered card. The evidence is wrong: codeBox does not repeat the Card's fill or radius. It uses surfaceRaised and radius.md; Card uses surface and radius.lg. Only the border matches. The previous audit also records keeping this box. Pure taste, and the owner already settled it: the previous audit records that the Share screen keeps its box. It highlights the one thing the screen exists to show. Four lines are not worth a visual change.
- **tripedit-27** iOS date picking wraps the native spinner in a custom sheet. The claim that it makes tripedit-23 unnecessary is wrong. The native code sets min/max without firing onChange, so an out-of-range value stays in the form while the control may show another date. Never prototyped, so the saving is unsettled. Changes how dates are committed. Without Cancel/Done, each change calls onChange, and leg rows write and sync immediately. An out-of-range value would still show clamped while the old one is stored, so tripedit-23 is not fixed. Never run on an iPhone. This is a speculative redesign with medium risk, not prototyped or run on an iPhone, in an app used daily mid-trip. The current picker works and its one bug has a one-line fix in tripedit-23. Preferring the compact picker is taste.
- **infra-4** README feature list mostly restates the intro. The title claim is wrong. Of eight bullets, only sharing, offline sync and part of the FX one repeat the intro. Itinerary, categories, budgets with charts, export and appearance do not, and the evidence concedes three of these. A ten-line feature list on a GitHub README is normal. Export, itineraries, appearance and frozen rates are not in the intro. Only one hunter wanted it gone. Removing it is taste; the wrong line 11 is fixed in infra-3.
- **r2-cross-4** Cashback confirmation times are written, carried and synced, but nothing reads them. This changes stored, synced data during a live trip. New confirmations lose their time permanently, and cancelled, reopened or removed claims keep stale timestamps that are then pushed to Supabase. The gain is only tidiness, and the loss cannot be repaired later. Confirmation times are cheap, tested and synced, and cannot be recovered once not recorded. Removal mid-trip also leaves stale timestamps in retained columns. S10 itself says to be careful with synced columns. Saving 45 lines is not worth permanent data loss.

- **data-10** settings and sync_state have identical get and set helpers: looked at, leave as is.
- **cross-78** Looked at and not worth changing: exported argument types, inline error text, em dashes in the docs: looked at, leave as is.
- **screens-11** Unicode symbols used as tab icons: looked at, leave as is.
- **infra-19** Memberless-trip claim branch kept for rows that may no longer exist: looked at, leave as is.
- **infra-24** Expense and trip columns declared in CREATE TABLE and again as ALTERs; fx_fee_pct only as an ALTER: looked at, leave as is.
- **r2-cross-6** card_amount (card cashback in local currency) is written but never read: looked at, leave as is.
- **r2-cross-11** 51 unhandled promises in app code, none needing a new handler of its own: looked at, leave as is.

## Appendix E. Pattern catalogue

207 patterns gathered from the web research. "Found" means at least one surviving item cites it.

| Id | Pattern | Found | Sources |
|---|---|---|---|
| C01 | Comment restates the next line | yes | [1](https://gabeorlanski.github.io/posts/slop-code-bench) [2](https://arxiv.org/html/2503.06327v3) |
| C02 | Change-history comment | yes | [1](https://arxiv.org/html/2607.01867) [2](https://github.com/anthropics/claude-code/issues/85130) |
| C03 | Chat or reviewer addressed in a comment | no | [1](https://github.com/anthropics/claude-code/issues/65961) [2](https://github.com/anthropics/claude-code/issues/82032) |
| C04 | Plan, phase, task or finding IDs in source | no | [1](https://github.com/anthropics/claude-code/issues/82032) [2](https://github.com/anthropics/claude-code/issues/65961) |
| C05 | Essay-length comment over a tiny piece of code | yes | [1](https://github.com/anthropics/claude-code/issues/65961) [2](https://lobste.rs/s/xr1eor/yap_particular_kind_slop) |
| C06 | Docblock heavier than a trivial helper | yes | [1](https://github.com/LanNguyenSi/agent-dx/blob/HEAD/packages/slop-detector/docs/rule-packs.md) [2](https://dev.to/dev_tips/was-this-python-written-by-a-human-or-an-ai-7-signs-to-spot-llm-generated-code-3370) |
| C07 | JSDoc that only repeats the name | yes | [1](https://raw.githubusercontent.com/gajus/eslint-plugin-jsdoc/main/docs/rules/informative-docs.md) [2](https://google.github.io/styleguide/tsguide.html) |
| C08 | @param / @returns duplicating the TypeScript signature | no | [1](https://google.github.io/styleguide/tsguide.html) [2](https://raw.githubusercontent.com/gajus/eslint-plugin-jsdoc/main/docs/rules/informative-docs.md) |
| C09 | Banner and divider comments | yes | [1](https://google.github.io/styleguide/tsguide.html) [2](https://github.com/LanNguyenSi/agent-dx/blob/HEAD/packages/slop-detector/docs/rule-packs.md) |
| C10 | JSX region labels | no | own knowledge |
| C11 | Numbered step comments | no | [1](https://arxiv.org/html/2603.27249v1) |
| C12 | Tombstone and vague backcompat comments | no | [1](https://github.com/LanNguyenSi/agent-dx/blob/HEAD/packages/slop-detector/docs/rule-packs.md) [2](https://spin.atomicobject.com/chestertons-fence-code-comments/) |
| C13 | Commented-out code kept as backup | no | [1](https://www.antirez.com/news/124) [2](https://github.com/code-yeongyu/go-claude-code-comment-checker) |
| C14 | Reassurance and self-justification comments | yes | [1](https://github.com/anthropics/claude-code/issues/65961) [2](https://www.anaconda.com/blog/deslopping-ai-code) |
| C15 | Comment promises what the code does not enforce | yes | [1](https://github.com/anthropics/claude-code/issues/65961) [2](https://www.builder.io/blog/de-slop-ai-generated-codebase) |
| C16 | Same rationale copied to many places | yes | [1](https://docs.plannotator.ai/learn/code-context/living-documentation-for-ai-agents) |
| C17 | Comment that names distant callers or siblings | yes | [1](https://github.com/anthropics/claude-code/issues/65961) [2](https://www.antirez.com/news/124) |
| C18 | Stale or false comment | yes | [1](https://arxiv.org/abs/2409.10781) [2](https://www.anaconda.com/blog/deslopping-ai-code) |
| C19 | Quality claims and marketing adjectives in comments and docs | yes | [1](https://www.skills.lc/obra/clank/obra-clank-skills-coding-writing-evergreen-comments-skill-md) [2](https://www.anaconda.com/blog/deslopping-ai-prose) |
| C20 | Assistant rhetoric and 'not X, it's Y' contrasts | yes | [1](https://github.com/anthropics/claude-code/issues/77136) [2](https://www.anaconda.com/blog/deslopping-ai-prose) |
| C21 | Emoji and shouting in comments, logs and headings | no | [1](https://arxiv.org/html/2603.27249v1) [2](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing) |
| C22 | Phase comments and restated intent in tests | yes | [1](https://issuu.com/developermagazine/docs/developer_ndc_2013_web/16) [2](https://dev.to/juliantellez/the-comments-are-not-for-you-1jp) |
| C23 | Placeholder TODOs and template leftovers | yes | [1](https://www.antirez.com/news/124) [2](https://github.com/LanNguyenSi/agent-dx/blob/HEAD/packages/slop-detector/docs/rule-packs.md) |
| C24 | Dated evidence and test tallies in lasting text | yes | [1](https://github.com/LanNguyenSi/agent-dx/blob/HEAD/packages/slop-detector/docs/rule-packs.md) [2](https://buttondown.com/hillelwayne/archive/comment-the-why-and-the-what/) |
| C25 | Comment density out of step with the codebase (pointer only) | no | [1](https://tessl.io/registry/skills/github/cursor/plugins/deslop) [2](https://github.com/anthropics/claude-code/issues/65961) |
| C26 | COUNTER-RULE: long why-comments to protect | no | [1](https://www.antirez.com/news/124) [2](https://arxiv.org/abs/2602.21833) |
| T01 | any as a compiler mute | yes | [1](https://arxiv.org/html/2602.17955) [2](https://arxiv.org/html/2602.17955v1) |
| T02 | Double assertion through unknown | no | [1](https://raw.githubusercontent.com/scanaislop/aislop/HEAD/docs/rules.md) [2](https://github.com/CodeDeficient/KarpeSlop) |
| T03 | No-op type assertion | yes | [1](https://raw.githubusercontent.com/typescript-eslint/typescript-eslint/main/packages/eslint-plugin/docs/rules/no-unnecessary-type-assertion.mdx) [2](https://typescript-eslint.io/rules/no-unnecessary-type-assertion) |
| T04 | Unvalidated cast on external data | no | [1](https://raw.githubusercontent.com/modem-dev/slop-scan/HEAD/src/rules/generic-record-casts/README.md) [2](https://raw.githubusercontent.com/typescript-eslint/typescript-eslint/main/packages/eslint-plugin/docs/rules/no-unsafe-type-assertion.mdx) |
| T05 | Non-null assertion instead of a fix | yes | [1](https://arxiv.org/html/2602.17955) [2](https://arxiv.org/html/2602.17955v1) |
| T06 | Over-fancy type machinery | no | [1](https://arxiv.org/html/2602.17955) |
| T07 | Annotation the initialiser already gives | yes | [1](https://raw.githubusercontent.com/typescript-eslint/typescript-eslint/main/packages/eslint-plugin/docs/rules/no-inferrable-types.mdx) [2](https://dev.to/pertrai1/i-analyzed-500-ai-coding-mistakes-and-built-an-eslint-plugin-to-catch-them-jme) |
| T08 | Type parameter used once | no | [1](https://raw.githubusercontent.com/typescript-eslint/typescript-eslint/main/packages/eslint-plugin/docs/rules/no-unnecessary-type-parameters.mdx) |
| T09 | Single-use or renaming type declaration | no | [1](https://raw.githubusercontent.com/scanaislop/aislop/HEAD/docs/rules.md) [2](https://gist.github.com/piazzatron/04b7d739110ff99c729b51652009f21f) |
| T10 | Duplicate type declaration across files | yes | [1](https://docs.scanaislop.com/reference/rules-reference) [2](https://raw.githubusercontent.com/scanaislop/aislop/HEAD/docs/rules.md) |
| T11 | Redundant union members | no | [1](https://raw.githubusercontent.com/typescript-eslint/typescript-eslint/main/packages/eslint-plugin/docs/rules/no-redundant-type-constituents.mdx) |
| T12 | Warning silenced, bug kept | no | [1](https://arxiv.org/html/2612.02421v2) [2](https://thai-lint.readthedocs.io/en/latest/lazy-ignores-linter/) |
| E01 | Empty or log-only catch | no | [1](https://arxiv.org/html/2612.02421v2) [2](https://arxiv.org/html/2603.28592) |
| E02 | Catch that returns a default | no | [1](https://arxiv.org/html/2612.02421v2) [2](https://arxiv.org/html/2603.28592) |
| E03 | Promise .catch with a throwaway default | yes | [1](https://raw.githubusercontent.com/modem-dev/slop-scan/HEAD/src/rules/promise-default-fallbacks/README.md) [2](https://github.com/modem-dev/slop-scan) |
| E04 | Catch that only rethrows | no | [1](https://raw.githubusercontent.com/eslint/eslint/main/docs/src/rules/no-useless-catch.md) [2](https://raw.githubusercontent.com/scanaislop/aislop/HEAD/docs/rules.md) |
| E05 | try/catch around code that cannot throw | no | [1](https://raw.githubusercontent.com/cursor/plugins/HEAD/cursor-team-kit/skills/deslop/SKILL.md) [2](https://www.anaconda.com/blog/deslopping-ai-code) |
| E06 | Speculative silent fallback path | yes | [1](https://seangoedecke.com/agents-and-fallbacks/) [2](https://dev.to/d3lm/what-makes-ai-generated-code-slop-40on) |
| E07 | Guards for states the types or callers already rule out | yes | [1](https://arxiv.org/html/2612.04613v2) [2](https://arxiv.org/html/2612.04613) |
| E08 | Optional chaining on a value that cannot be null | no | [1](https://raw.githubusercontent.com/typescript-eslint/typescript-eslint/main/packages/eslint-plugin/docs/rules/no-unnecessary-condition.mdx) [2](https://dev.to/tertiumnon/fallbacks-are-evil-5bh2) |
| E09 | Fallback for a required value | yes | [1](https://dev.to/tertiumnon/fallbacks-are-evil-5bh2) [2](https://raw.githubusercontent.com/scanaislop/aislop/HEAD/docs/rules.md) |
| E10 | Fallback that equals the missing value | yes | [1](https://raw.githubusercontent.com/typescript-eslint/typescript-eslint/main/packages/eslint-plugin/docs/rules/no-unnecessary-condition.mdx) |
| E11 | Useless fallback in object spread | no | [1](https://raw.githubusercontent.com/sindresorhus/eslint-plugin-unicorn/HEAD/docs/rules/no-useless-fallback-in-spread.md) |
| E12 | Empty-collection guard before iterating | yes | [1](https://arxiv.org/html/2603.24755) |
| E13 | Same check repeated at every layer | yes | [1](https://www.builder.io/blog/de-slop-ai-generated-codebase) [2](https://www.anaconda.com/blog/deslopping-ai-code) |
| E14 | Re-coercing a value that already has the type | yes | [1](https://raw.githubusercontent.com/scanaislop/aislop/HEAD/docs/rules.md) [2](https://docs.scanaislop.com/reference/rules-reference) |
| E15 | Copy-pasted unknown-error stringifier | yes | [1](https://raw.githubusercontent.com/modem-dev/slop-scan/HEAD/src/rules/stringified-unknown-errors/README.md) [2](https://kentcdodds.com/blog/get-a-catch-block-error-message-with-typescript) |
| E16 | Generic success envelope inside the app | yes | [1](https://raw.githubusercontent.com/modem-dev/slop-scan/HEAD/src/rules/generic-status-envelopes/README.md) [2](https://github.com/modem-dev/slop-scan) |
| E17 | Leftover or noisy console logging | yes | [1](https://arxiv.org/html/2604.09409v1) [2](https://dev.to/yuvrajangadsingh/i-scanned-a-1k-star-cursor-project-ai-code-doesnt-look-like-ai-code-anymore-1lck) |
| E18 | Second retry, queue or cache policy | yes | [1](https://dev.to/d3lm/what-makes-ai-generated-code-slop-40on) |
| E19 | Redundant promise plumbing | yes | [1](https://raw.githubusercontent.com/typescript-eslint/typescript-eslint/main/packages/eslint-plugin/docs/rules/return-await.mdx) [2](https://raw.githubusercontent.com/sindresorhus/eslint-plugin-unicorn/HEAD/docs/rules/no-useless-promise-resolve-reject.md) |
| E20 | async function with nothing to await | no | [1](https://raw.githubusercontent.com/typescript-eslint/typescript-eslint/main/packages/eslint-plugin/docs/rules/require-await.mdx) |
| R01 | Derived state kept in sync by an effect | yes | [1](https://react.dev/learn/you-might-not-need-an-effect.md) [2](https://react.dev/learn/you-might-not-need-an-effect) |
| R02 | Redundant or duplicated useState (no effect involved) | yes | [1](https://react.dev/learn/choosing-the-state-structure) |
| R03 | Boolean flag pile instead of one status | yes | [1](https://react.dev/learn/choosing-the-state-structure) |
| R04 | Prop mirrored into state | yes | [1](https://react.dev/learn/choosing-the-state-structure) [2](https://react.dev/learn/you-might-not-need-an-effect) |
| R05 | Reset-on-open or reset-on-prop-change effect | no | [1](https://react.dev/learn/you-might-not-need-an-effect) [2](https://github.com/NickvanDyke/eslint-plugin-react-you-might-not-need-an-effect) |
| R06 | Trigger state that fires an effect for an event | yes | [1](https://react.dev/learn/you-might-not-need-an-effect) [2](https://github.com/NickvanDyke/eslint-plugin-react-you-might-not-need-an-effect) |
| R07 | Effect chains | no | [1](https://react.dev/learn/you-might-not-need-an-effect) [2](https://github.com/NickvanDyke/eslint-plugin-react-you-might-not-need-an-effect) |
| R08 | Telling the parent through an effect | no | [1](https://react.dev/learn/you-might-not-need-an-effect) [2](https://github.com/NickvanDyke/eslint-plugin-react-you-might-not-need-an-effect) |
| R09 | State initialised by a mount effect | yes | [1](https://github.com/NickvanDyke/eslint-plugin-react-you-might-not-need-an-effect) [2](https://www.react.doctor/docs/rules) |
| R10 | useMemo around a cheap expression | yes | [1](https://react.dev/reference/react/useMemo) [2](https://www.react.doctor/docs/rules/react-doctor/no-usememo-simple-expression) |
| R11 | useCallback or memo with no consumer that cares | yes | [1](https://react.dev/reference/react/useCallback) [2](https://hn.jakechampion.name/reader/https://pavi2410.com/blog/post-react-compiler-coding-guide) |
| R12 | Hand memoisation while React Compiler is on | no | [1](https://react.dev/blog/2025/10/07/react-compiler-1) [2](https://react.dev/learn/react-compiler/introduction) |
| R13 | Memo defeated by a fresh dependency or prop | yes | [1](https://react.dev/reference/react/useMemo) [2](https://www.react.doctor/docs/rules) |
| R14 | Latest-value ref mirror | no | [1](https://bun.com/docs/lint/rules/bun/react-no-latest-value-ref) [2](https://react.dev/reference/eslint-plugin-react-hooks/lints/refs) |
| R15 | Component-wide mounted flag | no | [1](https://github.com/facebook/react/pull/22114) [2](https://dev.to/bradwestfall/react-ismounted-tricks-are-code-smell-25ej) |
| R16 | Silenced or faked dependency arrays | no | [1](https://react.dev/learn/removing-effect-dependencies) [2](https://www.react.doctor/docs/rules) |
| R17 | useEffectEvent used to dodge dependencies | no | [1](https://react.dev/reference/react/useEffectEvent) |
| R18 | State never rendered | yes | [1](https://www.react.doctor/docs/rules/react-doctor/rerender-state-only-in-handlers) |
| R19 | Hook that is not a hook, or wraps one line | yes | [1](https://react.dev/learn/reusing-logic-with-custom-hooks) |
| R20 | Pass-through wrapper component | no | [1](https://mspk.substack.com/p/you-dont-need-a-component-for-that) [2](https://www.builder.io/blog/de-slop-ai-generated-codebase) |
| R21 | Context provider for local or constant data | yes | [1](https://react.dev/learn/passing-data-deeply-with-context) |
| R22 | Constants passed as props or built in render | yes | [1](https://react.dev/learn/removing-effect-dependencies) [2](https://www.react.doctor/docs/rules) |
| R23 | Unused StyleSheet entries | no | [1](https://raw.githubusercontent.com/intellicode/eslint-plugin-react-native/HEAD/docs/rules/no-unused-styles.md) [2](https://github.com/intellicode/eslint-plugin-react-native) |
| R24 | Copy-pasted StyleSheet blocks across screens | yes | [1](https://dev.to/russel_melroydsouza_afb/how-to-vibe-check-an-ai-generated-react-native-codebase-before-you-ship-1j53) |
| R25 | Inline style and colour literal clutter | yes | [1](https://github.com/intellicode/eslint-plugin-react-native) [2](https://reactnative.dev/docs/stylesheet) |
| R26 | No-op React Native syntax | yes | [1](https://www.react.doctor/docs/rules) [2](https://github.com/intellicode/eslint-plugin-react-native) |
| R27 | Root providers the router already supplies | yes | [1](https://docs.expo.dev/router/migrate/from-react-navigation/) |
| R28 | Hand-rolled external store subscription | yes | [1](https://react.dev/learn/you-might-not-need-an-effect) [2](https://github.com/NickvanDyke/eslint-plugin-react-you-might-not-need-an-effect) |
| R29 | Magic setTimeout in UI code | no | own knowledge |
| R30 | Legacy React idioms carried from training data | no | [1](https://hn.jakechampion.name/reader/https://pavi2410.com/blog/post-react-compiler-coding-guide) |
| R31 | Needless arrow around a callback | no | own knowledge |
| R32 | Needless state machine or status enum | yes | own knowledge |
| A01 | Near-duplicate or reimplemented helper | yes | [1](https://arxiv.org/html/2601.21276) [2](https://dev.to/karishma_dev/common-problems-in-ai-generated-frontend-code-and-how-to-avoid-them-4kef) |
| A02 | Copy-pasted blocks and screen scaffolding | yes | [1](https://www.gitclear.com/write_only_mode_ai_research) [2](https://arxiv.org/html/2603.24755) |
| A03 | Unused variables, parameters and imports | yes | [1](https://arxiv.org/html/2603.28592) [2](https://arxiv.org/html/2508.14727v1) |
| A04 | Unused export, file, type or speculative function | yes | [1](https://arxiv.org/html/2603.28592) [2](https://arxiv.org/html/2602.17091) |
| A05 | Leftovers of abandoned attempts | yes | [1](https://arxiv.org/html/2607.18161) |
| A06 | Pass-through wrapper function | yes | [1](https://gabeorlanski.github.io/posts/slop-code-bench) [2](https://arxiv.org/html/2603.24755) |
| A07 | Premature single-use helper | yes | [1](https://arxiv.org/html/2610.36346) [2](https://gabeorlanski.github.io/posts/slop-code-bench) |
| A08 | Single-use named constant for an obvious value | yes | [1](https://www.anaconda.com/blog/deslopping-ai-code) |
| A09 | Assign-once-then-return variable | yes | [1](https://arxiv.org/html/2603.24755) [2](https://gist.github.com/piazzatron/04b7d739110ff99c729b51652009f21f) |
| A10 | God function that keeps absorbing branches | yes | [1](https://arxiv.org/html/2603.24755) [2](https://arxiv.org/html/2605.02741v1) |
| A11 | Else after return and if/else returning a boolean | no | [1](https://arxiv.org/html/2503.06327v3) [2](https://raw.githubusercontent.com/typescript-eslint/typescript-eslint/main/packages/eslint-plugin/docs/rules/no-unnecessary-condition.mdx) |
| A12 | Reinvented library or platform function | yes | [1](https://gabeorlanski.github.io/posts/slop-code-bench) [2](https://arxiv.org/html/2603.24755) |
| A13 | Options, parameters and features nobody uses | yes | [1](https://arxiv.org/html/2612.04613v2) [2](https://dev.to/tyson_cung/ai-loves-to-over-engineer-your-code-and-youre-letting-it-4p9m) |
| A14 | Parameter that always receives the same value | yes | [1](https://arxiv.org/html/2612.04613v2) |
| A15 | Interface or abstract layer with one implementation | no | [1](https://refactoring.guru/smells/speculative-generality) [2](https://luzkan.github.io/smells/speculative-generality) |
| A16 | Factory, registry or strategy map for one case | no | [1](https://refactoring.guru/smells/speculative-generality) [2](https://dev.to/tyson_cung/ai-loves-to-over-engineer-your-code-and-youre-letting-it-4p9m) |
| A17 | Config nobody sets | yes | own knowledge |
| A18 | Dead or constant feature flag | yes | [1](https://docs.scanaislop.com/reference/rules-reference) |
| A19 | Compatibility shim for code that never shipped | yes | [1](https://github.com/anthropics/claude-code/issues/2488) [2](https://news.ycombinator.com/item?id=47465415) |
| A20 | Old implementation left beside the new one | no | own knowledge |
| A21 | Test-only production code | yes | [1](https://knip.dev/features/production-mode) [2](https://knip.dev/reference/faq) |
| A22 | Barrel file with no public boundary | no | [1](https://dev.to/childrentime/barrel-files-why-indexts-re-exports-hurt-tree-shaking-nextjs-dev-memory-and-tsc-2026-3kpm) [2](https://www.atlassian.com/blog/atlassian-sharedering/faster-builds-when-removing-barrel-files) |
| A23 | Over-fragmented module | no | [1](https://github.com/modem-dev/slop-scan) [2](https://libraries.io/npm/slop-scan) |
| A24 | Excessive I/O: query or request per item | yes | [1](https://www.coderabbit.ai/blog/state-of-ai-vs-human-code-generation-report) [2](https://www.theregister.com/2025/12/17/ai_code_bugs/) |
| A25 | Naming and convention drift | yes | [1](https://www.coderabbit.ai/blog/state-of-ai-vs-human-code-generation-report) [2](https://arxiv.org/html/2510.03029v1) |
| A26 | Unexplained magic numbers | yes | [1](https://arxiv.org/html/2510.03029v1) |
| S01 | Index that repeats a PRIMARY KEY or UNIQUE constraint | no | [1](https://raw.githubusercontent.com/timescale/pg-aiguide/main/skills/design-postgres-tables/SKILL.md) [2](https://supabase.com/docs/guides/database/database-advisors) |
| S02 | Index that is a left prefix of a composite index | no | [1](https://raw.githubusercontent.com/timescale/pg-aiguide/main/skills/design-postgres-tables/SKILL.md) [2](https://code.djangoproject.com/ticket/32838) |
| S03 | Speculative index with no matching query | no | [1](https://www.red-gate.com/simple-talk/databases/i-let-copilot-build-my-database-heres-what-i-learned-and-everything-id-do-differently-next-time/) [2](https://supabase.com/docs/guides/database/database-advisors) |
| S04 | Overlapping permissive RLS policies | no | [1](https://supabase.com/docs/guides/database/database-advisors) [2](https://supabase.com/docs/guides/database/postgres/row-level-security) |
| S05 | RLS policy written for service_role | no | [1](https://supabase.com/docs/guides/troubleshooting/why-is-my-service-role-key-client-getting-rls-errors-or-not-returning-data-7_1K9z) [2](https://supabase.com/docs/guides/database/postgres/row-level-security) |
| S06 | WITH CHECK that copies USING word for word | no | [1](https://supabase.com/docs/guides/database/postgres/row-level-security) |
| S07 | Null guard on auth.uid() beside an equality test | no | [1](https://supabase.com/docs/guides/database/postgres/row-level-security) |
| S08 | Policy that always passes | no | [1](https://supabase.com/docs/guides/database/database-advisors) [2](https://www.guardlayer.io/blog/supabase-service-role-key-not-bypassing-rls) |
| S09 | updated_at column or trigger nothing reads, or that competes with the app | no | [1](https://www.red-gate.com/simple-talk/databases/i-let-copilot-build-my-database-heres-what-i-learned-and-everything-id-do-differently-next-time/) |
| S10 | Speculative columns, tables, enum values or functions | yes | [1](https://www.red-gate.com/simple-talk/databases/i-let-copilot-build-my-database-heres-what-i-learned-and-everything-id-do-differently-next-time/) [2](https://www.red-gate.com/simple-talk/ai/what-really-happens-when-you-let-ai-design-your-database-schema-everything-you-should-know/) |
| S11 | Redundant keywords piled onto a primary key | no | [1](https://raw.githubusercontent.com/timescale/pg-aiguide/main/skills/design-postgres-tables/SKILL.md) |
| S12 | Double-guarded migrations | yes | [1](https://docs.expo.dev/versions/latest/sdk/sqlite/) |
| S13 | Verification SELECTs, sample rows and rollback notes in SQL files | no | [1](https://www.red-gate.com/simple-talk/databases/i-let-copilot-build-my-database-heres-what-i-learned-and-everything-id-do-differently-next-time/) |
| S14 | Superseded functions and overloads left by later migrations | yes | [1](https://raw.githubusercontent.com/timescale/pg-aiguide/main/skills/design-postgres-tables/SKILL.md) [2](https://supabase.com/docs/guides/database/database-advisors) |
| X01 | JUDGING RULE: test with no nameable bug | no | [1](https://blog.ploeh.dk/2026/01/26/ai-generated-tests-as-ceremony/) [2](https://dev.to/promptqa/your-ai-wrote-40-tests-how-many-can-fail-b8a) |
| X02 | Mirrored logic in the expected value | no | [1](https://raw.githubusercontent.com/easy-software-ufal/catalog-test-smells/main/docs/source/Code%20related/In%20association%20with%20production%20code/Test%20Tautology.rst) [2](https://qaskills.sh/blog/reviewing-ai-generated-tests-checklist-2026) |
| X03 | Test runs a local copy of the code | no | own knowledge |
| X04 | Self-comparison or always-true assertion | no | [1](https://testsmells.org/pages/testsmells.html) [2](https://arxiv.org/html/2410.10628v2) |
| X05 | Asserting a constant equals the literal it is defined as | no | [1](https://dev.to/usapopopooon/should-test-expected-values-come-from-the-same-place-as-the-implementation-1lnk) [2](https://lobste.rs/s/lsk3gq/ply_build_cross_platform_apps_rust) |
| X06 | Test that greps the source code | no | [1](https://github.com/fh1m/mongla_ws/issues/22) [2](https://github.com/NousResearch/hermes-agent/issues/97729) |
| X07 | Structural existence test | no | [1](https://enterprisecraftsmanship.com/posts/structural-inspection/) [2](https://spin.atomicobject.com/replace-unit-test-types/) |
| X08 | Weak assertion that accepts wrong answers | no | [1](https://arxiv.org/html/2606.18168v1) [2](https://arxiv.org/html/2410.10628v2) |
| X09 | Assertion-free test | no | [1](https://arxiv.org/html/2606.18168v1) [2](https://arxiv.org/html/2410.10628v2) |
| X10 | Assertion that may never run | no | [1](https://raw.githubusercontent.com/jest-community/eslint-plugin-jest/main/docs/rules/no-conditional-expect.md) [2](https://testsmells.org/pages/testsmells.html) |
| X11 | Un-awaited assert.rejects or floating async check | no | [1](https://nodejs.org/api/assert.html) [2](https://nodejs.org/api/test.html) |
| X12 | Catch-all throws check, or a string used as the matcher | no | [1](https://nodejs.org/api/assert.html) [2](https://nodejs.org/download/release/v10.23.3/docs/api/assert.html) |
| X13 | doesNotThrow / doesNotReject wrapper | no | [1](https://nodejs.org/api/assert.html) |
| X14 | Loose node:assert comparisons | no | [1](https://nodejs.org/api/assert.html) |
| X15 | Testing the mock | no | [1](https://dev.to/promptqa/your-ai-wrote-40-tests-how-many-can-fail-b8a) [2](https://qaskills.sh/blog/reviewing-ai-generated-tests-checklist-2026) |
| X16 | Over-mocking what could run for real | no | [1](https://arxiv.org/html/2602.00409v1) [2](https://codex.danielvaughan.com/2026/05/02/over-mocked-tests-agent-generated-test-quality-codex-cli-realistic-testing/) |
| X17 | Change-detector test (asserts the call sequence) | no | [1](https://testing.googleblog.com/2015/01/testing-on-toilet-change-detector-tests.html) [2](https://enterprisecraftsmanship.com/posts/structural-inspection/) |
| X18 | Testing the language, library or database engine | yes | [1](https://coderwall.com/p/45wycg/don-t-unit-test-third-party-code) [2](https://medium.com/swlh/the-continuous-value-of-learning-tests-85a59e8bc03c) |
| X19 | Duplicate cases that exercise the same branch | yes | [1](https://arxiv.org/html/2410.10628v2) [2](https://arxiv.org/pdf/2305.00418) |
| X20 | Same behaviour re-tested in another file or layer | yes | [1](https://origo.prose.sh/high-coverage-zero-signal) [2](https://daily.dev/posts/why-duplicate-unit-tests-are-undermining-test-quality-in-the-age-of-ai-o4g4qm5cs) |
| X21 | Duplicate or subsumed assertions inside one test | yes | [1](https://arxiv.org/html/2410.10628v2) [2](https://testsmells.org/pages/testsmells.html) |
| X22 | Low-consequence test of trivial code | yes | [1](https://stackoverflow.blog/2026/11/13/your-coding-agent-shouldn-t-grade-its-own-homework/) [2](https://byteiota.com/ai-unit-tests-coding-agents/) |
| X23 | Runtime test for something TypeScript already guarantees | yes | [1](https://spin.atomicobject.com/replace-unit-test-types/) [2](https://dev.to/adamant127/comment/fj19) |
| X24 | Tombstone test for removed code | no | [1](https://huggingface.co/spaces/VibecoderMcSwaggins/DeepBoner/blob/4b245e37f3d0cce249c3615728462ff3d414a8f9/tests/unit/tools/test_websearch_removed.py) |
| X25 | Snapshot junk | no | [1](https://kentcdodds.com/blog/effective-snapshot-testing) [2](https://developer.wordpress.org/block-editor/contributors/code/testing-overview/e2e/overusing-snapshots/) |
| X26 | SQL policy or schema test that only checks existence | no | [1](https://supabase.com/docs/guides/database/postgres/testing-row-level-security.md) [2](https://supabase.com/docs/guides/database/extensions/pgtap) |
| X27 | Happy-path padding | no | [1](https://arxiv.org/abs/2610.32548) [2](https://dev.to/promptqa/your-ai-wrote-40-tests-how-many-can-fail-b8a) |
| X28 | Over-long, vague or mismatched test names | yes | [1](https://testing.googleblog.com/2014/10/testing-on-toilet-writing-descriptive.html) [2](https://qaskills.sh/blog/reviewing-ai-generated-tests-checklist-2026) |
| X29 | Skipped, todo, only or never-run tests | no | [1](https://nodejs.org/api/test.html) [2](https://dev.to/promptqa/your-ai-wrote-40-tests-how-many-can-fail-b8a) |
| I01 | Dependency nothing imports | yes | [1](https://knip.dev/typescript/unused-dependencies) [2](https://knip.dev/reference/known-issues) |
| I02 | Dead, duplicated or template package.json scripts | yes | own knowledge |
| I03 | npm publishing boilerplate and stale overrides in a private app | no | [1](https://owasp.org/cve-lite-cli/docs/override-hygiene) [2](https://docs.expo.dev/more/expo-cli/) |
| I04 | app.json keys that restate a default or no longer exist | yes | [1](https://docs.expo.dev/versions/v57.0.0/config/app/) [2](https://docs.expo.dev/guides/new-architecture/) |
| I05 | Permissions and usage strings listed by hand though plugins add them | no | [1](https://docs.expo.dev/guides/permissions/) |
| I06 | eas.json profiles and options that are defaults or never used | yes | [1](https://docs.expo.dev/eas/json/) |
| I07 | Kitchen-sink .gitignore | yes | [1](https://github.com/github/gitignore) [2](https://coderbyheart.com/clean-gitignore-files) |
| I08 | Workflow inputs that spell out the default | no | [1](https://github.com/actions/checkout) |
| I09 | Hand-rolled actions/cache where setup-node already caches | no | [1](https://arxiv.org/html/2611.14963) [2](https://github.com/actions/setup-node) |
| I10 | CI steps the job did not need | no | [1](https://arxiv.org/html/2507.17165v1) |
| I11 | Echo, emoji and step-summary theatre in shell steps | no | own knowledge |
| I12 | CI checks that cannot fail | no | [1](https://arxiv.org/html/2612.02421v2) |
| I13 | set -e at the top of a run step | no | [1](https://github.com/github/docs/issues/23853) [2](https://github.com/actions/runner/blob/main/docs/adrs/0277-run-action-shell-options.md) |
| I14 | Copy-paste matrix, triggers and branches that do not exist here | no | [1](https://arxiv.org/html/2611.14963) |
| I15 | Workflow permissions broader than the job uses | no | [1](https://docs.zizmor.sh/audits/) [2](https://github.com/actions/checkout) |
| D01 | Leftover summary, audit and report files | yes | [1](https://www.thoughtworks.com/radar/techniques/ai-driven-documentation-sprawl) [2](https://forum.cursor.com/t/why-does-claude-in-cursor-keep-creating-markdown-work-summary-files/150420) |
| D02 | Plan or spec that outlived its implementation | yes | [1](https://dev.to/connectengine/i-rewrote-16-plans-from-scratch-the-code-was-fine-the-plans-were-rotting-53ji) [2](https://docs.plannotator.ai/learn/code-context/living-documentation-for-ai-agents) |
| D03 | Init fossils, blind references and conflicting doc rules | yes | [1](https://arxiv.org/html/2606.15828) |
| D04 | Overcomplete README | yes | [1](https://hackernoon.com/treat-ai-generated-readmes-like-first-drafts) |
| D05 | Formatting used as effort in markdown | no | [1](https://www.anaconda.com/blog/deslopping-ai-prose) [2](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing) |
| D06 | Bloated or contradictory agent instruction files | no | [1](https://arxiv.org/html/2606.15828) [2](https://arxiv.org/html/2602.11988) |
| U01 | Uppercase tracked eyebrow label above a heading | yes | [1](https://gist.github.com/birep/bb865b2799d3f86d55fde62d7911afbb) [2](https://github.com/pbakaus/impeccable/pull/129) |
| U02 | Subtitle or helper line that restates the heading or control | yes | [1](https://github.com/its-ahoh/codey/pull/488) [2](https://github.com/abhishek21lift-oss/619-erp-frontend/pull/450) |
| U03 | Settings text that argues for the setting | yes | [1](https://github.com/ccgauvin94/grouse/issues/48) |
| U04 | Reassurance and defensive copy | no | [1](https://github.com/warrendeanlangeveldt/code-kit/issues/190) |
| U05 | Leaked implementation or prompt context in user copy | yes | [1](https://gist.github.com/birep/bb865b2799d3f86d55fde62d7911afbb) |
| U06 | Permanent status pill or badge for the normal state | yes | [1](https://gist.github.com/birep/bb865b2799d3f86d55fde62d7911afbb) [2](https://flaviocopes.com/unslop-ui/) |
| U07 | Stacked or redundant banners for one condition | yes | [1](https://vinoths.vercel.app/blogs/ui-ux-checklist-vibe-coded-applications) [2](https://flaviocopes.com/unslop-ui/) |
| U08 | Confirmation dialog for a routine or recoverable action | no | [1](https://developer.apple.com/design/human-interface-guidelines/alerts.md) [2](https://www.nngroup.com/articles/confirmation-dialog/) |
| U09 | Generic 'Are you sure?' dialog wording | no | [1](https://developer.apple.com/design/human-interface-guidelines/alerts.md) [2](https://www.apollographql.com/docs/ux-writing-style-guide) |
| U10 | Information-only modal alert | yes | [1](https://developer.apple.com/design/human-interface-guidelines/alerts.md) |
| U11 | Success toast when the screen already shows the result | no | [1](https://www.canva.dev/docs/apps/design-guidelines/toasts.md) [2](https://eui.elastic.co/pr_8488/new-docs/docs/display/toast/guidelines) |
| U12 | Over-explained empty state | yes | [1](https://github.com/abhishek21lift-oss/619-erp-frontend/pull/450) [2](https://www.apollographql.com/docs/ux-writing-style-guide) |
| U13 | Gesture instructions for obvious controls | no | [1](https://gist.github.com/birep/bb865b2799d3f86d55fde62d7911afbb) [2](https://developer.apple.com/design/human-interface-guidelines/alerts.md) |
| U14 | Card inside card and boxes around everything | no | [1](https://gist.github.com/birep/bb865b2799d3f86d55fde62d7911afbb) [2](https://github.com/az9713/impeccable-tutorial/blob/main/docs/concepts/design-laws-and-anti-patterns.md) |
| U15 | Icon in a tinted rounded tile | yes | [1](https://github.com/az9713/impeccable-tutorial/blob/main/docs/concepts/design-laws-and-anti-patterns.md) [2](https://botmonster.com/web-dev/impeccable-design-detector-rules-59-ai-design-tells/) |
| U16 | Default indigo/violet palette, decorative gradients and glow | no | [1](https://gist.github.com/birep/bb865b2799d3f86d55fde62d7911afbb) [2](https://raw.githubusercontent.com/wiki/Laith0003/ux-skill/Anti-AI-slop-ban-list.md) |
| U17 | Coloured left stripe on cards and callouts | no | [1](https://github.com/az9713/impeccable-tutorial/blob/main/docs/concepts/design-laws-and-anti-patterns.md) [2](https://flaviocopes.com/unslop-ui/) |
| U18 | Unrequested stat cards and repeated metadata | yes | [1](https://flaviocopes.com/unslop-ui/) [2](https://github.com/az9713/impeccable-tutorial/blob/main/docs/concepts/design-laws-and-anti-patterns.md) |
| U19 | Emoji and mixed glyphs as icons | yes | [1](https://gist.github.com/birep/bb865b2799d3f86d55fde62d7911afbb) [2](https://raw.githubusercontent.com/wiki/Laith0003/ux-skill/Anti-AI-slop-ban-list.md) |
| U20 | Em-dash asides in UI strings and docs | yes | [1](https://ai.satyajit.si/articles/impeccable-design-skill) [2](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing) |
| U21 | Hype words and slogans on working screens | no | [1](https://gist.github.com/birep/bb865b2799d3f86d55fde62d7911afbb) [2](https://raw.githubusercontent.com/wiki/Laith0003/ux-skill/Anti-AI-slop-ban-list.md) |
| U22 | Chirpy filler: exclamation marks, please, just, simply, oops | no | [1](https://www.apollographql.com/docs/ux-writing-style-guide) |
| U23 | Accessibility props that repeat visible text | no | [1](https://reactnative.dev/docs/accessibility) [2](https://docs.deque.com/devtools-mobile/2025.7.2/en/ios-meaningful-accessible-name) |
| U24 | Claims about state the screen cannot verify | yes | [1](https://github.com/ccgauvin94/grouse/issues/48) |
| U25 | Rationale for a rule shown beside the rule | yes | [1](https://github.com/warrendeanlangeveldt/code-kit/issues/190) |
| U26 | Hand-built version of a platform control | yes | [1](https://impeccable.style/gallery) |
| U27 | Warm-cream, serif and mono 'tasteful' default | no | [1](https://gist.github.com/birep/bb865b2799d3f86d55fde62d7911afbb) |
