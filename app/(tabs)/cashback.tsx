import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Card, ChipRow, EmptyState, ProgressBar, SectionLabel } from '../../src/components/ui';
import {
  listCashbackClaims,
  totalSpentNzd,
  updateCashbackStatus,
  type CashbackClaimRow,
} from '../../src/db/repository';
import { CATEGORIES, type CashbackSource, type CashbackStatus } from '../../src/db/types';
import { formatLongDate } from '../../src/lib/dates';
import { formatNzd, round2 } from '../../src/lib/money';
import { isPretrip } from '../../src/lib/pretrip';
import {
  cashbackSourceLabel,
  cashbackStatusLabel,
  cashbackValueLabel,
} from '../../src/lib/cashback';
import { useApp } from '../../src/hooks/useApp';
import { Colors, spacing, type } from '../../src/theme/theme';
import { useTheme, useThemedStyles } from '../../src/theme/useTheme';

type Filter = CashbackStatus | 'all';

const FILTERS: readonly Filter[] = ['pending', 'confirmed', 'cancelled', 'all'];

/** The buttons on a claim, by the status it has now. */
const CLAIM_ACTIONS: Record<
  CashbackStatus,
  { title: string; to: CashbackStatus; variant?: 'secondary' }[]
> = {
  pending: [
    { title: 'Confirm', to: 'confirmed' },
    { title: "Didn't land", to: 'cancelled', variant: 'secondary' },
  ],
  confirmed: [{ title: 'Mark pending', to: 'pending', variant: 'secondary' }],
  cancelled: [
    { title: 'Mark pending', to: 'pending', variant: 'secondary' },
    { title: 'Confirm instead', to: 'confirmed' },
  ],
};

export default function CashbackScreen() {
  const db = useSQLiteContext();
  const { activeTrip, revision, refresh } = useApp();
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();

  const [filter, setFilter] = useState<Filter>('pending');
  const [claims, setClaims] = useState<CashbackClaimRow[]>([]);
  const [tripSpend, setTripSpend] = useState(0);

  // Every claim on the trip, unfiltered; the filter chips narrow it in memory.
  const load = useCallback(async () => {
    if (!activeTrip) {
      setClaims([]);
      setTripSpend(0);
      return;
    }
    const [list, spent] = await Promise.all([
      listCashbackClaims(db, activeTrip.id),
      totalSpentNzd(db, activeTrip.id),
    ]);
    setClaims(list);
    setTripSpend(spent);
  }, [db, activeTrip]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load, revision])
  );

  async function setStatus(id: string, source: CashbackSource, status: CashbackStatus) {
    await updateCashbackStatus(db, id, source, status);
    refresh();
  }

  if (!activeTrip) {
    return (
      <View style={styles.screen}>
        <EmptyState title="No trip yet" subtitle="Create a trip to track cashback." />
      </View>
    );
  }

  if (claims.length === 0) {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <EmptyState
          title="No cashback yet"
          subtitle="Add card or ShopBack cashback on an expense."
        />
      </ScrollView>
    );
  }

  const totalOf = (list: CashbackClaimRow[]) =>
    round2(list.reduce((sum, c) => sum + c.amount_nzd, 0));
  const pending = claims.filter((c) => c.status === 'pending');
  const confirmed = claims.filter((c) => c.status === 'confirmed');
  const cancelled = claims.filter((c) => c.status === 'cancelled');
  const pendingNzd = totalOf(pending);
  const confirmedNzd = totalOf(confirmed);

  const byCategory = CATEGORIES.map((category) => ({
    category,
    total: totalOf(confirmed.filter((c) => c.expense.category === category)),
  }))
    .filter((c) => c.total > 0)
    .sort((a, b) => b.total - a.total);

  const settled = confirmed.length + cancelled.length;
  // tripSpend is already net of confirmed cashback; add it back for the rate base.
  const grossSpend = tripSpend + confirmedNzd;

  // Keeps the listCashbackClaims order: pending first, newest first within each
  // status.
  const items = filter === 'all' ? claims : claims.filter((c) => c.status === filter);
  const tints: Record<CashbackStatus, string> = {
    pending: colors.warning,
    confirmed: colors.success,
    cancelled: colors.textFaint,
  };
  const claimCount = (n: number) => `${n} ${n === 1 ? 'claim' : 'claims'}`;

  const maxCat = Math.max(...byCategory.map((c) => c.total), 1);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.statRow}>
        <Card style={styles.stat}>
          <Text style={styles.statLabel}>Pending</Text>
          <Text style={[styles.statValue, { color: colors.warning }]}>
            {formatNzd(pendingNzd)}
          </Text>
          <Text style={styles.statMeta}>{claimCount(pending.length)}</Text>
        </Card>
        <Card style={styles.stat}>
          <Text style={styles.statLabel}>Confirmed</Text>
          <Text style={[styles.statValue, { color: colors.success }]}>
            {formatNzd(confirmedNzd)}
          </Text>
          <Text style={styles.statMeta}>{claimCount(confirmed.length)}</Text>
        </Card>
      </View>

      <Card>
        <SectionLabel>Analytics</SectionLabel>
        <View style={styles.analyticsRow}>
          <Text style={styles.analyticsKey}>Expected (pending + confirmed)</Text>
          <Text style={styles.analyticsVal}>{formatNzd(pendingNzd + confirmedNzd)}</Text>
        </View>
        {settled > 0 ? (
          <View style={styles.analyticsRow}>
            <Text style={styles.analyticsKey}>Confirmation rate</Text>
            <Text style={styles.analyticsVal}>
              {Math.round((confirmed.length / settled) * 100)}%
            </Text>
          </View>
        ) : null}
        {confirmedNzd > 0 && grossSpend > 0 ? (
          <View style={styles.analyticsRow}>
            <Text style={styles.analyticsKey}>Confirmed vs trip spend</Text>
            <Text style={styles.analyticsVal}>
              {((confirmedNzd / grossSpend) * 100).toFixed(1)}%
            </Text>
          </View>
        ) : null}
        {cancelled.length > 0 ? (
          <View style={styles.analyticsRow}>
            <Text style={styles.analyticsKey}>Cancelled</Text>
            <Text style={[styles.analyticsVal, { color: colors.textFaint }]}>
              {formatNzd(totalOf(cancelled))} · {cancelled.length}
            </Text>
          </View>
        ) : null}

        {byCategory.length > 0 ? (
          <View style={{ marginTop: spacing.lg }}>
            <SectionLabel>Confirmed by category</SectionLabel>
            {byCategory.map((c) => (
              <View key={c.category} style={styles.catRow}>
                <View style={styles.catHeader}>
                  <Text style={styles.catName}>{c.category}</Text>
                  <Text style={styles.catTotal}>{formatNzd(c.total)}</Text>
                </View>
                <ProgressBar
                  value={c.total}
                  max={maxCat}
                  color={colors.category[c.category]}
                />
              </View>
            ))}
          </View>
        ) : null}
      </Card>

      <SectionLabel>Claims</SectionLabel>
      <ChipRow
        options={FILTERS}
        value={filter}
        onChange={setFilter}
        labelFor={(v) => (v === 'all' ? 'All' : cashbackStatusLabel(v))}
        colorFor={(v) => (v === 'all' ? colors.accent : tints[v])}
      />

      {items.length === 0 ? (
        <EmptyState title={`No ${filter} claims`} />
      ) : (
        items.map((claim) => {
          const { expense, status, source } = claim;
          const valueLabel = cashbackValueLabel(claim.type, claim.value, expense.currency);

          return (
            // A purchase claiming both schemes appears once per claim, so the
            // key has to carry the source as well as the expense.
            <Card key={`${expense.id}:${source}`} style={styles.claim}>
              <Pressable
                style={styles.claimTop}
                onPress={() => router.push(`/expense/${expense.id}`)}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.claimTitle} numberOfLines={1}>
                    {expense.description || expense.category}
                  </Text>
                  <Text style={styles.claimMeta}>
                    {isPretrip(expense, activeTrip.start_date)
                      ? 'Pretrip'
                      : formatLongDate(expense.local_date)}{' '}
                    ·{' '}
                    {expense.category} · {cashbackSourceLabel(source)} {valueLabel}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.claimNzd}>{formatNzd(claim.amount_nzd)}</Text>
                  <Text style={[styles.statusBadge, { color: tints[status] }]}>
                    {cashbackStatusLabel(status)}
                  </Text>
                </View>
              </Pressable>

              <View style={styles.actions}>
                {/* The server's status column is unchecked text, so allow for an unknown one. */}
                {(CLAIM_ACTIONS[status] ?? CLAIM_ACTIONS.confirmed).map((action) => (
                  <View key={action.to} style={{ flex: 1 }}>
                    <Button
                      title={action.title}
                      variant={action.variant}
                      onPress={() => setStatus(expense.id, source, action.to)}
                    />
                  </View>
                ))}
              </View>
            </Card>
          );
        })
      )}
    </ScrollView>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.bg },
    content: { padding: spacing.lg, paddingBottom: spacing.xxl * 2 },
    statRow: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.lg },
    stat: { flex: 1, marginBottom: 0 },
    statLabel: {
      ...type.label,
      color: c.textMuted,
      textTransform: 'uppercase',
      letterSpacing: 0.6,
      marginBottom: spacing.xs,
    },
    statValue: { ...type.title, color: c.text },
    statMeta: { ...type.caption, color: c.textFaint, marginTop: 2 },
    analyticsRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: spacing.sm,
      gap: spacing.md,
    },
    analyticsKey: { ...type.body, color: c.textMuted, flex: 1 },
    analyticsVal: { ...type.heading, color: c.text },
    catRow: { marginBottom: spacing.md },
    catHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: spacing.xs,
    },
    catName: { ...type.label, color: c.text },
    catTotal: { ...type.label, color: c.textMuted },
    claim: { marginTop: spacing.md, marginBottom: 0 },
    claimTop: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.md },
    claimTitle: { ...type.body, color: c.text, fontWeight: '600' },
    claimMeta: { ...type.caption, color: c.textFaint, marginTop: 2 },
    claimNzd: { ...type.heading, color: c.text },
    statusBadge: { ...type.caption, marginTop: 2, fontWeight: '600' },
    actions: { flexDirection: 'row', gap: spacing.sm },
  });
