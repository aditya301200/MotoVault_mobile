// src/components/TopHeader.tsx
import React from 'react';
import {
  Image,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { User } from 'lucide-react-native';
import { IS_PROD } from '../config/env';

interface TopHeaderProps {
  onOpenProfile: () => void;
}

export default function TopHeader({ onOpenProfile }: TopHeaderProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.wrapper, { paddingTop: Math.max(insets.top, 10) + 6 }]}>
      <View style={styles.topRow}>
        <View style={styles.brandGroup}>
          <Image
            source={require('../../assets/icon.png')}
            style={styles.logoIcon}
            resizeMode="cover"
          />
          <View style={styles.titleRow}>
            <Text style={styles.title}>MotoVault</Text>
            <View
              style={[
                styles.envBadge,
                IS_PROD ? styles.prodBadge : styles.testBadge,
              ]}
            >
              <Text
                style={[
                  styles.envBadgeText,
                  IS_PROD ? styles.prodBadgeText : styles.testBadgeText,
                ]}
              >
                {IS_PROD ? 'PROD' : 'TEST'}
              </Text>
            </View>
          </View>
        </View>

        <TouchableOpacity
          style={styles.profileBtn}
          onPress={onOpenProfile}
          activeOpacity={0.75}
        >
          <User color="#38bdf8" size={18} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: '#0f172a',
    borderBottomColor: '#1e293b',
    borderBottomWidth: 1,
    paddingHorizontal: 14,
    paddingBottom: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  logoIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    overflow: 'hidden',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 16,
  },
  envBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  prodBadge: {
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    borderColor: 'rgba(16, 185, 129, 0.35)',
  },
  testBadge: {
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderColor: 'rgba(245, 158, 11, 0.35)',
  },
  envBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  prodBadgeText: {
    color: '#34d399',
  },
  testBadgeText: {
    color: '#fbbf24',
  },
  profileBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#020617',
    borderColor: '#1e293b',
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});