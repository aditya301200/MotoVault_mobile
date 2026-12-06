// src/components/modals/RecycleBinModal.tsx
import React from 'react';
import {
  Modal,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { RotateCcw, Trash2, X } from 'lucide-react-native';
import { VehicleLogRow } from '../../types/motovault';
import { ALLOW_WRITES } from '../../config/env';
import { formatDisplayDate, normalizeDate } from '../../utils/calculations';

interface RecycleBinModalProps {
  visible: boolean;
  onClose: () => void;
  deletedLogs: VehicleLogRow[];
  onRestore: (id: string) => Promise<void>;
  onRestoreAll: () => Promise<void>;
  onPermanentDelete: (id: string) => Promise<void>;
  onPermanentDeleteAll: () => Promise<void>;
}

export default function RecycleBinModal({
  visible,
  onClose,
  deletedLogs,
  onRestore,
  onRestoreAll,
  onPermanentDelete,
  onPermanentDeleteAll,
}: RecycleBinModalProps) {
  if (!visible) return null;

  return (
    <Modal transparent animationType="slide" visible={visible} onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>
                3-Day Recycle Bin ({deletedLogs.length})
              </Text>
              <Text style={styles.sub}>
                Entries auto-purge after 72 hours
              </Text>
            </View>
            <TouchableOpacity onPress={onClose}>
              <X color="#94a3b8" size={18} />
            </TouchableOpacity>
          </View>

          {ALLOW_WRITES && deletedLogs.length > 0 && (
            <View style={styles.topActions}>
              <TouchableOpacity style={styles.restoreAllBtn} onPress={onRestoreAll}>
                <RotateCcw color="#020617" size={13} />
                <Text style={styles.restoreAllText}>Restore All</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.purgeAllBtn}
                onPress={onPermanentDeleteAll}
              >
                <Trash2 color="#ffffff" size={13} />
                <Text style={styles.purgeAllText}>Delete All</Text>
              </TouchableOpacity>
            </View>
          )}

          <ScrollView contentContainerStyle={styles.list}>
            {deletedLogs.length === 0 ? (
              <Text style={styles.empty}>Recycle Bin is empty.</Text>
            ) : (
              deletedLogs.map((item) => (
                <View key={item.id} style={styles.itemCard}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemTitle}>
                      {formatDisplayDate(normalizeDate(item.log_date))} •{' '}
                      {item.vehicle}
                    </Text>
                    <Text style={styles.itemSub}>
                      ₹{Number(item.total_cost || 0).toFixed(2)} •{' '}
                      {item.entry_type === 'maintenance'
                        ? item.service_type || 'Service'
                        : `${item.litres || 0} L`}
                    </Text>
                  </View>

                  {ALLOW_WRITES && (
                    <View style={styles.itemBtns}>
                      <TouchableOpacity
                        style={styles.iconAction}
                        onPress={() => onRestore(item.id)}
                      >
                        <RotateCcw color="#34d399" size={15} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.iconDelAction}
                        onPress={() => onPermanentDelete(item.id)}
                      >
                        <Trash2 color="#fb7185" size={15} />
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              ))
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.82)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#0f172a',
    borderTopColor: '#1e293b',
    borderTopWidth: 1,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '85%',
    padding: 16,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: { color: '#ffffff', fontSize: 16, fontWeight: '800' },
  sub: { color: '#64748b', fontSize: 11, marginTop: 2 },
  topActions: { flexDirection: 'row', gap: 10 },
  restoreAllBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#10b981',
    paddingVertical: 9,
    borderRadius: 12,
  },
  restoreAllText: { color: '#020617', fontSize: 12, fontWeight: '800' },
  purgeAllBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#f43f5e',
    paddingVertical: 9,
    borderRadius: 12,
  },
  purgeAllText: { color: '#ffffff', fontSize: 12, fontWeight: '800' },
  list: { gap: 8, paddingBottom: 24 },
  empty: { color: '#64748b', fontSize: 12, textAlign: 'center', padding: 24 },
  itemCard: {
    backgroundColor: '#020617',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 14,
    padding: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  itemTitle: { color: '#ffffff', fontSize: 12, fontWeight: '700' },
  itemSub: { color: '#94a3b8', fontSize: 11, marginTop: 2 },
  itemBtns: { flexDirection: 'row', gap: 8 },
  iconAction: {
    padding: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
  },
  iconDelAction: {
    padding: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(244, 63, 94, 0.14)',
  },
});