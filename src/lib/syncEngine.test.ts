import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { AuthRetryableFetchError } from '@supabase/supabase-js';
import { openTestDb } from '../testing/appModules.ts';

type Row = Record<string, unknown> & { id: string; updated_at: string };
const PAGE = 500;

/** A small PostgREST: filter, sort and limit over plain arrays. */
const server = {
  tables: {} as Record<string, Row[]>,
  now: '2027-03-05T00:00:00.000Z',
  session: { user: { id: 'me' } } as object | null,
  sessionError: null as unknown,
  /** Runs before each page is read, to stand in for the other phone. */
  beforeRead: (_table: string, _read: number) => {},
  reads: {} as Record<string, number>,
};

function select(table: string) {
  const filters: ((r: Row) => boolean)[] = [];
  const order: string[] = [];
  let limit = Infinity;
  const query = {
    order: (column: string) => (order.push(column), query),
    gt: (column: string, value: string) => (filters.push((r) => String(r[column]) > value), query),
    limit: (n: number) => ((limit = n), query),
    then: (resolve: (v: unknown) => void) => {
      server.reads[table] = (server.reads[table] ?? 0) + 1;
      server.beforeRead(table, server.reads[table]);
      const data = (server.tables[table] ?? [])
        .filter((r) => filters.every((f) => f(r)))
        .sort((a, b) => {
          const column = order.find((c) => a[c] !== b[c]);
          return column ? (String(a[column]) < String(b[column]) ? -1 : 1) : 0;
        })
        .slice(0, limit)
        .map((r) => ({ ...r }));
      resolve({ data, error: null });
    },
  };
  return query;
}

(globalThis as Record<string, unknown>).testSupabase = {
  auth: {
    getSession: async () => ({ data: { session: server.session }, error: server.sessionError }),
  },
  from: (table: string) => ({ select: () => select(table) }),
  rpc: async () => ({ data: server.now, error: null }),
};

const { migrateDbIfNeeded } = await import('../db/migrations.ts');
const { requestFullPull, runSync } = await import('./sync.ts');

const at = (n: number) => new Date(Date.UTC(2027, 2, 1) + n * 1000).toISOString();
const id = (n: number) => String(n).padStart(6, '0');

function trip(tripId: string): Row {
  return {
    id: tripId,
    name: tripId,
    start_date: '2027-03-01',
    end_date: '2027-08-16',
    total_budget_nzd: 1,
    join_code: tripId,
    trip_type: 'multi',
    updated_at: at(0),
    deleted_at: null,
  };
}

function member(tripId: string): Row {
  return {
    id: `member-${tripId}`,
    trip_id: tripId,
    user_id: 'me',
    display_name: 'Me',
    updated_at: at(0),
    deleted_at: null,
  };
}

function leg(n: number): Row {
  return {
    id: id(n),
    trip_id: 'a',
    country_code: 'FR',
    currency_code: 'EUR',
    start_date: '2027-03-01',
    end_date: '2027-03-02',
    updated_at: at(n),
    deleted_at: null,
  };
}

async function freshDb() {
  const db = openTestDb();
  await migrateDbIfNeeded(db);
  return db;
}

beforeEach(() => {
  Object.assign(server, {
    tables: {},
    reads: {},
    session: { user: { id: 'me' } },
    sessionError: null,
    beforeRead: () => {},
  });
});

test('an edit made between two pages does not hide another row', async () => {
  const db = await freshDb();
  server.tables = {
    trips: [trip('a')],
    trip_members: [member('a')],
    trip_legs: Array.from({ length: PAGE + 100 }, (_, n) => leg(n)),
  };
  server.beforeRead = (table, read) => {
    if (table === 'trip_legs' && read === 2) server.tables.trip_legs[10].updated_at = at(9999);
  };

  assert.equal((await runSync(db)).ok, true);
  const row = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM trip_legs');
  assert.equal(row?.n, PAGE + 100);
});

test('a trip joined during a full pull arrives with the next pass', async () => {
  const db = await freshDb();
  server.tables = { trips: [trip('a')], trip_members: [member('a')] };
  // The join lands after this pass has already read the trips table.
  let joined: Promise<void> | undefined;
  server.beforeRead = (table) => {
    if (table !== 'expenses' || joined) return;
    server.tables.trips.push(trip('b'));
    server.tables.trip_members.push(member('b'));
    joined = requestFullPull(db);
  };

  await runSync(db);
  await joined;
  await runSync(db);
  const trips = await db.getAllAsync<{ id: string }>('SELECT id FROM trips ORDER BY id');
  assert.deepEqual(trips.map((t) => t.id), ['a', 'b']);
});

test('a login that could not be renewed offline is not reported as signed out', async () => {
  const db = await freshDb();
  server.session = null;
  server.sessionError = new AuthRetryableFetchError('fetch failed', 0);
  assert.match((await runSync(db)).error ?? '', /safe on this phone/);

  server.sessionError = null;
  assert.equal((await runSync(db)).error, 'Not signed in');
});
