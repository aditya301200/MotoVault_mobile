// src/services/settingsService.ts
import { supabase } from '../config/supabase';
import { ALLOW_WRITES } from '../config/env';
import {
  VehicleDocs,
  FpRedemption,
  PartialPayment,
  SettlementCycle,
  SettlementMode,
} from '../types/motovault';
import { FP_RATE, getTodayISTISO, formatDisplayDate } from '../utils/calculations';

function assertCanWrite(actionLabel: string): void {
  if (!ALLOW_WRITES) {
    throw new Error(
      `Read-only Test build: "${actionLabel}" is disabled so Test never modifies Production data.`
    );
  }
}

export async function fetchSettingsSnapshot() {
  const [docsRes, redemptionsRes, partialsRes, cyclesRes] = await Promise.all([
    supabase.from('vehicle_docs').select('*').eq('id', 'default').maybeSingle(),
    supabase.from('fp_redemptions').select('*').order('created_at', { ascending: false }),
    supabase
      .from('settlement_partial_payments')
      .select('*')
      .order('created_at', { ascending: false }),
    supabase.from('settlement_cycles').select('*').order('created_at', { ascending: false }),
  ]);

  if (docsRes.error) throw docsRes.error;
  if (redemptionsRes.error) throw redemptionsRes.error;
  if (partialsRes.error) throw partialsRes.error;
  if (cyclesRes.error) throw cyclesRes.error;

  const docs: VehicleDocs = (docsRes.data as VehicleDocs) ?? {
    id: 'default',
    apache_puc: '',
    apache_insurance: '',
    jupiter_puc: '',
    jupiter_insurance: '',
  };

  const cycles: SettlementCycle[] = ((cyclesRes.data ?? []) as any[]).map((c) => ({
    ...c,
    bits_included: Array.isArray(c.bits_included) ? c.bits_included : [],
  }));

  return {
    docs,
    redemptions: (redemptionsRes.data ?? []) as FpRedemption[],
    partialPayments: (partialsRes.data ?? []) as PartialPayment[],
    settlementHistory: cycles,
  };
}

export async function saveVehicleDocs(
  updated: Partial<VehicleDocs>,
  userEmail?: string | null
): Promise<void> {
  assertCanWrite('Update PUC & Insurance dates');
  const { error } = await supabase.from('vehicle_docs').upsert({
    id: 'default',
    ...updated,
    updated_by: userEmail ?? null,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
}

// --- FP Wallet ---
export async function addFpRedemption(
  fpAmount: number,
  note: string,
  isoDate = getTodayISTISO()
): Promise<void> {
  assertCanWrite('Redeem Fuel Points');
  const rupeeValue = +(Math.round(fpAmount) * FP_RATE).toFixed(2);
  const { error } = await supabase.from('fp_redemptions').insert({
    iso_date: isoDate,
    fp: +fpAmount.toFixed(2),
    rupee_value: rupeeValue,
    note,
  });
  if (error) throw error;
}

export async function updateFpRedemption(
  id: string,
  fpAmount: number,
  note: string,
  isoDate: string
): Promise<void> {
  assertCanWrite('Edit FP redemption');
  const rupeeValue = +(Math.round(fpAmount) * FP_RATE).toFixed(2);
  const { error } = await supabase
    .from('fp_redemptions')
    .update({
      iso_date: isoDate,
      fp: +fpAmount.toFixed(2),
      rupee_value: rupeeValue,
      note,
    })
    .eq('id', id);
  if (error) throw error;
}

export async function deleteFpRedemption(id: string): Promise<void> {
  assertCanWrite('Delete FP redemption');
  const { error } = await supabase.from('fp_redemptions').delete().eq('id', id);
  if (error) throw error;
}

// --- Abhijit Jupiter Partial Payments & Settlements ---
export async function addPartialPayment(
  amount: number,
  note: string,
  isoDate = getTodayISTISO()
): Promise<void> {
  assertCanWrite('Add partial payment');
  const { error } = await supabase.from('settlement_partial_payments').insert({
    iso_date: isoDate,
    amount: +amount.toFixed(2),
    note,
  });
  if (error) throw error;
}

export async function updatePartialPayment(
  id: string,
  amount: number,
  note: string,
  isoDate: string
): Promise<void> {
  assertCanWrite('Update partial payment');
  const { error } = await supabase
    .from('settlement_partial_payments')
    .update({
      iso_date: isoDate,
      amount: +amount.toFixed(2),
      note,
    })
    .eq('id', id);
  if (error) throw error;
}

export async function deletePartialPayment(id: string): Promise<void> {
  assertCanWrite('Delete partial payment');
  const { error } = await supabase
    .from('settlement_partial_payments')
    .delete()
    .eq('id', id);
  if (error) throw error;
}

export async function settleAbhijitCycle(
  logIds: string[],
  amount: number,
  mode: SettlementMode,
  dateRangeLabel: string,
  activeBits: PartialPayment[]
): Promise<void> {
  assertCanWrite('Settle Jupiter cycle');
  if (!logIds.length) return;

  const { data: cycle, error: cycleErr } = await supabase
    .from('settlement_cycles')
    .insert({
      settled_date: formatDisplayDate(getTodayISTISO()),
      amount: +Number(amount).toFixed(2),
      mode,
      log_ids: logIds,
      log_count: logIds.length,
      date_range: dateRangeLabel,
      bits_included: activeBits,
    })
    .select('*')
    .single();

  if (cycleErr) throw cycleErr;

  const { error: logsErr } = await supabase
    .from('vehicle_logs')
    .update({ settled_cycle_id: cycle.id, updated_at: new Date().toISOString() })
    .in('id', logIds);

  if (logsErr) throw logsErr;

  if (activeBits.length > 0) {
    const bitIds = activeBits.map((b) => b.id);
    const { error: bitsErr } = await supabase
      .from('settlement_partial_payments')
      .delete()
      .in('id', bitIds);
    if (bitsErr) throw bitsErr;
  }
}

export async function revertSettlementCycle(cycle: SettlementCycle): Promise<void> {
  assertCanWrite('Revert settlement cycle');

  if (cycle.log_ids?.length) {
    const { error: logsErr } = await supabase
      .from('vehicle_logs')
      .update({ settled_cycle_id: null, updated_at: new Date().toISOString() })
      .in('id', cycle.log_ids);
    if (logsErr) throw logsErr;
  }

  if (Array.isArray(cycle.bits_included) && cycle.bits_included.length > 0) {
    const restored = cycle.bits_included.map((b) => ({
      iso_date: b.iso_date,
      amount: b.amount,
      note: b.note,
    }));
    const { error: bitsErr } = await supabase
      .from('settlement_partial_payments')
      .insert(restored);
    if (bitsErr) throw bitsErr;
  }

  const { error: delErr } = await supabase
    .from('settlement_cycles')
    .delete()
    .eq('id', cycle.id);
  if (delErr) throw delErr;
}