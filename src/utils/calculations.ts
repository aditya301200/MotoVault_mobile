// src/utils/calculations.ts
import {
  VehicleLogRow,
  ProcessedFuelLog,
  FpRedemption,
  PartialPayment,
  SettlementCycle,
  RollupMode,
} from '../types/motovault';

export const FP_RATE = 0.9; // 1 Fuel Point = ₹0.9
export const MONTHLY_FP_CAP = 150; // Standard HDFC IndianOil 150 FP 5% monthly cap
export const PROMO_MONTHLY_FP_CAP = 250; // First 6 months starting June (Jun–Nov)
export const OVERFLOW_SPEND_PER_FP = 150; // 1 FP per ₹150 spent after monthly FP cap

export function getMonthlyFpCapForMonth(ym?: string): number {
  if (!ym) return MONTHLY_FP_CAP;
  const parts = ym.split('-').map(Number);
  const year = parts[0];
  const month = parts[1];
  // First 6 months starting from June 2026 (Jun–Nov 2026) -> 250 FP cap; afterward 150 FP
  if (year === 2026 && month >= 6 && month <= 11) {
    return PROMO_MONTHLY_FP_CAP;
  }
  return MONTHLY_FP_CAP;
}
export const STATEMENT_DAY = 22; // Statement generates on 22nd of each month
export const DUE_DAY = 11; // Bill payment due on 11th of next month
export const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
export const DEFAULT_JUPITER_EST_KMPL = 45.0;

export const TANK_CAPACITIES = {
  Apache: 12.0, // Apache RTR 160 4V (12 L total)
  Jupiter: 5.1, // TVS Jupiter (5.1 L total)
};

export const REFILL_RESERVE_LITERS = {
  ApacheMinLeft: 3.0, // Refills when 3–4 L left -> up to 9.0 L usable
  ApacheMaxLeft: 4.0, // Refills when 3–4 L left -> min 8.0 L usable
  JupiterLeft: 1.0, // Refills when ~1 L left -> 4.1 L usable
};

const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export function formatIST(dateInput: Date | string | number = new Date()): string {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  return (
    date.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }) + ' IST'
  );
}

export function getTodayISTISO(): string {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const d = parts.find((p) => p.type === 'day')?.value;
  return `${y}-${m}-${d}`;
}

export function getCurrentISTTime24(dateInput: Date | string | number = new Date()): string {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const hh = parts.find((p) => p.type === 'hour')?.value || '00';
  const mm = parts.find((p) => p.type === 'minute')?.value || '00';
  const ss = parts.find((p) => p.type === 'second')?.value || '00';
  return `${hh}:${mm}:${ss}`;
}

function getLogTimeSortKey(log: Partial<VehicleLogRow>): string {
  if (log.fill_time) return String(log.fill_time).padStart(8, '0');
  if (log.created_at) return getCurrentISTTime24(log.created_at);
  return '';
}

export function normalizeDate(rawDate: unknown): string {
  if (!rawDate) return getTodayISTISO();

  if (typeof rawDate === 'number') {
    const utcDays = Math.floor(rawDate - 25569);
    const d = new Date(utcDays * 86400 * 1000);
    return d.toISOString().split('T')[0];
  }

  const str = String(rawDate).trim();
  const dmyMatch = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmyMatch) {
    const [, day, month, year] = dmyMatch;
    return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  }

  return str;
}

export function formatDisplayDate(yyyyMmDd: string): string {
  if (!yyyyMmDd) return '';
  const parts = String(yyyyMmDd).split('-');
  if (parts.length === 3 && parts[0].length === 4) {
    return `${parts[2]}-${parts[1]}-${parts[0]}`;
  }
  return yyyyMmDd;
}

export function normalizeVehicleName(rawVehicle?: string | null): string {
  if (!rawVehicle) return "Aditya's Bike (Apache RTR 160 4V)";
  return String(rawVehicle).replace(/scooty/gi, 'Jupiter');
}

export function isJupiterVehicle(vehicleName = ''): boolean {
  const v = vehicleName.toLowerCase();
  return v.includes('jupiter') || v.includes('scooty') || v.includes('abhijit');
}

export function buildLogFingerprint(row: Record<string, any>): string {
  const date = normalizeDate(row.log_date || row.date);
  const veh = normalizeVehicleName(row.vehicle).toLowerCase().trim();
  const lit = Number(row.litres ?? row.liters ?? 0).toFixed(2);
  const cost = Number(row.total_cost ?? row.totalCost ?? 0).toFixed(2);
  return `${date}|${veh}|${lit}|${cost}`;
}

export function calculateSmartFuelPoints(
  amount: number,
  existingMonthFP = 0,
  targetMonthISO?: string
): number {
  const cost = Number(amount) || 0;
  if (cost <= 0) return 0;

  const cap = getMonthlyFpCapForMonth(targetMonthISO);
  const alreadyEarned = Math.round(Math.max(0, Number(existingMonthFP) || 0));
  const remainingCapFP = Math.max(0, cap - alreadyEarned);

  if (remainingCapFP <= 0) {
    return Math.floor(cost / OVERFLOW_SPEND_PER_FP);
  }

  const maxSpendAt5Pct = remainingCapFP / 0.05;
  if (cost <= maxSpendAt5Pct) {
    return Math.round(cost * 0.05);
  }

  const excessSpend = cost - maxSpendAt5Pct;
  const overflowWholeFP = Math.floor(excessSpend / OVERFLOW_SPEND_PER_FP);
  return Math.round(remainingCapFP + overflowWholeFP);
}

export function getPreviousJupiterOdometer(
  logsChronological: ProcessedFuelLog[],
  targetIsoDate: string,
  excludeLogId: string | null = null,
  targetFillTime = ''
): number {
  let prevOdo = 0;
  for (const log of logsChronological) {
    if (excludeLogId && log.id === excludeLogId) continue;
    if (!isJupiterVehicle(log.vehicle)) continue;
    if (targetIsoDate && log.isoDate > targetIsoDate) break;
    if (
      targetIsoDate &&
      log.isoDate === targetIsoDate &&
      targetFillTime &&
      getLogTimeSortKey(log) > targetFillTime
    ) {
      break;
    }
    const odoAfter = Number(log.odo_after) || 0;
    if (odoAfter > 0) {
      prevOdo = odoAfter;
    }
  }
  return prevOdo;
}

export function getJupiterEstimatedKmpl(
  logsChronological: ProcessedFuelLog[]
): number {
  let dist = 0;
  let lit = 0;
  logsChronological.forEach((l) => {
    if (
      isJupiterVehicle(l.vehicle) &&
      !l.isBaselineOdo &&
      Number(l.distance_km) > 0 &&
      Number(l.litres) > 0
    ) {
      dist += Number(l.distance_km);
      lit += Number(l.litres);
    }
  });
  return lit > 0 ? +(dist / lit).toFixed(2) : DEFAULT_JUPITER_EST_KMPL;
}

export function processFuelLogs(rawFuelLogs: VehicleLogRow[]) {
  const chronological = [...rawFuelLogs].sort((a, b) => {
    const dateA = normalizeDate(a.log_date);
    const dateB = normalizeDate(b.log_date);
    if (dateA !== dateB) return dateA.localeCompare(dateB);
    const timeA = getLogTimeSortKey(a);
    const timeB = getLogTimeSortKey(b);
    if (timeA !== timeB) return timeA.localeCompare(timeB);
    return (Number(a.excel_id) || 0) - (Number(b.excel_id) || 0);
  });

  let priorJupDist = 0;
  let priorJupLit = 0;
  chronological.forEach((raw) => {
    if (
      isJupiterVehicle(raw.vehicle) &&
      !(Number(raw.odo_after) > 0) &&
      Number(raw.distance_km) > 0 &&
      Number(raw.litres) > 0
    ) {
      priorJupDist += Number(raw.distance_km);
      priorJupLit += Number(raw.litres);
    }
  });
  const jupiterBaselineEstKmpl =
    priorJupLit > 0
      ? +(priorJupDist / priorJupLit).toFixed(2)
      : DEFAULT_JUPITER_EST_KMPL;

  let totalDistance = 0;
  let totalLiters = 0;
  let validKmplDistance = 0;
  let validKmplLiters = 0;
  let totalGrossSpend = 0;
  let totalFpEarned = 0;
  let totalFpValue = 0;
  let lastJupiterOdo = 0;

  const enrichedChronological: ProcessedFuelLog[] = chronological.map((log) => {
    const isoDate = normalizeDate(log.log_date);
    const displayDate = formatDisplayDate(isoDate);

    const vehicle = normalizeVehicleName(log.vehicle);
    const isJup = isJupiterVehicle(vehicle);
    const rider = log.rider || (isJup ? 'Abhijit Das' : 'Aditya Das');

    let odo_before = Number(log.odo_before) || 0;
    let odo_after = Number(log.odo_after) || 0;
    let distance_km = Number(log.distance_km) || 0;
    let isBaselineOdo = false;
    let entry_mode =
      log.entry_mode ||
      (isJup
        ? 'Odometer Reading (Auto from Last Odo)'
        : 'Trip B Reset (Direct KMs Driven)');

    const litres = +(Number(log.litres) || 0).toFixed(2);
    const total_cost = +(Number(log.total_cost) || 0).toFixed(2);
    const price_per_litre =
      Number(log.price_per_litre) > 0
        ? +Number(log.price_per_litre).toFixed(2)
        : litres > 0
        ? +(total_cost / litres).toFixed(2)
        : 0;

    if (isJup && odo_after > 0) {
      if (lastJupiterOdo > 0 && odo_after > lastJupiterOdo) {
        entry_mode = 'Odometer Reading (Auto from Last Odo)';
        odo_before = lastJupiterOdo;
        distance_km = +(odo_after - lastJupiterOdo).toFixed(1);
        isBaselineOdo = false;
      } else {
        entry_mode = 'Odometer Baseline (First Reading)';
        odo_before = 0;
        distance_km = 0;
        isBaselineOdo = true;
      }
      lastJupiterOdo = odo_after;
    } else if (!isJup) {
      entry_mode = 'Trip B Reset (Direct KMs Driven)';
      odo_before = 0;
      odo_after = 0;
    }

    const mileage_kmpl = isBaselineOdo
      ? jupiterBaselineEstKmpl
      : distance_km > 0 && litres > 0
      ? +(distance_km / litres).toFixed(2)
      : distance_km === 0
      ? 0
      : Number(log.mileage_kmpl) > 0
      ? +Number(log.mileage_kmpl).toFixed(2)
      : 0;

    const fuel_cost_per_km = isBaselineOdo
      ? mileage_kmpl > 0 && price_per_litre > 0
        ? +(price_per_litre / mileage_kmpl).toFixed(2)
        : 0
      : distance_km > 0 && total_cost > 0
      ? +(total_cost / distance_km).toFixed(2)
      : distance_km === 0
      ? 0
      : Number(log.fuel_cost_per_km) > 0
      ? +Number(log.fuel_cost_per_km).toFixed(2)
      : 0;

    const station = log.station || 'Dwaraka Service Station (IndianOil)';
    const payment_method =
      log.payment_method || 'HDFC IndianOil Credit Card (5% Fuel Points)';

    const rawFP = Number(log.fuel_points) || 0;
    const roundedFP = Math.round(rawFP);
    const fpValue = +(roundedFP * FP_RATE).toFixed(2);

    totalDistance += distance_km;
    totalLiters += litres;
    if (!isBaselineOdo && distance_km > 0 && litres > 0) {
      validKmplDistance += distance_km;
      validKmplLiters += litres;
    }
    totalGrossSpend += total_cost;
    totalFpEarned += roundedFP;
    totalFpValue += fpValue;

    return {
      ...log,
      isoDate,
      displayDate,
      vehicle,
      rider,
      entry_mode,
      odo_before,
      odo_after,
      isBaselineOdo,
      distance_km: +distance_km.toFixed(1),
      litres,
      total_cost,
      price_per_litre,
      mileage_kmpl,
      fuel_cost_per_km,
      station,
      payment_method,
      fuel_points: +rawFP.toFixed(2),
      roundedFP,
      fpValue,
    };
  });

  const avgKmpl =
    validKmplLiters > 0 ? +(validKmplDistance / validKmplLiters).toFixed(2) : 0;

  return {
    logsNewestFirst: [...enrichedChronological].reverse(),
    logsChronological: enrichedChronological,
    summary: {
      avgKmpl,
      totalGrossSpend: +totalGrossSpend.toFixed(2),
      totalNetSpend: +(totalGrossSpend - totalFpValue).toFixed(2),
      totalFpEarned,
      totalFpValue: +totalFpValue.toFixed(2),
      totalLiters: +totalLiters.toFixed(2),
      totalDistance: +totalDistance.toFixed(1),
    },
  };
}

export function computeHdfcFpStats(
  logsChronological: ProcessedFuelLog[],
  targetMonthISO?: string
) {
  const todayISO = getTodayISTISO();
  const activeMonth = targetMonthISO || todayISO.slice(0, 7);

  const [yStr, mStr] = activeMonth.split('-');
  const y = Number(yStr);
  const m = Number(mStr);

  const lastDayOfMonth = new Date(y, m, 0).getDate();
  const currMonthName = SHORT_MONTHS[m - 1] || mStr;

  const nextYear = m === 12 ? y + 1 : y;
  const nextMonthIdx = m === 12 ? 0 : m;
  const nextMonthName = SHORT_MONTHS[nextMonthIdx];

  const prevYear = m === 1 ? y - 1 : y;
  const prevMonthNum = m === 1 ? 12 : m - 1;
  const prevMonthISO = `${prevYear}-${String(prevMonthNum).padStart(2, '0')}`;
  const prevMonthName = SHORT_MONTHS[prevMonthNum - 1];

  const monthLogs = logsChronological.filter((l) =>
    l.isoDate?.startsWith(activeMonth)
  );
  const calendarMonthFP = monthLogs.reduce(
    (sum, l) => sum + Math.round(Number(l.fuel_points) || 0),
    0
  );

  const prevMonthLogs = logsChronological.filter((l) =>
    l.isoDate?.startsWith(prevMonthISO)
  );
  const creditingThisStatementFP = prevMonthLogs.reduce(
    (sum, l) => sum + Math.round(Number(l.fuel_points) || 0),
    0
  );

  const monthlyCap = getMonthlyFpCapForMonth(activeMonth);
  const remainingFP = Math.max(0, monthlyCap - calendarMonthFP);
  const overflowFP = Math.max(0, calendarMonthFP - monthlyCap);
  const remainingEligibleSpend = Math.round(remainingFP / 0.05);
  const pctUsed = Math.min(
    100,
    +((calendarMonthFP / monthlyCap) * 100).toFixed(1)
  );

  return {
    activeMonth,
    monthlyCap,
    periodLabel: `1–${lastDayOfMonth} ${currMonthName} ${y}`,
    creditStatementLabel: `22 ${nextMonthName} ${nextYear} Statement`,
    prevMonthLabel: prevMonthName,
    currMonthName,
    calendarMonthFP: +calendarMonthFP.toFixed(2),
    calendarMonthRoundedFP: Math.round(calendarMonthFP),
    calendarMonthRupeeValue: +(Math.round(calendarMonthFP) * FP_RATE).toFixed(2),
    creditingThisStatementFP: +creditingThisStatementFP.toFixed(2),
    remainingFP,
    overflowFP,
    remainingEligibleSpend,
    pctUsed,
    isCapped: calendarMonthFP >= monthlyCap,
  };
}

export function computeFpWalletStats(
  logsChronological: ProcessedFuelLog[],
  redemptions: FpRedemption[]
) {
  const totalEarnedFP = +logsChronological
    .reduce((sum, l) => sum + (Number(l.fuel_points) || 0), 0)
    .toFixed(2);

  const totalRedeemedFP = +redemptions
    .reduce((sum, r) => sum + (Number(r.fp) || 0), 0)
    .toFixed(2);

  const availableFP = Math.max(0, +(totalEarnedFP - totalRedeemedFP).toFixed(2));
  const availableRupees = +(Math.round(availableFP) * FP_RATE).toFixed(2);

  return {
    totalEarnedFP,
    totalRedeemedFP,
    availableFP,
    availableRoundedFP: Math.round(availableFP),
    availableRupees,
    redemptions,
  };
}

export function computeTankRangeStats(logsChronological: ProcessedFuelLog[]) {
  const getRollingKmpl = (isJup: boolean, fallbackKmpl: number) => {
    const vLogs = logsChronological.filter(
      (l) =>
        (isJup ? isJupiterVehicle(l.vehicle) : !isJupiterVehicle(l.vehicle)) &&
        !l.isBaselineOdo &&
        Number(l.distance_km) > 0 &&
        Number(l.litres) > 0
    );
    const recent = vLogs.slice(-5);
    const dist = recent.reduce((s, l) => s + (Number(l.distance_km) || 0), 0);
    const lit = recent.reduce((s, l) => s + (Number(l.litres) || 0), 0);
    const rollingKmpl = lit > 0 ? +(dist / lit).toFixed(2) : fallbackKmpl;
    const lastLog = vLogs.length > 0 ? vLogs[vLogs.length - 1] : null;
    return {
      rollingKmpl,
      lastTripKm: lastLog ? lastLog.distance_km : 0,
    };
  };

  const apacheStats = getRollingKmpl(false, 36.0);
  const apacheMinUsable = +(
    TANK_CAPACITIES.Apache - REFILL_RESERVE_LITERS.ApacheMaxLeft
  ).toFixed(1);
  const apacheMaxUsable = +(
    TANK_CAPACITIES.Apache - REFILL_RESERVE_LITERS.ApacheMinLeft
  ).toFixed(1);

  const jupiterStats = getRollingKmpl(true, DEFAULT_JUPITER_EST_KMPL);
  const jupiterUsable = +(
    TANK_CAPACITIES.Jupiter - REFILL_RESERVE_LITERS.JupiterLeft
  ).toFixed(1);

  return {
    apache: {
      rollingKmpl: apacheStats.rollingKmpl,
      lastTripKm: apacheStats.lastTripKm,
      minUsableLiters: apacheMinUsable,
      maxUsableLiters: apacheMaxUsable,
      minSafeRangeKm: Math.round(apacheMinUsable * apacheStats.rollingKmpl),
      maxSafeRangeKm: Math.round(apacheMaxUsable * apacheStats.rollingKmpl),
      reserveNote: 'Refill @ 3–4 L left',
    },
    jupiter: {
      rollingKmpl: jupiterStats.rollingKmpl,
      lastTripKm: jupiterStats.lastTripKm,
      usableLiters: jupiterUsable,
      safeRangeKm: Math.round(jupiterUsable * jupiterStats.rollingKmpl),
      reserveNote: 'Refill @ ~1 L left',
    },
  };
}

export function computeAbhijitSettlementStats(
  logsChronological: ProcessedFuelLog[],
  partialPayments: PartialPayment[],
  settlementHistory: SettlementCycle[]
) {
  const unsettledLogs = logsChronological.filter(
    (l) => isJupiterVehicle(l.vehicle) && !l.settled_cycle_id
  );

  const grossTotal = +unsettledLogs
    .reduce((s, l) => s + (Number(l.total_cost) || 0), 0)
    .toFixed(2);
  const totalFP = +unsettledLogs
    .reduce((s, l) => s + (Number(l.fuel_points) || 0), 0)
    .toFixed(2);
  const fpDiscount = +(Math.round(totalFP) * FP_RATE).toFixed(2);
  const netTotal = Math.max(0, +(grossTotal - fpDiscount).toFixed(2));

  const totalPartialPaid = +partialPayments
    .reduce((s, p) => s + (Number(p.amount) || 0), 0)
    .toFixed(2);

  const remainingNetDue = Math.max(0, +(netTotal - totalPartialPaid).toFixed(2));
  const remainingGrossDue = Math.max(0, +(grossTotal - totalPartialPaid).toFixed(2));

  const dateRangeLabel =
    unsettledLogs.length > 0
      ? unsettledLogs.length === 1
        ? unsettledLogs[0].displayDate
        : `${unsettledLogs[0].displayDate} to ${
            unsettledLogs[unsettledLogs.length - 1].displayDate
          }`
      : 'All settled';

  const latestCycle = settlementHistory[0] ?? null;

  return {
    unsettledLogs,
    partialPayments,
    settlementHistory,
    count: unsettledLogs.length,
    grossTotal,
    totalFP,
    roundedFP: Math.round(totalFP),
    fpDiscount,
    netTotal,
    totalPartialPaid,
    remainingNetDue,
    remainingGrossDue,
    dateRangeLabel,
    lastSettledAt: latestCycle?.settled_date ?? null,
    lastSettledAmount: latestCycle?.amount ?? 0,
  };
}

export function computeStationStats(logsChronological: ProcessedFuelLog[]) {
  const map = new Map<
    string,
    {
      station: string;
      fills: number;
      totalDist: number;
      totalLit: number;
      validKmplDist: number;
      validKmplLit: number;
      totalCost: number;
    }
  >();

  logsChronological.forEach((l) => {
    const name = (l.station || 'Unknown Station').trim();
    if (!map.has(name)) {
      map.set(name, {
        station: name,
        fills: 0,
        totalDist: 0,
        totalLit: 0,
        validKmplDist: 0,
        validKmplLit: 0,
        totalCost: 0,
      });
    }
    const item = map.get(name)!;
    const dist = Number(l.distance_km) || 0;
    const lit = Number(l.litres) || 0;
    item.fills += 1;
    item.totalDist += dist;
    item.totalLit += lit;
    if (!l.isBaselineOdo && dist > 0 && lit > 0) {
      item.validKmplDist += dist;
      item.validKmplLit += lit;
    }
    item.totalCost += Number(l.total_cost) || 0;
  });

  return Array.from(map.values())
    .map((s) => ({
      ...s,
      avgKmpl:
        s.validKmplLit > 0 ? +(s.validKmplDist / s.validKmplLit).toFixed(2) : 0,
      avgPricePerLitre:
        s.totalLit > 0 ? +(s.totalCost / s.totalLit).toFixed(2) : 0,
      totalCost: Math.round(s.totalCost),
      totalLit: +s.totalLit.toFixed(1),
    }))
    .sort((a, b) => b.fills - a.fills);
}

export function computeMonthlyGharKhataRollup(
  logsChronological: ProcessedFuelLog[],
  rollupMode: RollupMode = 'billing'
) {
  const map = new Map<
    string,
    {
      ym: string;
      label: string;
      subNote: string;
      dueDateLabel: string;
      totalSpend: number;
      apacheSpend: number;
      jupiterSpend: number;
      totalFP: number;
      fpValue: number;
      fills: number;
    }
  >();

  logsChronological.forEach((l) => {
    const rawIso = l.isoDate || '';
    const [yStr, mStr, dStr] = rawIso.split('-');
    const y = parseInt(yStr, 10);
    const m = parseInt(mStr, 10);
    const d = parseInt(dStr, 10);
    if (!y || !m || !d) return;

    let stmtYear = y;
    let stmtMonth = m;

    if (rollupMode === 'billing' && d > STATEMENT_DAY) {
      if (m === 12) {
        stmtYear = y + 1;
        stmtMonth = 1;
      } else {
        stmtMonth = m + 1;
      }
    }

    const ym = `${stmtYear}-${String(stmtMonth).padStart(2, '0')}`;

    if (!map.has(ym)) {
      const mIdx = stmtMonth - 1;
      const mName = SHORT_MONTHS[mIdx] || String(stmtMonth);

      const prevM = mIdx === 0 ? SHORT_MONTHS[11] : SHORT_MONTHS[mIdx - 1];

      const dueY = mIdx === 11 ? stmtYear + 1 : stmtYear;
      const dueM = mIdx === 11 ? SHORT_MONTHS[0] : SHORT_MONTHS[mIdx + 1];

      const label =
        rollupMode === 'billing'
          ? `${mName} ${stmtYear} Bill`
          : `${mName} ${stmtYear}`;

      const subNote =
        rollupMode === 'billing'
          ? `23 ${prevM}–22 ${mName} • Due ${DUE_DAY} ${dueM} ${dueY}`
          : `1st–End ${mName} • FP in 22 ${dueM} stmt`;

      map.set(ym, {
        ym,
        label,
        subNote,
        dueDateLabel: `${DUE_DAY} ${dueM} ${dueY}`,
        totalSpend: 0,
        apacheSpend: 0,
        jupiterSpend: 0,
        totalFP: 0,
        fpValue: 0,
        fills: 0,
      });
    }

    const entry = map.get(ym)!;
    const cost = Number(l.total_cost) || 0;
    const fp = Number(l.fuel_points) || 0;
    entry.totalSpend += cost;
    if (isJupiterVehicle(l.vehicle)) {
      entry.jupiterSpend += cost;
    } else {
      entry.apacheSpend += cost;
    }
    entry.totalFP += fp;
    entry.fills += 1;
  });

  return Array.from(map.values())
    .map((m) => ({
      ...m,
      totalSpend: +m.totalSpend.toFixed(2),
      apacheSpend: +m.apacheSpend.toFixed(2),
      jupiterSpend: +m.jupiterSpend.toFixed(2),
      totalFP: +m.totalFP.toFixed(2),
      fpValue: +(Math.round(m.totalFP) * FP_RATE).toFixed(2),
    }))
    .sort((a, b) => b.ym.localeCompare(a.ym));
}

export function formatLogsForExcelExport(logsChronological: ProcessedFuelLog[]) {
  return logsChronological.map((l, idx) => ({
    id: l.excel_id || idx + 1,
    log_date: l.displayDate,
    vehicle: l.vehicle,
    rider: l.rider,
    entry_mode: l.entry_mode,
    odo_before: l.odo_before || 0,
    odo_after: l.odo_after || 0,
    distance_km: l.distance_km,
    litres: l.litres,
    total_cost: l.total_cost,
    price_per_litre: l.price_per_litre,
    mileage_kmpl: l.mileage_kmpl,
    fuel_cost_per_km: l.fuel_cost_per_km,
    station: l.station,
    payment_method: l.payment_method,
    fuel_points: l.fuel_points,
  }));
}