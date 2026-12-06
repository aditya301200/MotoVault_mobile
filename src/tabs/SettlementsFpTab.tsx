// src/tabs/SettlementsFpTab.tsx
import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  RefreshControl,
  Share,
} from 'react-native';
import {
  Wallet,
  CreditCard,
  CalendarRange,
  Share2,
  RotateCcw,
  Plus,
  Trash2,
} from 'lucide-react-native';
import {
  ProcessedFuelLog,
  FpRedemption,
  PartialPayment,
  SettlementCycle,
  SettlementMode,
  RollupMode,
} from '../types/motovault';
import { ALLOW_WRITES } from '../config/env';
import {
  MONTHLY_FP_CAP,
  computeHdfcFpStats,
  computeFpWalletStats,
  computeAbhijitSettlementStats,
  computeMonthlyGharKhataRollup,
  getTodayISTISO,
  formatDisplayDate,
} from '../utils/calculations';

interface SettlementsFpTabProps {
  logsChronological: ProcessedFuelLog[];
  redemptions: FpRedemption[];
  partialPayments: PartialPayment[];
  settlementHistory: SettlementCycle[];
  onRedeemFP: (fpAmount: number, note: string, isoDate: string) => Promise<void>;
  onDeleteRedemption: (id: string) => Promise<void>;
  onAddPartialPayment: (amount: number, note: string, isoDate: string) => Promise<void>;
  onDeletePartialPayment: (id: string) => Promise<void>;
  onSettleCycle: (
    logIds: string[],
    amount: number,
    mode: SettlementMode,
    dateRangeLabel: string,
    activeBits: PartialPayment[]
  ) => Promise<void>;
  onRevertCycle: (cycle: SettlementCycle) => Promise<void>;
  refreshing: boolean;
  onRefresh: () => void;
  onScrollActivity: () => void;
}

export default function SettlementsFpTab({
  logsChronological,
  redemptions,
  partialPayments,
  settlementHistory,
  onRedeemFP,
  onDeleteRedemption,
  onAddPartialPayment,
  onDeletePartialPayment,
  onSettleCycle,
  onRevertCycle,
  refreshing,
  onRefresh,
  onScrollActivity,
}: SettlementsFpTabProps) {
  const [fpMonth, setFpMonth] = useState<string>(() => getTodayISTISO().slice(0, 7));
  const [rollupMode, setRollupMode] = useState<RollupMode>('billing');
  const [settlementMode, setSettlementMode] = useState<SettlementMode>('net');

  // Redeem FP form
  const [redeemOpen, setRedeemOpen] = useState(false);
  const [redeemFpText, setRedeemFpText] = useState('');
  const [redeemNote, setRedeemNote] = useState('Dwaraka Service Station (IndianOil)');

  // Partial bit-payment form
  const [bitOpen, setBitOpen] = useState(false);
  const [bitAmountText, setBitAmountText] = useState('');
  const [bitNote, setBitNote] = useState('UPI');

  const availableMonths = useMemo(() => {
    const set = new Set<string>([getTodayISTISO().slice(0, 7)]);
    logsChronological.forEach((l) => {
      if (l.isoDate) set.add(l.isoDate.slice(0, 7));
    });
    return Array.from(set).sort().reverse();
  }, [logsChronological]);

  const hdfcStats = useMemo(
    () => computeHdfcFpStats(logsChronological, fpMonth),
    [logsChronological, fpMonth]
  );

  const walletStats = useMemo(
    () => computeFpWalletStats(logsChronological, redemptions),
    [logsChronological, redemptions]
  );

  const settlementStats = useMemo(
    () =>
      computeAbhijitSettlementStats(
        logsChronological,
        partialPayments,
        settlementHistory
      ),
    [logsChronological, partialPayments, settlementHistory]
  );

  const monthlyRollup = useMemo(
    () => computeMonthlyGharKhataRollup(logsChronological, rollupMode),
    [logsChronological, rollupMode]
  );

  const activePayable =
    settlementMode === 'net'
      ? settlementStats.remainingNetDue
      : settlementStats.remainingGrossDue;

  const handleSubmitRedeem = async () => {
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
        getTodayISTISO()
      );
    }
    setBitAmountText('');
    setBitOpen(false);
  };

  const handleShareSettlement = async () => {
    const lines = [
      "*MotoVault — Abhijit's Jupiter Fuel Settlement*",
      `Period: ${settlementStats.dateRangeLabel} (${settlementStats.count} refills)`,
      ...settlementStats.unsettledLogs.map(
        (l) => `• ${l.displayDate}: ${l.litres}L — ₹${l.total_cost} (${l.distance_km} km)`
      ),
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
      {/* Abhijit's Jupiter Settlement Card */}
      <View style={styles.card}>
        <View style={styles.cardTop}>
          <View style={{ flex: 1 }}>
            <Text style={styles.purpleTitle}>Abhijit's Jupiter Settlement</Text>
            <Text style={styles.subText}>
              {settlementStats.count > 0
                ? `${settlementStats.count} unsettled (${settlementStats.dateRangeLabel})`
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
                  {m.toUpperCase()}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.highlightBox}>
          <View style={styles.rowBetween}>
            <Text style={styles.mutedText}>Remaining Due</Text>
            <Text style={styles.bigAmount}>
              ₹{activePayable.toLocaleString('en-IN')}
            </Text>
          </View>
          <View style={styles.rowBetween}>
            <Text style={styles.tinyText}>
              Gross: ₹{settlementStats.grossTotal.toLocaleString('en-IN')} • FP: -₹
              {settlementStats.fpDiscount} ({settlementStats.roundedFP} FP)
            </Text>
            {settlementStats.totalPartialPaid > 0 && (
              <Text style={styles.greenTiny}>
                Bits Paid: -₹{settlementStats.totalPartialPaid.toLocaleString('en-IN')}
              </Text>
            )}
          </View>
        </View>

        {settlementStats.partialPayments.length > 0 && (
          <View style={styles.listBox}>
            <Text style={styles.listLabel}>Active Bit Payments</Text>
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

        {ALLOW_WRITES && bitOpen && settlementStats.count > 0 && (
          <View style={styles.inlineForm}>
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
              placeholder="Note (e.g. UPI / GPay)"
              placeholderTextColor="#64748b"
              value={bitNote}
              onChangeText={setBitNote}
            />
            <TouchableOpacity style={styles.primaryBtn} onPress={handleSubmitBit}>
              <Text style={styles.primaryBtnText}>Save Bit / Settle</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.actionRow}>
          {ALLOW_WRITES && settlementStats.count > 0 && (
            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={() => setBitOpen((v) => !v)}
            >
              <Plus color="#d8b4fe" size={14} />
              <Text style={styles.secondaryBtnText}>Pay in Bits</Text>
            </TouchableOpacity>
          )}

          {settlementStats.count > 0 && (
            <TouchableOpacity
              style={styles.emeraldBtn}
              onPress={handleShareSettlement}
            >
              <Share2 color="#020617" size={14} />
              <Text style={styles.emeraldBtnText}>Share</Text>
            </TouchableOpacity>
          )}

          {ALLOW_WRITES && settlementStats.count > 0 && (
            <TouchableOpacity
              style={styles.darkBtn}
              onPress={() =>
                onSettleCycle(
                  settlementStats.unsettledLogs.map((l) => l.id),
                  activePayable,
                  settlementMode,
                  settlementStats.dateRangeLabel,
                  settlementStats.partialPayments
                )
              }
            >
              <Text style={styles.darkBtnText}>Settle Full</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Recent Settlement Cycles */}
        {settlementHistory.length > 0 && (
          <View style={styles.listBox}>
            <Text style={styles.listLabel}>Recent Settled Cycles</Text>
            {settlementHistory.slice(0, 3).map((cyc) => (
              <View key={cyc.id} style={styles.listItem}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.listItemText}>
                    ₹{Number(cyc.amount).toLocaleString('en-IN')} • {cyc.settled_date}
                  </Text>
                  <Text style={styles.tinyText}>
                    {cyc.log_count} fills ({cyc.date_range})
                  </Text>
                </View>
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

      {/* HDFC IndianOil FP Wallet & Monthly Cap */}
      <View style={styles.card}>
        <View style={styles.cardTop}>
          <View style={styles.titleRow}>
            <CreditCard color="#38bdf8" size={16} />
            <Text style={styles.cardTitle}>HDFC Fuel Points & Wallet</Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ maxWidth: 130 }}
          >
            <View style={{ flexDirection: 'row', gap: 4 }}>
              {availableMonths.map((ym) => (
                <TouchableOpacity
                  key={ym}
                  style={[styles.monthChip, fpMonth === ym && styles.monthChipActive]}
                  onPress={() => setFpMonth(ym)}
                >
                  <Text
                    style={[
                      styles.monthChipText,
                      fpMonth === ym && styles.monthChipTextActive,
                    ]}
                  >
                    {ym}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        </View>

        <View style={styles.highlightBox}>
          <View style={styles.rowBetween}>
            <Text style={styles.mutedText}>Available Wallet</Text>
            <Text style={styles.greenAmount}>
              {walletStats.availableFP} FP (≈ ₹{walletStats.availableRupees})
            </Text>
          </View>
          <Text style={styles.tinyText}>
            Earned: {walletStats.totalEarnedFP} FP • Redeemed: {walletStats.totalRedeemedFP} FP
          </Text>
        </View>

        <View>
          <View style={styles.rowBetween}>
            <Text style={styles.capText}>
              {hdfcStats.periodLabel}: {hdfcStats.calendarMonthFP} / {MONTHLY_FP_CAP} FP
            </Text>
            <Text style={styles.skyTiny}>{hdfcStats.pctUsed}%</Text>
          </View>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${hdfcStats.pctUsed}%` },
                hdfcStats.isCapped && { backgroundColor: '#f59e0b' },
              ]}
            />
          </View>
          <Text style={styles.tinyText}>
            {hdfcStats.creditStatementLabel} • Remaining cap: {hdfcStats.remainingFP} FP (₹
            {hdfcStats.remainingEligibleSpend.toLocaleString('en-IN')} spend @ 5%)
          </Text>
        </View>

        {ALLOW_WRITES && (
          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() => setRedeemOpen((v) => !v)}
          >
            <Wallet color="#34d399" size={14} />
            <Text style={styles.secondaryBtnText}>
              {redeemOpen ? 'Close Redemption Form' : 'Redeem Fuel Points'}
            </Text>
          </TouchableOpacity>
        )}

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
            <TouchableOpacity style={styles.emeraldBtn} onPress={handleSubmitRedeem}>
              <Text style={styles.emeraldBtnText}>Confirm Redemption</Text>
            </TouchableOpacity>
          </View>
        )}

        {redemptions.length > 0 && (
          <View style={styles.listBox}>
            <Text style={styles.listLabel}>Recent Redemptions</Text>
            {redemptions.slice(0, 3).map((r) => (
              <View key={r.id} style={styles.listItem}>
                <Text style={styles.listItemText}>
                  -{r.fp} FP (₹{r.rupee_value}) • {formatDisplayDate(r.iso_date)}
                </Text>
                {ALLOW_WRITES && (
                  <TouchableOpacity onPress={() => onDeleteRedemption(r.id)}>
                    <Trash2 color="#fb7185" size={14} />
                  </TouchableOpacity>
                )}
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Monthly Rollup */}
      <View style={styles.card}>
        <View style={styles.cardTop}>
          <View style={styles.titleRow}>
            <CalendarRange color="#fbbf24" size={16} />
            <Text style={styles.cardTitle}>Monthly Rollup</Text>
          </View>
          <View style={styles.modeSwitch}>
            {(
              [
                { id: 'billing', label: '22nd Cycle' },
                { id: 'calendar', label: '1st–End' },
              ] as Array<{ id: RollupMode; label: string }>
            ).map((rm) => (
              <TouchableOpacity
                key={rm.id}
                style={[styles.modeBtn, rollupMode === rm.id && styles.modeBtnActive]}
                onPress={() => setRollupMode(rm.id)}
              >
                <Text
                  style={[
                    styles.modeBtnText,
                    rollupMode === rm.id && styles.modeBtnTextActive,
                  ]}
                >
                  {rm.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {monthlyRollup.map((m) => (
          <View key={m.ym} style={styles.rollupRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rollupLabel}>{m.label}</Text>
              <Text style={styles.tinyText}>{m.subNote}</Text>
              <Text style={styles.tinyText}>
                Apache: ₹{Math.round(m.apacheSpend)} • Jupiter: ₹{Math.round(m.jupiterSpend)}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.rollupSpend}>
                ₹{m.totalSpend.toLocaleString('en-IN')}
              </Text>
              <Text style={styles.greenTiny}>
                {m.totalFP} FP (₹{m.fpValue})
              </Text>
            </View>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { padding: 14, paddingBottom: 110, gap: 14 },
  card: {
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 20,
    padding: 14,
    gap: 11,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  purpleTitle: { color: '#d8b4fe', fontSize: 13, fontWeight: '800' },
  cardTitle: {
    color: '#e2e8f0',
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  subText: { color: '#94a3b8', fontSize: 11, marginTop: 2 },
  modeSwitch: {
    flexDirection: 'row',
    backgroundColor: '#020617',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 10,
    padding: 2,
  },
  modeBtn: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  modeBtnActive: { backgroundColor: '#f59e0b' },
  modeBtnText: { color: '#94a3b8', fontSize: 10, fontWeight: '700' },
  modeBtnTextActive: { color: '#020617', fontWeight: '800' },
  highlightBox: {
    backgroundColor: '#020617',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 4,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  mutedText: { color: '#94a3b8', fontSize: 12 },
  bigAmount: { color: '#ffffff', fontSize: 22, fontWeight: '900' },
  greenAmount: { color: '#34d399', fontSize: 15, fontWeight: '900' },
  tinyText: { color: '#64748b', fontSize: 10 },
  greenTiny: { color: '#34d399', fontSize: 10, fontWeight: '700' },
  skyTiny: { color: '#38bdf8', fontSize: 11, fontWeight: '800' },
  capText: { color: '#e2e8f0', fontSize: 12, fontWeight: '700' },
  progressTrack: {
    height: 8,
    backgroundColor: '#020617',
    borderRadius: 99,
    overflow: 'hidden',
    borderColor: '#1e293b',
    borderWidth: 1,
    marginVertical: 6,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#38bdf8',
    borderRadius: 99,
  },
  monthChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#020617',
    borderColor: '#1e293b',
    borderWidth: 1,
  },
  monthChipActive: { backgroundColor: '#f59e0b', borderColor: '#f59e0b' },
  monthChipText: { color: '#94a3b8', fontSize: 10, fontWeight: '700' },
  monthChipTextActive: { color: '#020617' },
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
  actionRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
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
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
  },
  emeraldBtnText: { color: '#020617', fontSize: 12, fontWeight: '800' },
  primaryBtn: {
    backgroundColor: '#f59e0b',
    paddingVertical: 9,
    borderRadius: 12,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#020617', fontSize: 12, fontWeight: '800' },
  darkBtn: {
    backgroundColor: '#1e293b',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    justifyContent: 'center',
  },
  darkBtnText: { color: '#e2e8f0', fontSize: 12, fontWeight: '700' },
  listBox: {
    backgroundColor: '#020617',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 14,
    padding: 10,
    gap: 6,
  },
  listLabel: {
    color: '#94a3b8',
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  listItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 3,
  },
  listItemText: { color: '#e2e8f0', fontSize: 11, fontWeight: '600' },
  rollupRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#020617',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    gap: 8,
  },
  rollupLabel: { color: '#ffffff', fontSize: 12, fontWeight: '700' },
  rollupSpend: { color: '#fbbf24', fontSize: 13, fontWeight: '900' },
});