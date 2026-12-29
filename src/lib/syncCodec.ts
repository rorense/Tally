/** `dirty` is a local bookkeeping flag and must never be sent to Postgres. */
const LOCAL_ONLY_COLUMNS = new Set(['dirty']);

/**
 * Nullable columns where a stray empty string is sent as null. NOT NULL text
 * columns like `display_name` keep it.
 */
const EMPTY_STRING_AS_NULL = new Set(['leg_id', 'paid_by', 'deleted_at']);

/**
 * Columns holding an absolute instant. Date-only columns (`local_date`,
 * `start_date`, `end_date`) are deliberately absent: they are calendar days in
 * whatever timezone the traveller was standing in, and pushing them through a
 * Date would shift them.
 */
const INSTANT_COLUMNS = new Set([
  'updated_at',
  'deleted_at',
  'spent_at',
  'shopback_confirmed_at',
  'card_confirmed_at',
]);

/**
 * One spelling per instant. Postgres renders `...12.123456+00:00` and
 * `toISOString()` renders `...12.123Z`, and the conflict check in
 * `applyRemoteRows` compares strings, where `+` and `Z` sort either side of the
 * digits. In fixed-width UTC, string order is time order.
 */
export function canonicalInstant(value: string): string {
  const t = Date.parse(value);
  return Number.isNaN(t) ? value : new Date(t).toISOString();
}

/** Strips columns that only exist on the device. */
function stripLocalColumns(row: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (!LOCAL_ONLY_COLUMNS.has(k)) out[k] = v;
  }
  return out;
}

export function normaliseForPostgres(row: Record<string, unknown>) {
  const out = stripLocalColumns(row);
  for (const [k, v] of Object.entries(out)) {
    if (v === '' && EMPTY_STRING_AS_NULL.has(k)) out[k] = null;
  }
  return out;
}

/** True when `a` happened after `b`. Parsed, as a stored row may predate `canonicalInstant`. */
export function isNewerThan(a: string, b: string): boolean {
  const ta = Date.parse(a);
  const tb = Date.parse(b);
  if (Number.isNaN(ta) || Number.isNaN(tb)) return a > b;
  return ta > tb;
}

export function normaliseForSqlite(row: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (v === null || v === undefined) out[k] = null;
    else if (typeof v === 'boolean') out[k] = v ? 1 : 0;
    else if (typeof v === 'string' && INSTANT_COLUMNS.has(k)) out[k] = canonicalInstant(v);
    else if (typeof v === 'object') out[k] = JSON.stringify(v);
    else out[k] = v;
  }
  return out;
}
