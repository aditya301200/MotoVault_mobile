// src/tabs/HistoryTab.tsx
import React, { useMemo, useState } from 'react';
import {
  Modal,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  RefreshControl,
} from 'react-native';
import {
  Search,
  Edit2,
  Trash2,
  CheckSquare,
  Square,
  RotateCcw,
  Gauge,
  Droplets,
  Award,
  MapPin,
  ChevronDown,
} from 'lucide-react-native';
import { ProcessedFuelLog, VehicleFilter } from '../types/motovault';
import { ALLOW_WRITES } from '../config/env';
import {
  FP_RATE,
  isJupiterVehicle,
  getTodayISTISO,
} from '../utils/calculations';
import MobileSingleDatePicker from '../components/MobileSingleDatePicker';
import MobileDateRangePicker from '../components/MobileDateRangePicker';

interface HistoryTabProps {
  logsNewestFirst: ProcessedFuelLog[];
  vehicleFilter: VehicleFilter;
  onEditLog: (log: ProcessedFuelLog) => void;
  onDeleteLog: (log: ProcessedFuelLog) => void;
  onBulkDeleteIds: (ids: string[]) => void;
  refreshing: boolean;
  onRefresh: () => void;
  onScrollActivity: () => void;
}

export default function HistoryTab({
  logsNewestFirst,
  vehicleFilter,
  onEditLog,
  onDeleteLog,
  onBulkDeleteIds,
  refreshing,
  onRefresh,
  onScrollActivity,
}: HistoryTabProps) {
  const [searchText, setSearchText] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [dateFilterMode, setDateFilterMode] = useState<'none' | 'single' | 'range'>('none');
  const [singleDate, setSingleDate] = useState<string>('');
  const [rangeStart, setRangeStart] = useState<string>('');
  const [rangeEnd, setRangeEnd] = useState<string>('');
  const [stationFilter, setStationFilter] = useState<string>('ALL');
  const [stationModalOpen, setStationModalOpen] = useState(false);

  const { minLogDate, maxLogDate, logDateSet, uniqueStations } = useMemo(() => {
    const set = new Set<string>();
    const stSet = new Set<string>();
    let minD = '';
    let maxD = '';
    for (const l of logsNewestFirst) {
      if (l.station) stSet.add(l.station.trim());
      if (!l.isoDate) continue;
      set.add(l.isoDate);
      if (!minD || l.isoDate < minD) minD = l.isoDate;
      if (!maxD || l.isoDate > maxD) maxD = l.isoDate;
    }
    return {
      minLogDate: minD || getTodayISTISO(),
      maxLogDate: maxD || getTodayISTISO(),
      logDateSet: set,
      uniqueStations: Array.from(stSet).sort(),
    };
  }, [logsNewestFirst]);

  const filteredLogs = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return logsNewestFirst.filter((log) => {
      if (vehicleFilter === 'Apache' && isJupiterVehicle(log.vehicle)) return false;
      if (vehicleFilter === 'Jupiter' && !isJupiterVehicle(log.vehicle)) return false;
      if (
        stationFilter !== 'ALL' &&
        (log.station || '').trim() !== stationFilter
      ) {
        return false;
      }
      if (dateFilterMode === 'single' && singleDate && log.isoDate !== singleDate) {
        return false;
      }
      if (dateFilterMode === 'range' && log.isoDate) {
        const s = rangeStart || minLogDate;
        const e = rangeEnd || maxLogDate;
        if (s && log.isoDate < s) return false;
        if (e && log.isoDate > e) return false;
      }
      if (!q) return true;
      const hay = `${log.displayDate} ${log.vehicle} ${log.rider} ${log.station} ${log.total_cost} ${log.mileage_kmpl}`.toLowerCase();
      return hay.includes(q);
    });
  }, [
    logsNewestFirst,
    vehicleFilter,
    stationFilter,
    searchText,
    dateFilterMode,
    singleDate,
    rangeStart,
    rangeEnd,
    minLogDate,
    maxLogDate,
  ]);

  const filteredSummary = useMemo(() => {
    let gross = 0;
    let dist = 0;
    let lit = 0;
    let validDist = 0;
    let validLit = 0;
    let fp = 0;
    for (const l of filteredLogs) {
      const d = Number(l.distance_km) || 0;
      const lt = Number(l.litres) || 0;
      gross += Number(l.total_cost) || 0;
      dist += d;
      lit += lt;
      fp += Math.round(Number(l.fuel_points) || 0);
      if (!l.isBaselineOdo && d > 0 && lt > 0) {
        validDist += d;
        validLit += lt;
      }
    }
    const fpRupees = +(fp * FP_RATE).toFixed(2);
    return {
      grossSpend: +gross.toFixed(2),
      netSpend: +Math.max(0, gross - fpRupees).toFixed(2),
      avgKmpl: validLit > 0 ? +(validDist / validLit).toFixed(2) : 0,
      totalDistance: +dist.toFixed(1),
      totalFuel: +lit.toFixed(2),
      fuelPoints: fp,
      fpRupees,
    };
  }, [filteredLogs]);

  const allFilteredSelected =
    filteredLogs.length > 0 &&
    filteredLogs.every((l) => selectedIds.has(l.id));

  const toggleSelectAll = () => {
    if (!ALLOW_WRITES || filteredLogs.length === 0) return;
    if (allFilteredSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredLogs.map((l) => l.id)));
    }
  };

  const toggleSelect = (id: string) => {
    if (!ALLOW_WRITES) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBulkDelete = () => {
    if (!ALLOW_WRITES || selectedIds.size === 0) return;
    onBulkDeleteIds(Array.from(selectedIds));
    setSelectedIds(new Set());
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
      {/* Fuel Station Dropdown Trigger */}
      <TouchableOpacity
        style={styles.stationDropdownBtn}
        onPress={() => setStationModalOpen(true)}
        activeOpacity={0.8}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
          <MapPin color="#38bdf8" size={15} />
          <Text style={styles.stationDropdownText} numberOfLines={1}>
            {stationFilter === 'ALL' ? 'All Fuel Stations' : stationFilter}
          </Text>
        </View>
        <ChevronDown color="#94a3b8" size={16} />
      </TouchableOpacity>

      <Modal
        visible={stationModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setStationModalOpen(false)}
      >
        <TouchableOpacity
          style={styles.stationBackdrop}
          activeOpacity={1}
          onPress={() => setStationModalOpen(false)}
        >
          <View style={styles.stationModalCard}>
            <Text style={styles.stationModalTitle}>Filter by Fuel Station</Text>
            <ScrollView style={{ maxHeight: 300 }}>
              {['ALL', ...uniqueStations].map((st) => {
                const active = stationFilter === st;
                return (
                  <TouchableOpacity
                    key={st}
                    style={[
                      styles.stationOption,
                      active && styles.stationOptionActive,
                    ]}
                    onPress={() => {
                      setStationFilter(st);
                      setStationModalOpen(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.stationOptionText,
                        active && styles.stationOptionTextActive,
                      ]}
                    >
                      {st === 'ALL' ? 'All Fuel Stations' : st}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Search & Bulk Delete Bar */}
      <View style={styles.searchRow}>
        <View style={styles.searchBox}>
          <Search color="#64748b" size={15} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search date, station, cost, KMPL..."
            placeholderTextColor="#64748b"
            value={searchText}
            onChangeText={setSearchText}
          />
          {searchText.length > 0 && (
            <TouchableOpacity onPress={() => setSearchText('')}>
              <RotateCcw color="#94a3b8" size={14} />
            </TouchableOpacity>
          )}
        </View>

        {ALLOW_WRITES && selectedIds.size > 0 && (
          <TouchableOpacity style={styles.bulkDelBtn} onPress={handleBulkDelete}>
            <Trash2 color="#ffffff" size={14} />
            <Text style={styles.bulkDelText}>({selectedIds.size})</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.dateModeRow}>
        {(
          [
            { id: 'none', label: 'All Dates' },
            { id: 'single', label: 'Single Date' },
            { id: 'range', label: 'Date Range' },
          ] as Array<{ id: 'none' | 'single' | 'range'; label: string }>
        ).map((m) => {
          const active = dateFilterMode === m.id;
          return (
            <TouchableOpacity
              key={m.id}
              style={[styles.dateModeBtn, active && styles.dateModeBtnActive]}
              onPress={() => setDateFilterMode(m.id)}
            >
              <Text
                style={[
                  styles.dateModeText,
                  active && styles.dateModeTextActive,
                ]}
              >
                {m.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {dateFilterMode === 'single' && (
        <MobileSingleDatePicker
          value={singleDate}
          onChange={(iso) => setSingleDate(iso)}
          placeholder="Pick a refuel date"
          logDateSet={logDateSet}
        />
      )}

      {dateFilterMode === 'range' && (
        <MobileDateRangePicker
          startDate={rangeStart || minLogDate}
          endDate={rangeEnd || maxLogDate}
          onChangeRange={(s, e) => {
            setRangeStart(s);
            setRangeEnd(e);
          }}
          minLogDate={minLogDate}
          maxLogDate={maxLogDate}
          logDateSet={logDateSet}
        />
      )}

      {/* Filtered Summary Card */}
      <View style={styles.summaryCard}>
        <View style={styles.summaryRow3}>
          <View style={styles.summaryCell}>
            <Text style={styles.summaryLbl}>Gross / Net Spend</Text>
            <Text style={styles.summaryValAmber}>
              ₹{filteredSummary.grossSpend.toLocaleString('en-IN')}
            </Text>
            <Text style={styles.summarySubGreen}>
              Net ₹{filteredSummary.netSpend.toLocaleString('en-IN')}
            </Text>
          </View>

          <View style={styles.summaryCell}>
            <Text style={styles.summaryLbl}>Avg Mileage</Text>
            <Text style={styles.summaryValGreen}>
              {filteredSummary.avgKmpl} KMPL
            </Text>
            <Text style={styles.summarySubMuted}>
              {filteredSummary.totalDistance} km
            </Text>
          </View>

          <View style={styles.summaryCell}>
            <Text style={styles.summaryLbl}>Fuel & Points</Text>
            <Text style={styles.summaryValSky}>
              {filteredSummary.totalFuel} L
            </Text>
            <Text style={styles.summarySubMuted}>
              {filteredSummary.fuelPoints} FP (₹{filteredSummary.fpRupees})
            </Text>
          </View>
        </View>
      </View>

      {/* Count + Clear Filter + Select All / Deselect All */}
        <View style={styles.selectionHeaderRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={styles.countCaption}>
              Showing {filteredLogs.length} refuel log{filteredLogs.length === 1 ? '' : 's'}
            </Text>
            {(searchText.trim().length > 0 ||
              stationFilter !== 'ALL' ||
              dateFilterMode !== 'none') && (
              <TouchableOpacity
                style={styles.clearFilterBtn}
                onPress={() => {
                  setSearchText('');
                  setStationFilter('ALL');
                  setDateFilterMode('none');
                  setSingleDate('');
                  setRangeStart('');
                  setRangeEnd('');
                }}
              >
                <Text style={styles.clearFilterText}>Clear Filter</Text>
              </TouchableOpacity>
            )}
          </View>

          {ALLOW_WRITES && filteredLogs.length > 0 && (
          <TouchableOpacity
            style={styles.selectAllBtn}
            onPress={toggleSelectAll}
          >
            {allFilteredSelected ? (
              <CheckSquare color="#f59e0b" size={14} />
            ) : (
              <Square color="#94a3b8" size={14} />
            )}
            <Text style={styles.selectAllText}>
              {allFilteredSelected ? 'Deselect All' : 'Select All'}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {filteredLogs.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>No matching fuel logs found.</Text>
        </View>
      ) : (
        filteredLogs.map((log) => {
          const isJup = isJupiterVehicle(log.vehicle);
          const checked = selectedIds.has(log.id);
          const odoLabel = log.isBaselineOdo
            ? `Base Odo: ${log.odo_after} km`
            : log.odo_after
              ? `Odo: ${log.odo_after} km`
              : 'Trip B Reset';

          return (
            <View
              key={log.id}
              style={[styles.logCard, checked && styles.logCardSelected]}
            >
              {/* Top Row: Checkbox + Date + Vehicle Pill on left; KMPL Pill + ₹/km on right */}
              <View style={styles.logTop}>
                <View style={styles.leftMeta}>
                  {ALLOW_WRITES && (
                    <TouchableOpacity onPress={() => toggleSelect(log.id)}>
                      {checked ? (
                        <CheckSquare color="#f59e0b" size={20} />
                      ) : (
                        <Square color="#64748b" size={20} />
                      )}
                    </TouchableOpacity>
                  )}
                  <Text style={styles.dateText}>{log.displayDate}</Text>
                  <View
                    style={[
                      styles.vehBadge,
                      isJup ? styles.vehBadgePurple : styles.vehBadgeSky,
                    ]}
                  >
                    <Text
                      style={[
                        styles.vehBadgeText,
                        isJup ? styles.vehPurple : styles.vehSky,
                      ]}
                    >
                      {isJup ? "Abhijit's Jupiter" : 'Apache RTR 160 4V'}
                    </Text>
                  </View>
                </View>

                <View style={styles.rightRateCol}>
                  <View style={styles.kmplEmeraldPill}>
                    <Text style={styles.kmplEmeraldText}>
                      {Number(log.mileage_kmpl).toFixed(2)} KMPL
                    </Text>
                  </View>
                  {Number(log.fuel_cost_per_km) > 0 && (
                    <Text style={styles.ratePerKmText}>
                      ₹{Number(log.fuel_cost_per_km).toFixed(2)}/km
                    </Text>
                  )}
                </View>
              </View>

              <Text style={styles.riderOdoLine}>
                Rider: {log.rider} • {odoLabel}
              </Text>

              {/* 3-Column Metrics Box */}
              <View style={styles.metricsStrip}>
                <View style={styles.metricCol}>
                  <View style={styles.metricHeadRow}>
                    <Gauge color="#fbbf24" size={13} />
                    <Text style={styles.metricHeadLabel}>Distance</Text>
                  </View>
                  <Text style={styles.metricBigVal}>
                    {log.isBaselineOdo ? 'Baseline' : `${log.distance_km} km`}
                  </Text>
                </View>

                <View style={styles.metricCol}>
                  <View style={styles.metricHeadRow}>
                    <Droplets color="#38bdf8" size={13} />
                    <Text style={styles.metricHeadLabel}>Litres</Text>
                  </View>
                  <Text style={styles.metricBigVal}>{log.litres} L</Text>
                  <Text style={styles.metricSubText}>
                    @ ₹{Number(log.price_per_litre).toFixed(2)}/L
                  </Text>
                </View>

                <View style={styles.metricCol}>
                  <View style={styles.metricHeadRow}>
                    <Award color="#c084fc" size={13} />
                    <Text style={styles.metricHeadLabel}>Total Cost</Text>
                  </View>
                  <Text style={styles.costAmberVal}>
                    ₹{Number(log.total_cost).toFixed(2)}
                  </Text>
                  <Text style={styles.fpGreenSub}>
                    {log.roundedFP} FP (≈₹{log.fpValue})
                  </Text>
                </View>
              </View>

              {/* Bottom Row: Station + Modify + Delete */}
              <View style={styles.logBottom}>
                <View style={styles.stationWrap}>
                  <MapPin color="#64748b" size={13} />
                  <Text style={styles.stationText} numberOfLines={1}>
                    {log.station}
                  </Text>
                </View>

                {ALLOW_WRITES && (
                  <View style={styles.rowBtns}>
                    <TouchableOpacity
                      style={styles.modifyBtn}
                      onPress={() => onEditLog(log)}
                    >
                      <Edit2 color="#e2e8f0" size={12} />
                      <Text style={styles.modifyBtnText}>Modify</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.deleteBtn}
                      onPress={() => onDeleteLog(log)}
                    >
                      <Trash2 color="#fb7185" size={12} />
                      <Text style={styles.deleteBtnText}>Delete</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { padding: 14, paddingBottom: 110, gap: 10 },
  filterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 16,
    padding: 4,
    gap: 4,
  },
  filterBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 11,
    alignItems: 'center',
  },
  filterBtnActive: { backgroundColor: '#f59e0b' },
  filterBtnText: { color: '#94a3b8', fontSize: 11, fontWeight: '600' },
  filterBtnTextActive: { color: '#020617', fontWeight: '800' },
  ioBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#020617',
    borderColor: '#1e293b',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: 11,
  },
  ioTextGreen: { color: '#34d399', fontSize: 11, fontWeight: '700' },
  ioTextSky: { color: '#38bdf8', fontSize: 11, fontWeight: '700' },
  searchRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  searchInput: { flex: 1, color: '#ffffff', fontSize: 12, padding: 0 },
  bulkDelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f43f5e',
    paddingHorizontal: 11,
    paddingVertical: 10,
    borderRadius: 14,
  },
  bulkDelText: { color: '#ffffff', fontSize: 12, fontWeight: '800' },
  dateModeRow: {
    flexDirection: 'row',
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 13,
    padding: 3,
    gap: 4,
  },
  dateModeBtn: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 10,
    alignItems: 'center',
  },
  dateModeBtnActive: {
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
    borderColor: '#f59e0b',
    borderWidth: 1,
  },
  dateModeText: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '700',
  },
  dateModeTextActive: {
    color: '#fbbf24',
    fontWeight: '800',
  },
  stationDropdownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  stationDropdownText: {
    color: '#f8fafc',
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  stationBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  stationModalCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#0f172a',
    borderColor: '#334155',
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
    gap: 10,
  },
  stationModalTitle: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  stationOption: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: '#020617',
    marginBottom: 6,
  },
  stationOptionActive: {
    backgroundColor: '#f59e0b',
  },
  stationOptionText: {
    color: '#e2e8f0',
    fontSize: 12,
    fontWeight: '700',
  },
  stationOptionTextActive: {
    color: '#020617',
    fontWeight: '900',
  },
  summaryCard: {
    backgroundColor: '#0c1528',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 18,
    padding: 12,
  },
  summaryRow3: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  summaryCell: {
    flex: 1,
    backgroundColor: '#020617',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 13,
    padding: 9,
    gap: 2,
  },
  summaryLbl: {
    color: '#94a3b8',
    fontSize: 10,
    fontWeight: '600',
  },
  summaryValAmber: {
    color: '#fbbf24',
    fontSize: 13,
    fontWeight: '900',
  },
  summaryValGreen: {
    color: '#34d399',
    fontSize: 13,
    fontWeight: '900',
  },
  summaryValSky: {
    color: '#38bdf8',
    fontSize: 13,
    fontWeight: '900',
  },
  summarySubGreen: {
    color: '#34d399',
    fontSize: 10,
    fontWeight: '700',
  },
  summarySubMuted: {
    color: '#94a3b8',
    fontSize: 10,
    fontWeight: '600',
  },
  selectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  selectAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  selectAllText: {
    color: '#e2e8f0',
    fontSize: 11,
    fontWeight: '700',
  },
  clearFilterBtn: {
      backgroundColor: 'rgba(245, 158, 11, 0.14)',
      borderColor: 'rgba(245, 158, 11, 0.35)',
      borderWidth: 1,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 8,
    },
    clearFilterText: {
      color: '#fbbf24',
      fontSize: 10,
      fontWeight: '800',
    },
    countCaption: { color: '#64748b', fontSize: 11 },
  emptyCard: {
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 18,
    padding: 24,
    alignItems: 'center',
  },
  emptyText: { color: '#64748b', fontSize: 12 },
  logCard: {
    backgroundColor: '#0c1528',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 20,
    padding: 14,
    gap: 8,
  },
  logCardSelected: {
    borderColor: '#f59e0b',
    backgroundColor: 'rgba(245, 158, 11, 0.06)',
  },
  logTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  leftMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
    flexWrap: 'wrap',
  },
  dateText: { color: '#ffffff', fontSize: 14, fontWeight: '800' },
  vehBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  vehBadgeSky: {
    backgroundColor: 'rgba(14, 116, 144, 0.25)',
    borderColor: 'rgba(56, 189, 248, 0.35)',
  },
  vehBadgePurple: {
    backgroundColor: 'rgba(107, 33, 168, 0.28)',
    borderColor: 'rgba(192, 132, 252, 0.35)',
  },
  vehBadgeText: { fontSize: 11, fontWeight: '700' },
  vehSky: { color: '#7dd3fc' },
  vehPurple: { color: '#e9d5ff' },
  rightRateCol: { alignItems: 'flex-end', gap: 3 },
  kmplEmeraldPill: {
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    borderColor: 'rgba(52, 211, 153, 0.35)',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  kmplEmeraldText: { color: '#34d399', fontSize: 12, fontWeight: '800' },
  ratePerKmText: { color: '#94a3b8', fontSize: 11, fontWeight: '600' },
  riderOdoLine: { color: '#94a3b8', fontSize: 12 },
  metricsStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#020617',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
    gap: 8,
    marginTop: 2,
  },
  metricCol: { flex: 1, gap: 3 },
  metricHeadRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metricHeadLabel: { color: '#94a3b8', fontSize: 11, fontWeight: '600' },
  metricBigVal: { color: '#ffffff', fontSize: 14, fontWeight: '800' },
  metricSubText: { color: '#64748b', fontSize: 11 },
  costAmberVal: { color: '#fbbf24', fontSize: 14, fontWeight: '800' },
  fpGreenSub: { color: '#34d399', fontSize: 11, fontWeight: '700' },
  logBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 2,
  },
  stationWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
  },
  stationText: { color: '#94a3b8', fontSize: 12, flex: 1 },
  rowBtns: { flexDirection: 'row', gap: 8 },
  modifyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 11,
    backgroundColor: '#1e293b',
  },
  modifyBtnText: { color: '#f8fafc', fontSize: 12, fontWeight: '700' },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 11,
    backgroundColor: 'rgba(244, 63, 94, 0.14)',
    borderColor: 'rgba(244, 63, 94, 0.35)',
    borderWidth: 1,
  },
  deleteBtnText: { color: '#fb7185', fontSize: 12, fontWeight: '700' },
});