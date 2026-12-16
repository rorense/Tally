import type {
  CashbackSource,
  CashbackStatus,
  CashbackType,
  Expense,
} from '../db/types';
// Explicit extension so Node's type stripping can load this module directly
// from cashback.test.ts; Metro resolves the exact path just the same.
import { formatMoney, round2 } from './money.ts';

/**
 * Cashback in the expense currency from a flat amount or a percentage. `card`
 * is a percentage of the spend, same as `percent` — only where the rate comes
 * from differs.
 */
export function computeCashbackAmount(
  expenseAmount: number,
  type: CashbackType,
  value: number
): number {
  if (type === 'flat') return round2(value);
  return round2((expenseAmount * value) / 100);
}

/**
 * Cashback to NZD at the expense's frozen mid-market rate. Never the currency
 * conversion fee — cashback is a rebate on the spend, not a card charge, and
 * both schemes pay on the pre-fee amount.
 */
export function computeCashbackNzd(cashbackAmount: number, rateToNzd: number): number {
  return round2(cashbackAmount * rateToNzd);
}

/** The cashback columns, so partial rows work as well as whole expenses. */
export type CashbackRow = Pick<
  Expense,
  | 'shopback_type'
  | 'shopback_value'
  | 'shopback_amount'
  | 'shopback_amount_nzd'
  | 'shopback_status'
  | 'shopback_confirmed_at'
  | 'card_value'
  | 'card_amount'
  | 'card_amount_nzd'
  | 'card_status'
  | 'card_confirmed_at'
>;

/** One scheme's claim on one purchase, flattened out of the two column sets. */
export interface CashbackClaim {
  source: CashbackSource;
  /** How the amount was worked out, for the `5%` / `€4.50` label. */
  type: CashbackType;
  value: number | null;
  amount: number | null;
  amount_nzd: number;
  status: CashbackStatus;
  confirmed_at: string | null;
}

/**
 * Every claim on a purchase, at most one per scheme.
 *
 * Reads both the current shape and the old one, where a card claim was written
 * into the `shopback_*` columns with `shopback_type = 'card'`. That shape is
 * not just history: a partner phone on an older build still writes it, and the
 * migration deliberately leaves the server's copy of pre-existing rows alone,
 * so it keeps arriving. Either way it comes back out as a card claim.
 */
export function cashbackClaims(e: CashbackRow): CashbackClaim[] {
  const claims: CashbackClaim[] = [];

  if (e.shopback_type === 'flat' || e.shopback_type === 'percent') {
    claims.push({
      source: 'shopback',
      type: e.shopback_type,
      value: e.shopback_value,
      amount: e.shopback_amount,
      amount_nzd: e.shopback_amount_nzd ?? 0,
      status: e.shopback_status ?? 'pending',
      confirmed_at: e.shopback_confirmed_at,
    });
  }

  if (e.card_value != null || e.card_amount_nzd != null) {
    claims.push({
      source: 'card',
      type: 'card',
      value: e.card_value,
      amount: e.card_amount,
      amount_nzd: e.card_amount_nzd ?? 0,
      status: e.card_status ?? 'confirmed',
      confirmed_at: e.card_confirmed_at,
    });
  } else if (e.shopback_type === 'card') {
    claims.push({
      source: 'card',
      type: 'card',
      value: e.shopback_value,
      amount: e.shopback_amount,
      amount_nzd: e.shopback_amount_nzd ?? 0,
      status: e.shopback_status ?? 'confirmed',
      confirmed_at: e.shopback_confirmed_at,
    });
  }

  return claims;
}

/** Confirmed cashback already earned; pending/cancelled do not reduce spend. */
export function confirmedCashbackNzd(e: CashbackRow): number {
  return round2(
    cashbackClaims(e)
      .filter((c) => c.status === 'confirmed')
      .reduce((sum, c) => sum + c.amount_nzd, 0)
  );
}

/** True trip cost of one expense after confirmed cashback from every scheme. */
export function netExpenseNzd(expense: CashbackRow & Pick<Expense, 'amount_nzd'>): number {
  return round2(expense.amount_nzd - confirmedCashbackNzd(expense));
}

/** What the expense form has switched on, already checked as positive and in range. */
export interface CashbackChoice {
  /** Card cashback percentage, or null when the card switch is off. */
  card: number | null;
  shopback: { type: Exclude<CashbackType, 'card'>; value: number } | null;
}

/**
 * The cashback columns to save for one expense: the inverse of `cashbackClaims`.
 *
 * Every column is written, and a claim that is switched off comes back null.
 * That is also what moves a legacy card claim out of the `shopback_*` columns
 * into its own. Each claim keeps the status and confirmation time it had, read
 * through `cashbackClaims` so a legacy claim's state survives the move; a new
 * one starts at `initialCashbackStatus`, confirmed at `now` if it starts
 * confirmed.
 */
export function cashbackColumns(
  previous: CashbackRow | null,
  choice: CashbackChoice,
  expenseAmount: number,
  rateToNzd: number,
  now: string
): CashbackRow {
  const old = previous ? cashbackClaims(previous) : [];
  const oldCard = old.find((c) => c.source === 'card');
  const oldShopback = old.find((c) => c.source === 'shopback');

  const out: CashbackRow = {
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
  };

  if (choice.card !== null) {
    const amount = computeCashbackAmount(expenseAmount, 'card', choice.card);
    const status = oldCard?.status ?? initialCashbackStatus('card');
    out.card_value = choice.card;
    out.card_amount = amount;
    out.card_amount_nzd = computeCashbackNzd(amount, rateToNzd);
    out.card_status = status;
    out.card_confirmed_at = status === 'confirmed' ? (oldCard?.confirmed_at ?? now) : null;
  }

  if (choice.shopback) {
    const { type, value } = choice.shopback;
    const amount = computeCashbackAmount(expenseAmount, type, value);
    // Correcting a flat offer to a percentage is still the same offer, so the
    // status rides along rather than dropping back to pending.
    const status = oldShopback?.status ?? initialCashbackStatus('shopback');
    out.shopback_type = type;
    out.shopback_value = value;
    out.shopback_amount = amount;
    out.shopback_amount_nzd = computeCashbackNzd(amount, rateToNzd);
    out.shopback_status = status;
    out.shopback_confirmed_at =
      status === 'confirmed' ? (oldShopback?.confirmed_at ?? now) : null;
  }

  return out;
}

// ------------------------------------------------------------ the same, in SQL
//
// The aggregates cannot call `cashbackClaims`, so its rules are spelled a second
// time here, next to it, and cashback.test.ts runs both over the same rows. Each
// fragment reads the columns of one `expenses` row.

/** Card cashback written into its own columns, the current shape. */
const CARD_COLUMNS_SQL = `(card_value IS NOT NULL OR card_amount_nzd IS NOT NULL)`;

/** A ShopBack offer. `card` in `shopback_type` is the legacy card shape, not ShopBack. */
const HAS_SHOPBACK_CLAIM_SQL = `shopback_type IN ('flat', 'percent')`;

/** A card claim in either shape. The legacy one counts only when the new one is absent. */
const HAS_CARD_CLAIM_SQL = `(${CARD_COLUMNS_SQL} OR shopback_type = 'card')`;

export const HAS_ANY_CLAIM_SQL = `(${HAS_SHOPBACK_CLAIM_SQL} OR ${HAS_CARD_CLAIM_SQL})`;

/** ShopBack offers wait to be verified; card cashback posts on its own. */
const SHOPBACK_STATUS_SQL = `COALESCE(shopback_status, 'pending')`;
const SHOPBACK_NZD_SQL = `COALESCE(shopback_amount_nzd, 0)`;
const CARD_STATUS_SQL = `CASE WHEN ${CARD_COLUMNS_SQL}
    THEN COALESCE(card_status, 'confirmed')
    ELSE COALESCE(shopback_status, 'confirmed') END`;
const CARD_NZD_SQL = `CASE WHEN ${CARD_COLUMNS_SQL}
    THEN COALESCE(card_amount_nzd, 0)
    ELSE COALESCE(shopback_amount_nzd, 0) END`;

/** `netExpenseNzd`: the spend less confirmed cashback from each scheme. */
export const NET_NZD_SQL = `(amount_nzd
  - CASE WHEN ${HAS_SHOPBACK_CLAIM_SQL} AND ${SHOPBACK_STATUS_SQL} = 'confirmed'
      THEN ${SHOPBACK_NZD_SQL} ELSE 0 END
  - CASE WHEN ${HAS_CARD_CLAIM_SQL} AND ${CARD_STATUS_SQL} = 'confirmed'
      THEN ${CARD_NZD_SQL} ELSE 0 END)`;

/**
 * `cashbackClaims` for every live expense on a trip, one row per claim:
 * `id`, `category`, `source`, `status`, `nzd`. Binds the trip id twice.
 */
export const CASHBACK_CLAIMS_SQL = `
  SELECT id, category, 'shopback' AS source,
         ${SHOPBACK_STATUS_SQL} AS status, ${SHOPBACK_NZD_SQL} AS nzd
  FROM expenses
  WHERE trip_id = ? AND deleted_at IS NULL AND ${HAS_SHOPBACK_CLAIM_SQL}
  UNION ALL
  SELECT id, category, 'card' AS source,
         ${CARD_STATUS_SQL} AS status, ${CARD_NZD_SQL} AS nzd
  FROM expenses
  WHERE trip_id = ? AND deleted_at IS NULL AND ${HAS_CARD_CLAIM_SQL}`;

/**
 * Card cashback posts to the statement whether or not you chase it, so it is
 * confirmed from the moment it is logged. ShopBack offers have to be verified
 * in the app, so they start pending.
 */
export function initialCashbackStatus(source: CashbackSource): CashbackStatus {
  return source === 'card' ? 'confirmed' : 'pending';
}

export function cashbackStatusLabel(status: CashbackStatus): string {
  switch (status) {
    case 'pending':
      return 'Pending';
    case 'confirmed':
      return 'Confirmed';
    case 'cancelled':
      return 'Cancelled';
  }
}

/** Where the cashback comes from, for rows that mix both schemes. */
export function cashbackSourceLabel(source: CashbackSource): string {
  return source === 'card' ? 'Card' : 'ShopBack';
}

/** The rate or amount a claim was worked out from, e.g. `0.8%` or `€4.50`. */
export function cashbackValueLabel(
  type: CashbackType,
  value: number | null,
  currency: string
): string {
  if (type === 'flat') return formatMoney(value ?? 0, currency);
  return `${value ?? 0}%`;
}
