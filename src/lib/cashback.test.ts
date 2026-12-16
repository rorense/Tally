import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import {
  CASHBACK_CLAIMS_SQL,
  cashbackClaims,
  cashbackColumns,
  cashbackSourceLabel,
  cashbackValueLabel,
  computeCashbackAmount,
  confirmedCashbackNzd,
  HAS_ANY_CLAIM_SQL,
  initialCashbackStatus,
  NET_NZD_SQL,
  netExpenseNzd,
  type CashbackRow,
} from './cashback.ts';

/** An expense claiming nothing, to be overridden one scheme at a time. */
function row(over: Partial<CashbackRow> = {}): CashbackRow {
  return {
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
    ...over,
  };
}

test('card cashback is a percentage of the spend, like a ShopBack percent offer', () => {
  assert.equal(computeCashbackAmount(120, 'card', 0.8), 0.96);
  assert.equal(computeCashbackAmount(120, 'percent', 0.8), 0.96);
});

test('a flat offer ignores the expense amount', () => {
  assert.equal(computeCashbackAmount(120, 'flat', 5), 5);
});

test('card cashback starts confirmed because it posts to the statement on its own', () => {
  assert.equal(initialCashbackStatus('card'), 'confirmed');
});

test('ShopBack offers start pending until the rebate is verified', () => {
  assert.equal(initialCashbackStatus('shopback'), 'pending');
});

test('one purchase can claim from the card and from ShopBack at once', () => {
  const claims = cashbackClaims(
    row({
      shopback_type: 'percent',
      shopback_value: 5,
      shopback_amount_nzd: 6,
      shopback_status: 'pending',
      card_value: 0.8,
      card_amount_nzd: 0.96,
      card_status: 'confirmed',
    })
  );
  assert.deepEqual(
    claims.map((c) => c.source),
    ['shopback', 'card']
  );
  assert.equal(claims[0].amount_nzd, 6);
  assert.equal(claims[1].amount_nzd, 0.96);
});

test('a card claim written by an older build still reads as a card claim', () => {
  const claims = cashbackClaims(
    row({
      shopback_type: 'card',
      shopback_value: 0.8,
      shopback_amount_nzd: 0.96,
      shopback_status: 'confirmed',
    })
  );
  assert.equal(claims.length, 1);
  assert.equal(claims[0].source, 'card');
  assert.equal(claims[0].amount_nzd, 0.96);
});

test('a claim moved into the card columns is not also counted where it used to be', () => {
  const moved = row({
    shopback_type: 'card',
    shopback_value: 0.8,
    shopback_amount_nzd: 0.96,
    shopback_status: 'confirmed',
    card_value: 0.8,
    card_amount_nzd: 0.96,
    card_status: 'confirmed',
  });
  assert.equal(cashbackClaims(moved).length, 1);
  assert.equal(confirmedCashbackNzd(moved), 0.96);
});

test('only confirmed cashback reduces what a trip cost', () => {
  const base = { amount_nzd: 100 };
  assert.equal(
    netExpenseNzd({
      ...base,
      ...row({ shopback_type: 'percent', shopback_status: 'confirmed', shopback_amount_nzd: 0.8 }),
    }),
    99.2
  );
  assert.equal(
    netExpenseNzd({
      ...base,
      ...row({ shopback_type: 'percent', shopback_status: 'pending', shopback_amount_nzd: 0.8 }),
    }),
    100
  );
  assert.equal(
    netExpenseNzd({
      ...base,
      ...row({ shopback_type: 'percent', shopback_status: 'cancelled', shopback_amount_nzd: 0.8 }),
    }),
    100
  );
  assert.equal(netExpenseNzd({ ...base, ...row() }), 100);
});

test('both schemes come off a purchase that claimed from each', () => {
  const both = {
    amount_nzd: 100,
    ...row({
      shopback_type: 'percent',
      shopback_status: 'confirmed',
      shopback_amount_nzd: 5,
      card_amount_nzd: 0.8,
      card_status: 'confirmed',
    }),
  };
  assert.equal(netExpenseNzd(both), 94.2);

  // The card posts on its own; a ShopBack offer still waiting does not count.
  const cardOnly = { ...both, shopback_status: 'pending' as const };
  assert.equal(netExpenseNzd(cardOnly), 99.2);
});

test('a claim with no recorded amount is worth nothing, not NaN', () => {
  assert.equal(
    confirmedCashbackNzd(
      row({ shopback_type: 'percent', shopback_status: 'confirmed', shopback_amount_nzd: null })
    ),
    0
  );
});

test('rows say which scheme pays, now that both can pay at once', () => {
  assert.equal(cashbackSourceLabel('card'), 'Card');
  assert.equal(cashbackSourceLabel('shopback'), 'ShopBack');
});

test('the value label shows a rate for percentages and money for flat offers', () => {
  assert.equal(cashbackValueLabel('card', 0.8, 'EUR'), '0.8%');
  assert.equal(cashbackValueLabel('percent', 5, 'EUR'), '5%');
  assert.match(cashbackValueLabel('flat', 4.5, 'EUR'), /4\.50/);
});

// ------------------------------------------- saving reads back as it was meant

const NOW = '2027-03-10T08:00:00.000Z';
const EARLIER = '2027-03-01T08:00:00.000Z';
const OFF = { card: null, shopback: null };

test('a new card claim saves confirmed, at the spend times the rate', () => {
  const cols = cashbackColumns(null, { card: 1, shopback: null }, 120, 0.5, NOW);
  assert.deepEqual(cashbackClaims(cols), [
    {
      source: 'card',
      type: 'card',
      value: 1,
      amount: 1.2,
      amount_nzd: 0.6,
      status: 'confirmed',
      confirmed_at: NOW,
    },
  ]);
});

test('a new ShopBack offer saves pending, with no confirmation time', () => {
  const cols = cashbackColumns(
    null,
    { card: null, shopback: { type: 'flat', value: 5 } },
    120,
    0.5,
    NOW
  );
  assert.deepEqual(cashbackClaims(cols), [
    {
      source: 'shopback',
      type: 'flat',
      value: 5,
      amount: 5,
      amount_nzd: 2.5,
      status: 'pending',
      confirmed_at: null,
    },
  ]);
});

test('re-saving keeps each claim’s status and when it was confirmed', () => {
  const before = cashbackColumns(
    null,
    { card: 1, shopback: { type: 'percent', value: 5 } },
    100,
    1,
    EARLIER
  );
  const confirmed = { ...before, shopback_status: 'confirmed' as const, shopback_confirmed_at: EARLIER };
  // Correcting the offer from 5% to a flat 4 is still the same offer.
  const after = cashbackColumns(
    confirmed,
    { card: 1, shopback: { type: 'flat', value: 4 } },
    100,
    1,
    NOW
  );
  assert.equal(after.shopback_status, 'confirmed');
  assert.equal(after.shopback_confirmed_at, EARLIER);
  assert.equal(after.shopback_amount_nzd, 4);
  assert.equal(after.card_confirmed_at, EARLIER);
});

test('a legacy card claim moves to the card columns and keeps its state', () => {
  const legacy = row({
    shopback_type: 'card',
    shopback_value: 1,
    shopback_amount: 1,
    shopback_amount_nzd: 1,
    shopback_status: 'cancelled',
  });
  const cols = cashbackColumns(legacy, { card: 1, shopback: null }, 100, 1, NOW);
  assert.equal(cols.shopback_type, null);
  assert.equal(cols.shopback_amount_nzd, null);
  assert.equal(cols.card_status, 'cancelled');
  assert.equal(cols.card_confirmed_at, null);
  assert.deepEqual(
    cashbackClaims(cols).map((c) => `${c.source} ${c.status}`),
    ['card cancelled']
  );
});

test('switching both off clears every cashback column', () => {
  const before = cashbackColumns(
    null,
    { card: 1, shopback: { type: 'percent', value: 5 } },
    100,
    1,
    NOW
  );
  const cols = cashbackColumns(before, OFF, 100, 1, NOW);
  assert.deepEqual(cols, row());
  assert.deepEqual(cashbackClaims(cols), []);
});

// ------------------------------------------------- SQL and JS agree row for row

const TRIP = 'trip-1';
const AMOUNT_NZD = 100;

interface Shape {
  id: string;
  category: string;
  trip_id?: string;
  deleted_at?: string;
  cb: CashbackRow;
}

/** Every shape the two spellings have to read alike, legacy ones included. */
const shapes: Shape[] = [
  { id: 'nothing', category: 'food', cb: row() },
  {
    id: 'sb-no-status',
    category: 'food',
    cb: row({ shopback_type: 'percent', shopback_amount_nzd: 3 }),
  },
  {
    id: 'sb-confirmed',
    category: 'shopping',
    cb: row({ shopback_type: 'flat', shopback_amount_nzd: 4.5, shopback_status: 'confirmed' }),
  },
  {
    id: 'sb-cancelled',
    category: 'shopping',
    cb: row({ shopback_type: 'percent', shopback_amount_nzd: 2, shopback_status: 'cancelled' }),
  },
  { id: 'card-no-status', category: 'food', cb: row({ card_value: 1, card_amount_nzd: 1.2 }) },
  {
    id: 'card-pending',
    category: 'food',
    cb: row({ card_value: 1, card_amount_nzd: 0.5, card_status: 'pending' }),
  },
  {
    id: 'card-cancelled',
    category: 'transport',
    cb: row({ card_value: 1, card_amount_nzd: 0.8, card_status: 'cancelled' }),
  },
  { id: 'card-amount-only', category: 'transport', cb: row({ card_amount_nzd: 0.7 }) },
  // The shape the old SQL read as pending and cashbackClaims as confirmed.
  {
    id: 'legacy-no-status',
    category: 'food',
    cb: row({ shopback_type: 'card', shopback_amount_nzd: 1.1 }),
  },
  {
    id: 'legacy-cancelled',
    category: 'food',
    cb: row({ shopback_type: 'card', shopback_amount_nzd: 0.9, shopback_status: 'cancelled' }),
  },
  // Both card shapes on one row: the current columns win, the legacy ones are ignored.
  {
    id: 'legacy-and-current',
    category: 'shopping',
    cb: row({
      shopback_type: 'card',
      shopback_amount_nzd: 5,
      shopback_status: 'confirmed',
      card_value: 1,
      card_amount_nzd: 1,
      card_status: 'confirmed',
    }),
  },
  {
    id: 'both-schemes',
    category: 'shopping',
    cb: row({
      shopback_type: 'percent',
      shopback_amount_nzd: 6,
      shopback_status: 'confirmed',
      card_value: 0.8,
      card_amount_nzd: 0.8,
    }),
  },
  {
    id: 'deleted',
    category: 'food',
    deleted_at: '2027-01-02T00:00:00.000Z',
    cb: row({ shopback_type: 'flat', shopback_amount_nzd: 9, shopback_status: 'confirmed' }),
  },
  {
    id: 'other-trip',
    category: 'food',
    trip_id: 'trip-2',
    cb: row({ card_value: 1, card_amount_nzd: 9 }),
  },
];

function openDb(): DatabaseSync {
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE expenses (
    id TEXT, trip_id TEXT, category TEXT, amount_nzd REAL, deleted_at TEXT,
    shopback_type TEXT, shopback_value REAL, shopback_amount REAL, shopback_amount_nzd REAL,
    shopback_status TEXT, shopback_confirmed_at TEXT,
    card_value REAL, card_amount REAL, card_amount_nzd REAL, card_status TEXT,
    card_confirmed_at TEXT
  )`);
  const insert = db.prepare(
    'INSERT INTO expenses VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  for (const s of shapes) {
    const c = s.cb;
    insert.run(
      s.id,
      s.trip_id ?? TRIP,
      s.category,
      AMOUNT_NZD,
      s.deleted_at ?? null,
      c.shopback_type,
      c.shopback_value,
      c.shopback_amount,
      c.shopback_amount_nzd,
      c.shopback_status,
      c.shopback_confirmed_at,
      c.card_value,
      c.card_amount,
      c.card_amount_nzd,
      c.card_status,
      c.card_confirmed_at
    );
  }
  return db;
}

const cents = (n: number) => Math.round(n * 100) / 100;

test('NET_NZD_SQL matches netExpenseNzd on every shape', () => {
  // The totals on Home and Charts are SQL; the Expenses tab and the export are
  // netExpenseNzd. This is what keeps them showing the same figure.
  const db = openDb();
  const sql = db.prepare(`SELECT id, ${NET_NZD_SQL} AS net FROM expenses`).all() as {
    id: string;
    net: number;
  }[];
  for (const s of shapes) {
    const net = sql.find((r) => r.id === s.id)!.net;
    assert.equal(cents(net), netExpenseNzd({ ...s.cb, amount_nzd: AMOUNT_NZD }), s.id);
  }
  db.close();
});

test('a legacy card claim with no status comes off the spend in both spellings', () => {
  // Card cashback posts on its own, whichever columns it was written into.
  const legacy = shapes.find((s) => s.id === 'legacy-no-status')!;
  assert.equal(netExpenseNzd({ ...legacy.cb, amount_nzd: AMOUNT_NZD }), 98.9);

  const db = openDb();
  const r = db
    .prepare(`SELECT ${NET_NZD_SQL} AS net FROM expenses WHERE id = ?`)
    .get(legacy.id) as { net: number };
  assert.equal(cents(r.net), 98.9);
  db.close();
});

test('CASHBACK_CLAIMS_SQL yields the claims cashbackClaims does', () => {
  // The Cashback tab's tiles and category panel are built on this query; its
  // list is built on cashbackClaims.
  const db = openDb();
  const rows = db.prepare(CASHBACK_CLAIMS_SQL).all(TRIP, TRIP) as {
    id: string;
    source: string;
    status: string;
    nzd: number;
  }[];
  const sql = rows.map((r) => `${r.id} ${r.source} ${r.status} ${r.nzd}`);

  const js = shapes
    .filter((s) => (s.trip_id ?? TRIP) === TRIP && !s.deleted_at)
    .flatMap((s) =>
      cashbackClaims(s.cb).map((c) => `${s.id} ${c.source} ${c.status} ${c.amount_nzd}`)
    );

  assert.deepEqual(sql.sort(), js.sort());
  db.close();
});

test('HAS_ANY_CLAIM_SQL picks the rows that have a claim', () => {
  const db = openDb();
  const sql = (
    db.prepare(`SELECT id FROM expenses WHERE ${HAS_ANY_CLAIM_SQL}`).all() as { id: string }[]
  ).map((r) => r.id);
  const js = shapes.filter((s) => cashbackClaims(s.cb).length > 0).map((s) => s.id);
  assert.deepEqual(sql.sort(), js.sort());
  db.close();
});
