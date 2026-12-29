import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { IS_PRETRIP_SQL, isPretrip } from './pretrip.ts';

const START = '2027-01-10';

const rows = [
  { id: 'flagged-inside', is_pretrip: 1, local_date: '2027-01-14', pretrip: true },
  { id: 'flagged-before', is_pretrip: 1, local_date: '2027-01-02', pretrip: true },
  { id: 'dated-before', is_pretrip: 0, local_date: '2027-01-05', pretrip: true },
  { id: 'dated-day-before', is_pretrip: 0, local_date: '2027-01-09', pretrip: true },
  { id: 'on-the-start-date', is_pretrip: 0, local_date: START, pretrip: false },
  { id: 'mid-trip', is_pretrip: 0, local_date: '2027-01-14', pretrip: false },
  // Only the start edge is part of this rule; the charts clamp the far end.
  { id: 'after-the-end', is_pretrip: 0, local_date: '2027-03-01', pretrip: false },
];

test('isPretrip reads the flag and the start date', () => {
  for (const r of rows) assert.equal(isPretrip(r, START), r.pretrip, r.id);
});

test('IS_PRETRIP_SQL reads them the same way, negated too', () => {
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE expenses (id TEXT, is_pretrip INTEGER NOT NULL, local_date TEXT NOT NULL)`);
  const insert = db.prepare('INSERT INTO expenses (id, is_pretrip, local_date) VALUES (?, ?, ?)');
  for (const r of rows) insert.run(r.id, r.is_pretrip, r.local_date);

  const ids = (where: string) =>
    db
      .prepare(`SELECT id FROM expenses WHERE ${where} ORDER BY rowid`)
      .all(START)
      .map((r) => r.id);
  const expected = (pretrip: boolean) => rows.filter((r) => r.pretrip === pretrip).map((r) => r.id);

  assert.deepEqual(ids(IS_PRETRIP_SQL), expected(true));
  // `NOT (...)`, as spentByDay uses it, breaks if the rule loses its parentheses.
  assert.deepEqual(ids(`NOT ${IS_PRETRIP_SQL}`), expected(false));
  db.close();
});
