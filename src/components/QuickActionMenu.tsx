// src/components/QuickActionMenu.tsx
import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Pressable,
  Animated,
  Easing,
} from 'react-native';
import {
  Fuel,
  Wrench,
  Upload,
  Download,
  BellRing,
  FileJson,
  X,
} from 'lucide-react-native';
import { ALLOW_WRITES } from '../config/env';

interface QuickActionMenuProps {
  visible: boolean;
  onClose: () => void;
  onAddFuel: () => void;
  onAddMaintenance: () => void;
  onImportExcel: () => void;
  onExportExcel: () => void;
  onExportJsonBackup: () => void;
  onSyncReminders: () => void;
}

export default function QuickActionMenu({
  visible,
  onClose,
  onAddFuel,
  onAddMaintenance,
  onImportExcel,
  onExportExcel,
  onExportJsonBackup,
  onSyncReminders,
}: QuickActionMenuProps) {
  const [rendered, setRendered] = useState(visible);
  const slideAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      setRendered(true);
      Animated.timing(slideAnim, {
        toValue: 1,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    } else if (rendered) {
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 190,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) setRendered(false);
      });
    }
  }, [visible, rendered, slideAnim]);

  if (!rendered) return null;

  const translateY = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [110, 0],
  });

  const opacity = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  const triggerAfterClose = (fn: () => void) => {
    onClose();
    setTimeout(fn, 180);
  };

  return (
    <Modal
      transparent
      animationType="none"
      visible={rendered}
      onRequestClose={onClose}
    >
      <View style={styles.rootContainer}>
        <Animated.View style={[styles.backdropDim, { opacity }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        </Animated.View>

        {/* Sheet sits behind the floating bottom navbar and slides up out of it */}
        <Animated.View
          pointerEvents="box-none"
          style={[
            styles.sheetWrapper,
            {
              opacity,
              transform: [{ translateY }],
            },
          ]}
        >
          <View style={styles.sheet}>
            <View style={styles.header}>
              <View>
                <Text style={styles.title}>Quick Actions</Text>
                <Text style={styles.subtitle}>
                  Logs, spreadsheets, JSON backup & reminders
                </Text>
              </View>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <X color="#94a3b8" size={18} />
              </TouchableOpacity>
            </View>

            <View style={styles.grid2Col}>
              {ALLOW_WRITES && (
                <>
                  <TouchableOpacity
                    style={styles.card2Col}
                    onPress={() => triggerAfterClose(onAddFuel)}
                  >
                    <Fuel color="#f59e0b" size={20} />
                    <Text style={styles.actionLabel}>Add Fuel Log</Text>
                    <Text style={styles.actionHint}>Trip B or Odometer</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.card2Col}
                    onPress={() => triggerAfterClose(onAddMaintenance)}
                  >
                    <Wrench color="#38bdf8" size={20} />
                    <Text style={styles.actionLabel}>Add Service</Text>
                    <Text style={styles.actionHint}>Oil, chain, or repair</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.card2Col}
                    onPress={() => triggerAfterClose(onImportExcel)}
                  >
                    <Upload color="#34d399" size={20} />
                    <Text style={styles.actionLabel}>Import Excel</Text>
                    <Text style={styles.actionHint}>Dedupe & load rows</Text>
                  </TouchableOpacity>
                </>
              )}

              <TouchableOpacity
                style={styles.card2Col}
                onPress={() => triggerAfterClose(onExportExcel)}
              >
                <Download color="#c084fc" size={20} />
                <Text style={styles.actionLabel}>Export .xlsx</Text>
                <Text style={styles.actionHint}>Choose save folder</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.card2Col}
                onPress={() => triggerAfterClose(onExportJsonBackup)}
              >
                <FileJson color="#38bdf8" size={20} />
                <Text style={styles.actionLabel}>JSON Backup</Text>
                <Text style={styles.actionHint}>Full data snapshot</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.card2Col}
                onPress={() => triggerAfterClose(onSyncReminders)}
              >
                <BellRing color="#fbbf24" size={20} />
                <Text style={styles.actionLabel}>Sync Reminders</Text>
                <Text style={styles.actionHint}>PUC & Insurance</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdropDim: {
  position: 'absolute',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  backgroundColor: 'rgba(2, 6, 23, 0.72)',
},
  sheetWrapper: {
    paddingHorizontal: 14,
    paddingBottom: 86, // Slides up from behind the bottom navbar
  },
  sheet: {
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 24,
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  title: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
  },
  subtitle: {
    color: '#94a3b8',
    fontSize: 11,
    marginTop: 2,
  },
  closeBtn: {
    padding: 6,
    borderRadius: 10,
    backgroundColor: '#020617',
  },
  grid2Col: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  card2Col: {
    width: '48.4%',
    backgroundColor: '#020617',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
    gap: 4,
  },
  actionLabel: {
    color: '#f8fafc',
    fontSize: 13,
    fontWeight: '700',
    marginTop: 4,
  },
  actionHint: {
    color: '#64748b',
    fontSize: 11,
  },
});