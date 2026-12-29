import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openTestDb } from '../testing/appModules.ts';

const { migrateDbIfNeeded } = await import('./migrations.ts');
const {
  createExpense,
  getExpense,
  getLatestExpense,
  listCategoryBudgets,
  listExpenses,
  listMembers,
  setCategoryBudget,
  totalSpentNzd,
  updateExpense,
  upsertMember,
} = await import('./repository.ts');
const { buildExport } = await import('../lib/export.ts');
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
  const bulgaria = await db.getFirstAsync<{ currency_code: string }>(
    `SELECT currency_code FROM countries WHERE country_code = 'BG'`
  );
  assert.equal(bulgaria?.currency_code, 'EUR');
});

test('saving an expense writes every column, on create and on edit', async () => {
  const db = await freshDb();
  const first = expense({
    leg_id: 'leg-1',
    is_pretrip: 1,
    paid_by: 'user-1',
    shopback_type: 'percent',
    shopback_value: 5,
    shopback_amount: 0.5,
    shopback_amount_nzd: 1,
    shopback_status: 'confirmed',
    shopback_confirmed_at: '2027-03-03T00:00:00.000Z',
    card_value: 0.8,
    card_amount: 0.08,
    card_amount_nzd: 0.16,
    card_status: 'cancelled',
    card_confirmed_at: '2027-03-04T00:00:00.000Z',
    fx_fee_pct: 1.9,
  });
  const edited = {
    trip_id: 'trip-2',
    leg_id: 'leg-2',
    country_code: 'CH',
    category: 'Activity' as const,
    description: 'Museum',
    amount: 11,
    currency: 'CHF',
    rate_to_nzd: 2.1,
    amount_nzd: 23.1,
    spent_at: '2027-04-02T10:00:00.000Z',
    local_date: '2027-04-02',
    is_pretrip: 0,
    paid_by: 'user-2',
    shopback_type: 'flat' as const,
    shopback_value: 6,
    shopback_amount: 6.1,
    shopback_amount_nzd: 12.6,
    shopback_status: 'pending' as const,
    shopback_confirmed_at: '2027-04-03T00:00:00.000Z',
    card_value: 0.9,
    card_amount: 0.1,
    card_amount_nzd: 0.21,
    card_status: 'confirmed' as const,
    card_confirmed_at: '2027-04-04T00:00:00.000Z',
    fx_fee_pct: 2.5,
  };

  const id = await createExpense(db, first);
  const { id: _a, updated_at: _b, deleted_at: _c, dirty, ...created } = (await getExpense(db, id))!;
  assert.deepEqual(created, first);
  assert.equal(dirty, 1);

  await db.runAsync('UPDATE expenses SET dirty = 0');
  await updateExpense(db, id, edited);
  const { id: _d, updated_at: _e, deleted_at: _f, dirty: again, ...saved } = (await getExpense(
    db,
    id
  ))!;
  assert.deepEqual(saved, edited);
  assert.equal(again, 1);
});

test('setting a budget twice keeps one row and marks it for sync', async () => {
  const db = await freshDb();
  await setCategoryBudget(db, TRIP, 'Food', 100);
  const [before] = await listCategoryBudgets(db, TRIP);
  await db.runAsync(`UPDATE category_budgets SET dirty = 0, deleted_at = '2027-01-01'`);
  await setCategoryBudget(db, TRIP, 'Food', 250);
  const rows = await listCategoryBudgets(db, TRIP);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, before.id);
  assert.equal(rows[0].budget_nzd, 250);
  assert.equal(rows[0].dirty, 1);
});

test('saving a member twice renames the same row', async () => {
  const db = await freshDb();
  await upsertMember(db, { trip_id: TRIP, user_id: 'user-1', display_name: 'Ann' });
  const [before] = await listMembers(db, TRIP);
  await db.runAsync(`UPDATE trip_members SET dirty = 0, deleted_at = '2027-01-01'`);
  await upsertMember(db, { trip_id: TRIP, user_id: 'user-1', display_name: 'Anna' });
  const rows = await listMembers(db, TRIP);
  assert.deepEqual(
    rows.map((r) => [r.id, r.display_name, r.dirty]),
    [[before.id, 'Anna', 1]]
  );
});

test('spending exactly the budget is not over it', async () => {
  const db = await freshDb();
  for (const amount_nzd of [0.1, 0.2]) await createExpense(db, expense({ amount_nzd }));
  assert.equal(await totalSpentNzd(db, TRIP), 0.3);
});

test('the export names who paid, last on each row', async () => {
  const db = await freshDb();
  await upsertMember(db, { trip_id: TRIP, user_id: 'user-1', display_name: 'Ann' });
  for (const paid_by of ['user-1', 'left-the-trip', null]) {
    await createExpense(db, expense({ paid_by }));
  }
  const { csv } = await buildExport(db, {
    id: TRIP,
    name: 'Europe',
    start_date: '2027-03-01',
    end_date: '2027-08-16',
    total_budget_nzd: 0,
    trip_type: 'multi',
    join_code: 'ABCD-EFGH',
    updated_at: '2027-01-01T00:00:00.000Z',
    deleted_at: null,
    dirty: 0,
  });
  const last = csv.split('\n').map((line) => line.split(',').at(-1));
  assert.equal(last[0], 'Paid by');
  assert.deepEqual(last.slice(1).sort(), ['', 'Ann', 'Traveller']);
});
