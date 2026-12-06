// src/components/LoadingOverlay.tsx
import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  Modal,
  Animated,
  Easing,
} from 'react-native';

interface LoadingOverlayProps {
  visible: boolean;
  message?: string;
}

export default function LoadingOverlay({
  visible,
  message = 'Initializing MotoVault...',
}: LoadingOverlayProps) {
  const spinAnim = useRef(new Animated.Value(0)).current;
  const barAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;

    spinAnim.setValue(0);
    barAnim.setValue(0);

    const ringLoop = Animated.loop(
      Animated.timing(spinAnim, {
        toValue: 1,
        duration: 1600,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );

    const barLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(barAnim, {
          toValue: 1,
          duration: 1100,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(barAnim, {
          toValue: 0,
          duration: 1100,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    ringLoop.start();
    barLoop.start();

    return () => {
      ringLoop.stop();
      barLoop.stop();
    };
  }, [visible, spinAnim, barAnim]);

  if (!visible) return null;

  const spinRotate = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const barTranslateX = barAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 196],
  });

  return (
    <Modal transparent animationType="fade" visible={visible}>
      <View style={styles.backdrop}>
        <View style={styles.centerStack}>
          {/* Outer amber/slate arc ring around app icon */}
          <View style={styles.ringContainer}>
            <Animated.View
              style={[
                styles.arcSpinner,
                { transform: [{ rotate: spinRotate }] },
              ]}
            />
            <Image
              source={require('../../assets/icon.png')}
              style={styles.centerIcon}
              resizeMode="cover"
            />
          </View>

          <Text style={styles.brandTitle}>MotoVault</Text>
          <Text style={styles.statusText}>{message}</Text>

          {/* Animated progress bar */}
          <View style={styles.track}>
            <Animated.View
              style={[
                styles.thumb,
                { transform: [{ translateX: barTranslateX }] },
              ]}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: '#050814',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 28,
  },
  centerStack: {
    alignItems: 'center',
    width: '100%',
  },
  ringContainer: {
    width: 108,
    height: 108,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 22,
  },
  arcSpinner: {
    position: 'absolute',
    width: 108,
    height: 108,
    borderRadius: 54,
    borderWidth: 2.5,
    borderColor: 'rgba(51, 65, 85, 0.55)',
    borderTopColor: '#f59e0b',
    borderRightColor: 'rgba(245, 158, 11, 0.5)',
  },
  centerIcon: {
    width: 78,
    height: 78,
    borderRadius: 20,
    overflow: 'hidden',
  },
  brandTitle: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  statusText: {
    color: '#94a3b8',
    fontSize: 13,
    fontWeight: '500',
    marginTop: 8,
    textAlign: 'center',
  },
  track: {
    width: 240,
    height: 5,
    borderRadius: 999,
    backgroundColor: '#1e293b',
    overflow: 'hidden',
    marginTop: 22,
  },
  thumb: {
    width: 44,
    height: 5,
    borderRadius: 999,
    backgroundColor: '#f59e0b',
  },
});