// src/tabs/TrendsTab.tsx
import React, { useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  RefreshControl,
  Share,
  Animated,
  Easing,
} from 'react-native';
import Svg, { Polyline, Circle, Line } from 'react-native-svg';
import {
  TrendingUp,
  Share2,
  RotateCcw,
  Plus,
  Trash2,
  MapPin,
  CalendarRange,
  Copy,
} from 'lucide-react-native';
import {
  ProcessedFuelLog,
  VehicleFilter,
  PartialPayment,
  SettlementCycle,
  SettlementMode,
  RollupMode,
} from '../types/motovault';
import { ALLOW_WRITES } from '../config/env';
import {
  isJupiterVehicle,
  computeAbhijitSettlementStats,
  computeStationStats,
  computeMonthlyGharKhataRollup,
  getTodayISTISO,
  formatDisplayDate,
} from '../utils/calculations';
import MobileDateRangePicker from '../components/MobileDateRangePicker';
import MobileSingleDatePicker from '../components/MobileSingleDatePicker';

type TrendMetric = 'kmpl' | 'pricePerLitre' | 'costPerKm';
type TrendBucket = 'day' | 'month' | 'quarter' | 'year' | 'range';

interface TrendsTabProps {
  logsChronological: ProcessedFuelLog[];
  vehicleFilter: VehicleFilter;
  partialPayments: PartialPayment[];
  settlementHistory: SettlementCycle[];
  onAddPartialPayment: (amount: number, note: string, isoDate: string) => Promise<void>;
  onDeletePartialPayment: (id: string) => Promise<void>;
  onSettleCycle: (
    logIds: string[],
    amount: number,
    mode: SettlementMode,
    dateRangeLabel: string,
    activeBits: PartialPayment[],
    paidDate?: string
  ) => Promise<void>;
  onRevertCycle: (cycle: SettlementCycle) => Promise<void>;
  refreshing: boolean;
  onRefresh: () => void;
  onScrollActivity: () => void;
}

export default function TrendsTab({
  logsChronological,
  vehicleFilter,
  partialPayments,
  settlementHistory,
  onAddPartialPayment,
  onDeletePartialPayment,
  onSettleCycle,
  onRevertCycle,
  refreshing,
  onRefresh,
  onScrollActivity,
}: TrendsTabProps) {
  const [metric, setMetric] = useState<TrendMetric>('kmpl');
  const [bucket, setBucket] = useState<TrendBucket>('day');
  const [settlementMode, setSettlementMode] = useState<SettlementMode>('net');
  const [rollupMode, setRollupMode] = useState<RollupMode>('billing');
  const [bitOpen, setBitOpen] = useState(false);
  const [bitAmountText, setBitAmountText] = useState('');
  const [bitNote, setBitNote] = useState('UPI');
  const [bitDate, setBitDate] = useState<string>(() => getTodayISTISO());
  const [paidDate, setPaidDate] = useState<string>(() => getTodayISTISO());
  const [selectedPointIdx, setSelectedPointIdx] = useState<number | null>(null);
  const chartTransition = useRef(new Animated.Value(1)).current;

  React.useEffect(() => {
      setSelectedPointIdx(null);
      chartTransition.setValue(0);
      Animated.timing(chartTransition, {
        toValue: 1,
        duration: 320,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    }, [metric, bucket, vehicleFilter, chartTransition]);

  const { minLogDate, maxLogDate, logDateSet } = useMemo(() => {
    const set = new Set<string>();
    let minD = '';
    let maxD = '';
    for (const l of logsChronological) {
      if (!l.isoDate) continue;
      set.add(l.isoDate);
      if (!minD || l.isoDate < minD) minD = l.isoDate;
      if (!maxD || l.isoDate > maxD) maxD = l.isoDate;
    }
    return {
      minLogDate: minD || getTodayISTISO(),
      maxLogDate: maxD || getTodayISTISO(),
      logDateSet: set,
    };
  }, [logsChronological]);

  const [rangeStart, setRangeStart] = useState<string>('');
  const [rangeEnd, setRangeEnd] = useState<string>('');

  const activeStart = rangeStart || minLogDate;
  const activeEnd = rangeEnd || maxLogDate;

  const filteredLogs = useMemo(() => {
    return logsChronological.filter((l) => {
      if (vehicleFilter === 'Apache') return !isJupiterVehicle(l.vehicle);
      if (vehicleFilter === 'Jupiter') return isJupiterVehicle(l.vehicle);
      return true;
    });
  }, [logsChronological, vehicleFilter]);

  const stationStats = useMemo(
    () => computeStationStats(filteredLogs),
    [filteredLogs]
  );

  const monthlyRollup = useMemo(
    () => computeMonthlyGharKhataRollup(filteredLogs, rollupMode),
    [filteredLogs, rollupMode]
  );

  const seriesPoints = useMemo(() => {
    const valid = filteredLogs.filter((l) => {
      if (bucket === 'range' && l.isoDate) {
        if (activeStart && l.isoDate < activeStart) return false;
        if (activeEnd && l.isoDate > activeEnd) return false;
      }
      if (metric === 'pricePerLitre') return Number(l.price_per_litre) > 0;
      if (l.isBaselineOdo) return false;
      if (metric === 'costPerKm')
        return Number(l.fuel_cost_per_km) > 0 && Number(l.distance_km) > 0;
      return Number(l.mileage_kmpl) > 0 && Number(l.distance_km) > 0;
    });

    if (bucket === 'day' || bucket === 'range') {
      return valid.slice(-24).map((l) => ({
        label: l.displayDate.slice(0, 5),
        fullDate: l.displayDate,
        vehicleName: isJupiterVehicle(l.vehicle)
          ? "Abhijit's Jupiter"
          : 'Apache RTR 160 4V',
        totalCost: Number(l.total_cost) || 0,
        mileage: Number(l.mileage_kmpl) || 0,
        petrolRate: Number(l.price_per_litre) || 0,
        runningCost: Number(l.fuel_cost_per_km) || 0,
        distanceKm: Number(l.distance_km) || 0,
        litres: Number(l.litres) || 0,
        isSingleEntry: true,
        summaryCount: 1,
        value:
          metric === 'pricePerLitre'
            ? Number(l.price_per_litre)
            : metric === 'costPerKm'
              ? Number(l.fuel_cost_per_km)
              : Number(l.mileage_kmpl),
      }));
    }

    const grouped = new Map<
      string,
      {
        fullTitle: string;
        vals: number[];
        costSum: number;
        distSum: number;
        litSum: number;
        rateSum: number;
        mileageSum: number;
        runSum: number;
      }
    >();

    for (const l of valid) {
      const iso = l.isoDate || getTodayISTISO();
      const [y, m] = iso.split('-');
      let key = iso.slice(5);
      let fullTitle = l.displayDate;
      if (bucket === 'month') {
        key = `${m}-${y.slice(2)}`;
        fullTitle = `${m}-${y}`;
      } else if (bucket === 'quarter') {
        const q = Math.ceil((Number(m) || 1) / 3);
        key = `Q${q} ${y.slice(2)}`;
        fullTitle = `Q${q} ${y}`;
      } else if (bucket === 'year') {
        key = y;
        fullTitle = `Year ${y}`;
      }

      const val =
        metric === 'pricePerLitre'
          ? Number(l.price_per_litre)
          : metric === 'costPerKm'
            ? Number(l.fuel_cost_per_km)
            : Number(l.mileage_kmpl);

      if (!grouped.has(key)) {
        grouped.set(key, {
          fullTitle,
          vals: [],
          costSum: 0,
          distSum: 0,
          litSum: 0,
          rateSum: 0,
          mileageSum: 0,
          runSum: 0,
        });
      }
      const g = grouped.get(key)!;
      g.vals.push(val);
      g.costSum += Number(l.total_cost) || 0;
      g.distSum += Number(l.distance_km) || 0;
      g.litSum += Number(l.litres) || 0;
      g.rateSum += Number(l.price_per_litre) || 0;
      g.mileageSum += Number(l.mileage_kmpl) || 0;
      g.runSum += Number(l.fuel_cost_per_km) || 0;
    }

    return Array.from(grouped.entries())
      .slice(-16)
      .map(([label, g]) => {
        const count = g.vals.length;
        const avg = +(g.vals.reduce((a, b) => a + b, 0) / count).toFixed(2);
        const avgMileage =
          g.litSum > 0
            ? +(g.distSum / g.litSum).toFixed(2)
            : +(g.mileageSum / count).toFixed(2);
        const avgRate =
          g.litSum > 0
            ? +(g.costSum / g.litSum).toFixed(2)
            : +(g.rateSum / count).toFixed(2);
        const avgRun =
          g.distSum > 0
            ? +(g.costSum / g.distSum).toFixed(2)
            : +(g.runSum / count).toFixed(2);

        return {
          label,
          fullDate: g.fullTitle,
          vehicleName: `${count} fill-ups`,
          totalCost: +g.costSum.toFixed(2),
          mileage: avgMileage,
          petrolRate: avgRate,
          runningCost: avgRun,
          distanceKm: +g.distSum.toFixed(1),
          litres: +g.litSum.toFixed(2),
          isSingleEntry: true,
          summaryCount: count,
          value: avg,
        };
      });
  }, [filteredLogs, metric, bucket]);

  const periodAvg = useMemo(() => {
    if (!seriesPoints.length) return 0;
    const sum = seriesPoints.reduce((acc, p) => acc + p.value, 0);
    return +(sum / seriesPoints.length).toFixed(2);
  }, [seriesPoints]);

  const chartWidth = 316;
  const chartHeight = 165;

  const svgGeom = useMemo(() => {
    if (!seriesPoints.length) return null;
    const vals = seriesPoints.map((p) => p.value);
    const rawMin = Math.min(...vals);
    const rawMax = Math.max(...vals);
    const padVal = (rawMax - rawMin) * 0.15 || 2;
    const minV = +(rawMin - padVal).toFixed(1);
    const maxV = +(rawMax + padVal).toFixed(1);
    const midV = +((minV + maxV) / 2).toFixed(1);
    const span = maxV - minV || 1;

    const leftPad = 30;
    const rightPad = 12;
    const topPad = 14;
    const botPad = 14;
    const plotW = chartWidth - leftPad - rightPad;
    const plotH = chartHeight - topPad - botPad;

    const coords = seriesPoints.map((pt, idx) => {
      const x =
        seriesPoints.length === 1
          ? leftPad + plotW / 2
          : leftPad + (idx / (seriesPoints.length - 1)) * plotW;
      const y = topPad + plotH - ((pt.value - minV) / span) * plotH;
      return { x, y, ...pt };
    });

    const avgY =
      topPad +
      plotH -
      (Math.min(maxV, Math.max(minV, periodAvg)) - minV) / span * plotH;

    const stepX =
      seriesPoints.length > 1 ? plotW / (seriesPoints.length - 1) : plotW;

    return {
      coords,
      polyline: coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' '),
      minV,
      midV,
      maxV,
      avgY,
      leftPad,
      rightPad,
      topPad,
      plotH,
      stepX,
    };
  }, [seriesPoints, periodAvg]);

  const settlementStats = useMemo(
    () =>
      computeAbhijitSettlementStats(
        logsChronological,
        partialPayments,
        settlementHistory
      ),
    [logsChronological, partialPayments, settlementHistory]
  );

  const activePayable =
    settlementMode === 'net'
      ? settlementStats.remainingNetDue
      : settlementStats.remainingGrossDue;

  const handleSubmitBit = async () => {
    const amt = parseFloat(bitAmountText);
    if (isNaN(amt) || amt <= 0) return;
    if (amt >= activePayable - 0.5 && settlementStats.unsettledLogs.length > 0) {
      await onSettleCycle(
        settlementStats.unsettledLogs.map((l) => l.id),
        activePayable,
        settlementMode,
        settlementStats.dateRangeLabel,
        settlementStats.partialPayments
      );
    } else {
      await onAddPartialPayment(
        amt,
        bitNote.trim() || 'UPI',
        bitDate || getTodayISTISO()
      );
    }
    setBitAmountText('');
    setBitDate(getTodayISTISO());
    setBitOpen(false);
  };

  const handleShareSettlement = async () => {
    const lines = [
      "*MotoVault — Abhijit's Jupiter Fuel Settlement*",
      `Period: ${settlementStats.dateRangeLabel} (${settlementStats.count} refills)`,
      `Gross Total: ₹${settlementStats.grossTotal.toLocaleString('en-IN')}`,
      settlementMode === 'net'
        ? `HDFC FP Cashback (${settlementStats.roundedFP} FP): -₹${settlementStats.fpDiscount}`
        : '',
      settlementStats.totalPartialPaid > 0
        ? `Paid in Bits: -₹${settlementStats.totalPartialPaid.toLocaleString('en-IN')}`
        : '',
      `*Remaining Due: ₹${activePayable.toLocaleString('en-IN')}*`,
    ].filter(Boolean);
    await Share.share({ message: lines.join('\n') });
  };

  const scopeLabel =
    vehicleFilter === 'All'
      ? 'ALL VEHICLES'
      : vehicleFilter === 'Apache'
        ? "ADITYA'S BIKE"
        : "ABHIJIT'S JUPITER";

  const unitLabel =
    metric === 'kmpl' ? 'KMPL' : metric === 'pricePerLitre' ? '₹/L' : '₹/KM';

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


      {/* Trends Chart Card */}
      <View style={styles.card}>
        <View style={styles.trendHeaderRow}>
          <TrendingUp color="#34d399" size={16} />
          <Text style={styles.trendHeading}>
            TRENDS — {scopeLabel}
          </Text>
        </View>

        <Text style={styles.periodAvgText}>
          Period Avg:{' '}
          <Text style={styles.periodAvgVal}>
            {periodAvg} {unitLabel}
          </Text>
        </Text>

        {/* Metric Switcher */}
        <View style={styles.metricBar}>
          {(
            [
              { id: 'kmpl', label: 'Mileage (KMPL)' },
              { id: 'pricePerLitre', label: 'Petrol Rate (₹/L)' },
              { id: 'costPerKm', label: 'Cost/KM (₹)' },
            ] as Array<{ id: TrendMetric; label: string }>
          ).map((m) => {
            const active = metric === m.id;
            return (
              <TouchableOpacity
                key={m.id}
                style={[styles.metricPill, active && styles.metricPillActive]}
                onPress={() => setMetric(m.id)}
              >
                <Text
                  style={[styles.metricPillText, active && styles.metricPillTextActive]}
                >
                  {m.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Interval Switcher */}
        <View style={styles.bucketBar}>
          {(
            [
              { id: 'day', label: 'Day' },
              { id: 'month', label: 'Month' },
              { id: 'quarter', label: 'Quarterly' },
              { id: 'year', label: 'Annual' },
              { id: 'range', label: 'Range' },
            ] as Array<{ id: TrendBucket; label: string }>
          ).map((b) => {
            const active = bucket === b.id;
            return (
              <TouchableOpacity
                key={b.id}
                style={[styles.bucketPill, active && styles.bucketPillActive]}
                onPress={() => setBucket(b.id)}
              >
                <Text
                  style={[styles.bucketText, active && styles.bucketTextActive]}
                >
                  {b.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {bucket === 'range' && (
          <MobileDateRangePicker
            startDate={activeStart}
            endDate={activeEnd}
            onChangeRange={(s, e) => {
              setRangeStart(s);
              setRangeEnd(e);
            }}
            minLogDate={minLogDate}
            maxLogDate={maxLogDate}
            logDateSet={logDateSet}
          />
        )}

        {svgGeom ? (
          <View style={styles.chartContainer}>
            <View style={styles.yAxisCol}>
              <Text style={styles.axisNum}>{svgGeom.maxV}</Text>
              <Text style={styles.axisNum}>{svgGeom.midV}</Text>
              <Text style={styles.axisNum}>{svgGeom.minV}</Text>
            </View>

            <Animated.View
              style={[
                styles.plotStage,
                {
                  opacity: chartTransition.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.15, 1],
                  }),
                  transform: [
                    {
                      translateX: chartTransition.interpolate({
                        inputRange: [0, 1],
                        outputRange: [18, 0],
                      }),
                    },
                    {
                      scale: chartTransition.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.97, 1],
                      }),
                    },
                  ],
                },
              ]}
            >
              <Svg width={chartWidth} height={chartHeight}>
                {/* Horizontal & Vertical subtle grid lines */}
                {[0, 0.5, 1].map((frac, i) => {
                  const gy = svgGeom.topPad + svgGeom.plotH * frac;
                  return (
                    <Line
                      key={`hgrid-${i}`}
                      x1={svgGeom.leftPad}
                      y1={gy}
                      x2={chartWidth - svgGeom.rightPad}
                      y2={gy}
                      stroke="#1e293b"
                      strokeDasharray="3 3"
                      strokeWidth={1}
                    />
                  );
                })}
                {svgGeom.coords.map((pt, idx) => (
                  <Line
                    key={`vgrid-${idx}`}
                    x1={pt.x}
                    y1={svgGeom.topPad}
                    x2={pt.x}
                    y2={svgGeom.topPad + svgGeom.plotH}
                    stroke="#1e293b"
                    strokeDasharray="3 3"
                    strokeWidth={0.8}
                  />
                ))}

                {/* Average reference dashed line */}
                <Line
                  x1={svgGeom.leftPad}
                  y1={svgGeom.avgY}
                  x2={chartWidth - svgGeom.rightPad}
                  y2={svgGeom.avgY}
                  stroke="#f59e0b"
                  strokeDasharray="4 4"
                  strokeWidth={1.2}
                />

                {/* Main trend line */}
                <Polyline
                  fill="none"
                  stroke="#34d399"
                  strokeWidth={2.5}
                  points={svgGeom.polyline}
                />

                {/* Vertical crosshair on selected point */}
                {selectedPointIdx !== null && svgGeom.coords[selectedPointIdx] && (
                  <Line
                    x1={svgGeom.coords[selectedPointIdx].x}
                    y1={svgGeom.topPad}
                    x2={svgGeom.coords[selectedPointIdx].x}
                    y2={svgGeom.topPad + svgGeom.plotH}
                    stroke="#cbd5e1"
                    strokeWidth={1.2}
                  />
                )}

                {/* Interactive data points + wide tap hit area */}
                {svgGeom.coords.map((pt, idx) => {
                  const isSelected = selectedPointIdx === idx;
                  const handleTapPoint = () =>
                    setSelectedPointIdx(isSelected ? null : idx);
                  return (
                    <React.Fragment key={`${pt.label}-${idx}`}>
                      {isSelected && (
                        <Circle
                          cx={pt.x}
                          cy={pt.y}
                          r={7.5}
                          fill="#0f172a"
                          stroke="#f8fafc"
                          strokeWidth={2.2}
                        />
                      )}
                      <Circle
                        cx={pt.x}
                        cy={pt.y}
                        r={4.5}
                        fill="#34d399"
                      />
                      <Circle
                        cx={pt.x}
                        cy={pt.y}
                        r={16}
                        fill="transparent"
                        onPress={handleTapPoint}
                      />
                    </React.Fragment>
                  );
                })}
              </Svg>

              {/* Floating Detail Popover positioned beside active point */}
              {selectedPointIdx !== null &&
                seriesPoints[selectedPointIdx] &&
                svgGeom.coords[selectedPointIdx] && (() => {
                  const pt = seriesPoints[selectedPointIdx];
                  const coord = svgGeom.coords[selectedPointIdx];
                  const placeLeft = coord.x > chartWidth * 0.52;
                  return (
                    <TouchableOpacity
                      activeOpacity={0.95}
                      onPress={() => setSelectedPointIdx(null)}
                      style={[
                        styles.floatingHoverCard,
                        placeLeft
                          ? { right: Math.max(12, chartWidth - coord.x + 12) }
                          : { left: Math.min(chartWidth - 196, coord.x + 12) },
                      ]}
                    >
                      <Text style={styles.hoverDate}>{pt.fullDate}</Text>
                      <Text style={styles.hoverVehicle}>{pt.vehicleName}</Text>
                      {pt.isSingleEntry ? (
                        <>
                          <Text style={styles.hoverCostLine}>
                            Total Fuel Cost:{' '}
                            <Text style={styles.hoverCostVal}>
                              ₹{pt.totalCost}
                            </Text>
                          </Text>
                          <Text style={styles.hoverMileageLine}>
                            Mileage: {pt.mileage} KMPL
                          </Text>
                          <Text style={styles.hoverRateLine}>
                            Petrol Rate:{' '}
                            <Text style={styles.hoverRateVal}>
                              ₹{pt.petrolRate}/L
                            </Text>
                          </Text>
                          <Text style={styles.hoverRunLine}>
                            Running Cost:{' '}
                            <Text style={styles.hoverRunVal}>
                              ₹{pt.runningCost}/km
                            </Text>
                          </Text>
                          <Text style={styles.hoverDistLitLine}>
                            {pt.distanceKm} km on {pt.litres} L
                          </Text>
                        </>
                      ) : (
                        <Text style={styles.hoverMileageLine}>
                          Period Avg ({pt.summaryCount} fills): {pt.value}{' '}
                          {unitLabel}
                        </Text>
                      )}
                    </TouchableOpacity>
                  );
                })()}
            </Animated.View>
          </View>
        ) : (
          <Text style={styles.emptyText}>No trend data available yet.</Text>
        )}

        {seriesPoints.length > 0 && (
          <View style={styles.xAxisLabels}>
            {seriesPoints
              .filter(
                (_, i) =>
                  i === 0 ||
                  i === seriesPoints.length - 1 ||
                  i % Math.max(1, Math.floor(seriesPoints.length / 5)) === 0
              )
              .map((pt, idx) => (
                <Text key={`${pt.label}-${idx}`} style={styles.axisNum}>
                  {pt.label}
                </Text>
              ))}
          </View>
        )}

        {selectedPointIdx === null && seriesPoints.length > 0 ? (
          <Text style={styles.tapHintText}>
            Tap any dot on the chart to inspect details
          </Text>
        ) : null}
      </View>

      {/* Abhijit's Jupiter Settlement Card */}
      <View style={styles.card}>
        <View style={styles.cardTop}>
          <View style={{ flex: 1 }}>
            <Text style={styles.purpleTitle}>ABHIJIT'S JUPITER SETTLEMENT</Text>
            <Text style={styles.subText}>
              {settlementStats.count > 0
                ? `${settlementStats.count} unsettled fills (${settlementStats.dateRangeLabel})`
                : 'All Jupiter refills settled'}
            </Text>
          </View>

          <View style={styles.modeSwitch}>
            {(['net', 'gross'] as SettlementMode[]).map((m) => (
              <TouchableOpacity
                key={m}
                style={[styles.modeBtn, settlementMode === m && styles.modeBtnActive]}
                onPress={() => setSettlementMode(m)}
              >
                <Text
                  style={[
                    styles.modeBtnText,
                    settlementMode === m && styles.modeBtnTextActive,
                  ]}
                >
                  {m === 'net' ? 'Net' : 'Gross'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.dueBox}>
          <Text style={styles.mutedText}>Remaining Due</Text>
          <Text style={styles.dueAmount}>
            ₹{activePayable.toLocaleString('en-IN')}
          </Text>
          <Text style={styles.tinyText}>
            Gross: ₹{settlementStats.grossTotal.toLocaleString('en-IN')} • FP Cashback: -₹
            {settlementStats.fpDiscount} ({settlementStats.roundedFP} FP)
          </Text>
          {settlementStats.count > 0 && (
            <View style={{ marginTop: 8, gap: 4 }}>
              <Text style={styles.mutedText}>Amount Paid Date</Text>
              <MobileSingleDatePicker
                value={paidDate}
                onChange={(iso) => setPaidDate(iso)}
                placeholder="Select paid date"
                logDateSet={logDateSet}
              />
            </View>
          )}
        </View>

        {ALLOW_WRITES && bitOpen && settlementStats.count > 0 && (
          <View style={styles.inlineForm}>
            <Text style={styles.mutedText}>Bit Payment Date</Text>
            <MobileSingleDatePicker
              value={bitDate}
              onChange={(iso) => setBitDate(iso)}
              placeholder="Select bit payment date"
              logDateSet={logDateSet}
            />
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              placeholder={`Bit amount ₹ (Due ₹${activePayable})`}
              placeholderTextColor="#64748b"
              value={bitAmountText}
              onChangeText={setBitAmountText}
            />
            <TextInput
              style={styles.input}
              placeholder="Note (UPI / GPay)"
              placeholderTextColor="#64748b"
              value={bitNote}
              onChangeText={setBitNote}
            />
            <TouchableOpacity style={styles.primaryBtn} onPress={handleSubmitBit}>
              <Text style={styles.primaryBtnText}>Save Bit / Settle</Text>
            </TouchableOpacity>
          </View>
        )}

        {settlementStats.partialPayments.length > 0 && (
          <View style={styles.listBox}>
            {settlementStats.partialPayments.map((p) => (
              <View key={p.id} style={styles.listItem}>
                <Text style={styles.listItemText}>
                  ₹{p.amount} • {formatDisplayDate(p.iso_date)} ({p.note})
                </Text>
                {ALLOW_WRITES && (
                  <TouchableOpacity onPress={() => onDeletePartialPayment(p.id)}>
                    <Trash2 color="#fb7185" size={14} />
                  </TouchableOpacity>
                )}
              </View>
            ))}
          </View>
        )}

        {settlementStats.count > 0 && (
          <View style={styles.actionRow}>
            {ALLOW_WRITES && (
              <TouchableOpacity
                style={styles.secondaryBtn}
                onPress={() => setBitOpen((v) => !v)}
              >
                <Plus color="#d8b4fe" size={14} />
                <Text style={styles.secondaryBtnText}>Pay Bits</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.emeraldBtn} onPress={handleShareSettlement}>
              <Share2 color="#020617" size={14} />
              <Text style={styles.emeraldBtnText}>Share</Text>
            </TouchableOpacity>
            {ALLOW_WRITES && (
              <TouchableOpacity
                style={styles.darkBtn}
                onPress={() =>
                  onSettleCycle(
                    settlementStats.unsettledLogs.map((l) => l.id),
                    activePayable,
                    settlementMode,
                    settlementStats.dateRangeLabel,
                    settlementStats.partialPayments,
                    paidDate
                  )
                }
              >
                <Text style={styles.darkBtnText}>Settle</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {settlementHistory.length > 0 && (
          <View style={styles.listBox}>
            <Text style={styles.listLabel}>Settled History ({settlementHistory.length})</Text>
            {settlementHistory.slice(0, 3).map((cyc) => (
              <View key={cyc.id} style={styles.listItem}>
                <Text style={styles.listItemText}>
                  ₹{Number(cyc.amount).toLocaleString('en-IN')} • {cyc.settled_date} ({cyc.date_range})
                </Text>
                {ALLOW_WRITES && (
                  <TouchableOpacity onPress={() => onRevertCycle(cyc)}>
                    <RotateCcw color="#fbbf24" size={14} />
                  </TouchableOpacity>
                )}
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Station Efficiency Comparison Card */}
      <View style={styles.card}>
        <View style={styles.trendHeaderRow}>
          <MapPin color="#34d399" size={16} />
          <Text style={styles.sectionCapsTitle}>
            STATION EFFICIENCY COMPARISON
          </Text>
        </View>

        {stationStats.length === 0 ? (
          <Text style={styles.emptyText}>No station records yet.</Text>
        ) : (
          <View style={styles.stationList}>
            {stationStats.map((st) => (
              <View key={st.station} style={styles.stationRowCard}>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={styles.stationNameText}>{st.station}</Text>
                  <Text style={styles.stationSubMeta}>
                    {st.fills} fills • {st.totalLit} L • Avg ₹{st.avgPricePerLitre}/L
                  </Text>
                </View>
                <View style={styles.stationKmplPill}>
                  <Text style={styles.stationKmplText}>
                    {st.avgKmpl.toFixed(2)} KMPL
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Monthly Rollup Card */}
      <View style={styles.card}>
        <View style={styles.trendHeaderRow}>
          <CalendarRange color="#fbbf24" size={16} />
          <Text style={styles.sectionCapsTitle}>
            MONTHLY ROLLUP (GHARKHATA)
          </Text>
        </View>

        <View style={styles.rollupSwitchRow}>
          <TouchableOpacity
            style={[
              styles.rollupCycleBtn,
              rollupMode === 'billing' && styles.rollupCycleBtnActive,
            ]}
            onPress={() => setRollupMode('billing')}
          >
            <Text
              style={[
                styles.rollupCycleText,
                rollupMode === 'billing' && styles.rollupCycleTextActive,
              ]}
            >
              22nd Bill Cycle
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.rollupCycleBtn,
              rollupMode === 'calendar' && styles.rollupCycleBtnActive,
            ]}
            onPress={() => setRollupMode('calendar')}
          >
            <Text
              style={[
                styles.rollupCycleText,
                rollupMode === 'calendar' && styles.rollupCycleTextActive,
              ]}
            >
              1st–End
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.rollupRuleNote}>
          {rollupMode === 'billing'
            ? 'Bill generates on 22nd • Payment due on 11th of next month'
            : 'Calendar month (1st–End) • Fuel Points credit on 22nd statement'}
        </Text>

        <View style={styles.stationList}>
          {monthlyRollup.map((m) => (
            <View key={m.ym} style={styles.rollupCard}>
              <View style={styles.rollupCardTop}>
                <View style={{ flex: 1, gap: 3 }}>
                  <View style={styles.rollupTitleBadgeRow}>
                    <Text style={styles.rollupCardTitle}>{m.label}</Text>
                    {rollupMode === 'billing' && (
                      <View style={styles.duePill}>
                        <Text style={styles.duePillText}>
                          Due {m.dueDateLabel}
                        </Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.stationSubMeta}>{m.subNote}</Text>
                  <Text style={styles.splitSpendLine}>
                    Apache: ₹{Math.round(m.apacheSpend)} • Jupiter: ₹
                    {Math.round(m.jupiterSpend)}
                  </Text>
                </View>

                <View style={styles.rollupRightCol}>
                  <Text style={styles.rollupSpendAmber}>
                    ₹{m.totalSpend.toLocaleString('en-IN')}
                  </Text>
                  <Text style={styles.rollupFpGreen}>
                    {m.totalFP} FP (₹{m.fpValue})
                  </Text>
                  <TouchableOpacity
                    style={styles.copyIconBtn}
                    onPress={() =>
                      Share.share({
                        message: `${m.label}: ₹${m.totalSpend} (${m.subNote}) • ${m.totalFP} FP (₹${m.fpValue})`,
                      })
                    }
                  >
                    <Copy color="#cbd5e1" size={13} />
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { padding: 14, paddingBottom: 110, gap: 14 },
  topPanel: {
    backgroundColor: '#0c1528',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 20,
    padding: 12,
    gap: 10,
  },
  vehicleRow: { flexDirection: 'row', gap: 6 },
  vehPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: '#020617',
  },
  vehPillActive: { backgroundColor: '#f59e0b' },
  vehPillText: { color: '#cbd5e1', fontSize: 12, fontWeight: '700' },
  vehPillTextActive: { color: '#020617', fontWeight: '800' },
  excelRow: { flexDirection: 'row', gap: 10 },
  importBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    borderColor: 'rgba(52, 211, 153, 0.35)',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  importText: { color: '#34d399', fontSize: 12, fontWeight: '700' },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  exportText: { color: '#e2e8f0', fontSize: 12, fontWeight: '700' },
  card: {
    backgroundColor: '#0c1528',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 22,
    padding: 15,
    gap: 12,
  },
  trendHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  trendHeading: {
    color: '#f8fafc',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  periodAvgText: { color: '#94a3b8', fontSize: 12, fontWeight: '600' },
  periodAvgVal: { color: '#34d399', fontWeight: '800' },
  metricBar: {
    flexDirection: 'row',
    backgroundColor: '#020617',
    borderRadius: 14,
    padding: 4,
    borderColor: '#1e293b',
    borderWidth: 1,
  },
  metricPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 11,
    alignItems: 'center',
  },
  metricPillActive: { backgroundColor: '#0284c7' },
  metricPillText: { color: '#cbd5e1', fontSize: 11, fontWeight: '700' },
  metricPillTextActive: { color: '#ffffff', fontWeight: '800' },
  bucketBar: {
    flexDirection: 'row',
    backgroundColor: '#020617',
    borderRadius: 14,
    padding: 4,
    borderColor: '#1e293b',
    borderWidth: 1,
  },
  bucketPill: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 11,
    alignItems: 'center',
  },
  bucketPillActive: { backgroundColor: '#f59e0b' },
  bucketText: { color: '#cbd5e1', fontSize: 11, fontWeight: '700' },
  bucketTextActive: { color: '#020617', fontWeight: '800' },
  chartContainer: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  yAxisCol: {
    height: 140,
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingRight: 2,
  },
  axisNum: { color: '#94a3b8', fontSize: 10, fontWeight: '600' },
  xAxisLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingLeft: 32,
    paddingRight: 8,
  },
  emptyText: {
    color: '#64748b',
    fontSize: 12,
    textAlign: 'center',
    paddingVertical: 24,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  purpleTitle: {
    color: '#e2e8f0',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  subText: { color: '#94a3b8', fontSize: 11, marginTop: 2 },
  modeSwitch: {
    flexDirection: 'row',
    backgroundColor: '#020617',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 12,
    padding: 3,
    gap: 2,
  },
  modeBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 9 },
  modeBtnActive: { backgroundColor: '#9333ea' },
  modeBtnText: { color: '#cbd5e1', fontSize: 11, fontWeight: '700' },
  modeBtnTextActive: { color: '#ffffff', fontWeight: '800' },
  dueBox: {
    backgroundColor: '#020617',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
    gap: 3,
  },
  mutedText: { color: '#94a3b8', fontSize: 11, fontWeight: '600' },
  dueAmount: { color: '#fbbf24', fontSize: 22, fontWeight: '900' },
  tinyText: { color: '#94a3b8', fontSize: 11 },
  actionRow: { flexDirection: 'row', gap: 8 },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#020617',
    borderColor: '#334155',
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
  },
  secondaryBtnText: { color: '#e2e8f0', fontSize: 12, fontWeight: '700' },
  emeraldBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#10b981',
    paddingVertical: 9,
    borderRadius: 12,
  },
  emeraldBtnText: { color: '#020617', fontSize: 12, fontWeight: '800' },
  darkBtn: {
    backgroundColor: '#1e293b',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    justifyContent: 'center',
  },
  darkBtnText: { color: '#e2e8f0', fontSize: 12, fontWeight: '700' },
  inlineForm: {
    backgroundColor: '#020617',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 14,
    padding: 10,
    gap: 8,
  },
  input: {
    backgroundColor: '#0f172a',
    borderColor: '#334155',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: '#ffffff',
    fontSize: 12,
  },
  primaryBtn: {
    backgroundColor: '#f59e0b',
    paddingVertical: 9,
    borderRadius: 12,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#020617', fontSize: 12, fontWeight: '800' },
  listBox: {
    backgroundColor: '#020617',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 14,
    padding: 10,
    gap: 6,
  },
  listLabel: { color: '#94a3b8', fontSize: 10, fontWeight: '800' },
  listItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  listItemText: { color: '#e2e8f0', fontSize: 11, flex: 1 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tooltipCard: {
    backgroundColor: '#020617',
    borderColor: 'rgba(245, 158, 11, 0.45)',
    borderWidth: 1,
    borderRadius: 14,
    padding: 10,
    gap: 3,
  },
  tooltipDate: {
    color: '#fbbf24',
    fontSize: 12,
    fontWeight: '800',
  },
  tooltipValue: {
    color: '#34d399',
    fontSize: 14,
    fontWeight: '900',
  },
  tooltipSub: {
    color: '#cbd5e1',
    fontSize: 11,
  },
  tapHintText: {
    color: '#64748b',
    fontSize: 10,
    textAlign: 'center',
  },
  plotStage: {
    flex: 1,
    position: 'relative',
  },
  floatingHoverCard: {
    position: 'absolute',
    top: 4,
    width: 196,
    backgroundColor: 'rgba(6, 11, 25, 0.96)',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 18,
    padding: 13,
    gap: 4,
    zIndex: 20,
    elevation: 12,
  },
  hoverDate: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  hoverVehicle: {
    color: '#e2e8f0',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 2,
  },
  hoverCostLine: {
    color: '#f8fafc',
    fontSize: 13,
    fontWeight: '700',
  },
  hoverCostVal: {
    color: '#fbbf24',
    fontWeight: '800',
  },
  hoverMileageLine: {
    color: '#34d399',
    fontSize: 13,
    fontWeight: '700',
  },
  hoverRateLine: {
    color: '#f8fafc',
    fontSize: 13,
    fontWeight: '700',
  },
  hoverRateVal: {
    color: '#fbbf24',
    fontWeight: '800',
  },
  hoverRunLine: {
    color: '#f8fafc',
    fontSize: 13,
    fontWeight: '700',
  },
  hoverRunVal: {
    color: '#38bdf8',
    fontWeight: '800',
  },
  hoverDistLitLine: {
    color: '#cbd5e1',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  sectionCapsTitle: {
    color: '#f8fafc',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  stationList: {
    gap: 10,
  },
  stationRowCard: {
    backgroundColor: '#071022',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 16,
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  stationNameText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  stationSubMeta: {
    color: '#94a3b8',
    fontSize: 11,
  },
  stationKmplPill: {
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    borderColor: 'rgba(52, 211, 153, 0.35)',
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  stationKmplText: {
    color: '#34d399',
    fontSize: 12,
    fontWeight: '800',
  },
  rollupSwitchRow: {
    flexDirection: 'row',
    gap: 8,
  },
  rollupCycleBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 11,
    backgroundColor: '#020617',
  },
  rollupCycleBtnActive: {
    backgroundColor: '#f59e0b',
  },
  rollupCycleText: {
    color: '#cbd5e1',
    fontSize: 12,
    fontWeight: '700',
  },
  rollupCycleTextActive: {
    color: '#020617',
    fontWeight: '800',
  },
  rollupRuleNote: {
    color: '#94a3b8',
    fontSize: 11,
  },
  rollupCard: {
    backgroundColor: '#071022',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 16,
    padding: 13,
  },
  rollupCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  rollupTitleBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  rollupCardTitle: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
  },
  duePill: {
    backgroundColor: 'rgba(14, 116, 144, 0.25)',
    borderColor: 'rgba(56, 189, 248, 0.35)',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  duePillText: {
    color: '#7dd3fc',
    fontSize: 11,
    fontWeight: '700',
  },
  splitSpendLine: {
    color: '#94a3b8',
    fontSize: 11,
    marginTop: 2,
  },
  rollupRightCol: {
    alignItems: 'flex-end',
    gap: 3,
  },
  rollupSpendAmber: {
    color: '#fbbf24',
    fontSize: 15,
    fontWeight: '900',
  },
  rollupFpGreen: {
    color: '#34d399',
    fontSize: 11,
    fontWeight: '700',
  },
  copyIconBtn: {
    marginTop: 4,
    padding: 7,
    borderRadius: 10,
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
  },
});