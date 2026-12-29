import * as Crypto from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';
import { nowIso } from '../lib/dates';
import {
  CASHBACK_CLAIMS_SQL,
  cashbackClaims,
  HAS_ANY_CLAIM_SQL,
  NET_NZD_SQL,
  type CashbackClaim,
} from '../lib/cashback';
import { round2 } from '../lib/money';
import { IS_PRETRIP_SQL } from '../lib/pretrip';
import type {
  Category,
  CategoryBudget,
  Expense,
  FxRate,
  CashbackSource,
  CashbackStatus,
  SyncColumns,
  Trip,
  TripLeg,
  TripMember,
} from './types';
import { runWrite, writeTransaction } from './writeQueue';

function newId(): string {
  return Crypto.randomUUID();
}

/**
 * Trip join codes are typed in by hand, so the alphabet omits characters that
 * are easy to confuse (0/O, 1/I).
 */
function generateJoinCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  const bytes = Crypto.getRandomBytes(8);
  for (let i = 0; i < 8; i++) {
    out += alphabet[bytes[i] % alphabet.length];
    if (i === 3) out += '-';
  }
  return out;
}

/**
 * The timestamp for a local write. Each statement must also set `dirty = 1` itself,
 * or sync never sends the row.
 */
function touch() {
  return { updated_at: nowIso(), dirty: 1 };
}

// ---------------------------------------------------------------- trips

export async function listTrips(db: SQLiteDatabase): Promise<Trip[]> {
  return db.getAllAsync<Trip>(
    'SELECT * FROM trips WHERE deleted_at IS NULL ORDER BY start_date DESC'
  );
}

export async function getTrip(db: SQLiteDatabase, id: string): Promise<Trip | null> {
  return db.getFirstAsync<Trip>('SELECT * FROM trips WHERE id = ? AND deleted_at IS NULL', id);
}

export type TripInput = Omit<Trip, keyof SyncColumns | 'id' | 'join_code'>;

export async function createTrip(db: SQLiteDatabase, input: TripInput): Promise<Trip> {
  const t = touch();
  const trip: Trip = {
    id: newId(),
    join_code: generateJoinCode(),
    deleted_at: null,
    ...input,
    ...t,
  };
  await runWrite(
    db,
    `INSERT INTO trips (id, name, start_date, end_date, total_budget_nzd, join_code, trip_type, updated_at, deleted_at, dirty)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, 1)`,
    trip.id,
    trip.name,
    trip.start_date,
    trip.end_date,
    trip.total_budget_nzd,
    trip.join_code,
    trip.trip_type,
    trip.updated_at
  );
  return trip;
}

export async function updateTrip(db: SQLiteDatabase, id: string, input: TripInput) {
  const t = touch();
  await runWrite(
    db,
    `UPDATE trips SET name = ?, start_date = ?, end_date = ?, total_budget_nzd = ?,
     trip_type = ?, updated_at = ?, dirty = 1 WHERE id = ?`,
    input.name,
    input.start_date,
    input.end_date,
    input.total_budget_nzd,
    input.trip_type,
    t.updated_at,
    id
  );
}

/**
 * Keeps a single-country trip's one leg in sync with the trip dates and chosen
 * country, so expenses always resolve a leg no matter when they are logged.
 */
export async function syncSingleCountryLeg(
  db: SQLiteDatabase,
  tripId: string,
  country: { country_code: string; currency_code: string },
  startDate: string,
  endDate: string
) {
  const existing = await listLegs(db, tripId);
  const [keep, ...extras] = existing;

  await upsertLeg(db, {
    id: keep?.id,
    trip_id: tripId,
    country_code: country.country_code,
    currency_code: country.currency_code,
    start_date: startDate,
    end_date: endDate,
  });

  // Switching a multi-country trip to single-country leaves stale legs behind.
  for (const extra of extras) await deleteLeg(db, extra.id);
}

/**
 * Soft delete. The row stays so the sync engine can propagate the deletion to
 * the other device; a hard delete would simply reappear on the next pull.
 */
export async function deleteTrip(db: SQLiteDatabase, id: string) {
  const t = touch();
  await writeTransaction(db, async () => {
    // Membership is deliberately left intact. RLS scopes every other table
    // through trip_members, so revoking your own membership here would lock the
    // sync engine out of pushing the very deletion it is trying to send.
    for (const table of ['expenses', 'trip_legs', 'category_budgets']) {
      await db.runAsync(
        `UPDATE ${table} SET deleted_at = ?, updated_at = ?, dirty = 1 WHERE trip_id = ?`,
        t.updated_at,
        t.updated_at,
        id
      );
    }
    await db.runAsync(
      'UPDATE trips SET deleted_at = ?, updated_at = ?, dirty = 1 WHERE id = ?',
      t.updated_at,
      t.updated_at,
      id
    );
  });
}

// ---------------------------------------------------------------- legs

export async function listLegs(db: SQLiteDatabase, tripId: string): Promise<TripLeg[]> {
  return db.getAllAsync<TripLeg>(
    'SELECT * FROM trip_legs WHERE trip_id = ? AND deleted_at IS NULL ORDER BY start_date',
    tripId
  );
}

/** The leg whose date range contains `date`; the earlier one when two legs share a border day. */
export async function findLegForDate(
  db: SQLiteDatabase,
  tripId: string,
  date: string
): Promise<TripLeg | null> {
  return db.getFirstAsync<TripLeg>(
    `SELECT * FROM trip_legs WHERE trip_id = ? AND deleted_at IS NULL
     AND start_date <= ? AND end_date >= ? ORDER BY start_date LIMIT 1`,
    tripId,
    date,
    date
  );
}

export async function upsertLeg(
  db: SQLiteDatabase,
  leg: Omit<TripLeg, keyof SyncColumns | 'id'> & { id?: string }
) {
  const t = touch();
  const id = leg.id ?? newId();
  await runWrite(
    db,
    `INSERT INTO trip_legs (id, trip_id, country_code, currency_code, start_date, end_date, updated_at, deleted_at, dirty)
     VALUES (?, ?, ?, ?, ?, ?, ?, NULL, 1)
     ON CONFLICT(id) DO UPDATE SET country_code = excluded.country_code,
       currency_code = excluded.currency_code, start_date = excluded.start_date,
       end_date = excluded.end_date, updated_at = excluded.updated_at, dirty = 1`,
    id,
    leg.trip_id,
    leg.country_code,
    leg.currency_code,
    leg.start_date,
    leg.end_date,
    t.updated_at
  );
  return id;
}

export async function deleteLeg(db: SQLiteDatabase, id: string) {
  const t = touch();
  await runWrite(
    db,
    'UPDATE trip_legs SET deleted_at = ?, updated_at = ?, dirty = 1 WHERE id = ?',
    t.updated_at,
    t.updated_at,
    id
  );
}

// ---------------------------------------------------------------- budgets

export async function listCategoryBudgets(
  db: SQLiteDatabase,
  tripId: string
): Promise<CategoryBudget[]> {
  return db.getAllAsync<CategoryBudget>(
    'SELECT * FROM category_budgets WHERE trip_id = ? AND deleted_at IS NULL',
    tripId
  );
}

export async function setCategoryBudget(
  db: SQLiteDatabase,
  tripId: string,
  category: Category,
  amount: number
) {
  await runWrite(
    db,
    `INSERT INTO category_budgets (id, trip_id, category, budget_nzd, updated_at, deleted_at, dirty)
     VALUES (?, ?, ?, ?, ?, NULL, 1)
     ON CONFLICT(trip_id, category) DO UPDATE SET budget_nzd = excluded.budget_nzd,
       deleted_at = NULL, updated_at = excluded.updated_at, dirty = 1`,
    newId(),
    tripId,
    category,
    amount,
    touch().updated_at
  );
}

// ---------------------------------------------------------------- members

export async function listMembers(db: SQLiteDatabase, tripId: string): Promise<TripMember[]> {
  return db.getAllAsync<TripMember>(
    'SELECT * FROM trip_members WHERE trip_id = ? AND deleted_at IS NULL ORDER BY display_name',
    tripId
  );
}

export async function upsertMember(
  db: SQLiteDatabase,
  member: { trip_id: string; user_id: string; display_name: string }
) {
  await runWrite(
    db,
    `INSERT INTO trip_members (id, trip_id, user_id, display_name, updated_at, deleted_at, dirty)
     VALUES (?, ?, ?, ?, ?, NULL, 1)
     ON CONFLICT(trip_id, user_id) DO UPDATE SET display_name = excluded.display_name,
       deleted_at = NULL, updated_at = excluded.updated_at, dirty = 1`,
    newId(),
    member.trip_id,
    member.user_id,
    member.display_name,
    touch().updated_at
  );
}

// ---------------------------------------------------------------- expenses

export interface ExpenseFilter {
  category?: Category | null;
  countryCode?: string | null;
  search?: string | null;
}

export async function listExpenses(
  db: SQLiteDatabase,
  tripId: string,
  filter: ExpenseFilter = {}
): Promise<Expense[]> {
  const where: string[] = ['trip_id = ?', 'deleted_at IS NULL'];
  const params: (string | number)[] = [tripId];

  if (filter.category) {
    where.push('category = ?');
    params.push(filter.category);
  }
  if (filter.countryCode) {
    where.push('country_code = ?');
    params.push(filter.countryCode);
  }
  const rows = await db.getAllAsync<Expense>(
    `SELECT * FROM expenses WHERE ${where.join(' AND ')} ORDER BY local_date DESC, spent_at DESC`,
    params
  );

  // Matched here because SQLite's LOWER() leaves accented capitals alone.
  const search = filter.search?.toLowerCase();
  return search ? rows.filter((e) => e.description.toLowerCase().includes(search)) : rows;
}

/**
 * Every country this trip has spending in, ignoring any active filter. Filter
 * chips built from the filtered list would collapse to the chosen country and
 * lose the "All" chip that clears it.
 */
export async function listUsedCountryCodes(
  db: SQLiteDatabase,
  tripId: string
): Promise<string[]> {
  const rows = await db.getAllAsync<{ country_code: string }>(
    `SELECT DISTINCT country_code FROM expenses
     WHERE trip_id = ? AND deleted_at IS NULL ORDER BY country_code`,
    tripId
  );
  return rows.map((r) => r.country_code);
}

export async function getExpense(db: SQLiteDatabase, id: string): Promise<Expense | null> {
  return db.getFirstAsync<Expense>(
    'SELECT * FROM expenses WHERE id = ? AND deleted_at IS NULL',
    id
  );
}

/** Newest expenses only: `listExpenses` has no LIMIT and loads the whole ledger. */
export async function listRecentExpenses(
  db: SQLiteDatabase,
  tripId: string,
  limit: number
): Promise<Expense[]> {
  return db.getAllAsync<Expense>(
    `SELECT * FROM expenses WHERE trip_id = ? AND deleted_at IS NULL
     ORDER BY local_date DESC, spent_at DESC LIMIT ?`,
    tripId,
    limit
  );
}

/**
 * The latest-dated trip-day expense, which the add form copies its country,
 * currency and leg from. Pretrip rows are skipped: they are always filed under
 * New Zealand.
 */
export async function getLatestExpense(
  db: SQLiteDatabase,
  tripId: string
): Promise<Expense | null> {
  return db.getFirstAsync<Expense>(
    `SELECT * FROM expenses WHERE trip_id = ? AND deleted_at IS NULL AND is_pretrip = 0
     ORDER BY local_date DESC, spent_at DESC LIMIT 1`,
    tripId
  );
}

export type ExpenseInput = Omit<Expense, keyof SyncColumns | 'id'>;

/** Every column an expense save writes. The round-trip test fails if one is missing. */
const EXPENSE_COLUMNS = [
  'trip_id',
  'leg_id',
  'country_code',
  'category',
  'description',
  'amount',
  'currency',
  'rate_to_nzd',
  'amount_nzd',
  'spent_at',
  'local_date',
  'is_pretrip',
  'paid_by',
  'shopback_type',
  'shopback_value',
  'shopback_amount',
  'shopback_amount_nzd',
  'shopback_status',
  'shopback_confirmed_at',
  'card_value',
  'card_amount',
  'card_amount_nzd',
  'card_status',
  'card_confirmed_at',
  'fx_fee_pct',
] as const satisfies readonly (keyof ExpenseInput)[];

export async function createExpense(db: SQLiteDatabase, input: ExpenseInput): Promise<string> {
  const id = newId();
  await runWrite(
    db,
    `INSERT INTO expenses (id, ${EXPENSE_COLUMNS.join(', ')}, updated_at, deleted_at, dirty)
     VALUES (?, ${EXPENSE_COLUMNS.map(() => '?').join(', ')}, ?, NULL, 1)`,
    id,
    ...EXPENSE_COLUMNS.map((column) => input[column]),
    touch().updated_at
  );
  return id;
}

export async function updateExpense(db: SQLiteDatabase, id: string, input: ExpenseInput) {
  await runWrite(
    db,
    `UPDATE expenses SET ${EXPENSE_COLUMNS.map((column) => `${column} = ?`).join(', ')},
      updated_at = ?, dirty = 1 WHERE id = ?`,
    ...EXPENSE_COLUMNS.map((column) => input[column]),
    touch().updated_at,
    id
  );
}

/**
 * Confirm, cancel, or reopen one scheme's claim without rewriting the expense
 * or disturbing the other scheme's claim on the same purchase.
 */
export async function updateCashbackStatus(
  db: SQLiteDatabase,
  id: string,
  source: CashbackSource,
  status: CashbackStatus
) {
  const t = touch();
  const confirmedAt = status === 'confirmed' ? t.updated_at : null;

  // A card claim logged before the two schemes could coexist still sits in the
  // shopback_* columns, so which pair to write is a property of the row rather
  // than of the source alone.
  const row = await db.getFirstAsync<{
    card_value: number | null;
    card_amount_nzd: number | null;
  }>('SELECT card_value, card_amount_nzd FROM expenses WHERE id = ?', id);
  const inCardColumns =
    source === 'card' && (row?.card_value != null || row?.card_amount_nzd != null);

  const prefix = inCardColumns ? 'card' : 'shopback';

  await runWrite(
    db,
    `UPDATE expenses SET ${prefix}_status = ?, ${prefix}_confirmed_at = ?,
      updated_at = ?, dirty = 1 WHERE id = ?`,
    status,
    confirmedAt,
    t.updated_at,
    id
  );
}

export interface CashbackClaimRow extends CashbackClaim {
  expense: Expense;
}

/**
 * Every cashback claim on a trip, one row per claim rather than per expense —
 * a purchase that went through ShopBack and was paid on the card is two claims
 * with their own statuses, and each is confirmed or cancelled on its own.
 */
export async function listCashbackClaims(
  db: SQLiteDatabase,
  tripId: string
): Promise<CashbackClaimRow[]> {
  const rows = await db.getAllAsync<Expense>(
    `SELECT * FROM expenses
     WHERE trip_id = ? AND deleted_at IS NULL
       AND ${HAS_ANY_CLAIM_SQL}
     ORDER BY local_date DESC, spent_at DESC`,
    tripId
  );

  const claims = rows.flatMap((expense) =>
    cashbackClaims(expense).map((claim) => ({ ...claim, expense }))
  );

  // Pending first: those are the ones still waiting on a decision. Array.sort
  // is stable, so the date ordering from the query survives within each group.
  const rank: Record<CashbackStatus, number> = { pending: 0, confirmed: 1, cancelled: 2 };
  return claims.sort((a, b) => rank[a.status] - rank[b.status]);
}

/** Pending and confirmed cashback across the trip, for the Home card. */
export async function cashbackSummary(
  db: SQLiteDatabase,
  tripId: string
): Promise<{ pending_nzd: number; confirmed_nzd: number }> {
  const row = await db.getFirstAsync<{ pending_nzd: number; confirmed_nzd: number }>(
    `SELECT TOTAL(CASE WHEN status = 'pending' THEN nzd END) AS pending_nzd,
            TOTAL(CASE WHEN status = 'confirmed' THEN nzd END) AS confirmed_nzd
     FROM (${CASHBACK_CLAIMS_SQL}) AS claims`,
    tripId,
    tripId
  );
  return row ?? { pending_nzd: 0, confirmed_nzd: 0 };
}

export async function deleteExpense(db: SQLiteDatabase, id: string) {
  const t = touch();
  await runWrite(
    db,
    'UPDATE expenses SET deleted_at = ?, updated_at = ?, dirty = 1 WHERE id = ?',
    t.updated_at,
    t.updated_at,
    id
  );
}

// ---------------------------------------------------------------- aggregates

export async function totalSpentNzd(db: SQLiteDatabase, tripId: string): Promise<number> {
  const row = await db.getFirstAsync<{ total: number | null }>(
    `SELECT SUM(${NET_NZD_SQL}) AS total FROM expenses WHERE trip_id = ? AND deleted_at IS NULL`,
    tripId
  );
  // Float residue would make a trip spent exactly to budget read as over it.
  return round2(row?.total ?? 0);
}

export interface ConversionFeeSummary {
  /** What the card's conversion fees have cost across the trip, in NZD. */
  fees_nzd: number;
  /** Gross spend that carried a fee, and gross spend that did not. */
  with_fee_nzd: number;
  without_fee_nzd: number;
}

/**
 * The trip's conversion fees, and gross spend split by whether one was recorded.
 *
 * Rows logged before fees were tracked hold theirs inside `amount_nzd` with no
 * `fx_fee_pct`. They land in `without_fee_nzd`: reading the gap from the
 * mid-market rate as a fee would be a guess. Rounded per row like `fxFeeNzd`,
 * though SQL and JS can land a cent apart on an exact half-cent.
 */
export async function conversionFeeSummary(
  db: SQLiteDatabase,
  tripId: string
): Promise<ConversionFeeSummary> {
  const row = await db.getFirstAsync<{
    fees_nzd: number | null;
    with_fee_nzd: number | null;
    without_fee_nzd: number | null;
  }>(
    `SELECT
       SUM(CASE WHEN fx_fee_pct IS NOT NULL
             THEN ROUND(amount_nzd - amount * rate_to_nzd, 2) ELSE 0 END) AS fees_nzd,
       SUM(CASE WHEN fx_fee_pct IS NOT NULL THEN amount_nzd ELSE 0 END) AS with_fee_nzd,
       SUM(CASE WHEN fx_fee_pct IS NULL THEN amount_nzd ELSE 0 END) AS without_fee_nzd
     FROM expenses
     WHERE trip_id = ? AND deleted_at IS NULL`,
    tripId
  );

  return {
    fees_nzd: round2(row?.fees_nzd ?? 0),
    with_fee_nzd: round2(row?.with_fee_nzd ?? 0),
    without_fee_nzd: round2(row?.without_fee_nzd ?? 0),
  };
}

export async function spentByCategory(
  db: SQLiteDatabase,
  tripId: string
): Promise<{ category: Category; total: number }[]> {
  return db.getAllAsync(
    `SELECT category, SUM(${NET_NZD_SQL}) AS total FROM expenses
     WHERE trip_id = ? AND deleted_at IS NULL GROUP BY category ORDER BY total DESC`,
    tripId
  );
}

export async function spentByCountry(
  db: SQLiteDatabase,
  tripId: string
): Promise<{ country_code: string; total: number }[]> {
  return db.getAllAsync(
    `SELECT country_code, SUM(${NET_NZD_SQL}) AS total FROM expenses
     WHERE trip_id = ? AND deleted_at IS NULL GROUP BY country_code ORDER BY total DESC`,
    tripId
  );
}

export async function spentByDay(
  db: SQLiteDatabase,
  tripId: string,
  startDate: string
): Promise<{ local_date: string; total: number }[]> {
  return db.getAllAsync(
    `SELECT local_date, SUM(${NET_NZD_SQL}) AS total FROM expenses
     WHERE trip_id = ? AND deleted_at IS NULL AND NOT ${IS_PRETRIP_SQL}
     GROUP BY local_date ORDER BY local_date`,
    tripId,
    startDate
  );
}

/**
 * Spend that predates the trip. Counts toward the budget but not toward any
 * trip day, so the cumulative chart uses it as the line's starting height.
 */
export async function pretripSpentNzd(
  db: SQLiteDatabase,
  tripId: string,
  startDate: string
): Promise<number> {
  const row = await db.getFirstAsync<{ total: number | null }>(
    `SELECT SUM(${NET_NZD_SQL}) AS total FROM expenses
     WHERE trip_id = ? AND deleted_at IS NULL AND ${IS_PRETRIP_SQL}`,
    tripId,
    startDate
  );
  return row?.total ?? 0;
}

/**
 * Spend on one calendar day of the trip. Takes the start date because a day
 * before it is pretrip, not a trip day with nothing in it.
 */
export async function spentOnDay(
  db: SQLiteDatabase,
  tripId: string,
  date: string,
  startDate: string
): Promise<number> {
  const row = await db.getFirstAsync<{ total: number | null }>(
    `SELECT SUM(${NET_NZD_SQL}) AS total FROM expenses
     WHERE trip_id = ? AND local_date = ? AND deleted_at IS NULL AND NOT ${IS_PRETRIP_SQL}`,
    tripId,
    date,
    startDate
  );
  return row?.total ?? 0;
}

// ---------------------------------------------------------------- exchange rates

export async function listFxRates(db: SQLiteDatabase): Promise<FxRate[]> {
  return db.getAllAsync<FxRate>('SELECT * FROM fx_rates ORDER BY currency');
}

export async function saveFxRates(db: SQLiteDatabase, rates: Record<string, number>) {
  const fetchedAt = nowIso();
  await writeTransaction(db, async () => {
    for (const [currency, rate] of Object.entries(rates)) {
      await db.runAsync(
        `INSERT INTO fx_rates (currency, rate_to_nzd, fetched_at) VALUES (?, ?, ?)
         ON CONFLICT(currency) DO UPDATE SET rate_to_nzd = excluded.rate_to_nzd,
           fetched_at = excluded.fetched_at`,
        currency,
        rate,
        fetchedAt
      );
    }
  });
}

// ---------------------------------------------------------------- key/value

export async function getSetting(db: SQLiteDatabase, key: string): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string | null }>(
    'SELECT value FROM settings WHERE key = ?',
    key
  );
  return row?.value ?? null;
}

export async function setSetting(db: SQLiteDatabase, key: string, value: string) {
  await runWrite(
    db,
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    key,
    value
  );
}

export async function getSyncState(db: SQLiteDatabase, key: string): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string | null }>(
    'SELECT value FROM sync_state WHERE key = ?',
    key
  );
  return row?.value ?? null;
}

export async function setSyncState(db: SQLiteDatabase, key: string, value: string) {
  await runWrite(
    db,
    `INSERT INTO sync_state (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    key,
    value
  );
}
