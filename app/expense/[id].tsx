import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, Switch, Text, View } from 'react-native';
import { CountryPicker } from '../../src/components/CountryPicker';
import { DateField } from '../../src/components/DateField';
import {
  Button,
  Card,
  ChipRow,
  EmptyState,
  Field,
  Screen,
  SectionLabel,
} from '../../src/components/ui';
import { COUNTRIES } from '../../src/db/countries';
import {
  createExpense,
  deleteExpense,
  findLegForDate,
  getExpense,
  getLatestExpense,
  listMembers,
  updateExpense,
} from '../../src/db/repository';
import {
  CATEGORIES,
  type Category,
  type Expense,
  type CashbackType,
  type TripMember,
} from '../../src/db/types';
import { isValidDate, nowIso, todayLocal } from '../../src/lib/dates';
import {
  convertToNzd,
  formatMoney,
  formatNzd,
  fxFeeNzd,
  MAX_FEE_PCT,
  parseAmount,
  parsePercent,
} from '../../src/lib/money';
import { isRateStale, rateAgeLabel } from '../../src/lib/fx';
import {
  cashbackClaims,
  cashbackColumns,
  computeCashbackAmount,
  computeCashbackNzd,
} from '../../src/lib/cashback';
import { useApp } from '../../src/hooks/useApp';
import { useAuth } from '../../src/hooks/useAuth';
import { useRates } from '../../src/hooks/useRates';
import { Colors, radius, spacing, type } from '../../src/theme/theme';
import { useTheme, useThemedStyles } from '../../src/theme/useTheme';

/** The card is a separate switch, not a fourth mode: one purchase can earn from both. */
type ShopbackMode = 'None' | 'Flat' | '%';

const SHOPBACK_MODES = ['None', 'Flat', '%'] as const;

/**
 * What a claim is worth at the rate this expense is being saved at, or null
 * while the inputs are incomplete or out of range.
 */
function previewClaim(
  expenseAmount: number | null,
  type: CashbackType | null,
  value: number | null,
  rate: number | null
): { amountLocal: number; amountNzd: number | null } | null {
  if (!type || expenseAmount === null || value === null) return null;
  if (value <= 0) return null;
  // Percentages cannot exceed the spend; a flat offer is just an amount.
  if (type !== 'flat' && value > 100) return null;
  const amountLocal = computeCashbackAmount(expenseAmount, type, value);
  if (rate === null) return { amountLocal, amountNzd: null };
  return { amountLocal, amountNzd: computeCashbackNzd(amountLocal, rate) };
}

export default function ExpenseScreen() {
  const db = useSQLiteContext();
  const { activeTrip, settings, refresh } = useApp();
  const { rateFor } = useRates();
  const { userId } = useAuth();
  const params = useLocalSearchParams<{ id: string }>();
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const isNew = params.id === 'new';
  // Effects depend on the id: every sync that pulls rows makes a new trip object,
  // and reloading on that would wipe a half-typed form.
  const activeTripId = activeTrip?.id;

  const [loaded, setLoaded] = useState(false);
  const [existing, setExisting] = useState<Expense | null>(null);
  const [members, setMembers] = useState<TripMember[]>([]);

  const [date, setDate] = useState(todayLocal());
  const [isPretrip, setIsPretrip] = useState(false);
  const [countryCode, setCountryCode] = useState<string | null>(null);
  const [currency, setCurrency] = useState('EUR');
  const [legId, setLegId] = useState<string | null>(null);
  const [category, setCategory] = useState<Category>('Food');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paidBy, setPaidBy] = useState<string | null>(null);
  // Off by default: cash, NZD spend and fee-free cards convert at mid-market.
  const [feeOn, setFeeOn] = useState(false);
  const [feeValue, setFeeValue] = useState('');
  const [cardOn, setCardOn] = useState(false);
  const [cardValue, setCardValue] = useState('');
  const [sbMode, setSbMode] = useState<ShopbackMode>('None');
  const [sbValue, setSbValue] = useState('');
  const [saving, setSaving] = useState(false);
  // Set at once, unlike state, so a second tap cannot slip in and save twice.
  const savingRef = useRef(false);
  // Remembers country/currency/leg when toggling Pretrip on, so turning it
  // off restores the trip-day defaults instead of leaving NZ stuck on.
  const beforePretrip = useRef<{
    countryCode: string | null;
    currency: string;
    legId: string | null;
  } | null>(null);

  // Loads the expense being edited, or seeds a new one from the last entry /
  // today's leg so consecutive logging does not re-ask for country.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const tripMembers = activeTripId ? await listMembers(db, activeTripId) : [];
      if (cancelled) return;
      setMembers(tripMembers);

      if (!isNew) {
        const e = await getExpense(db, params.id);
        if (cancelled) return;
        if (!e) {
          Alert.alert('Expense deleted', 'This expense no longer exists.');
          router.back();
          return;
        }
        setExisting(e);
        setDate(e.local_date);
        // The stored flag, deliberately not `isPretrip`: that helper also reads
        // a date before the trip start as pretrip, which is right for grouping
        // and totals but wrong here. Switching this on rewrites country to NZ
        // on save, so inferring it would quietly relocate an expense that was
        // genuinely bought abroad before the start date.
        setIsPretrip(e.is_pretrip === 1);
        setCountryCode(e.country_code);
        setCurrency(e.currency);
        setLegId(e.leg_id);
        setCategory(e.category);
        setDescription(e.description);
        setAmount(String(e.amount));
        setPaidBy(e.paid_by);
        setFeeOn(e.fx_fee_pct != null);
        setFeeValue(e.fx_fee_pct != null ? String(e.fx_fee_pct) : '');
        // Read through the claims helper so an expense saved by an older build,
        // with its card claim still in the shopback_* columns, opens with the
        // card switch on rather than as a ShopBack offer.
        const claims = cashbackClaims(e);
        const card = claims.find((c) => c.source === 'card');
        const shopback = claims.find((c) => c.source === 'shopback');
        setCardOn(card != null);
        setCardValue(card?.value != null ? String(card.value) : '');
        setSbMode(shopback ? (shopback.type === 'flat' ? 'Flat' : '%') : 'None');
        setSbValue(shopback?.value != null ? String(shopback.value) : '');
      } else if (activeTripId) {
        const latest = await getLatestExpense(db, activeTripId);
        if (cancelled) return;
        if (latest) {
          setCountryCode(latest.country_code);
          setCurrency(latest.currency);
          setLegId(latest.leg_id);
        } else {
          const leg = await findLegForDate(db, activeTripId, todayLocal());
          if (cancelled) return;
          if (leg) {
            setLegId(leg.id);
            setCountryCode(leg.country_code);
            setCurrency(leg.currency_code);
          }
        }
      }
      setLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [db, params.id, isNew, activeTripId]);

  // Apart from the load above, so a login renewed mid-entry does not reset the form.
  useEffect(() => {
    if (isNew) setPaidBy((current) => current ?? userId);
  }, [isNew, userId]);

  /** Changing a new expense's date re-infers the country; opening the form keeps the last one. */
  async function applyLegForDate(nextDate: string) {
    if (!activeTripId || !isValidDate(nextDate)) return;
    const leg = await findLegForDate(db, activeTripId, nextDate);
    if (!leg) return;
    setLegId(leg.id);
    setCountryCode(leg.country_code);
    setCurrency(leg.currency_code);
  }

  function setPretrip(next: boolean) {
    if (next && !isPretrip) {
      beforePretrip.current = { countryCode, currency, legId };
      setCountryCode('NZ');
      setCurrency('NZD');
      setLegId(null);
    } else if (!next && isPretrip) {
      const prev = beforePretrip.current;
      beforePretrip.current = null;
      if (prev) {
        setCountryCode(prev.countryCode);
        setCurrency(prev.currency);
        setLegId(prev.legId);
      } else {
        applyLegForDate(date);
      }
    }
    setIsPretrip(next);
  }

  /** Prefills from Settings; a typed override survives being toggled off and on. */
  function toggleCard(next: boolean) {
    if (next && !cardValue) setCardValue(String(settings.cardCashbackPct));
    setCardOn(next);
  }

  function toggleFee(next: boolean) {
    if (next && !feeValue) setFeeValue(String(settings.fxFeePct));
    setFeeOn(next);
  }

  const rate = rateFor(currency);

  /**
   * Keep the rate it was logged at, so past totals never shift, but drop it when
   * the currency changes.
   */
  const keptRate = existing && existing.currency === currency ? existing.rate_to_nzd : null;
  const effectiveRate = keptRate ?? rate?.rate_to_nzd ?? null;
  const parsedAmount = parseAmount(amount);
  const parsedCardValue = parsePercent(cardValue);
  const parsedSbValue = sbMode === '%' ? parsePercent(sbValue) : parseAmount(sbValue);
  const parsedFeeValue = parsePercent(feeValue);
  const sbType = sbMode === 'Flat' ? 'flat' : sbMode === '%' ? 'percent' : null;

  /**
   * The fee this expense will be saved with, or null for none. The preview and
   * the saved row both read it, so what the form shows and what lands in
   * `amount_nzd` can never come from different numbers.
   */
  const feePct = feeOn && parsedFeeValue !== null && parsedFeeValue > 0 ? parsedFeeValue : null;

  // Saving without changing the amount, currency or fee must not rewrite history.
  // Rows from before the fee was recorded have a null fee with the old markup
  // inside `amount_nzd`, and recomputing would drop it.
  const unchanged =
    existing !== null &&
    keptRate !== null &&
    existing.amount === parsedAmount &&
    existing.fx_fee_pct === feePct;

  const nzdPreview =
    parsedAmount === null || effectiveRate === null
      ? null
      : unchanged
        ? existing.amount_nzd
        : convertToNzd(parsedAmount, effectiveRate, feePct ?? 0);

  const feeNzdPreview =
    nzdPreview !== null && parsedAmount !== null && effectiveRate !== null && feePct !== null
      ? fxFeeNzd(nzdPreview, parsedAmount, effectiveRate)
      : null;

  const cardPreview = previewClaim(
    parsedAmount,
    cardOn ? 'card' : null,
    parsedCardValue,
    effectiveRate
  );
  const sbPreview = previewClaim(parsedAmount, sbType, parsedSbValue, effectiveRate);

  async function handleSave() {
    if (savingRef.current) return;
    if (!activeTrip) return Alert.alert('No trip', 'Create a trip first.');
    if (parsedAmount === null || parsedAmount <= 0) {
      return Alert.alert('Amount required', 'Enter how much you spent.');
    }
    if (!description.trim()) {
      return Alert.alert('Description required', 'Say what the purchase was.');
    }
    if (!isPretrip && !countryCode) {
      return Alert.alert('Country required', 'Pick where you spent it.');
    }
    if (effectiveRate === null || nzdPreview === null) {
      return Alert.alert(
        'No rate yet',
        `No cached rate for ${currency}. Connect once to fetch rates, or enter the amount in a currency you already have a rate for.`
      );
    }
    if (feeOn && (feePct === null || feePct > MAX_FEE_PCT)) {
      return Alert.alert(
        'Conversion fee',
        `Enter a percentage above 0, up to ${MAX_FEE_PCT}.`
      );
    }
    if (cardOn && !cardPreview) {
      return Alert.alert('Card cashback', 'Enter a percentage above 0, up to 100.');
    }
    if (sbType && !sbPreview) {
      return Alert.alert(
        'ShopBack cashback',
        sbType === 'flat'
          ? 'Enter the flat cashback amount.'
          : 'Enter a percentage above 0, up to 100.'
      );
    }

    const cashbackFields = cashbackColumns(
      existing,
      {
        card: cardOn ? parsedCardValue : null,
        shopback: sbType && parsedSbValue !== null ? { type: sbType, value: parsedSbValue } : null,
      },
      parsedAmount,
      effectiveRate,
      nowIso()
    );

    const payload = {
      trip_id: activeTrip.id,
      leg_id: isPretrip ? null : legId,
      country_code: isPretrip ? 'NZ' : countryCode!,
      category,
      description: description.trim(),
      amount: parsedAmount,
      currency,
      // Frozen at entry time so past totals never shift when rates move.
      rate_to_nzd: effectiveRate,
      amount_nzd: nzdPreview,
      fx_fee_pct: feePct,
      spent_at: existing?.spent_at ?? nowIso(),
      // Pretrip keeps a date for the NOT NULL column; grouping uses is_pretrip.
      local_date: isValidDate(date) ? date : activeTrip.start_date,
      is_pretrip: isPretrip ? 1 : 0,
      paid_by: paidBy,
      ...cashbackFields,
    };

    savingRef.current = true;
    setSaving(true);
    try {
      if (isNew) await createExpense(db, payload);
      else await updateExpense(db, params.id, payload);
    } catch (e) {
      // Reset only here: after a save the screen is closing, and a tap during
      // the animation must not save again.
      savingRef.current = false;
      setSaving(false);
      return Alert.alert(
        'Could not save',
        e instanceof Error ? e.message : 'Something went wrong. Try again.'
      );
    }

    refresh();
    router.back();
  }

  function handleDelete() {
    Alert.alert('Delete expense', 'This removes it on every device.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteExpense(db, params.id);
          refresh();
          router.back();
        },
      },
    ]);
  }

  if (!activeTrip) {
    return (
      <Screen>
        <EmptyState title="Create a trip before logging expenses." />
      </Screen>
    );
  }

  const ageLabel = rateAgeLabel(rate?.fetched_at);
  const stale = isRateStale(rate?.fetched_at);

  return (
    <Screen>
      <Card>
        <Field
          label="Amount"
          value={amount}
          onChangeText={setAmount}
          placeholder="0.00"
          keyboardType="decimal-pad"
          autoFocus={isNew}
          style={styles.amountInput}
          containerStyle={{ marginBottom: spacing.sm }}
        />

        <View style={styles.conversionRow}>
          <Text style={styles.currencyBadge}>{currency}</Text>
          <View style={{ flex: 1 }} />
          {nzdPreview !== null ? (
            <Text style={styles.nzd}>{formatNzd(nzdPreview)}</Text>
          ) : loaded && effectiveRate === null ? (
            <Text style={styles.nzdMissing}>No rate for {currency}</Text>
          ) : null}
        </View>

        {nzdPreview !== null ? (
          <Text style={[styles.rateNote, keptRate !== null || !stale ? null : { color: colors.warning }]}>
            {keptRate !== null
              ? 'Locked at the rate from when this was logged'
              : ageLabel
                ? `Rate ${ageLabel}`
                : 'Using cached rate'}
            {feeNzdPreview !== null
              ? ` \u00B7 includes ${formatNzd(feeNzdPreview)} conversion fee`
              : ''}
          </Text>
        ) : null}

        <View style={[styles.switchRow, styles.feeRow]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchLabel}>Conversion fee</Text>
            <Text style={styles.switchHint}>
              Adds your card’s foreign transaction fee to the NZD total.
            </Text>
          </View>
          <Switch
            value={feeOn}
            onValueChange={toggleFee}
            trackColor={{ true: colors.accent, false: colors.border }}
          />
        </View>

        {feeOn ? (
          <Field
            containerStyle={{ marginTop: spacing.md, marginBottom: 0 }}
            label="Fee %"
            value={feeValue}
            onChangeText={setFeeValue}
            placeholder="1.9"
            keyboardType="decimal-pad"
            hint="Your card’s rate, from Settings. Change it here for this purchase only."
          />
        ) : null}
      </Card>

      <Card>
        <SectionLabel>Category</SectionLabel>
        <ChipRow
          options={CATEGORIES}
          value={category}
          onChange={setCategory}
          colorFor={(c) => colors.category[c]}
        />

        <View style={{ height: spacing.lg }} />

        <Field
          label="Description"
          value={description}
          onChangeText={setDescription}
          placeholder="Dinner in Trastevere"
        />

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchLabel}>Pretrip</Text>
            <Text style={styles.switchHint}>
              Bought in NZ before the trip. Counts toward the budget, not a trip day.
            </Text>
          </View>
          <Switch
            value={isPretrip}
            onValueChange={setPretrip}
            trackColor={{ true: colors.accent, false: colors.border }}
          />
        </View>

        {!isPretrip ? (
          <DateField
            label="Date"
            value={date}
            onChange={(next) => {
              setDate(next);
              if (isNew && next !== date) applyLegForDate(next);
            }}
            minimumDate={activeTrip.start_date}
            maximumDate={activeTrip.end_date}
            hint={isNew ? 'Changing the date can change the country and currency.' : undefined}
          />
        ) : null}

        {!isPretrip ? (
          <CountryPicker
            label="Country"
            value={countryCode}
            onChange={(c) => {
              setCountryCode(c.country_code);
              setCurrency(c.currency_code);
              // Manual override must not keep pointing at a leg for another country.
              setLegId(null);
            }}
          />
        ) : null}

        <SectionLabel>Currency</SectionLabel>
        <ChipRow
          options={currencyOptions(currency)}
          value={currency}
          onChange={setCurrency}
        />
      </Card>

      <Card>
        <SectionLabel>Cashback</SectionLabel>

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchLabel}>Credit card</Text>
            <Text style={styles.switchHint}>
              Paid on the cashback card. Stacks with a ShopBack offer below.
            </Text>
          </View>
          <Switch
            value={cardOn}
            onValueChange={toggleCard}
            trackColor={{ true: colors.accent, false: colors.border }}
          />
        </View>

        {cardOn ? (
          <>
            <Field
              label="Card cashback %"
              value={cardValue}
              onChangeText={setCardValue}
              placeholder="0.8"
              keyboardType="decimal-pad"
              hint="Your card’s rate, from Settings. Change it here for this purchase only."
              containerStyle={{ marginBottom: spacing.sm }}
            />
            {cardPreview ? (
              <Text style={styles.cashbackPreview}>
                Expect {formatMoney(cardPreview.amountLocal, currency)}
                {cardPreview.amountNzd != null ? ` (${formatNzd(cardPreview.amountNzd)})` : ''}{' '}
                back · counted as confirmed straight away
              </Text>
            ) : null}
          </>
        ) : null}

        <View style={{ height: spacing.lg }} />

        <SectionLabel>ShopBack</SectionLabel>
        <ChipRow options={SHOPBACK_MODES} value={sbMode} onChange={setSbMode} />
        {sbMode !== 'None' ? (
          <>
            <View style={{ height: spacing.md }} />
            <Field
              label={sbMode === 'Flat' ? `Cashback (${currency})` : 'Cashback %'}
              value={sbValue}
              onChangeText={setSbValue}
              placeholder={sbMode === 'Flat' ? '0.00' : '5'}
              keyboardType="decimal-pad"
              containerStyle={{ marginBottom: spacing.sm }}
            />
            {sbPreview ? (
              <Text style={styles.cashbackPreview}>
                Expect {formatMoney(sbPreview.amountLocal, currency)}
                {sbPreview.amountNzd != null ? ` (${formatNzd(sbPreview.amountNzd)})` : ''} back ·
                verify on the Cashback tab
              </Text>
            ) : null}
          </>
        ) : null}
      </Card>

      {members.length > 1 ? (
        <Card>
          <SectionLabel>Paid by</SectionLabel>
          <ChipRow
            options={members.map((m) => m.user_id)}
            value={paidBy}
            onChange={setPaidBy}
            labelFor={(id) =>
              `${members.find((m) => m.user_id === id)?.display_name || 'Traveller'}${
                id === userId ? ' (you)' : ''
              }`
            }
          />
        </Card>
      ) : null}

      <Button
        title={isNew ? 'Add expense' : 'Save changes'}
        onPress={handleSave}
        loading={saving}
      />

      {!isNew ? (
        <>
          <View style={{ height: spacing.md }} />
          <Button title="Delete expense" variant="danger" onPress={handleDelete} />
        </>
      ) : null}
    </Screen>
  );
}

/** Every country's currency, with the current one guaranteed first. */
function currencyOptions(current: string): string[] {
  const set = new Set<string>([current, 'EUR', 'GBP', 'CHF', 'NZD']);
  for (const c of COUNTRIES) set.add(c.currency_code);
  return Array.from(set);
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    amountInput: { fontSize: 34, fontWeight: '700', paddingVertical: spacing.lg },
    conversionRow: { flexDirection: 'row', alignItems: 'center' },
    currencyBadge: {
      ...type.label,
      color: c.accent,
      backgroundColor: c.accentSoft,
      paddingHorizontal: spacing.md,
      paddingVertical: 4,
      borderRadius: radius.sm,
      overflow: 'hidden',
    },
    nzd: { ...type.title, color: c.success },
    nzdMissing: { ...type.label, color: c.warning },
    rateNote: { ...type.caption, color: c.textFaint, marginTop: spacing.sm },
    cashbackPreview: { ...type.caption, color: c.success, marginTop: spacing.xs },
    switchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.lg,
      marginBottom: spacing.lg,
    },
    feeRow: { marginTop: spacing.lg, marginBottom: 0 },
    switchLabel: { ...type.body, color: c.text },
    switchHint: { ...type.caption, color: c.textFaint, marginTop: 2 },
  });
