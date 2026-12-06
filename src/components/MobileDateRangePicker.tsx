// src/components/MobileDateRangePicker.tsx
import React, { useMemo, useState } from 'react';
import {
  Modal,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ArrowRight,
  Check,
} from 'lucide-react-native';
import { formatPrettyDate } from './MobileSingleDatePicker';

const MONTHS_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function toLocalISO(year: number, monthZeroIndexed: number, day: number): string {
  return `${year}-${String(monthZeroIndexed + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

interface MobileDateRangePickerProps {
  startDate: string;
  endDate: string;
  onChangeRange: (startIso: string, endIso: string) => void;
  minLogDate?: string;
  maxLogDate?: string;
  logDateSet?: Set<string>;
}

export default function MobileDateRangePicker({
  startDate,
  endDate,
  onChangeRange,
  minLogDate,
  maxLogDate,
  logDateSet,
}: MobileDateRangePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectingField, setSelectingField] = useState<'start' | 'end'>('start');
  const [pickerMode, setPickerMode] = useState<'days' | 'months' | 'years'>('days');

  const initialRef = endDate || startDate || new Date().toISOString().split('T')[0];
  const [viewYear, setViewYear] = useState(() => Number(initialRef.split('-')[0]) || 2026);
  const [viewMonth, setViewMonth] = useState(
    () => (Number(initialRef.split('-')[1]) || 1) - 1
  );

  const startDecadeYear = Math.floor(viewYear / 12) * 12;
  const yearGrid = useMemo(
    () => Array.from({ length: 12 }, (_, idx) => startDecadeYear + idx),
    [startDecadeYear]
  );

  const openForField = (field: 'start' | 'end') => {
    const targetIso = field === 'start' ? startDate : endDate;
    if (targetIso) {
      const [y, m] = targetIso.split('-').map(Number);
      if (y && m) {
        setViewYear(y);
        setViewMonth(m - 1);
      }
    }
    setPickerMode('days');
    setSelectingField(field);
    setIsOpen(true);
  };

  const applyPreset = (presetId: '30d' | '3m' | '6m' | 'ytd' | 'all') => {
    const anchorStr = maxLogDate || new Date().toISOString().split('T')[0];
    const [ay, am, ad] = anchorStr.split('-').map(Number);
    const anchorDate = new Date(ay, am - 1, ad);

    if (presetId === 'all') {
      onChangeRange(minLogDate || anchorStr, anchorStr);
      setIsOpen(false);
      return;
    }

    if (presetId === 'ytd') {
      onChangeRange(`${ay}-01-01`, anchorStr);
      setIsOpen(false);
      return;
    }

    const startObj = new Date(anchorDate);
    if (presetId === '30d') startObj.setDate(startObj.getDate() - 30);
    if (presetId === '3m') startObj.setMonth(startObj.getMonth() - 3);
    if (presetId === '6m') startObj.setMonth(startObj.getMonth() - 6);

    onChangeRange(
      toLocalISO(startObj.getFullYear(), startObj.getMonth(), startObj.getDate()),
      anchorStr
    );
    setIsOpen(false);
  };

  const handlePrev = () => {
    if (pickerMode === 'years') setViewYear((y) => y - 12);
    else if (pickerMode === 'months') setViewYear((y) => y - 1);
    else if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else setViewMonth((m) => m - 1);
  };

  const handleNext = () => {
    if (pickerMode === 'years') setViewYear((y) => y + 12);
    else if (pickerMode === 'months') setViewYear((y) => y + 1);
    else if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else setViewMonth((m) => m + 1);
  };

  const handleDayClick = (isoClicked: string) => {
    if (selectingField === 'start') {
      if (endDate && isoClicked > endDate) {
        onChangeRange(isoClicked, isoClicked);
      } else {
        onChangeRange(isoClicked, endDate || isoClicked);
      }
      setSelectingField('end');
    } else {
      if (startDate && isoClicked < startDate) {
        onChangeRange(isoClicked, startDate);
      } else {
        onChangeRange(startDate || isoClicked, isoClicked);
      }
      setIsOpen(false);
    }
  };

  const calendarDays = useMemo(() => {
    const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{ day: number; iso: string } | null> = [];

    for (let i = 0; i < firstDayOfWeek; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ day: d, iso: toLocalISO(viewYear, viewMonth, d) });
    }
    return cells;
  }, [viewYear, viewMonth]);

  return (
    <View style={styles.box}>
      {/* Scrollable Quick Presets */}
      <ScrollView
        horizontal
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        style={styles.presetScroll}
        contentContainerStyle={styles.presetRow}
      >
        <Text style={styles.presetLabel}>Presets:</Text>
        {(
          [
            { id: '30d', label: 'Last 30D' },
            { id: '3m', label: '3 Months' },
            { id: '6m', label: '6 Months' },
            { id: 'ytd', label: 'This Year' },
            { id: 'all', label: 'All Time' },
          ] as Array<{ id: '30d' | '3m' | '6m' | 'ytd' | 'all'; label: string }>
        ).map((p) => (
          <TouchableOpacity
            key={p.id}
            style={styles.presetChip}
            onPress={() => applyPreset(p.id)}
            activeOpacity={0.75}
          >
            <Text style={styles.presetText}>{p.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* From -> To Cards */}
      <View style={styles.rangeRow}>
        <TouchableOpacity
          style={[
            styles.dateCard,
            isOpen && selectingField === 'start' && styles.dateCardActive,
          ]}
          onPress={() => openForField('start')}
        >
          <Calendar color="#fbbf24" size={15} />
          <View style={{ flex: 1 }}>
            <Text style={styles.miniCaption}>FROM</Text>
            <Text style={styles.dateVal} numberOfLines={1}>
              {formatPrettyDate(startDate)}
            </Text>
          </View>
        </TouchableOpacity>

        <ArrowRight color="#64748b" size={16} />

        <TouchableOpacity
          style={[
            styles.dateCard,
            isOpen && selectingField === 'end' && styles.dateCardActive,
          ]}
          onPress={() => openForField('end')}
        >
          <Calendar color="#34d399" size={15} />
          <View style={{ flex: 1 }}>
            <Text style={styles.miniCaption}>TO</Text>
            <Text style={styles.dateVal} numberOfLines={1}>
              {formatPrettyDate(endDate)}
            </Text>
          </View>
        </TouchableOpacity>
      </View>

      <Modal
        visible={isOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsOpen(false)}
      >
        <View style={styles.backdrop}>
          <View style={styles.modalCard}>
            {/* Header with Interactive Month & Year Drill-Down */}
            <View style={styles.calHeader}>
              <TouchableOpacity style={styles.arrowBtn} onPress={handlePrev}>
                <ChevronLeft color="#cbd5e1" size={16} />
              </TouchableOpacity>

              <View style={{ alignItems: 'center', gap: 3 }}>
                {pickerMode === 'days' && (
                  <View style={styles.pillRow}>
                    <TouchableOpacity
                      style={styles.pillBtn}
                      onPress={() => setPickerMode('months')}
                    >
                      <Text style={styles.pillWhite}>{MONTHS_FULL[viewMonth]}</Text>
                      <ChevronDown color="#fbbf24" size={12} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.pillBtn}
                      onPress={() => setPickerMode('years')}
                    >
                      <Text style={styles.pillAmber}>{viewYear}</Text>
                      <ChevronDown color="#fbbf24" size={12} />
                    </TouchableOpacity>
                  </View>
                )}

                {pickerMode === 'months' && (
                  <TouchableOpacity
                    style={styles.pillBtn}
                    onPress={() => setPickerMode('years')}
                  >
                    <Text style={styles.pillAmber}>{viewYear}</Text>
                    <ChevronDown color="#fbbf24" size={12} />
                  </TouchableOpacity>
                )}

                {pickerMode === 'years' && (
                  <Text style={styles.pillAmber}>
                    {startDecadeYear} – {startDecadeYear + 11}
                  </Text>
                )}

                <Text style={styles.stepHint}>
                  {selectingField === 'start' ? 'Tap Start Date' : 'Tap End Date'}
                </Text>
              </View>

              <TouchableOpacity style={styles.arrowBtn} onPress={handleNext}>
                <ChevronRight color="#cbd5e1" size={16} />
              </TouchableOpacity>
            </View>

            {/* Years Grid */}
            {pickerMode === 'years' && (
              <View style={styles.grid3}>
                {yearGrid.map((yr) => {
                  const active = yr === viewYear;
                  return (
                    <TouchableOpacity
                      key={yr}
                      style={[styles.gridCell3, active && styles.endpointCell]}
                      onPress={() => {
                        setViewYear(yr);
                        setPickerMode('months');
                      }}
                    >
                      <Text
                        style={[styles.cellText, active && styles.endpointText]}
                      >
                        {yr}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {/* Months Grid */}
            {pickerMode === 'months' && (
              <View style={styles.grid3}>
                {MONTHS_SHORT.map((mName, idx) => {
                  const active = idx === viewMonth;
                  return (
                    <TouchableOpacity
                      key={mName}
                      style={[styles.gridCell3, active && styles.endpointCell]}
                      onPress={() => {
                        setViewMonth(idx);
                        setPickerMode('days');
                      }}
                    >
                      <Text
                        style={[styles.cellText, active && styles.endpointText]}
                      >
                        {mName}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {/* Days Grid */}
            {pickerMode === 'days' && (
              <>
                <View style={styles.weekRow}>
                  {WEEKDAYS.map((w) => (
                    <Text key={w} style={styles.weekText}>
                      {w}
                    </Text>
                  ))}
                </View>

                <View style={styles.daysGrid}>
                  {calendarDays.map((cell, idx) => {
                    if (!cell) {
                      return <View key={`empty-${idx}`} style={styles.dayCell} />;
                    }
                    const isStart = cell.iso === startDate;
                    const isEnd = cell.iso === endDate;
                    const inRange =
                      Boolean(startDate && endDate) &&
                      cell.iso > startDate &&
                      cell.iso < endDate;
                    const hasLog = Boolean(logDateSet?.has(cell.iso));

                    return (
                      <TouchableOpacity
                        key={cell.iso}
                        style={[
                          styles.dayCell,
                          inRange && styles.inRangeCell,
                          (isStart || isEnd) && styles.endpointCell,
                        ]}
                        onPress={() => handleDayClick(cell.iso)}
                      >
                        <Text
                          style={[
                            styles.dayText,
                            inRange && styles.inRangeText,
                            (isStart || isEnd) && styles.endpointText,
                          ]}
                        >
                          {cell.day}
                        </Text>
                        {hasLog && !isStart && !isEnd && (
                          <View style={styles.logDot} />
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}

            {/* Footer */}
            <View style={styles.calFooter}>
              <View style={styles.legendRow}>
                <View style={styles.logDotStatic} />
                <Text style={styles.legendText}>Refuel logged</Text>
              </View>

              <View style={{ flexDirection: 'row', gap: 8 }}>
                {pickerMode !== 'days' && (
                  <TouchableOpacity
                    style={styles.backBtn}
                    onPress={() => setPickerMode('days')}
                  >
                    <Text style={styles.backText}>Days</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={styles.doneBtn}
                  onPress={() => setIsOpen(false)}
                >
                  <Check color="#020617" size={14} />
                  <Text style={styles.doneText}>Done</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: '#020617',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 16,
    padding: 10,
    gap: 10,
  },
  presetScroll: {
    flexGrow: 0,
  },
  presetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingRight: 8,
  },
  presetLabel: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '600',
    marginRight: 2,
  },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9,
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
  },
  presetText: {
    color: '#cbd5e1',
    fontSize: 11,
    fontWeight: '600',
  },
  rangeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dateCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  dateCardActive: {
    borderColor: '#f59e0b',
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
  },
  miniCaption: {
    color: '#94a3b8',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  dateVal: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
    marginTop: 1,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.82)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#0f172a',
    borderColor: '#334155',
    borderWidth: 1,
    borderRadius: 22,
    padding: 16,
  },
  calHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  arrowBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: '#1e293b',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pillRow: {
    flexDirection: 'row',
    gap: 6,
  },
  pillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#1e293b',
    borderColor: '#334155',
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  pillWhite: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  pillAmber: {
    color: '#fbbf24',
    fontSize: 12,
    fontWeight: '700',
  },
  stepHint: {
    color: '#fbbf24',
    fontSize: 10,
    fontWeight: '600',
  },
  grid3: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginVertical: 4,
  },
  gridCell3: {
    width: '31%',
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#020617',
    borderColor: '#1e293b',
    borderWidth: 1,
    alignItems: 'center',
  },
  cellText: {
    color: '#e2e8f0',
    fontSize: 12,
    fontWeight: '700',
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  weekText: {
    width: '14.28%',
    textAlign: 'center',
    color: '#94a3b8',
    fontSize: 10,
    fontWeight: '700',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 4,
  },
  dayCell: {
    width: '14.28%',
    height: 36,
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  inRangeCell: {
    backgroundColor: 'rgba(245, 158, 11, 0.16)',
  },
  endpointCell: {
    backgroundColor: '#f59e0b',
  },
  dayText: {
    color: '#e2e8f0',
    fontSize: 12,
    fontWeight: '600',
  },
  inRangeText: {
    color: '#fde68a',
  },
  endpointText: {
    color: '#020617',
    fontWeight: '900',
  },
  logDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#34d399',
    position: 'absolute',
    bottom: 4,
  },
  calFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    paddingTop: 10,
    borderTopColor: '#1e293b',
    borderTopWidth: 1,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  logDotStatic: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#34d399',
  },
  legendText: {
    color: '#94a3b8',
    fontSize: 11,
  },
  backBtn: {
    backgroundColor: '#1e293b',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
  },
  backText: {
    color: '#fbbf24',
    fontSize: 12,
    fontWeight: '700',
  },
  doneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f59e0b',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 9,
  },
  doneText: {
    color: '#020617',
    fontSize: 12,
    fontWeight: '800',
  },
});