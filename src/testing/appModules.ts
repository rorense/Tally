import { registerHooks } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';

/**
 * Lets node:test load the app's own database and sync code. Import this before
 * a dynamic import() of the module under test.
 *
 * Relative imports resolve without an extension, as Metro does it, and the few
 * modules that need a phone are replaced.
 */
const STUBS: Record<string, string> = {
  'expo-crypto': `
    import { randomBytes, randomUUID } from 'node:crypto';
    export { randomUUID };
    export const getRandomBytes = (n) => new Uint8Array(randomBytes(n));`,
  './supabase': `export const supabase = globalThis.testSupabase; export const isSyncConfigured = true;`,
  '../theme/useTheme': `export const isThemePreference = () => true;`,
};

registerHooks({
  resolve(specifier, context, next) {
    if (specifier in STUBS) {
      return {
        url: `data:text/javascript,${encodeURIComponent(STUBS[specifier])}`,
        format: 'module',
        shortCircuit: true,
      };
    }
    const bare = specifier.startsWith('.') && !specifier.endsWith('.ts');
    return next(bare && !context.parentURL?.includes('node_modules') ? `${specifier}.ts` : specifier, context);
  },
});

/** An in-memory database with the parts of the expo-sqlite API the app uses. */
export function openTestDb(): SQLiteDatabase {
  const raw = new DatabaseSync(':memory:');
  const flat = (params: unknown[]) => (Array.isArray(params[0]) ? params[0] : params) as string[];
  const db = {
    execAsync: async (sql: string) => raw.exec(sql),
    runAsync: async (sql: string, ...p: unknown[]) => raw.prepare(sql).run(...flat(p)),
    getAllAsync: async (sql: string, ...p: unknown[]) => raw.prepare(sql).all(...flat(p)),
    getFirstAsync: async (sql: string, ...p: unknown[]) =>
      raw.prepare(sql).get(...flat(p)) ?? null,
    // The same steps as the installed expo-sqlite, including its rollback.
    withTransactionAsync: async (task: () => Promise<void>) => {
      try {
        await db.execAsync('BEGIN');
        await task();
        await db.execAsync('COMMIT');
      } catch (e) {
        await db.execAsync('ROLLBACK');
        throw e;
      }
    },
    withExclusiveTransactionAsync: (task: (txn: unknown) => Promise<void>) =>
      db.withTransactionAsync(() => task(db)),
  };
  return db as unknown as SQLiteDatabase;
}
