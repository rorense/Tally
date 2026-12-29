import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../hooks/useAuth';
import { Colors, onFill, radius, spacing, type } from '../theme/theme';
import { useThemedStyles } from '../theme/useTheme';
import { TripSwitcherHeader } from './TripSwitcherHeader';

function AuthHeaderButton() {
  const { configured, session, awaitingConnection } = useAuth();
  const styles = useThemedStyles(createStyles);

  if (!configured || awaitingConnection || session) return null;

  return (
    <Pressable
      onPress={() => router.push('/sign-in')}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel="Sign in or create an account"
      style={styles.signInHit}>
      <Text style={styles.signInLabel}>Sign in</Text>
    </Pressable>
  );
}

export function HeaderActions() {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.row}>
      <AuthHeaderButton />
      <TripSwitcherHeader />
    </View>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      marginRight: spacing.sm,
    },
    signInHit: {
      paddingVertical: spacing.xs,
      paddingHorizontal: spacing.md,
      borderRadius: radius.pill,
      backgroundColor: c.accent,
    },
    signInLabel: { ...type.caption, color: onFill(c.accent), fontWeight: '700' },
  });
