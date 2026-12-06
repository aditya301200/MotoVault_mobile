// src/tabs/FuelRangeTab.tsx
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
  Gauge,
  IndianRupee,
  Award,
  Bike,
  Fuel,
  Wallet,
  History,
  CreditCard,
  ChevronDown,
  Trash2,
} from 'lucide-react-native';
import {
  ProcessedFuelLog,
  VehicleFilter,
  FpRedemption,
} from '../types/motovault';
import { ALLOW_WRITES } from '../config/env';
import {
  FP_RATE,
  MONTHLY_FP_CAP,
  isJupiterVehicle,
  computeTankRangeStats,
  computeFpWalletStats,
  computeHdfcFpStats,
  getTodayISTISO,
  formatDisplayDate,
} from '../utils/calculations';

interface FuelRangeTabProps {
  logsChronological: ProcessedFuelLog[];
  redemptions: FpRedemption[];
  onRedeemFP: (fpAmount: number, note: string, isoDate: string) => Promise<void>;
  onDeleteRedemption: (id: string) => Promise<void>;
  vehicleFilter: VehicleFilter;
  onChangeVehicleFilter: (f: VehicleFilter) => void;
  refreshing: boolean;
  onRefresh: () => void;
  onScrollActivity: () => void;
}

export default function FuelRangeTab({
  logsChronological,
  redemptions,
  onRedeemFP,
  onDeleteRedemption,
  vehicleFilter,
  onChangeVehicleFilter,
  refreshing,
  onRefresh,
  onScrollActivity,
}: FuelRangeTabProps) {
  const [fpMonth, setFpMonth] = useState<string>(() => getTodayISTISO().slice(0, 7));
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [redeemOpen, setRedeemOpen] = useState(false);
  const [redeemFpText, setRedeemFpText] = useState('');
  const [redeemNote, setRedeemNote] = useState('Dwaraka Service Station (IndianOil)');

  const filteredLogs = useMemo(() => {
    return logsChronological.filter((log) => {
      if (vehicleFilter === 'Apache') return !isJupiterVehicle(log.vehicle);
      if (vehicleFilter === 'Jupiter') return isJupiterVehicle(log.vehicle);
      return true;
    });
  }, [logsChronological, vehicleFilter]);

  const summary = useMemo(() => {
    let totalDistance = 0;
    let totalLitres = 0;
    let validDist = 0;
    let validLit = 0;
    let grossSpend = 0;
    let fpEarned = 0;
    let fpValue = 0;

    let apacheDist = 0;
    let apacheLit = 0;
    let apacheSpend = 0;
    let jupiterDist = 0;
    let jupiterLit = 0;
    let jupiterSpend = 0;

    for (const log of logsChronological) {
      const dist = Number(log.distance_km) || 0;
      const lit = Number(log.litres) || 0;
      const cost = Number(log.total_cost) || 0;
      const roundedFP = Math.round(Number(log.fuel_points) || 0);
      const val = +(roundedFP * FP_RATE).toFixed(2);
      const isJup = isJupiterVehicle(log.vehicle);

      if (isJup) {
        if (!log.isBaselineOdo && dist > 0 && lit > 0) {
          jupiterDist += dist;
          jupiterLit += lit;
        }
        jupiterSpend += cost;
      } else {
        if (!log.isBaselineOdo && dist > 0 && lit > 0) {
          apacheDist += dist;
          apacheLit += lit;
        }
        apacheSpend += cost;
      }

      const matchesSelected =
        vehicleFilter === 'All' ||
        (vehicleFilter === 'Jupiter' && isJup) ||
        (vehicleFilter === 'Apache' && !isJup);

      if (matchesSelected) {
        totalDistance += dist;
        totalLitres += lit;
        if (!log.isBaselineOdo && dist > 0 && lit > 0) {
          validDist += dist;
          validLit += lit;
        }
        grossSpend += cost;
        fpEarned += roundedFP;
        fpValue += val;
      }
    }

    return {
      avgKmpl: validLit > 0 ? +(validDist / validLit).toFixed(2) : 0,
      avgPricePerLitre: totalLitres > 0 ? +(grossSpend / totalLitres).toFixed(2) : 0,
      avgCostPerKm: validDist > 0 ? +(grossSpend / validDist).toFixed(2) : 0,
      totalDistance: +totalDistance.toFixed(1),
      totalLitres: +totalLitres.toFixed(2),
      grossSpend: +grossSpend.toFixed(2),
      netSpend: +Math.max(0, grossSpend - fpValue).toFixed(2),
      fpEarned,
      fpValue: +fpValue.toFixed(2),
      apacheKmpl: apacheLit > 0 ? +(apacheDist / apacheLit).toFixed(2) : 0,
      jupiterKmpl: jupiterLit > 0 ? +(jupiterDist / jupiterLit).toFixed(2) : 0,
      apacheSpend: Math.round(apacheSpend),
      jupiterSpend: Math.round(jupiterSpend),
    };
  }, [logsChronological, vehicleFilter]);

  const tankRange = useMemo(
    () => computeTankRangeStats(logsChronological),
    [logsChronological]
  );

  const availableMonths = useMemo(() => {
    const set = new Set<string>([getTodayISTISO().slice(0, 7)]);
    logsChronological.forEach((l) => {
      if (l.isoDate) set.add(l.isoDate.slice(0, 7));
    });
    return Array.from(set).sort().reverse();
  }, [logsChronological]);

  const walletStats = useMemo(
    () => computeFpWalletStats(logsChronological, redemptions),
    [logsChronological, redemptions]
  );

  const hdfcStats = useMemo(
    () => computeHdfcFpStats(logsChronological, fpMonth),
    [logsChronological, fpMonth]
  );

  const handleConfirmRedeem = async () => {
    const fpVal = parseFloat(redeemFpText);
    if (isNaN(fpVal) || fpVal <= 0) return;
    await onRedeemFP(
      fpVal,
      redeemNote.trim() || 'IndianOil Pump Redemption',
      getTodayISTISO()
    );
    setRedeemFpText('');
    setRedeemOpen(false);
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


      {/* 2x2 KPI Cards */}
      <View style={styles.kpiGrid}>
        <View style={styles.kpiCard}>
          <View style={styles.kpiHead}>
            <Text style={styles.kpiLabel}>
              {vehicleFilter === 'All' ? 'Overall Avg' : `${vehicleFilter} Avg`}
            </Text>
            <Gauge color="#34d399" size={15} />
          </View>
          <Text style={styles.kpiValueGreen}>{summary.avgKmpl} KMPL</Text>
          <Text style={styles.kpiSub}>
            {summary.totalDistance} km • {summary.totalLitres} L
          </Text>
        </View>

        <View style={styles.kpiCard}>
          <View style={styles.kpiHead}>
            <Text style={styles.kpiLabel}>Fuel Spend</Text>
            <IndianRupee color="#fbbf24" size={15} />
          </View>
          <Text style={styles.kpiValueWhite}>
            ₹{summary.grossSpend.toLocaleString('en-IN')}
          </Text>
          <Text style={styles.kpiSubGreen}>
            Net: ₹{summary.netSpend.toLocaleString('en-IN')}
          </Text>
        </View>

        <View style={styles.kpiCard}>
          <View style={styles.kpiHead}>
            <Text style={styles.kpiLabel}>HDFC Fuel Points</Text>
            <Award color="#38bdf8" size={15} />
          </View>
          <Text style={styles.kpiValueSky}>
            ₹{summary.fpValue.toLocaleString('en-IN')}
          </Text>
          <Text style={styles.kpiSub}>{summary.fpEarned} FP (@ ₹0.9)</Text>
        </View>

        <View
          style={vehicleFilter === 'All' ? styles.splitCard : styles.kpiCard}
        >
          <View style={styles.splitCardHeader}>
            <Text style={
              vehicleFilter === 'All' ? styles.splitCardTitle : styles.kpiLabel
            }>
              {vehicleFilter === 'All' ? 'Mileage Split' : 'Cost / KM'}
            </Text>
            <Bike color="#c084fc" size={16} />
          </View>

          {vehicleFilter === 'All' ? (
            <View style={styles.splitRowsWrap}>
              <View style={styles.splitVehicleRow}>
                <View style={styles.splitVehicleMeta}>
                  <Text style={styles.splitNameSky}>Apache</Text>
                  <Text style={styles.splitSpendText}>
                    ₹{summary.apacheSpend.toLocaleString('en-IN')}
                  </Text>
                </View>
                <View style={styles.kmplBadgeSky}>
                  <Text style={styles.kmplBadgeSkyText}>
                    {summary.apacheKmpl.toFixed(2)} KMPL
                  </Text>
                </View>
              </View>

              <View style={styles.splitDivider} />

              <View style={styles.splitVehicleRow}>
                <View style={styles.splitVehicleMeta}>
                  <Text style={styles.splitNamePurple}>Jupiter</Text>
                  <Text style={styles.splitSpendText}>
                    ₹{summary.jupiterSpend.toLocaleString('en-IN')}
                  </Text>
                </View>
                <View style={styles.kmplBadgePurple}>
                  <Text style={styles.kmplBadgePurpleText}>
                    {summary.jupiterKmpl.toFixed(2)} KMPL
                  </Text>
                </View>
              </View>
            </View>
          ) : (
            <>
              <Text style={styles.kpiValueAmber}>₹{summary.avgCostPerKm}/km</Text>
              <Text style={styles.kpiSub}>Avg ₹{summary.avgPricePerLitre}/L</Text>
            </>
          )}
        </View>
      </View>

      {/* Estimated Safe Refill Range */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.cardTitleRow}>
            <Fuel color="#fbbf24" size={15} />
            <Text style={styles.cardTitle}>Estimated Safe Refill Range</Text>
          </View>
          <Text style={styles.cardMeta}>Before reserve</Text>
        </View>

        <View style={styles.rangeGrid}>
          <View style={styles.rangeBox}>
            <Text style={styles.rangeVehicleSky}>Apache RTR 160 4V</Text>
            <Text style={styles.rangeBig}>
              ~{tankRange.apache.minSafeRangeKm}–{tankRange.apache.maxSafeRangeKm} km
            </Text>
            <Text style={styles.rangeSub}>
              Rolling: {tankRange.apache.rollingKmpl} KMPL
            </Text>
            <Text style={styles.rangeNote}>
              {tankRange.apache.reserveNote} ({tankRange.apache.minUsableLiters}–
              {tankRange.apache.maxUsableLiters} L)
            </Text>
          </View>

          <View style={styles.rangeBox}>
            <Text style={styles.rangeVehiclePurple}>Abhijit's Jupiter</Text>
            <Text style={styles.rangeBig}>~{tankRange.jupiter.safeRangeKm} km</Text>
            <Text style={styles.rangeSub}>
              Rolling: {tankRange.jupiter.rollingKmpl} KMPL
            </Text>
            <Text style={styles.rangeNote}>
              {tankRange.jupiter.reserveNote} ({tankRange.jupiter.usableLiters} L)
            </Text>
          </View>
        </View>
      </View>

      {/* Unredeemed FP Wallet & Monthly Cap Card */}
      <View style={styles.card}>
        <View style={styles.walletInnerBox}>
          <View style={styles.cardTitleRow}>
            <Wallet color="#34d399" size={16} />
            <Text style={styles.walletHeading}>UNREDEEMED FP WALLET BALANCE</Text>
          </View>

          <Text style={styles.walletBigValue}>
            {walletStats.availableFP} FP{' '}
            <Text style={styles.walletApprox}>
              (≈ ₹{walletStats.availableRupees.toLocaleString('en-IN')})
            </Text>
          </Text>

          <Text style={styles.walletMetaLine}>
            Earned: {walletStats.totalEarnedFP} FP • Redeemed:{' '}
            {walletStats.totalRedeemedFP} FP
          </Text>

          <View style={styles.walletBtnRow}>
            <TouchableOpacity
              style={styles.fpHistoryBtn}
              onPress={() => setHistoryOpen((v) => !v)}
            >
              <History color="#cbd5e1" size={14} />
              <Text style={styles.fpHistoryText}>
                History ({redemptions.length})
              </Text>
            </TouchableOpacity>

            {ALLOW_WRITES && (
              <TouchableOpacity
                style={styles.fpRedeemBtn}
                onPress={() => setRedeemOpen((v) => !v)}
              >
                <Text style={styles.fpRedeemText}>Redeem FP</Text>
              </TouchableOpacity>
            )}
          </View>

          {ALLOW_WRITES && redeemOpen && (
            <View style={styles.inlineForm}>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                placeholder="FP to redeem (e.g. 150)"
                placeholderTextColor="#64748b"
                value={redeemFpText}
                onChangeText={setRedeemFpText}
              />
              <TextInput
                style={styles.input}
                placeholder="Pump / Note"
                placeholderTextColor="#64748b"
                value={redeemNote}
                onChangeText={setRedeemNote}
              />
              <TouchableOpacity
                style={styles.confirmRedeemBtn}
                onPress={handleConfirmRedeem}
              >
                <Text style={styles.confirmRedeemText}>Confirm Redemption</Text>
              </TouchableOpacity>
            </View>
          )}

          {historyOpen && (
            <View style={styles.historyListBox}>
              {redemptions.length === 0 ? (
                <Text style={styles.tinyMuted}>No FP redemptions yet.</Text>
              ) : (
                redemptions.map((r) => (
                  <View key={r.id} style={styles.historyRow}>
                    <Text style={styles.historyRowText}>
                      -{r.fp} FP (≈₹{r.rupee_value}) • {formatDisplayDate(r.iso_date)}
                    </Text>
                    {ALLOW_WRITES && (
                      <TouchableOpacity onPress={() => onDeleteRedemption(r.id)}>
                        <Trash2 color="#fb7185" size={14} />
                      </TouchableOpacity>
                    )}
                  </View>
                ))
              )}
            </View>
          )}
        </View>

        {/* Monthly Cap Section */}
        <View style={styles.capSection}>
          <View style={styles.capTopRow}>
            <View style={{ flex: 1 }}>
              <View style={styles.cardTitleRow}>
                <CreditCard color="#60a5fa" size={15} />
                <Text style={styles.capTitle}>
                  MONTHLY {hdfcStats.monthlyCap} FP CAP
                </Text>
              </View>
              <Text style={styles.capDatesRow}>
                <Text style={styles.capDatesBold}>{hdfcStats.periodLabel}</Text>
                <Text style={styles.capArrow}> → </Text>
                <Text style={styles.capStmtAmber}>
                  {hdfcStats.creditStatementLabel}
                </Text>
              </Text>
            </View>

            <TouchableOpacity
              style={styles.monthSelectPill}
              onPress={() => setMonthPickerOpen(true)}
            >
              <Text style={styles.monthSelectText}>{fpMonth}</Text>
              <ChevronDown color="#cbd5e1" size={14} />
            </TouchableOpacity>
          </View>

          {/* Month Dropdown Modal */}
          <Modal
            visible={monthPickerOpen}
            transparent
            animationType="fade"
            onRequestClose={() => setMonthPickerOpen(false)}
          >
            <TouchableOpacity
              style={styles.dropdownBackdrop}
              activeOpacity={1}
              onPress={() => setMonthPickerOpen(false)}
            >
              <View style={styles.dropdownCard}>
                <Text style={styles.dropdownTitle}>Select Statement Month</Text>
                <ScrollView style={{ maxHeight: 260 }}>
                  {availableMonths.map((ym) => {
                    const active = fpMonth === ym;
                    return (
                      <TouchableOpacity
                        key={ym}
                        style={[
                          styles.dropdownOption,
                          active && styles.dropdownOptionActive,
                        ]}
                        onPress={() => {
                          setFpMonth(ym);
                          setMonthPickerOpen(false);
                        }}
                      >
                        <Text
                          style={[
                            styles.dropdownOptionText,
                            active && styles.dropdownOptionTextActive,
                          ]}
                        >
                          {ym}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            </TouchableOpacity>
          </Modal>

          <View style={styles.capStatsRow}>
            <Text style={styles.capProgressText}>
              <Text style={styles.capEarnedCyan}>
                {hdfcStats.calendarMonthFP} / {hdfcStats.monthlyCap} FP
              </Text>{' '}
              <Text style={styles.capRupeeGreen}>
                (≈ ₹{hdfcStats.calendarMonthRupeeValue})
              </Text>
            </Text>
            <Text style={styles.capPctAmber}>{hdfcStats.pctUsed}%</Text>
          </View>

          <View style={styles.capBarTrack}>
            <View
              style={[
                styles.capBarFill,
                { width: `${hdfcStats.pctUsed}%` },
              ]}
            />
          </View>

          <View style={styles.capBottomRow}>
            {hdfcStats.isCapped ? (
              <Text style={styles.capReachedAmber}>
                {hdfcStats.monthlyCap} FP Cap Reached — 1 FP / ₹150 (+
                {hdfcStats.overflowFP} FP)
              </Text>
            ) : (
              <Text style={styles.tinyMuted}>
                Remaining cap: {hdfcStats.remainingFP} FP (₹
                {hdfcStats.remainingEligibleSpend.toLocaleString('en-IN')} @ 5%)
              </Text>
            )}
            <Text style={styles.stmtRightText}>
              {hdfcStats.prevMonthLabel} Stmt: {hdfcStats.creditingThisStatementFP} FP
            </Text>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { padding: 14, paddingBottom: 110, gap: 14 },
  filterBar: {
    flexDirection: 'row',
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 16,
    padding: 4,
    gap: 4,
  },
  filterPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 12,
    alignItems: 'center',
  },
  filterPillActive: {
    backgroundColor: '#f59e0b',
  },
  filterText: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '600',
  },
  filterTextActive: {
    color: '#020617',
    fontWeight: '800',
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  kpiCard: {
    width: '48.4%',
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 20,
    padding: 13,
  },
  kpiHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  kpiLabel: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '600',
  },
  kpiValueGreen: {
    color: '#34d399',
    fontSize: 20,
    fontWeight: '900',
    marginTop: 6,
  },
  kpiValueWhite: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: '900',
    marginTop: 6,
  },
  kpiValueSky: {
    color: '#38bdf8',
    fontSize: 20,
    fontWeight: '900',
    marginTop: 6,
  },
  kpiValueAmber: {
    color: '#fbbf24',
    fontSize: 20,
    fontWeight: '900',
    marginTop: 6,
  },
  kpiSub: {
    color: '#94a3b8',
    fontSize: 10,
    marginTop: 4,
  },
  kpiSubGreen: {
    color: '#34d399',
    fontSize: 10,
    fontWeight: '600',
    marginTop: 4,
  },
  splitCard: {
    width: '48.4%',
    backgroundColor: '#0c1528',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 20,
    padding: 13,
    justifyContent: 'space-between',
  },
  splitCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  splitCardTitle: {
    color: '#cbd5e1',
    fontSize: 13,
    fontWeight: '700',
  },
  splitRowsWrap: {
    gap: 8,
  },
  splitVehicleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  splitVehicleMeta: {
    flexShrink: 1,
  },
  splitNameSky: {
    color: '#38bdf8',
    fontSize: 13,
    fontWeight: '700',
  },
  splitNamePurple: {
    color: '#c084fc',
    fontSize: 13,
    fontWeight: '700',
  },
  splitSpendText: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 1,
  },
  kmplBadgeSky: {
    backgroundColor: 'rgba(14, 116, 144, 0.28)',
    borderColor: 'rgba(56, 189, 248, 0.35)',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  kmplBadgeSkyText: {
    color: '#7dd3fc',
    fontSize: 11,
    fontWeight: '800',
  },
  kmplBadgePurple: {
    backgroundColor: 'rgba(107, 33, 168, 0.28)',
    borderColor: 'rgba(192, 132, 252, 0.35)',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  kmplBadgePurpleText: {
    color: '#d8b4fe',
    fontSize: 11,
    fontWeight: '800',
  },
  splitDivider: {
    height: 1,
    backgroundColor: '#1e293b',
  },
  card: {
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 20,
    padding: 14,
    gap: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardTitle: {
    color: '#e2e8f0',
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  cardMeta: {
    color: '#64748b',
    fontSize: 11,
  },
  rangeGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  rangeBox: {
    flex: 1,
    backgroundColor: '#020617',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 16,
    padding: 11,
    gap: 3,
  },
  rangeVehicleSky: {
    color: '#7dd3fc',
    fontSize: 11,
    fontWeight: '800',
  },
  rangeVehiclePurple: {
    color: '#d8b4fe',
    fontSize: 11,
    fontWeight: '800',
  },
  rangeBig: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '900',
    marginTop: 2,
  },
  rangeSub: {
    color: '#34d399',
    fontSize: 11,
    fontWeight: '700',
  },
  rangeNote: {
    color: '#64748b',
    fontSize: 10,
  },
  metricChips: {
    flexDirection: 'row',
    backgroundColor: '#020617',
    borderRadius: 10,
    padding: 2,
    borderColor: '#1e293b',
    borderWidth: 1,
  },
  metricChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  metricChipActive: {
    backgroundColor: '#0ea5e9',
  },
  metricChipText: {
    color: '#94a3b8',
    fontSize: 10,
    fontWeight: '700',
  },
  metricChipTextActive: {
    color: '#020617',
  },
  chartWrap: {
    alignItems: 'center',
    gap: 6,
  },
  chartBoundsRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  boundText: {
    color: '#64748b',
    fontSize: 10,
  },
  xAxisRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  axisLabel: {
    color: '#64748b',
    fontSize: 10,
  },
  emptyText: {
    color: '#64748b',
    fontSize: 12,
    textAlign: 'center',
    paddingVertical: 20,
  },
  walletInnerBox: {
    backgroundColor: '#020617',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 18,
    padding: 14,
    gap: 6,
  },
  walletHeading: {
    color: '#cbd5e1',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  walletBigValue: {
    color: '#34d399',
    fontSize: 22,
    fontWeight: '900',
    marginTop: 2,
  },
  walletApprox: {
    color: '#34d399',
    fontSize: 18,
    fontWeight: '800',
  },
  walletMetaLine: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '600',
  },
  walletBtnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  fpHistoryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#0f172a',
    borderColor: '#334155',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  fpHistoryText: {
    color: '#e2e8f0',
    fontSize: 12,
    fontWeight: '700',
  },
  fpRedeemBtn: {
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    borderColor: 'rgba(52, 211, 153, 0.4)',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  fpRedeemText: {
    color: '#34d399',
    fontSize: 12,
    fontWeight: '800',
  },
  inlineForm: {
    marginTop: 8,
    gap: 8,
  },
  input: {
    backgroundColor: '#0f172a',
    borderColor: '#334155',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: '#ffffff',
    fontSize: 12,
  },
  confirmRedeemBtn: {
    backgroundColor: '#10b981',
    borderRadius: 12,
    paddingVertical: 9,
    alignItems: 'center',
  },
  confirmRedeemText: {
    color: '#020617',
    fontSize: 12,
    fontWeight: '800',
  },
  historyListBox: {
    marginTop: 8,
    gap: 6,
    borderTopColor: '#1e293b',
    borderTopWidth: 1,
    paddingTop: 8,
  },
  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  historyRowText: {
    color: '#e2e8f0',
    fontSize: 11,
  },
  capSection: {
    gap: 8,
    paddingTop: 2,
  },
  capTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  capTitle: {
    color: '#e2e8f0',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  capDatesRow: {
    fontSize: 12,
    marginTop: 4,
  },
  capDatesBold: {
    color: '#f8fafc',
    fontWeight: '800',
  },
  capArrow: {
    color: '#94a3b8',
  },
  capStmtAmber: {
    color: '#fbbf24',
    fontWeight: '800',
  },
  monthSelectPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#020617',
    borderColor: '#334155',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  monthSelectText: {
    color: '#f8fafc',
    fontSize: 12,
    fontWeight: '700',
  },
  monthPickerStrip: {
    maxHeight: 36,
  },
  monthChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: '#020617',
    borderColor: '#1e293b',
    borderWidth: 1,
    marginRight: 6,
  },
  monthChipActive: {
    backgroundColor: '#f59e0b',
    borderColor: '#f59e0b',
  },
  monthChipText: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '700',
  },
  monthChipTextActive: {
    color: '#020617',
  },
  capStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  capProgressText: {
    fontSize: 13,
    fontWeight: '800',
  },
  capEarnedCyan: {
    color: '#38bdf8',
  },
  capRupeeGreen: {
    color: '#34d399',
  },
  capPctAmber: {
    color: '#fbbf24',
    fontSize: 13,
    fontWeight: '900',
  },
  capBarTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: '#1e293b',
    overflow: 'hidden',
  },
  capBarFill: {
    height: '100%',
    backgroundColor: '#f59e0b',
    borderRadius: 999,
  },
  capBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  capReachedAmber: {
    color: '#fbbf24',
    fontSize: 11,
    fontWeight: '800',
  },
  tinyMuted: {
    color: '#94a3b8',
    fontSize: 11,
  },
  stmtRightText: {
    color: '#cbd5e1',
    fontSize: 11,
    fontWeight: '700',
  },
  dropdownBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.78)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  dropdownCard: {
    width: '100%',
    maxWidth: 280,
    backgroundColor: '#0f172a',
    borderColor: '#334155',
    borderWidth: 1,
    borderRadius: 20,
    padding: 14,
    gap: 8,
  },
  dropdownTitle: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  dropdownOption: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: '#020617',
    marginBottom: 6,
  },
  dropdownOptionActive: {
    backgroundColor: '#f59e0b',
  },
  dropdownOptionText: {
    color: '#e2e8f0',
    fontSize: 13,
    fontWeight: '700',
  },
  dropdownOptionTextActive: {
    color: '#020617',
    fontWeight: '900',
  },
});