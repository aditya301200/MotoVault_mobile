// src/components/CurvedBottomNav.tsx
import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Fuel,
  TrendingUp,
  Wrench,
  History,
  Plus,
  Lock,
} from 'lucide-react-native';
import { ALLOW_WRITES } from '../config/env';

export type MotoVaultTabId = 'fuel' | 'trends' | 'service' | 'history';

interface CurvedBottomNavProps {
  activeTab: MotoVaultTabId;
  onSelectTab: (tab: MotoVaultTabId) => void;
  onPressCenterAction: () => void;
  isMenuOpen: boolean;
}

const TABS: Array<{ id: MotoVaultTabId; label: string; icon: 'fuel' | 'trends' | 'service' | 'history' }> = [
  { id: 'fuel', label: 'Fuel', icon: 'fuel' },
  { id: 'trends', label: 'Trends', icon: 'trends' },
  { id: 'service', label: 'Service', icon: 'service' },
  { id: 'history', label: 'History', icon: 'history' },
];

export default function CurvedBottomNav({
  activeTab,
  onSelectTab,
  onPressCenterAction,
  isMenuOpen,
}: CurvedBottomNavProps) {
  const insets = useSafeAreaInsets();
  const horizontalMargin = 14;
  const barWidth = Dimensions.get('window').width - horizontalMargin * 2;
  const navHeight = 64;
  const centerGapWidth = 66;
  const sideWidth = (barWidth - centerGapWidth) / 2;
  const tabSlotWidth = sideWidth / 2;

  const pillAnim = useRef(new Animated.Value(0)).current;
  const plusRotateAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const idx = TABS.findIndex((t) => t.id === activeTab);
    Animated.spring(pillAnim, {
      toValue: idx >= 0 ? idx : 0,
      useNativeDriver: true,
      damping: 18,
      stiffness: 220,
    }).start();
  }, [activeTab, pillAnim]);

  useEffect(() => {
    Animated.timing(plusRotateAnim, {
      toValue: isMenuOpen ? 1 : 0,
      duration: 180,
      useNativeDriver: true,
    }).start();
  }, [isMenuOpen, plusRotateAnim]);

  const getTabX = (index: number) => {
    if (index < 2) {
      return index * tabSlotWidth + tabSlotWidth / 2 - 28;
    }
    return sideWidth + centerGapWidth + (index - 2) * tabSlotWidth + tabSlotWidth / 2 - 28;
  };

  const pillTranslateX = pillAnim.interpolate({
    inputRange: [0, 1, 2, 3],
    outputRange: [getTabX(0), getTabX(1), getTabX(2), getTabX(3)],
  });

  const plusRotation = plusRotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '45deg'],
  });

  const renderIcon = (icon: (typeof TABS)[number]['icon'], active: boolean) => {
    const color = active ? '#020617' : '#94a3b8';
    const size = 18;
    switch (icon) {
      case 'fuel':
        return <Fuel color={color} size={size} />;
      case 'trends':
        return <TrendingUp color={color} size={size} />;
      case 'service':
        return <Wrench color={color} size={size} />;
      case 'history':
        return <History color={color} size={size} />;
    }
  };

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.root,
        {
          bottom: Math.max(insets.bottom, 10),
          left: horizontalMargin,
          right: horizontalMargin,
          height: navHeight,
        },
      ]}
    >
      <View style={styles.glassBar}>
        {/* Animated Elastic Active Pill */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.activePill,
            {
              transform: [{ translateX: pillTranslateX }],
            },
          ]}
        />

        {/* Left 2 Tabs + Center '+' + Right 2 Tabs */}
        <View style={styles.row}>
        {TABS.slice(0, 2).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              style={[styles.tabBtn, { width: tabSlotWidth }]}
              onPress={() => onSelectTab(tab.id)}
              activeOpacity={0.8}
            >
              {renderIcon(tab.icon, active)}
              <Text
                style={[styles.tabLabel, active && styles.tabLabelActive]}
                numberOfLines={1}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}

        <View style={{ width: centerGapWidth, alignItems: 'center' }}>
          <TouchableOpacity
            style={[
              styles.centerFab,
              !ALLOW_WRITES && styles.centerFabReadOnly,
            ]}
            onPress={onPressCenterAction}
            activeOpacity={0.85}
          >
            <Animated.View style={{ transform: [{ rotate: plusRotation }] }}>
              {ALLOW_WRITES ? (
                <Plus color="#020617" size={26} strokeWidth={2.8} />
              ) : (
                <Lock color="#fbbf24" size={20} strokeWidth={2.5} />
              )}
            </Animated.View>
          </TouchableOpacity>
        </View>

        {TABS.slice(2, 4).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              style={[styles.tabBtn, { width: tabSlotWidth }]}
              onPress={() => onSelectTab(tab.id)}
              activeOpacity={0.8}
            >
              {renderIcon(tab.icon, active)}
              <Text
                style={[styles.tabLabel, active && styles.tabLabelActive]}
                numberOfLines={1}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    zIndex: 50,
  },
  glassBar: {
    flex: 1,
    borderRadius: 24,
    backgroundColor: 'rgba(15, 23, 42, 0.84)',
    borderColor: 'rgba(51, 65, 85, 0.7)',
    borderWidth: 1,
    overflow: 'hidden',
    elevation: 10,
  },
  activePill: {
    position: 'absolute',
    top: 8,
    width: 56,
    height: 46,
    borderRadius: 16,
    backgroundColor: '#f59e0b',
    zIndex: 1,
  },
  row: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 2,
  },
  tabBtn: {
    height: 54,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 2,
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#94a3b8',
  },
  tabLabelActive: {
    color: '#020617',
    fontWeight: '800',
  },
  centerFab: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#f59e0b',
    justifyContent: 'center',
    alignItems: 'center',
  },
  centerFabReadOnly: {
    backgroundColor: '#1e293b',
    borderColor: '#f59e0b',
  },
});