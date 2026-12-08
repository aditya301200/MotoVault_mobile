// src/tabs/ServiceDocsTab.tsx
import React, { useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
} from 'react-native';
import {
  ShieldCheck,
  Wrench,
  BellRing,
  Edit2,
  Trash2,
  AlertTriangle,
  Calendar,
} from 'lucide-react-native';
import { VehicleLogRow, VehicleDocs } from '../types/motovault';
import { ALLOW_WRITES } from '../config/env';
import {
  formatDisplayDate,
  normalizeDate,
  getTodayISTISO,
} from '../utils/calculations';

interface ServiceDocsTabProps {
  maintenanceLogs: VehicleLogRow[];
  vehicleDocs: VehicleDocs;
  onEditDocs: () => void;
  onSyncReminders: () => void;
  onEditLog: (item: VehicleLogRow) => void;
  onDeleteLog: (item: VehicleLogRow) => void;
  refreshing: boolean;
  onRefresh: () => void;
  onScrollActivity: () => void;
}

function formatYmdDuration(totalDays: number): string {
  const absDays = Math.max(0, Math.abs(Math.round(totalDays)));
  const years = Math.floor(absDays / 365);
  const remAfterYears = absDays % 365;
  const months = Math.floor(remAfterYears / 30);
  const days = remAfterYears % 30;

  const parts: string[] = [];
  if (years > 0) parts.push(`${years}y`);
  if (months > 0) parts.push(`${months}m`);
  if (days > 0 || parts.length === 0) parts.push(`${days}d`);
  return parts.join(' ');
}

function getDocBadge(expiryIso?: string) {
  if (!expiryIso) {
    return { label: 'Not set', bg: '#1e293b', fg: '#94a3b8', urgent: false };
  }
  const todayStr = getTodayISTISO();
  const [ty, tm, td] = todayStr.split('-').map(Number);
  const [ey, em, ed] = expiryIso.split('-').map(Number);
  const diffDays = Math.round(
    (Date.UTC(ey, em - 1, ed) - Date.UTC(ty, tm - 1, td)) / 86400000
  );

  if (diffDays < 0) {
    return {
      label: `Expired ${formatYmdDuration(diffDays)} ago`,
      bg: 'rgba(244, 63, 94, 0.16)',
      fg: '#fb7185',
      urgent: true,
    };
  }
  if (diffDays === 0) {
    return {
      label: 'Expires Today (0d)',
      bg: 'rgba(245, 158, 11, 0.16)',
      fg: '#fbbf24',
      urgent: true,
    };
  }
  const formatted = `${formatYmdDuration(diffDays)} left`;
  if (diffDays <= 15) {
    return {
      label: formatted,
      bg: 'rgba(245, 158, 11, 0.16)',
      fg: '#fbbf24',
      urgent: true,
    };
  }
  return {
    label: formatted,
    bg: 'rgba(16, 185, 129, 0.16)',
    fg: '#34d399',
    urgent: false,
  };
}

export default function ServiceDocsTab({
  maintenanceLogs,
  vehicleDocs,
  onEditDocs,
  onSyncReminders,
  onEditLog,
  onDeleteLog,
  refreshing,
  onRefresh,
  onScrollActivity,
}: ServiceDocsTabProps) {
  const sorted = useMemo(() => {
    return [...maintenanceLogs].sort((a, b) =>
      normalizeDate(b.log_date).localeCompare(normalizeDate(a.log_date))
    );
  }, [maintenanceLogs]);

  const totalServiceSpend = useMemo(
    () =>
      sorted.reduce((sum, item) => sum + (Number(item.total_cost) || 0), 0),
    [sorted]
  );

  const renderDocItem = (label: string, dateIso?: string) => {
    const badge = getDocBadge(dateIso);
    return (
      <View style={styles.docRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.docLabel}>{label}</Text>
          <Text style={styles.docDate}>
            {dateIso ? formatDisplayDate(dateIso) : 'Tap Edit Dates'}
          </Text>
        </View>
        <View style={[styles.badge, { backgroundColor: badge.bg }]}>
          {badge.urgent && <AlertTriangle color={badge.fg} size={11} />}
          <Text style={[styles.badgeText, { color: badge.fg }]}>
            {badge.label}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor="#f59e0b"
          colors={['#f59e0b']}
        />
      }
      onScrollBeginDrag={onScrollActivity}
      showsVerticalScrollIndicator={false}
    >
      {/* PUC & Insurance Vault */}
      <View style={styles.card}>
        <View style={styles.cardTop}>
          <View style={styles.titleRow}>
            <ShieldCheck color="#34d399" size={16} />
            <Text style={styles.cardTitle}>PUC & Insurance Vault</Text>
          </View>
          <View style={styles.btnGroup}>
            <TouchableOpacity style={styles.smallBtn} onPress={onSyncReminders}>
              <BellRing color="#fbbf24" size={13} />
              <Text style={styles.smallBtnText}>Remind</Text>
            </TouchableOpacity>
            {ALLOW_WRITES && (
              <TouchableOpacity style={styles.smallBtn} onPress={onEditDocs}>
                <Calendar color="#38bdf8" size={13} />
                <Text style={styles.smallBtnText}>Edit</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        <Text style={styles.groupHeadingSky}>Apache RTR 160 4V</Text>
        {renderDocItem('PUC Certificate', vehicleDocs.apache_puc)}
        {renderDocItem('Insurance Policy', vehicleDocs.apache_insurance)}

        <Text style={styles.groupHeadingPurple}>Abhijit's Jupiter</Text>
        {renderDocItem('PUC Certificate', vehicleDocs.jupiter_puc)}
        {renderDocItem('Insurance Policy', vehicleDocs.jupiter_insurance)}
      </View>

      {/* Spend Banner */}
      <View style={styles.summaryStrip}>
        <View>
          <Text style={styles.stripLabel}>Total Service Spend</Text>
          <Text style={styles.stripAmount}>
            ₹{totalServiceSpend.toLocaleString('en-IN')}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={styles.stripLabel}>Logged Services</Text>
          <Text style={styles.stripCount}>{sorted.length}</Text>
        </View>
      </View>

      {/* Maintenance Entries */}
      {sorted.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>No maintenance logs yet.</Text>
        </View>
      ) : (
        sorted.map((item) => (
          <View key={item.id} style={styles.logCard}>
            <View style={styles.logHead}>
              <View style={styles.titleRow}>
                <Wrench color="#fbbf24" size={15} />
                <Text style={styles.logTitle}>
                  {item.service_type || 'Service'}
                </Text>
              </View>
              <Text style={styles.logCost}>
                ₹{(Number(item.total_cost) || 0).toFixed(2)}
              </Text>
            </View>

            <Text style={styles.logVehicle}>{item.vehicle}</Text>
            <Text style={styles.logMeta}>
              {formatDisplayDate(normalizeDate(item.log_date))} • {item.rider}
              {Number(item.distance_km) > 0 ? ` • ${item.distance_km} km` : ''}
            </Text>

            {item.notes ? (
              <Text style={styles.logNotes}>{item.notes}</Text>
            ) : null}

            {ALLOW_WRITES && (
              <View style={styles.logActions}>
                <TouchableOpacity
                  style={styles.editBtn}
                  onPress={() => onEditLog(item)}
                >
                  <Edit2 color="#e2e8f0" size={12} />
                  <Text style={styles.editText}>Modify</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.delBtn}
                  onPress={() => onDeleteLog(item)}
                >
                  <Trash2 color="#fb7185" size={12} />
                  <Text style={styles.delText}>Delete</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { padding: 14, paddingBottom: 110, gap: 12 },
  card: {
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 20,
    padding: 14,
    gap: 8,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardTitle: {
    color: '#e2e8f0',
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  btnGroup: { flexDirection: 'row', gap: 6 },
  smallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#020617',
    borderColor: '#1e293b',
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 10,
  },
  smallBtnText: { color: '#e2e8f0', fontSize: 11, fontWeight: '700' },
  groupHeadingSky: {
    color: '#7dd3fc',
    fontSize: 11,
    fontWeight: '800',
    marginTop: 4,
  },
  groupHeadingPurple: {
    color: '#d8b4fe',
    fontSize: 11,
    fontWeight: '800',
    marginTop: 8,
  },
  docRow: {
    backgroundColor: '#020617',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  docLabel: { color: '#94a3b8', fontSize: 10 },
  docDate: { color: '#ffffff', fontSize: 12, fontWeight: '700', marginTop: 1 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeText: { fontSize: 10, fontWeight: '800' },
  summaryStrip: {
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 20,
    padding: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  stripLabel: { color: '#94a3b8', fontSize: 11 },
  stripAmount: { color: '#fbbf24', fontSize: 20, fontWeight: '900', marginTop: 2 },
  stripCount: { color: '#ffffff', fontSize: 18, fontWeight: '800', marginTop: 2 },
  emptyCard: {
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
  },
  emptyText: { color: '#64748b', fontSize: 12 },
  logCard: {
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 20,
    padding: 14,
    gap: 4,
  },
  logHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  logTitle: { color: '#ffffff', fontSize: 14, fontWeight: '800' },
  logCost: { color: '#fbbf24', fontSize: 15, fontWeight: '900' },
  logVehicle: { color: '#7dd3fc', fontSize: 11, fontWeight: '600', marginTop: 2 },
  logMeta: { color: '#94a3b8', fontSize: 11 },
  logNotes: {
    color: '#cbd5e1',
    fontSize: 11,
    backgroundColor: '#020617',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 12,
    padding: 9,
    marginTop: 6,
  },
  logActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 10,
    paddingTop: 8,
    borderTopColor: '#1e293b',
    borderTopWidth: 1,
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#1e293b',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
  },
  editText: { color: '#e2e8f0', fontSize: 11, fontWeight: '700' },
  delBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(244, 63, 94, 0.14)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
  },
  delText: { color: '#fb7185', fontSize: 11, fontWeight: '700' },
});