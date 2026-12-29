import type { SQLiteDatabase, SQLiteBindValue } from 'expo-sqlite';

let tail: Promise<unknown> = Promise.resolve();

/**
 * Runs local writes one at a time.
 *
 * The app shares one connection, and `withTransactionAsync` includes any query
 * that happens to run while it is open. Without this, an expense saved during a
 * sync is undone if that sync rolls back, and a second BEGIN fails and rolls
 * back the first.
 *
 * Do not queue from inside a queued task: it would wait for itself.
 */
export function queueWrite<T>(task: () => Promise<T>): Promise<T> {
  const run = tail.then(task);
  tail = run.catch(() => {});
  return run;
}

/** One statement, kept out of any open transaction. */
export function runWrite(db: SQLiteDatabase, sql: string, ...params: SQLiteBindValue[]) {
  return queueWrite(() => db.runAsync(sql, ...params));
}

/** Inside `task`, write with `db.runAsync` directly rather than `runWrite`. */
export function writeTransaction(db: SQLiteDatabase, task: () => Promise<void>) {
  return queueWrite(() => db.withTransactionAsync(task));
}
