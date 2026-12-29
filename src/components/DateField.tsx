import DateTimePicker, {
  DateTimePickerAndroid,
} from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatLongDate, isValidDate, parseLocalDate, toLocalDate, todayLocal } from '../lib/dates';
import { Colors, radius, spacing, type } from '../theme/theme';
import { useTheme, useThemedStyles } from '../theme/useTheme';
import { BottomSheet } from './BottomSheet';
import { SectionLabel } from './ui';

/** Native date picker over a local YYYY-MM-DD string, which keeps it timezone-safe. */
export function DateField({
  label,
  value,
  onChange,
  hint,
  minimumDate,
  maximumDate,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  hint?: string;
  minimumDate?: string;
  maximumDate?: string;
}) {
  const [iosOpen, setIosOpen] = useState(false);
  const [iosDraft, setIosDraft] = useState(() =>
    isValidDate(value) ? parseLocalDate(value) : new Date()
  );
  const styles = useThemedStyles(createStyles);
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();

  const display = isValidDate(value) ? formatLongDate(value) : 'Pick a date';
  const selected = isValidDate(value) ? parseLocalDate(value) : parseLocalDate(todayLocal());
  const min = minimumDate && isValidDate(minimumDate) ? parseLocalDate(minimumDate) : undefined;
  const max = maximumDate && isValidDate(maximumDate) ? parseLocalDate(maximumDate) : undefined;

  function openPicker() {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: selected,
        mode: 'date',
        minimumDate: min,
        maximumDate: max,
        onValueChange: (_event, date) => onChange(toLocalDate(date)),
      });
      return;
    }
    setIosDraft(selected);
    setIosOpen(true);
  }

  return (
    <View style={{ marginBottom: spacing.lg }}>
      <SectionLabel>{label}</SectionLabel>
      <Pressable
        onPress={openPicker}
        style={styles.trigger}
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${display}`}>
        <Text style={[styles.triggerText, !isValidDate(value) && styles.placeholder]}>
          {display}
        </Text>
        <Text style={styles.chevron}>{'\u25BE'}</Text>
      </Pressable>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}

      {Platform.OS === 'ios' ? (
        <BottomSheet
          visible={iosOpen}
          onClose={() => setIosOpen(false)}
          closeLabel={`Close the ${label} picker`}
          style={{ paddingBottom: Math.max(insets.bottom, spacing.xxl) }}>
          <View style={styles.sheetHeader}>
            <Pressable onPress={() => setIosOpen(false)} hitSlop={12}>
              <Text style={styles.sheetAction}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                onChange(toLocalDate(iosDraft));
                setIosOpen(false);
              }}
              hitSlop={12}>
              <Text style={[styles.sheetAction, styles.sheetDone]}>Done</Text>
            </Pressable>
          </View>
          <DateTimePicker
            value={iosDraft}
            mode="date"
            display="spinner"
            themeVariant={scheme}
            textColor={colors.text}
            minimumDate={min}
            maximumDate={max}
            onValueChange={(_event, date) => setIosDraft(date)}
          />
        </BottomSheet>
      ) : null}
    </View>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    trigger: {
      backgroundColor: c.surfaceRaised,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: c.border,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md + 2,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    triggerText: { color: c.text, fontSize: 16, flex: 1 },
    placeholder: { color: c.textFaint },
    chevron: { color: c.textFaint, fontSize: 16, marginLeft: spacing.sm },
    hint: { ...type.caption, color: c.textFaint, marginTop: spacing.xs },
    sheetHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
    },
    sheetAction: { ...type.heading, color: c.textMuted },
    sheetDone: { color: c.accent },
  });
