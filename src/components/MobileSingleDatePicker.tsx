// src/components/MobileSingleDatePicker.tsx
import React, { useMemo, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  X,
} from 'lucide-react-native';
import { getTodayISTISO } from '../utils/calculations';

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

export function formatPrettyDate(isoStr?: string | null): string {
  if (!isoStr) return 'Select date';
  const [y, m, d] = isoStr.split('-').map(Number);
  if (!y || !m || !d) return isoStr;
  return `${String(d).padStart(2, '0')} ${MONTHS_SHORT[m - 1]} ${y}`;
}

interface MobileSingleDatePickerProps {
  value?: string | null;
  onChange: (isoDate: string) => void;
  placeholder?: string;
  logDateSet?: Set<string>;
}

export default function MobileSingleDatePicker({
  value,
  onChange,
  placeholder = 'Select date',
  logDateSet,
}: MobileSingleDatePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [pickerMode, setPickerMode] = useState<'days' | 'months' | 'years'>('days');

  const fallbackIso = value || getTodayISTISO();
  const [viewYear, setViewYear] = useState(() => Number(fallbackIso.split('-')[0]) || 2026);
  const [viewMonth, setViewMonth] = useState(
    () => (Number(fallbackIso.split('-')[1]) || 1) - 1
  );

  const startDecadeYear = Math.floor(viewYear / 12) * 12;
  const yearGrid = useMemo(
    () => Array.from({ length: 12 }, (_, idx) => startDecadeYear + idx),
    [startDecadeYear]
  );

  const handleOpen = () => {
    const refIso = value || getTodayISTISO();
    const [y, m] = refIso.split('-').map(Number);
    if (y && m) {
      setViewYear(y);
      setViewMonth(m - 1);
    }
    setPickerMode('days');
    setIsOpen(true);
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

  const handleSelectDay = (isoStr: string) => {
    onChange(isoStr);
    setIsOpen(false);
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
    <>
      <TouchableOpacity
        style={[styles.triggerBtn, isOpen && styles.triggerActive]}
        onPress={handleOpen}
        activeOpacity={0.8}
      >
        <Calendar color="#fbbf24" size={15} />
        <Text
          style={[
            styles.triggerText,
            !value && styles.placeholderText,
          ]}
          numberOfLines={1}
        >
          {value ? formatPrettyDate(value) : placeholder}
        </Text>
      </TouchableOpacity>

      <Modal
        visible={isOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsOpen(false)}
      >
        <View style={styles.backdrop}>
          <View style={styles.card}>
            {/* Header */}
            <View style={styles.navHeader}>
              <TouchableOpacity style={styles.navArrow} onPress={handlePrev}>
                <ChevronLeft color="#cbd5e1" size={16} />
              </TouchableOpacity>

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

              <TouchableOpacity style={styles.navArrow} onPress={handleNext}>
                <ChevronRight color="#cbd5e1" size={16} />
              </TouchableOpacity>
            </View>

            {/* Years */}
            {pickerMode === 'years' && (
              <View style={styles.grid3}>
                {yearGrid.map((yr) => {
                  const active = yr === viewYear;
                  return (
                    <TouchableOpacity
                      key={yr}
                      style={[styles.gridCell3, active && styles.activeCell]}
                      onPress={() => {
                        setViewYear(yr);
                        setPickerMode('months');
                      }}
                    >
                      <Text style={[styles.cellText, active && styles.activeCellText]}>
                        {yr}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {/* Months */}
            {pickerMode === 'months' && (
              <View style={styles.grid3}>
                {MONTHS_SHORT.map((mName, idx) => {
                  const active = idx === viewMonth;
                  return (
                    <TouchableOpacity
                      key={mName}
                      style={[styles.gridCell3, active && styles.activeCell]}
                      onPress={() => {
                        setViewMonth(idx);
                        setPickerMode('days');
                      }}
                    >
                      <Text style={[styles.cellText, active && styles.activeCellText]}>
                        {mName}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {/* Days */}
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
                    const selected = cell.iso === value;
                    const hasLog = Boolean(logDateSet?.has(cell.iso));

                    return (
                      <TouchableOpacity
                        key={cell.iso}
                        style={[styles.dayCell, selected && styles.activeCell]}
                        onPress={() => handleSelectDay(cell.iso)}
                      >
                        <Text
                          style={[
                            styles.dayText,
                            selected && styles.activeCellText,
                          ]}
                        >
                          {cell.day}
                        </Text>
                        {hasLog && !selected && <View style={styles.logDot} />}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}

            {/* Footer */}
            <View style={styles.footer}>
              <TouchableOpacity onPress={() => handleSelectDay(getTodayISTISO())}>
                <Text style={styles.todayText}>Today</Text>
              </TouchableOpacity>

              <View style={styles.footerRight}>
                {pickerMode !== 'days' && (
                  <TouchableOpacity
                    style={styles.footBtn}
                    onPress={() => setPickerMode('days')}
                  >
                    <Text style={styles.todayText}>Back to Days</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={styles.footBtn}
                  onPress={() => setIsOpen(false)}
                >
                  <X color="#cbd5e1" size={13} />
                  <Text style={styles.closeText}>Close</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  triggerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#020617',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  triggerActive: {
    borderColor: '#f59e0b',
  },
  triggerText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  placeholderText: {
    color: '#94a3b8',
    fontWeight: '500',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.82)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#0f172a',
    borderColor: '#334155',
    borderWidth: 1,
    borderRadius: 22,
    padding: 16,
  },
  navHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  navArrow: {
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
    paddingVertical: 5,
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
  activeCell: {
    backgroundColor: '#f59e0b',
    borderColor: '#f59e0b',
  },
  activeCellText: {
    color: '#020617',
    fontWeight: '900',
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
  dayText: {
    color: '#e2e8f0',
    fontSize: 12,
    fontWeight: '600',
  },
  logDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#34d399',
    position: 'absolute',
    bottom: 4,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    paddingTop: 10,
    borderTopColor: '#1e293b',
    borderTopWidth: 1,
  },
  todayText: {
    color: '#fbbf24',
    fontSize: 12,
    fontWeight: '700',
  },
  footerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  footBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#1e293b',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9,
  },
  closeText: {
    color: '#cbd5e1',
    fontSize: 12,
    fontWeight: '600',
  },
});