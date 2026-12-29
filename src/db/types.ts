export const CATEGORIES = [
  'Transport',
  'Accommodation',
  'Activity',
  'Food',
  'Souvenir',
  'Material',
] as const;

export type Category = (typeof CATEGORIES)[number];

/** Columns every synced table carries. `dirty` is local-only and never sent up. */
export interface SyncColumns {
  updated_at: string;
  deleted_at: string | null;
  dirty: number;
}

/**
 * A single-country trip keeps one implicit leg spanning the whole trip, so the
 * itinerary editor stays hidden and every expense already knows its country.
 */
export type TripType = 'single' | 'multi';

export interface Trip extends SyncColumns {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  total_budget_nzd: number;
  join_code: string;
  trip_type: TripType;
}

export interface TripLeg extends SyncColumns {
  id: string;
  trip_id: string;
  country_code: string;
  currency_code: string;
  start_date: string;
  end_date: string;
}

export interface TripMember extends SyncColumns {
  id: string;
  trip_id: string;
  user_id: string;
  display_name: string;
}

export interface CategoryBudget extends SyncColumns {
  id: string;
  trip_id: string;
  category: Category;
  budget_nzd: number;
}

/**
 * How cashback is calculated on an expense. `card` is a percentage that defaults
 * to the rate in Settings.
 *
 * Never write `card` to `shopback_type`. It is only read there: older builds
 * stored card claims in the `shopback_*` columns, and a partner phone that has
 * not updated still sends them.
 */
export type CashbackType = 'flat' | 'percent' | 'card';

/** Which scheme pays a claim. One purchase can earn from both at once. */
export type CashbackSource = 'card' | 'shopback';

/**
 * Lifecycle of a cashback claim. ShopBack offers start `pending` until you
 * verify the rebate landed; card cashback starts `confirmed` because it posts
 * to the statement on its own. `cancelled` covers declined or expired offers.
 */
export type CashbackStatus = 'pending' | 'confirmed' | 'cancelled';

export interface Expense extends SyncColumns {
  id: string;
  trip_id: string;
  leg_id: string | null;
  country_code: string;
  category: Category;
  description: string;
  amount: number;
  currency: string;
  rate_to_nzd: number;
  amount_nzd: number;
  spent_at: string;
  /**
   * The calendar date in the timezone the purchase happened in. Charts group by
   * this rather than `spent_at`, so an evening meal in Europe does not land on
   * the next day once converted to UTC or NZ time.
   */
  local_date: string;
  /**
   * 1 when flagged as bought before travel. Group with `isPretrip` instead, which
   * also counts dates before the trip start.
   */
  is_pretrip: number;
  paid_by: string | null;
  /**
   * Null when there is no ShopBack claim. Rows from older builds can hold `card`.
   * Do not rename the `shopback_*` columns mid-trip: Postgres and the other
   * phone's build share these names.
   */
  shopback_type: CashbackType | null;
  /** Flat amount in the expense currency, or a percentage (e.g. 5 for 5%). */
  shopback_value: number | null;
  /** Cashback in the expense currency, derived from type + value. */
  shopback_amount: number | null;
  shopback_amount_nzd: number | null;
  shopback_status: CashbackStatus | null;
  shopback_confirmed_at: string | null;
  /** The credit card's own cashback. Always a percentage, so there is no `card_type`. */
  card_value: number | null;
  card_amount: number | null;
  card_amount_nzd: number | null;
  card_status: CashbackStatus | null;
  card_confirmed_at: string | null;
  /**
   * The card's currency conversion fee as a percentage, or null when none was
   * charged or the row predates fee tracking.
   *
   * Already included in `amount_nzd`; kept so the fee can be shown and the tick
   * restored on edit. Cashback ignores it: both schemes pay on the pre-fee spend.
   */
  fx_fee_pct: number | null;
}

export interface FxRate {
  currency: string;
  rate_to_nzd: number;
  fetched_at: string;
}

export interface Country {
  country_code: string;
  name: string;
  currency_code: string;
}
