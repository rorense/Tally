import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openTestDb } from '../testing/appModules.ts';

const { migrateDbIfNeeded } = await import('./migrations.ts');
const { createExpense, getLatestExpense, listCountries, listExpenses } = await import(
  './repository.ts'
);
const { writeTransaction } = await import('./writeQueue.ts');

const TRIP = 'trip-1';

async function freshDb() {
  const db = openTestDb();
  await migrateDbIfNeeded(db);
  return db;
}

function expense(over: Partial<Parameters<typeof createExpense>[1]> = {}) {
  return {
    trip_id: TRIP,
    leg_id: null,
    country_code: 'FR',
    category: 'Food' as const,
    description: 'Lunch',
    amount: 10,
    currency: 'EUR',
    rate_to_nzd: 2,
    amount_nzd: 20,
    spent_at: '2027-03-02T10:00:00.000Z',
    local_date: '2027-03-02',
    is_pretrip: 0,
    paid_by: null,
    shopback_type: null,
    shopback_value: null,
    shopback_amount: null,
    shopback_amount_nzd: null,
    shopback_status: null,
    shopback_confirmed_at: null,
    card_value: null,
    card_amount: null,
    card_amount_nzd: null,
    card_status: null,
    card_confirmed_at: null,
    fx_fee_pct: null,
    ...over,
  };
}

test('an expense saved during a transaction survives that transaction failing', async () => {
  const db = await freshDb();
  const failing = writeTransaction(db, async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
    throw new Error('sync page rejected');
  });
  const saved = createExpense(db, expense());

  await assert.rejects(failing, /sync page rejected/);
  await saved;
  assert.equal((await listExpenses(db, TRIP)).length, 1);
});

test('overlapping transactions both commit', async () => {
  const db = await freshDb();
  const put = (key: string) =>
    writeTransaction(db, async () => {
      await db.runAsync('INSERT INTO sync_state (key, value) VALUES (?, ?)', key, 'x');
      await new Promise((resolve) => setTimeout(resolve, 5));
    });
  await Promise.all([put('a'), put('b')]);
  const row = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM sync_state');
  assert.equal(row?.n, 2);
});

test('the next expense never starts from a pretrip one', async () => {
  const db = await freshDb();
  await createExpense(db, expense({ local_date: '2027-03-09', is_pretrip: 1, country_code: 'NZ' }));
  assert.equal(await getLatestExpense(db, TRIP), null);
  await createExpense(db, expense());
  assert.equal((await getLatestExpense(db, TRIP))?.country_code, 'FR');
});

test('search matches accented capitals', async () => {
  const db = await freshDb();
  await createExpense(db, expense({ description: 'CAFÉ Central' }));
  await createExpense(db, expense({ description: 'Tram' }));
  const found = await listExpenses(db, TRIP, { search: 'café' });
  assert.deepEqual(found.map((e) => e.description), ['CAFÉ Central']);
});

test('a phone already on version 8 moves Bulgaria to the euro', async () => {
  const db = await freshDb();
  await db.execAsync(`UPDATE countries SET currency_code = 'BGN' WHERE country_code = 'BG'`);
  await db.execAsync('PRAGMA user_version = 8');
  await migrateDbIfNeeded(db);
  const bulgaria = (await listCountries(db)).find((c) => c.country_code === 'BG');
  assert.equal(bulgaria?.currency_code, 'EUR');
});
