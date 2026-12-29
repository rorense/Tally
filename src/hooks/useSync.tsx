import NetInfo, { useNetInfo } from '@react-native-community/netinfo';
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
import { countPendingChanges, getLastPulledAt, runSync, SyncResult, SyncTrigger } from '../lib/sync';
import { isSyncConfigured } from '../lib/supabase';
import { useApp } from './useApp';
import { useAuth } from './useAuth';

interface SyncContextValue {
  syncing: boolean;
  pending: number;
  lastPulledAt: string | null;
  lastError: string | null;
  online: boolean;
  onWifi: boolean;
  syncNow: (trigger: SyncTrigger) => Promise<SyncResult>;
}

const SyncContext = createContext<SyncContextValue | null>(null);

export function SyncProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const { session } = useAuth();
  const { settings, refresh, revision } = useApp();

  const [syncing, setSyncing] = useState(false);
  const [pending, setPending] = useState(0);
  const [lastPulledAt, setLastPulledAt] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const net = useNetInfo();

  // The pass under way, if any. Two at once would push the same rows twice.
  const running = useRef<Promise<SyncResult> | null>(null);
  const wifiOnly = settings.wifiOnlySync;

  const online = net.isConnected === true;
  const onWifi = net.type === 'wifi';

  const refreshStatus = useCallback(async () => {
    setPending(await countPendingChanges(db));
    setLastPulledAt(await getLastPulledAt(db));
  }, [db]);

  useEffect(() => {
    refreshStatus();
  }, [refreshStatus, revision]);

  const syncNow = useCallback(
    async (trigger: SyncTrigger) => {
      if (!isSyncConfigured || !session || (trigger !== 'manual' && running.current)) {
        return { ok: false, pulled: 0, error: !session ? 'Not signed in' : undefined };
      }

      // Manual pull-to-refresh overrides the wifi-only preference: the user is
      // standing there asking for it, so honour the request.
      if (trigger !== 'manual') {
        const state = await NetInfo.fetch();
        if (!state.isConnected) return { ok: false, pulled: 0, error: 'Offline' };
        if (wifiOnly && state.type !== 'wifi') {
          return { ok: false, pulled: 0, error: 'Waiting for wifi' };
        }
        // Another trigger may have started a pass while NetInfo was answering.
        if (running.current) return { ok: false, pulled: 0 };
      }

      // A manual sync waits its turn instead of being dropped: joining a trip
      // needs a pass that starts after the join.
      while (running.current) await running.current.catch(() => {});

      const pass = async () => {
        setSyncing(true);
        const result = await runSync(db, settings.displayName);
        setLastError(result.ok ? null : (result.error ?? 'Sync failed'));
        await refreshStatus();
        // Not gated on result.ok: a pass can pull rows and still fail a push.
        if (result.pulled > 0) refresh();
        return result;
      };
      running.current = pass().finally(() => {
        running.current = null;
        setSyncing(false);
      });
      return running.current;
    },
    [db, session, wifiOnly, settings.displayName, refreshStatus, refresh]
  );

  const wasConnected = useRef(false);
  useEffect(() => {
    if (online && !wasConnected.current) syncNow('reconnect');
    wasConnected.current = online;
  }, [online, syncNow]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncNow('foreground');
    });
    return () => sub.remove();
  }, [syncNow]);

  useEffect(() => {
    if (session) syncNow('startup');
  }, [session, syncNow]);

  const value = useMemo(
    () => ({ syncing, pending, lastPulledAt, lastError, online, onWifi, syncNow }),
    [syncing, pending, lastPulledAt, lastError, online, onWifi, syncNow]
  );

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSync() {
  const ctx = useContext(SyncContext);
  if (!ctx) throw new Error('useSync must be used inside SyncProvider');
  return ctx;
}
