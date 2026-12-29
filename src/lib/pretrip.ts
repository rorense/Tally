import type { Expense } from '../db/types';

/**
 * Whether an expense belongs to the pre-trip bucket, not to a day of the trip.
 *
 * One dated before the trip starts counts even without the flag: the charts' axis
 * begins at the start date, so it would vanish from them. The editor clamps its
 * dates, but moving the start date later, or a partner's row, still produces one.
 */
export function isPretrip(
  expense: Pick<Expense, 'is_pretrip' | 'local_date'>,
  tripStartDate: string
): boolean {
  return expense.is_pretrip === 1 || expense.local_date < tripStartDate;
}

/**
 * The same rule in SQL, for aggregates. Binds the trip start date once. Change it
 * with `isPretrip`: pretrip.test.ts checks both against the same expected values.
 */
export const IS_PRETRIP_SQL = `(is_pretrip = 1 OR local_date < ?)`;
