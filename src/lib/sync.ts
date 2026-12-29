import { randomUUID } from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';
import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { getSyncState, setSyncState, upsertMember } from '../db/repository';
import { queueWrite, runWrite, writeTransaction } from '../db/writeQueue';
import { SETTING_KEYS } from './settings';
import { supabase } from './supabase';
import {
  canonicalInstant,
  isNewerThan,
  normaliseForPostgres,
  normaliseForSqlite,
} from './syncCodec';

/**
 * Tables synced to Supabase, in dependency order. Parents push before children
 * so a foreign key never points at a row the server has not seen yet.
 */
const SYNCED_TABLES = [
  'trips',
  'trip_members',
  'trip_legs',
  'category_budgets',
  'expenses',
] as const;

type SyncedTable = (typeof SYNCED_TABLES)[number];

/**
 * Tables whose rows have an identity beyond the primary key.
 *
 * Both phones can create these independently: joining a trip mints a membership
 * id in Postgres while `ensureSelfMembership` mints another here, and each trip
 * editor writes its own category budgets. The unique index then rejects the
 * second copy, and the dirty row is retried forever, wedging push and pull.
 * Syncing on this key collapses the two copies into one.
 */
const NATURAL_KEYS: Partial<Record<SyncedTable, readonly string[]>> = {
  trip_members: ['trip_id', 'user_id'],
  category_budgets: ['trip_id', 'category'],
};

const LAST_PULLED_KEY = 'last_pulled_at';
const FULL_PULL_KEY = 'full_pull_pending';
const LAST_USER_KEY = 'last_user_id';

/**
 * Rows per request when pulling.
 *
 * PostgREST silently caps a response at the project's `max-rows`, so a short page
 * is not proof of the last one. Pull until a page is empty.
 */
const PULL_PAGE_SIZE = 500;

export interface SyncResult {
  ok: boolean;
  pushed: number;
  pulled: number;
  error?: string;
}

async function columnsOf(db: SQLiteDatabase, table: string): Promise<string[]> {
  const rows = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`);
  return rows.map((r) => r.name);
}

/** A row's identity as JSON, so no separator inside a value can make two keys collide. */
function matchKey(row: Record<string, unknown>, naturalKey?: readonly string[]): string {
  return JSON.stringify((naturalKey ?? ['id']).map((c) => String(row[c] ?? '')));
}

/**
 * Marks a pushed row clean and stores the `updated_at` the server stamped.
 *
 * Without the server's value, the next pull would see its own write as a
 * conflict. The `WHERE` guard protects an edit made during the request: it bumped
 * `updated_at`, so the row stays dirty and the next pass sends it.
 */
async function stampPushedRow(
  db: SQLiteDatabase,
  table: SyncedTable,
  row: Record<string, unknown>,
  serverUpdatedAt: string | null,
  extraColumns: Record<string, string> = {}
): Promise<void> {
  const sets = ['dirty = 0'];
  const params: (string | number)[] = [];

  if (serverUpdatedAt) {
    sets.push('updated_at = ?');
    params.push(canonicalInstant(serverUpdatedAt));
  }
  for (const [column, value] of Object.entries(extraColumns)) {
    sets.push(`${column} = ?`);
    params.push(value);
  }

  await db.runAsync(
    `UPDATE ${table} SET ${sets.join(', ')} WHERE id = ? AND updated_at = ?`,
    ...params,
    row.id as string,
    row.updated_at as string
  );
}

/**
 * Sends a batch, falling back to one request per row when a single row caused the
 * rejection. PostgREST applies a batch as one statement, so one bad row fails the
 * rest, and the same batch would be retried forever.
 *
 * `23xxx` is Postgres' integrity-violation class (unique, foreign key, not null,
 * check), always one row's fault. An expired token or dropped connection fails
 * every row alike, so those throw at once.
 */
async function upsertRows(
  table: SyncedTable,
  payload: Record<string, unknown>[],
  onConflict: string
): Promise<{ landed: Record<string, unknown>[]; problem?: string }> {
  if (!supabase) return { landed: [] };
  const client = supabase;
  const send = (rows: Record<string, unknown>[]) =>
    client.from(table).upsert(rows, { onConflict }).select();

  const { data, error } = await send(payload);
  if (!error) return { landed: (data ?? []) as Record<string, unknown>[] };
  if (payload.length === 1 || !error.code?.startsWith('23')) {
    throw new Error(`push ${table}: ${error.message}`);
  }

  const landed: Record<string, unknown>[] = [];
  let problem: string | undefined;
  for (const row of payload) {
    const single = await send([row]);
    if (single.error) problem ??= `push ${table}: ${single.error.message}`;
    else landed.push(...((single.data ?? []) as Record<string, unknown>[]));
  }
  return { landed, problem };
}

/** Pushes every locally-changed row, then clears the dirty flag on success. */
async function pushTable(
  db: SQLiteDatabase,
  table: SyncedTable,
  displayName = ''
): Promise<number> {
  if (!supabase) return 0;

  const dirtyRows = await db.getAllAsync<Record<string, unknown>>(
    `SELECT * FROM ${table} WHERE dirty = 1`
  );
  if (dirtyRows.length === 0) return 0;

  if (table === 'trips') {
    // Plain upsert needs INSERT+UPDATE RLS. A new trip fails the UPDATE check
    // before membership exists, so trips go through a security-definer RPC.
    //
    // One trip per request already, so a rejected one is recorded and the rest
    // are still attempted. Throwing here instead would let a single trip the
    // server will not take stop every other trip on the phone from syncing.
    let pushedTrips = 0;
    let tripProblem: string | undefined;
    for (const row of dirtyRows) {
      const payload = normaliseForPostgres(row);
      const { data, error } = await supabase.rpc('upsert_own_trip', {
        p_trip: payload,
        p_display_name: displayName,
      });
      if (error) {
        tripProblem ??= `push trips: ${error.message}`;
        continue;
      }

      // Both of these belong to the server. `join_code` comes back rewritten in
      // the one case this device cannot detect on its own: the code it generated
      // was already taken by somebody else's trip.
      const stamped = (data ?? {}) as { updated_at?: string; join_code?: string };
      const extra: Record<string, string> = {};
      if (stamped.join_code && stamped.join_code !== row.join_code) {
        extra.join_code = stamped.join_code;
      }
      await queueWrite(() => stampPushedRow(db, table, row, stamped.updated_at ?? null, extra));
      pushedTrips += 1;
    }
    if (tripProblem) throw new Error(tripProblem);
    return pushedTrips;
  }

  const payload = dirtyRows.map(normaliseForPostgres);
  const naturalKey = NATURAL_KEYS[table];
  const onConflict = (naturalKey ?? ['id']).join(',');
  const { landed, problem } = await upsertRows(table, payload, onConflict);

  // Matched on the natural key where there is one: the server may have resolved
  // the upsert onto a row it minted under a different id.
  const serverRows = new Map<string, Record<string, unknown>>();
  for (const remote of landed) {
    serverRows.set(matchKey(remote, naturalKey), remote);
  }

  // Only rows the server actually confirmed lose their dirty flag. Clearing it
  // on a row that was rejected would mark it clean while the server has never
  // seen it, and nothing would ever send it again.
  //
  // One transaction for the lot, as the pull does: a commit per row adds up on
  // a first push. Every stamp is guarded on `updated_at`, and the server copy
  // is already written, so a rollback only leaves rows dirty for the next pass.
  let pushed = 0;
  await writeTransaction(db, async () => {
    for (const row of dirtyRows) {
      const remote = serverRows.get(matchKey(row, naturalKey));
      if (!remote) continue;
      const serverUpdatedAt = typeof remote.updated_at === 'string' ? remote.updated_at : null;
      await stampPushedRow(db, table, row, serverUpdatedAt);
      pushed += 1;
    }
  });

  if (problem) throw new Error(problem);
  return pushed;
}

/**
 * Writes one page of remote rows into SQLite.
 *
 * Last write wins on `updated_at`, except that a dirty row is never overwritten:
 * it holds an edit the server has not seen, and the next push sends it.
 */
async function applyRemoteRows(
  db: SQLiteDatabase,
  table: SyncedTable,
  rows: Record<string, unknown>[]
): Promise<void> {
  const localColumns = await columnsOf(db, table);
  const naturalKey = NATURAL_KEYS[table];

  await writeTransaction(db, async () => {
    for (const remote of rows) {
      const row = normaliseForSqlite(remote);

      if (naturalKey) {
        // The same row under a different id, which `ON CONFLICT(id)` cannot see,
        // so the unique index would abort the pull. Newest write wins here too,
        // but a dirty duplicate is skipped, not deleted: the next push sends it
        // on this same key.
        const dup = await db.getFirstAsync<{ id: string; updated_at: string; dirty: number }>(
          `SELECT id, updated_at, dirty FROM ${table}
           WHERE ${naturalKey.map((c) => `${c} = ?`).join(' AND ')} AND id <> ?`,
          ...naturalKey.map((c) => row[c] as string),
          row.id as string
        );
        if (dup) {
          if (dup.dirty === 1 || !isNewerThan(row.updated_at as string, dup.updated_at)) {
            continue;
          }
          await db.runAsync(`DELETE FROM ${table} WHERE id = ?`, dup.id);
        }
      }

      const cols = localColumns.filter((c) => c !== 'dirty' && c in row);
      const values = cols.map((c) => row[c] as string | number | null);

      const updates = cols
        .filter((c) => c !== 'id')
        .map((c) => `${c} = excluded.${c}`)
        .concat('dirty = 0')
        .join(', ');

      await db.runAsync(
        `INSERT INTO ${table} (${cols.join(', ')}, dirty) VALUES (${cols
          .map(() => '?')
          .join(', ')}, 0)
         ON CONFLICT(id) DO UPDATE SET ${updates}
         WHERE excluded.updated_at > ${table}.updated_at AND ${table}.dirty = 0`,
        values
      );
    }
  });
}

/** The signed-in user's id. May refresh the token, so null can also mean that refresh failed. */
async function currentUserId(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

/** Pulls rows changed since the last successful sync, a page at a time. */
async function pullTable(
  db: SQLiteDatabase,
  table: SyncedTable,
  since: string | null,
  userId: string
): Promise<number> {
  if (!supabase) return 0;

  let pulled = 0;
  let lastId: string | null = null;

  for (;;) {
    let query = supabase
      .from(table)
      .select('*')
      // Paged by `id` because it never changes. By `updated_at`, a row edited
      // between two requests shifts the rest up and one is never fetched. A row
      // that lands behind the cursor is stamped after this pass began, so the
      // next pass gets it.
      .order('id', { ascending: true })
      .limit(PULL_PAGE_SIZE);
    if (since) query = query.gt('updated_at', since);
    if (lastId) query = query.gt('id', lastId);

    const { data, error } = await query;
    if (error) throw new Error(`pull ${table}: ${error.message}`);
    if (!data || data.length === 0) break;

    // Signing out erases this device, and a page already on the wire would put
    // the rows back. Checked after the response and before the write, to catch
    // it.
    if ((await currentUserId()) !== userId) break;

    await applyRemoteRows(db, table, data as Record<string, unknown>[]);
    pulled += data.length;
    // Stops on an empty page, not a short one: the project's `max-rows` may be
    // lower than the page size asked for.
    lastId = data[data.length - 1].id as string;
  }

  return pulled;
}

export type SyncTrigger = 'manual' | 'reconnect' | 'foreground' | 'startup';

/**
 * Records the signed-in user as a member of every local trip that has none, which
 * is how a trip created before signing in gets its owner.
 *
 * Trips that already have a member are skipped: a session can end without a wipe,
 * and enrolling here would give the next account someone else's trips.
 */
async function ensureSelfMembership(
  db: SQLiteDatabase,
  userId: string,
  displayName: string
): Promise<void> {
  const unclaimed = await db.getAllAsync<{ id: string }>(
    `SELECT t.id FROM trips t
     WHERE t.deleted_at IS NULL
       AND NOT EXISTS (
         SELECT 1 FROM trip_members m
         WHERE m.trip_id = t.id AND m.deleted_at IS NULL
       )`
  );

  for (const { id } of unclaimed) {
    await upsertMember(db, { trip_id: id, user_id: userId, display_name: displayName });
  }
}

/**
 * Resets the watermark when a different account signs in.
 *
 * It means "this device holds everything written before now", which is true of
 * one account only. Kept across a switch, it would make the new account's first
 * pull skip every older row.
 */
async function resetWatermarkOnAccountChange(
  db: SQLiteDatabase,
  userId: string
): Promise<void> {
  const previous = await getSyncState(db, LAST_USER_KEY);
  if (previous === userId) return;

  await setSyncState(db, LAST_PULLED_KEY, '');
  await setSyncState(db, FULL_PULL_KEY, '1');
  await setSyncState(db, LAST_USER_KEY, userId);
}

/** Whose data this phone holds, readable without a connection. */
export async function getLastUserId(db: SQLiteDatabase): Promise<string | null> {
  return (await getSyncState(db, LAST_USER_KEY)) || null;
}

/** The database's own clock, or null when the RPC cannot be reached. */
async function serverNow(): Promise<string | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('server_now');
  if (!error && typeof data === 'string') return canonicalInstant(data);
  return null;
}

/** One full sync pass: push, then pull. `applyRemoteRows` never overwrites a dirty row. */
export async function runSync(db: SQLiteDatabase, displayName = ''): Promise<SyncResult> {
  if (!supabase) return { ok: false, pushed: 0, pulled: 0, error: 'Sync not configured' };

  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  const session = sessionData.session;
  if (!session) {
    // An expired login that could not be renewed offline is still a login.
    // Calling it signed out invites a sign-out, which erases unsynced work.
    const error = isAuthRetryableFetchError(sessionError)
      ? 'Could not reach the server. Your changes are safe on this phone and will sync later.'
      : 'Not signed in';
    return { ok: false, pushed: 0, pulled: 0, error };
  }

  let pushed = 0;
  let pulled = 0;

  try {
    await resetWatermarkOnAccountChange(db, session.user.id);
    await ensureSelfMembership(db, session.user.id, displayName);

    // One rejected row must not cost the user everything else. Record the
    // failure and keep going: the pull below is what fills in a trip they have
    // just joined, and skipping it leaves them staring at an empty budget with
    // no way to recover. A failed push keeps its dirty flag and retries.
    const problems: string[] = [];
    for (const table of SYNCED_TABLES) {
      try {
        pushed += await pushTable(db, table, displayName);
      } catch (e) {
        problems.push(e instanceof Error ? e.message : `push ${table} failed`);
      }
    }

    const fullPullRequest = await getSyncState(db, FULL_PULL_KEY);
    const since = fullPullRequest ? null : await getSyncState(db, LAST_PULLED_KEY);
    const startedAt = await serverNow();

    for (const table of SYNCED_TABLES) {
      pulled += await pullTable(db, table, since || null, session.user.id);
    }

    // Signing out mid-pass clears the watermark along with everything else.
    // Writing a fresh one here would tell the next account that this empty
    // database had already seen every row up to now.
    if ((await currentUserId()) !== session.user.id) {
      return { ok: false, pushed, pulled, error: 'Signed out during sync' };
    }

    // Moves only once every pull has landed, so a failed pull is retried; failed
    // pushes are tracked by the dirty flag. It must be the database's clock: a
    // phone running fast would skip partner writes. Without a server clock it
    // stays put and the next pass re-pulls this window.
    if (startedAt) {
      await setSyncState(db, LAST_PULLED_KEY, startedAt);
      // Only the request this pass answered. A trip joined since then has
      // stored a new one, which the next pass still has to act on.
      if (fullPullRequest) {
        await runWrite(
          db,
          `UPDATE sync_state SET value = '' WHERE key = ? AND value = ?`,
          FULL_PULL_KEY,
          fullPullRequest
        );
      }
    } else {
      problems.push('Could not read the server clock, so the next sync will re-check everything.');
    }

    return { ok: problems.length === 0, pushed, pulled, error: problems[0] };
  } catch (e) {
    return {
      ok: false,
      pushed,
      pulled,
      error: e instanceof Error ? e.message : 'Sync failed',
    };
  }
}

/**
 * Removes everything belonging to the account. Runs on sign-out, because the
 * database outlives the session and the next person to sign in could read it.
 * Unsynced rows are lost, so the caller must have said so.
 *
 * The FX cache, country list, appearance and wifi preference stay: they describe
 * the phone, not the person. `sync_state` goes, so signing back in pulls
 * everything again instead of trusting a watermark for an empty database.
 */
export async function clearAccountData(db: SQLiteDatabase): Promise<void> {
  await writeTransaction(db, async () => {
    // Children first. Nothing here declares a foreign key, but the order costs
    // nothing and keeps the intent legible.
    for (const table of [...SYNCED_TABLES].reverse()) {
      await db.runAsync(`DELETE FROM ${table}`);
    }
    await db.runAsync('DELETE FROM sync_state');
    await db.runAsync(
      'DELETE FROM settings WHERE key IN (?, ?)',
      SETTING_KEYS.activeTripId,
      SETTING_KEYS.displayName
    );
  });
}

export async function countPendingChanges(db: SQLiteDatabase): Promise<number> {
  let total = 0;
  for (const table of SYNCED_TABLES) {
    const row = await db.getFirstAsync<{ n: number }>(
      `SELECT COUNT(*) AS n FROM ${table} WHERE dirty = 1`
    );
    total += row?.n ?? 0;
  }
  return total;
}

export async function getLastPulledAt(db: SQLiteDatabase): Promise<string | null> {
  return (await getSyncState(db, LAST_PULLED_KEY)) || null;
}

/**
 * Asks the next pass to ignore the watermark and fetch every row the account can
 * see. Needed after joining a trip: its rows were all written before the
 * watermark, so an incremental pull would skip them for good.
 *
 * It is stored apart from the watermark because a pass already in flight is about
 * to write a fresh one. Each request is unique, so a full pull already in flight
 * cannot clear a request made after it started.
 */
export async function requestFullPull(db: SQLiteDatabase): Promise<void> {
  await setSyncState(db, FULL_PULL_KEY, randomUUID());
}
