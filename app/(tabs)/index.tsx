import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SyncBanner } from '../../src/components/SyncBanner';
import { TripIllustration } from '../../src/components/TripIllustration';
import { Button, Card, EmptyState, ProgressBar } from '../../src/components/ui';
import {
  conversionFeeSummary,
  findLegForDate,
  listCategoryBudgets,
  listRecentExpenses,
  cashbackSummary,
  spentByCategory,
  pretripSpentNzd,
  spentOnDay,
  totalSpentNzd,
} from '../../src/db/repository';
import { CATEGORIES, type Category, type Expense } from '../../src/db/types';
import { daysBetween, formatShortDate, todayLocal } from '../../src/lib/dates';
import { formatNzd, formatNzdCompact } from '../../src/lib/money';
import { budgetPaceNzd } from '../../src/lib/pace';
import { isPretrip } from '../../src/lib/pretrip';
import { useApp } from '../../src/hooks/useApp';
import { useCountries } from '../../src/hooks/useCountries';
import { useSync } from '../../src/hooks/useSync';
import { Colors, radius, spacing, type } from '../../src/theme/theme';
import { useTheme, useThemedStyles } from '../../src/theme/useTheme';

/** How many rows the Recent card shows. */
const RECENT_LIMIT = 6;

interface Dash {
  total: number;
  today: number;
  pretrip: number;
  byCategory: { category: Category; total: number }[];
  budgets: Record<string, number>;
  recent: Expense[];
  currentCountry: string | null;
  currentCurrency: string | null;
  cashbackConfirmed: number;
  cashbackPending: number;
  conversionFees: number;
}

export default function DashboardScreen() {
  const db = useSQLiteContext();
  const { activeTrip, trips, setActiveTrip, revision, refresh } = useApp();
  const { syncNow, syncing } = useSync();
  const { countryFor } = useCountries();
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const [data, setData] = useState<Dash | null>(null);

  const load = useCallback(async () => {
    if (!activeTrip) return setData(null);
    const today = todayLocal();

    const [total, today_, pretrip, byCategory, budgetRows, recent, leg, cashback, fees] =
      await Promise.all([
        totalSpentNzd(db, activeTrip.id),
        spentOnDay(db, activeTrip.id, today, activeTrip.start_date),
        pretripSpentNzd(db, activeTrip.id, activeTrip.start_date),
        spentByCategory(db, activeTrip.id),
        listCategoryBudgets(db, activeTrip.id),
        listRecentExpenses(db, activeTrip.id, RECENT_LIMIT),
        findLegForDate(db, activeTrip.id, today),
        cashbackSummary(db, activeTrip.id),
        conversionFeeSummary(db, activeTrip.id),
      ]);

    const country = countryFor(leg?.country_code);

    setData({
      total,
      today: today_,
      pretrip,
      byCategory,
      budgets: Object.fromEntries(budgetRows.map((b) => [b.category, b.budget_nzd])),
      recent,
      currentCountry: country?.name ?? null,
      currentCurrency: leg?.currency_code ?? null,
      cashbackConfirmed: cashback.confirmed_nzd,
      cashbackPending: cashback.pending_nzd,
      conversionFees: fees.fees_nzd,
    });
  }, [db, activeTrip, countryFor]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load, revision])
  );

  if (!activeTrip) {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <EmptyState
          title="No trip yet"
          subtitle="Create a trip, or join one with a code from your travel partner."
        />
        <Button title="Create or join a trip" onPress={() => router.push('/trip/edit')} />
      </ScrollView>
    );
  }

  const budget = activeTrip.total_budget_nzd;
  const spent = data?.total ?? 0;
  const cashbackConfirmed = data?.cashbackConfirmed ?? 0;
  const cashbackPending = data?.cashbackPending ?? 0;
  const conversionFees = data?.conversionFees ?? 0;
  const hasCashback = cashbackConfirmed > 0 || cashbackPending > 0;
  const spentBeforeCashback = spent + cashbackConfirmed;
  const remaining = budget - spent;
  const tripDays = daysBetween(activeTrip.start_date, activeTrip.end_date) + 1;
  const elapsed = Math.min(
    Math.max(daysBetween(activeTrip.start_date, todayLocal()) + 1, 0),
    tripDays
  );
  // Pacing only makes sense once the trip has actually started.
  const expectedPace = budgetPaceNzd(
    budget,
    activeTrip.start_date,
    activeTrip.end_date,
    elapsed
  );
  const onTrack = expectedPace === 0 || spent <= expectedPace;

  /**
   * What the headline number is made of. Cashback comes off it; the conversion
   * fee is already inside it, so that row reads "included in" rather than as a
   * subtraction — the fee is money spent, not money coming back.
   */
  const breakdownRows = (
    <>
      {hasCashback ? (
        <>
          <View style={styles.spendRow}>
            <Text style={styles.spendRowLabel}>Before cashback</Text>
            <Text style={styles.spendRowValue}>{formatNzd(spentBeforeCashback)}</Text>
          </View>
          {cashbackConfirmed > 0 ? (
            <View style={styles.spendRow}>
              <Text style={[styles.spendRowLabel, { color: colors.success }]}>
                Confirmed cashback
              </Text>
              <Text style={[styles.spendRowValue, { color: colors.success }]}>
                −{formatNzd(cashbackConfirmed)}
              </Text>
            </View>
          ) : null}
          {cashbackPending > 0 ? (
            <View style={styles.spendRow}>
              <Text style={styles.spendRowMuted}>Pending cashback</Text>
              <Text style={styles.spendRowMuted}>{formatNzd(cashbackPending)}</Text>
            </View>
          ) : null}
        </>
      ) : null}
      {conversionFees > 0 ? (
        <View style={styles.spendRow}>
          <Text style={styles.spendRowMuted}>Includes conversion fees</Text>
          <Text style={styles.spendRowMuted}>{formatNzd(conversionFees)}</Text>
        </View>
      ) : null}
    </>
  );

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={syncing}
          onRefresh={async () => {
            await syncNow('manual');
            refresh();
          }}
          tintColor={colors.accent}
        />
      }>
      <SyncBanner />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tripBubbles}
        style={styles.tripBubblesScroll}>
        {trips.map((t) => {
          const active = t.id === activeTrip.id;
          return (
            <Pressable
              key={t.id}
              onPress={() => {
                if (!active) setActiveTrip(t.id);
              }}
              style={[styles.tripBubble, active && styles.tripBubbleActive]}>
              <TripIllustration tripType={t.trip_type} active={active} size={64} />
              <Text
                style={[styles.tripBubbleText, active && styles.tripBubbleTextActive]}
                numberOfLines={2}>
                {t.name}
              </Text>
              <Text
                style={[styles.tripBubbleMeta, active && styles.tripBubbleMetaActive]}
                numberOfLines={1}>
                {formatShortDate(t.start_date)} to {formatShortDate(t.end_date)}
              </Text>
            </Pressable>
          );
        })}
        <Pressable onPress={() => router.push('/trip/edit')} style={styles.tripBubbleAdd}>
          <Text style={styles.tripBubbleAddMark}>+</Text>
          <Text style={styles.tripBubbleAddLabel}>New trip</Text>
        </Pressable>
      </ScrollView>

      <Card>
        {data?.currentCountry ? (
          <Text style={styles.currentPlace}>Currently in {data.currentCountry}</Text>
        ) : null}

        <Text style={styles.bigTotal}>{formatNzd(spent)}</Text>
        <Text style={styles.bigTotalLabel}>
          {cashbackConfirmed > 0 ? 'After cashback' : 'Spent so far'}
          {budget > 0 ? ` \u00B7 of ${formatNzd(budget)}` : ''}
          {' \u00B7 NZD'}
        </Text>

        {/*
          * Only a link when there is cashback to go and look at. Fees live on
          * the expense itself, so a fee-only breakdown has nowhere to send you.
          */}
        {hasCashback ? (
          <Pressable
            style={styles.spendBreakdown}
            onPress={() => router.push('/(tabs)/cashback')}
            accessibilityRole="button"
            accessibilityLabel="Open Cashback">
            {breakdownRows}
          </Pressable>
        ) : conversionFees > 0 ? (
          <View style={styles.spendBreakdown}>{breakdownRows}</View>
        ) : null}

        {budget > 0 ? (
          <>
            <View style={{ height: spacing.lg }} />
            <ProgressBar value={spent} max={budget} />
            <View style={styles.statRow}>
              <Text style={[styles.stat, remaining < 0 && { color: colors.danger }]}>
                {remaining >= 0
                  ? `${formatNzd(remaining)} left`
                  : `${formatNzd(-remaining)} over`}
              </Text>
              <Text style={[styles.stat, { color: onTrack ? colors.success : colors.warning }]}>
                {elapsed <= 0
                  ? 'Not started'
                  : onTrack
                    ? 'On track'
                    : `${formatNzdCompact(spent - expectedPace)} ahead of pace`}
              </Text>
            </View>
          </>
        ) : null}
      </Card>

      <View style={styles.tileRow}>
        <View style={styles.tile}>
          <Text style={styles.tileValue}>{formatNzd(data?.today ?? 0)}</Text>
          <Text style={styles.tileLabel}>Today</Text>
        </View>
        <View style={styles.tile}>
          <Text style={styles.tileValue}>
            {/* Trip days only, like Today: flights booked beforehand are not daily spending. */}
            {formatNzdCompact(elapsed > 0 ? (spent - (data?.pretrip ?? 0)) / elapsed : 0)}
          </Text>
          <Text style={styles.tileLabel}>Daily average</Text>
        </View>
        <View style={styles.tile}>
          <Text style={styles.tileValue}>{Math.max(tripDays - elapsed, 0)}</Text>
          <Text style={styles.tileLabel}>Days left</Text>
        </View>
      </View>

      <Card>
        <Text style={styles.sectionTitle}>By category</Text>
        {CATEGORIES.map((cat) => {
          const catSpent = data?.byCategory.find((c) => c.category === cat)?.total ?? 0;
          const catBudget = data?.budgets[cat] ?? 0;
          if (catSpent === 0 && catBudget === 0) return null;
          return (
            <View key={cat} style={styles.catRow}>
              <View style={styles.catHeader}>
                <View style={[styles.dot, { backgroundColor: colors.category[cat] }]} />
                <Text style={styles.catName}>{cat}</Text>
                <Text style={styles.catAmount}>
                  {formatNzd(catSpent)}
                  {catBudget > 0 ? (
                    <Text style={styles.catBudget}> / {formatNzdCompact(catBudget)}</Text>
                  ) : null}
                </Text>
              </View>
              {catBudget > 0 ? (
                <ProgressBar value={catSpent} max={catBudget} color={colors.category[cat]} />
              ) : null}
            </View>
          );
        })}
        {(data?.byCategory.length ?? 0) === 0 ? (
          <Text style={styles.muted}>Nothing logged yet.</Text>
        ) : null}
      </Card>

      <Card>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent</Text>
          <Pressable onPress={() => router.push('/(tabs)/expenses')}>
            <Text style={styles.link}>See all</Text>
          </Pressable>
        </View>
        {data?.recent.length ? (
          data.recent.map((e) => (
            <Pressable
              key={e.id}
              style={styles.expenseRow}
              onPress={() => router.push(`/expense/${e.id}`)}>
              <View style={[styles.dot, { backgroundColor: colors.category[e.category] }]} />
              <View style={{ flex: 1 }}>
                <Text style={styles.expenseDesc} numberOfLines={1}>
                  {e.description || e.category}
                </Text>
                <Text style={styles.expenseMeta}>
                  {`${isPretrip(e, activeTrip.start_date) ? 'Pretrip' : formatShortDate(e.local_date)} \u00B7 ${e.country_code}`}
                </Text>
              </View>
              {/* Gross, so a row reads the same here as it does on the Expenses
                  tab. The cashback comes off in the trip total above. */}
              <Text style={styles.expenseAmount}>{formatNzd(e.amount_nzd)}</Text>
            </Pressable>
          ))
        ) : (
          <Text style={styles.muted}>Nothing logged yet.</Text>
        )}
      </Card>

      <Button title="Add expense" onPress={() => router.push('/expense/new')} />
      <View style={{ height: spacing.md }} />
      <Button
        title="Trip settings"
        variant="secondary"
        onPress={() => router.push(`/trip/edit?id=${activeTrip.id}`)}
      />
    </ScrollView>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.bg },
    content: { padding: spacing.lg, paddingBottom: spacing.xxl * 2 },
    tripBubblesScroll: { marginBottom: spacing.lg, marginHorizontal: -spacing.lg },
    tripBubbles: {
      paddingHorizontal: spacing.lg,
      gap: spacing.md,
      alignItems: 'stretch',
    },
    tripBubble: {
      width: 148,
      minHeight: 168,
      paddingHorizontal: spacing.md,
      paddingTop: spacing.lg,
      paddingBottom: spacing.md,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surface,
      alignItems: 'center',
      justifyContent: 'flex-start',
      gap: spacing.sm,
    },
    tripBubbleActive: {
      backgroundColor: c.accentSoft,
      borderColor: c.accent,
    },
    tripBubbleText: {
      ...type.label,
      color: c.text,
      textAlign: 'center',
      fontSize: 14,
      lineHeight: 18,
    },
    tripBubbleTextActive: { color: c.accent },
    tripBubbleMeta: {
      ...type.caption,
      color: c.textFaint,
      textAlign: 'center',
      fontSize: 11,
    },
    tripBubbleMetaActive: { color: c.textMuted },
    tripBubbleAdd: {
      width: 112,
      minHeight: 168,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: c.border,
      backgroundColor: c.surfaceRaised,
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
    },
    tripBubbleAddMark: {
      fontSize: 28,
      fontWeight: '600',
      color: c.textMuted,
      lineHeight: 32,
    },
    tripBubbleAddLabel: { ...type.caption, color: c.textFaint },
    currentPlace: { ...type.caption, color: c.textMuted, marginBottom: spacing.md },
    bigTotal: { fontSize: 40, fontWeight: '800', color: c.text, letterSpacing: -1 },
    bigTotalLabel: { ...type.caption, color: c.textMuted, marginTop: 2 },
    spendBreakdown: {
      marginTop: spacing.lg,
      paddingTop: spacing.md,
      borderTopWidth: 1,
      borderTopColor: c.border,
      gap: spacing.sm,
    },
    spendRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    spendRowLabel: { ...type.label, color: c.textMuted },
    spendRowValue: { ...type.label, color: c.text, fontWeight: '600' },
    spendRowMuted: { ...type.caption, color: c.textFaint },
    statRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.md },
    stat: { ...type.label, color: c.textMuted },
    tileRow: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.lg },
    tile: {
      flex: 1,
      backgroundColor: c.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: c.border,
      padding: spacing.lg,
      alignItems: 'center',
    },
    tileValue: { ...type.heading, color: c.text },
    tileLabel: { ...type.caption, color: c.textFaint, marginTop: 2 },
    sectionTitle: { ...type.heading, color: c.text, marginBottom: spacing.md },
    sectionHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    link: { ...type.label, color: c.accent, marginBottom: spacing.md },
    catRow: { marginBottom: spacing.lg },
    catHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm },
    dot: { width: 10, height: 10, borderRadius: 5, marginRight: spacing.md },
    catName: { ...type.body, color: c.text, flex: 1 },
    catAmount: { ...type.label, color: c.text },
    catBudget: { color: c.textFaint },
    expenseRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
    },
    expenseDesc: { ...type.body, color: c.text },
    expenseMeta: { ...type.caption, color: c.textFaint, marginTop: 1 },
    expenseAmount: { ...type.label, color: c.text },
    muted: { ...type.body, color: c.textFaint },
  });
