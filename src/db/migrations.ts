import type { SQLiteDatabase } from 'expo-sqlite';
import { COUNTRY_SEED } from './countries';

const DATABASE_VERSION = 9;

interface Migration {
  /** The `user_version` the database carries once this step has committed. */
  to: number;
  up: (db: SQLiteDatabase) => Promise<void>;
}

/**
 * Ordered schema steps, each committed together with its `user_version` bump.
 *
 * SQLite rolls back DDL too, so an interrupted step leaves the database as it was
 * and is retried on next launch. Do not bump the version once at the end: a
 * half-applied run would replay from step 1, fail on `CREATE TABLE trips`, and
 * the app could never open its database again.
 */
const MIGRATIONS: Migration[] = [
  {
    to: 1,
    up: async (db) => {
      await db.execAsync(`
        CREATE TABLE trips (
          id TEXT PRIMARY KEY NOT NULL,
          name TEXT NOT NULL,
          start_date TEXT NOT NULL,
          end_date TEXT NOT NULL,
          total_budget_nzd REAL NOT NULL DEFAULT 0,
          join_code TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          deleted_at TEXT,
          dirty INTEGER NOT NULL DEFAULT 1
        );

        CREATE TABLE trip_legs (
          id TEXT PRIMARY KEY NOT NULL,
          trip_id TEXT NOT NULL,
          country_code TEXT NOT NULL,
          currency_code TEXT NOT NULL,
          start_date TEXT NOT NULL,
          end_date TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          deleted_at TEXT,
          dirty INTEGER NOT NULL DEFAULT 1
        );
        CREATE INDEX idx_legs_trip ON trip_legs (trip_id);

        CREATE TABLE trip_members (
          id TEXT PRIMARY KEY NOT NULL,
          trip_id TEXT NOT NULL,
          user_id TEXT NOT NULL,
          display_name TEXT NOT NULL DEFAULT '',
          updated_at TEXT NOT NULL,
          deleted_at TEXT,
          dirty INTEGER NOT NULL DEFAULT 1
        );
        CREATE UNIQUE INDEX idx_members_unique ON trip_members (trip_id, user_id);

        CREATE TABLE category_budgets (
          id TEXT PRIMARY KEY NOT NULL,
          trip_id TEXT NOT NULL,
          category TEXT NOT NULL,
          budget_nzd REAL NOT NULL DEFAULT 0,
          updated_at TEXT NOT NULL,
          deleted_at TEXT,
          dirty INTEGER NOT NULL DEFAULT 1
        );
        CREATE UNIQUE INDEX idx_catbudget_unique ON category_budgets (trip_id, category);

        CREATE TABLE expenses (
          id TEXT PRIMARY KEY NOT NULL,
          trip_id TEXT NOT NULL,
          leg_id TEXT,
          country_code TEXT NOT NULL,
          category TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          amount REAL NOT NULL,
          currency TEXT NOT NULL,
          rate_to_nzd REAL NOT NULL,
          amount_nzd REAL NOT NULL,
          spent_at TEXT NOT NULL,
          local_date TEXT NOT NULL,
          paid_by TEXT,
          updated_at TEXT NOT NULL,
          deleted_at TEXT,
          dirty INTEGER NOT NULL DEFAULT 1
        );
        CREATE INDEX idx_expenses_trip ON expenses (trip_id, local_date);

        -- Device-local caches. Never synced.
        CREATE TABLE fx_rates (
          currency TEXT PRIMARY KEY NOT NULL,
          rate_to_nzd REAL NOT NULL,
          fetched_at TEXT NOT NULL
        );

        CREATE TABLE countries (
          country_code TEXT PRIMARY KEY NOT NULL,
          name TEXT NOT NULL,
          currency_code TEXT NOT NULL
        );

        CREATE TABLE sync_state (
          key TEXT PRIMARY KEY NOT NULL,
          value TEXT
        );

        CREATE TABLE settings (
          key TEXT PRIMARY KEY NOT NULL,
          value TEXT
        );
      `);

      const values = COUNTRY_SEED.map(() => '(?, ?, ?)').join(',');
      const params = COUNTRY_SEED.flatMap((c) => [c.code, c.name, c.currency]);
      await db.runAsync(
        `INSERT INTO countries (country_code, name, currency_code) VALUES ${values}`,
        params
      );
    },
  },
  {
    to: 2,
    // Single-country trips hide the itinerary editor and keep one implicit leg
    // covering the whole trip. Existing trips predate the choice, so they are
    // treated as multi-country, which is the behaviour they already had.
    up: async (db) => {
      await db.execAsync(`ALTER TABLE trips ADD COLUMN trip_type TEXT NOT NULL DEFAULT 'multi'`);
    },
  },
  {
    to: 3,
    // Optional cashback per expense: flat amount or percentage, with a
    // pending → confirmed / cancelled verification flow.
    up: async (db) => {
      await db.execAsync(`
        ALTER TABLE expenses ADD COLUMN shopback_type TEXT;
        ALTER TABLE expenses ADD COLUMN shopback_value REAL;
        ALTER TABLE expenses ADD COLUMN shopback_amount REAL;
        ALTER TABLE expenses ADD COLUMN shopback_amount_nzd REAL;
        ALTER TABLE expenses ADD COLUMN shopback_status TEXT;
        ALTER TABLE expenses ADD COLUMN shopback_confirmed_at TEXT;
      `);
    },
  },
  {
    to: 4,
    // Cashback NZD must use the mid-market rate only (no card markup). Rewrite
    // any values that were saved while markup was incorrectly applied.
    up: async (db) => {
      await db.execAsync(`
        UPDATE expenses
        SET shopback_amount_nzd = ROUND(shopback_amount * rate_to_nzd, 2)
        WHERE shopback_amount IS NOT NULL
      `);
    },
  },
  {
    to: 5,
    // Flights/hotels bought before the trip: still count toward budget, but are
    // not pinned to a calendar day inside the trip window.
    up: async (db) => {
      await db.execAsync(
        `ALTER TABLE expenses ADD COLUMN is_preflight INTEGER NOT NULL DEFAULT 0`
      );
    },
  },
  {
    to: 6,
    // Renamed for the product language: pre-trip bookings, not "preflight".
    up: async (db) => {
      await db.execAsync(`ALTER TABLE expenses RENAME COLUMN is_preflight TO is_pretrip`);
    },
  },
  {
    to: 7,
    /**
     * Card cashback gets its own columns, so one purchase can claim both schemes.
     *
     * Moving old card claims deliberately leaves `updated_at` and `dirty` alone.
     * Marking them dirty would push the moved shape, and an older partner build
     * has no `card_*` columns: it would see only an emptied `shopback_*` and lose
     * the claim. The server keeps the old shape until the expense is next edited,
     * so read paths must handle both.
     */
    up: async (db) => {
      await db.execAsync(`
        ALTER TABLE expenses ADD COLUMN card_value REAL;
        ALTER TABLE expenses ADD COLUMN card_amount REAL;
        ALTER TABLE expenses ADD COLUMN card_amount_nzd REAL;
        ALTER TABLE expenses ADD COLUMN card_status TEXT;
        ALTER TABLE expenses ADD COLUMN card_confirmed_at TEXT;

        UPDATE expenses SET
          card_value = shopback_value,
          card_amount = shopback_amount,
          card_amount_nzd = shopback_amount_nzd,
          card_status = shopback_status,
          card_confirmed_at = shopback_confirmed_at,
          shopback_type = NULL,
          shopback_value = NULL,
          shopback_amount = NULL,
          shopback_amount_nzd = NULL,
          shopback_status = NULL,
          shopback_confirmed_at = NULL
        WHERE shopback_type = 'card';
      `);
    },
  },
  {
    to: 8,
    /**
     * The card's conversion fee, per purchase, replacing the global markup
     * setting.
     *
     * Existing rows stay null, meaning "not recorded". Their `amount_nzd`
     * includes whatever the markup was when each was saved, which the row does
     * not hold, so a backfill would guess and rewrite the ledger.
     */
    up: async (db) => {
      await db.execAsync(`ALTER TABLE expenses ADD COLUMN fx_fee_pct REAL`);
    },
  },
  {
    to: 9,
    // Bulgaria joined the euro on 1 January 2026.
    up: async (db) => {
      await db.execAsync(`UPDATE countries SET currency_code = 'EUR' WHERE country_code = 'BG'`);
    },
  },
];

/** Runs on every app launch, as SQLiteProvider's `onInit`. */
export async function migrateDbIfNeeded(db: SQLiteDatabase) {
  // Cannot be set inside a transaction, so it is not a versioned step.
  await db.execAsync(`PRAGMA journal_mode = 'wal'`);

  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const version = row?.user_version ?? 0;
  if (version >= DATABASE_VERSION) return;

  for (const step of MIGRATIONS) {
    if (version >= step.to) continue;
    await db.withExclusiveTransactionAsync(async (txn) => {
      await step.up(txn);
      await txn.execAsync(`PRAGMA user_version = ${step.to}`);
    });
  }
}
