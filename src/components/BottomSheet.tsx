import { ReactNode, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  LayoutChangeEvent,
  Modal,
  Pressable,
  StyleProp,
  StyleSheet,
  useWindowDimensions,
  ViewStyle,
} from 'react-native';
import { Colors, motion, radius } from '../theme/theme';
import { useThemedStyles } from '../theme/useTheme';

/**
 * Animated by hand because `animationType="slide"` moves the whole modal and
 * drags the backdrop up as a black rectangle. The native driver keeps the exit
 * smooth while the caller re-renders.
 *
 * `visible` is the caller's intent; the sheet stays mounted until its exit
 * finishes.
 */
export function BottomSheet({
  visible,
  onClose,
  children,
  style,
  closeLabel = 'Close',
}: {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Accessibility label for the backdrop, which dismisses on tap. */
  closeLabel?: string;
}) {
  const styles = useThemedStyles(createStyles);
  const { height: windowHeight } = useWindowDimensions();

  const [mounted, setMounted] = useState(visible);
  const [sheetHeight, setSheetHeight] = useState(0);
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) setMounted(true);
  }, [visible]);

  useEffect(() => {
    if (!mounted) return;
    // Wait for a measured height, so the sheet travels exactly that far.
    if (visible && sheetHeight === 0) return;

    Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: visible ? motion.sheetIn : motion.sheetOut,
      easing: visible ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      // Unfinished means a reopen interrupted the dismissal. Stay mounted and
      // let the next run pick up from wherever this one stopped.
      if (!finished || visible) return;
      setMounted(false);
      setSheetHeight(0);
    });
  }, [mounted, visible, sheetHeight, progress]);

  const translateY = progress.interpolate({
    inputRange: [0, 1],
    // Until measured, the window height also keeps it off screen.
    outputRange: [sheetHeight || windowHeight, 0],
  });

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose}>
      <Animated.View style={[styles.backdrop, { opacity: progress }]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={closeLabel}
        />
      </Animated.View>
      <Animated.View
        onLayout={(e: LayoutChangeEvent) => setSheetHeight(e.nativeEvent.layout.height)}
        style={[styles.sheet, style, { transform: [{ translateY }] }]}>
        {children}
      </Animated.View>
    </Modal>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
    sheet: {
      backgroundColor: c.surface,
      borderTopLeftRadius: radius.xl,
      borderTopRightRadius: radius.xl,
    },
  });
