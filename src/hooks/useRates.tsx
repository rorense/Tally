import NetInfo from '@react-native-community/netinfo';
import { useSQLiteContext } from 'expo-sqlite';
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState } from 'react-native';
import type { FxRate } from '../db/types';
import { loadRateMap, refreshRates, type RefreshResult } from '../lib/fx';

interface RatesContextValue {
  rates: Map<string, FxRate>;
  rateFor: (currency: string) => FxRate | null;
  refreshing: boolean;
  /** Resolves with the outcome, so callers can report the reason without waiting for a re-render. */
  refresh: () => Promise<RefreshResult>;
  lastAttemptFailed: boolean;
  /** Why the last attempt failed, or null. Surfaced on the settings card. */
  lastError: string | null;
}

const RatesContext = createContext<RatesContextValue | null>(null);

/** Do not hammer the upstreams if the app is foregrounded repeatedly. */
const MIN_INTERVAL_MS = 30 * 60 * 1000;

/** After a failure, retry sooner: hotel wifi often comes good within minutes. */
const RETRY_INTERVAL_MS = 2 * 60 * 1000;

export function RatesProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [rates, setRates] = useState<Map<string, FxRate>>(new Map());
  const [refreshing, setRefreshing] = useState(false);
  const [lastAttemptFailed, setLastAttemptFailed] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);
  const lastAttempt = useRef(0);
  const failed = useRef(false);
  const inFlight = useRef(false);

  const reload = useCallback(async () => {
    setRates(await loadRateMap(db));
  }, [db]);

  const refresh = useCallback(async () => {
    // Connectivity changes can arrive while a fetch is already running.
    if (inFlight.current) return { ok: !failed.current, error: null };
    inFlight.current = true;
    setRefreshing(true);
    try {
      const { ok, error } = await refreshRates(db);
      lastAttempt.current = Date.now();
      failed.current = !ok;
      setLastAttemptFailed(!ok);
      setLastError(error);
      if (ok) await reload();
      return { ok, error };
    } finally {
      inFlight.current = false;
      setRefreshing(false);
    }
  }, [db, reload]);

  /**
   * Do not gate this on connectivity. NetInfo reports `null` before it settles
   * and is wrong behind captive portals, so a bad reading would skip the fetch
   * silently. The fetch fails fast when truly offline.
   */
  const maybeRefresh = useCallback(async () => {
    const wait = failed.current ? RETRY_INTERVAL_MS : MIN_INTERVAL_MS;
    if (lastAttempt.current > 0 && Date.now() - lastAttempt.current < wait) return;
    await refresh();
  }, [refresh]);

  useEffect(() => {
    reload()
      .then(maybeRefresh)
      .catch((err: unknown) => setLastError(err instanceof Error ? err.message : String(err)));
  }, [reload, maybeRefresh]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void maybeRefresh().catch(() => {});
    });
    return () => sub.remove();
  }, [maybeRefresh]);

  useEffect(() => {
    return NetInfo.addEventListener((state) => {
      if (state.isConnected) void maybeRefresh().catch(() => {});
    });
  }, [maybeRefresh]);

  const rateForCurrency = useCallback(
    (currency: string): FxRate | null => {
      if (currency === 'NZD') {
        return { currency: 'NZD', rate_to_nzd: 1, fetched_at: new Date().toISOString() };
      }
      return rates.get(currency) ?? null;
    },
    [rates]
  );

  const value = useMemo(
    () => ({ rates, rateFor: rateForCurrency, refreshing, refresh, lastAttemptFailed, lastError }),
    [rates, rateForCurrency, refreshing, refresh, lastAttemptFailed, lastError]
  );

  return <RatesContext.Provider value={value}>{children}</RatesContext.Provider>;
}

export function useRates() {
  const ctx = useContext(RatesContext);
  if (!ctx) throw new Error('useRates must be used inside RatesProvider');
  return ctx;
}
