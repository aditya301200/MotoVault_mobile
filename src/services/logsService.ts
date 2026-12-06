// src/services/logsService.ts
import { supabase } from '../config/supabase';
import { ALLOW_WRITES } from '../config/env';
import { VehicleLogRow } from '../types/motovault';
import { THREE_DAYS_MS } from '../utils/calculations';

function assertCanWrite(actionLabel: string): void {
  if (!ALLOW_WRITES) {
    throw new Error(
      `Read-only Test build: "${actionLabel}" is disabled so Test never modifies Production data.`
    );
  }
}

export async function fetchAllLogs(): Promise<VehicleLogRow[]> {
  const { data, error } = await supabase
    .from('vehicle_logs')
    .select('*')
    .order('log_date', { ascending: true })
    .order('created_at', { ascending: true });

  if (error) throw error;
  return (data ?? []) as VehicleLogRow[];
}

export async function purgeExpiredRecycleBinLogs(
  logs: VehicleLogRow[]
): Promise<void> {
  if (!ALLOW_WRITES) return;
  const now = Date.now();
  const expiredIds = logs
    .filter((l) => l.is_deleted && l.deleted_at && now - l.deleted_at > THREE_DAYS_MS)
    .map((l) => l.id);

  if (expiredIds.length === 0) return;
  const { error } = await supabase
    .from('vehicle_logs')
    .delete()
    .in('id', expiredIds);

  if (error) throw error;
}

export async function createLog(
  payload: Partial<VehicleLogRow>,
  userEmail?: string | null
): Promise<VehicleLogRow> {
  assertCanWrite('Add log');
  const { data, error } = await supabase
    .from('vehicle_logs')
    .insert({
      ...payload,
      is_deleted: false,
      deleted_at: null,
      created_by_email: userEmail ?? null,
      updated_at: new Date().toISOString(),
    })
    .select('*')
    .single();

  if (error) throw error;
  return data as VehicleLogRow;
}

export async function updateLog(
  id: string,
  payload: Partial<VehicleLogRow>
): Promise<VehicleLogRow> {
  assertCanWrite('Update log');
  const { data, error } = await supabase
    .from('vehicle_logs')
    .update({
      ...payload,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select('*')
    .single();

  if (error) throw error;
  return data as VehicleLogRow;
}

export async function softDeleteLog(id: string): Promise<void> {
  assertCanWrite('Move to Recycle Bin');
  const { error } = await supabase
    .from('vehicle_logs')
    .update({
      is_deleted: true,
      deleted_at: Date.now(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', id);

  if (error) throw error;
}

export async function bulkSoftDeleteLogs(ids: string[]): Promise<void> {
  assertCanWrite('Bulk move to Recycle Bin');
  if (!ids.length) return;
  const { error } = await supabase
    .from('vehicle_logs')
    .update({
      is_deleted: true,
      deleted_at: Date.now(),
      updated_at: new Date().toISOString(),
    })
    .in('id', ids);

  if (error) throw error;
}

export async function restoreLog(id: string): Promise<void> {
  assertCanWrite('Restore log');
  const { error } = await supabase
    .from('vehicle_logs')
    .update({
      is_deleted: false,
      deleted_at: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id);

  if (error) throw error;
}

export async function restoreAllLogs(ids: string[]): Promise<void> {
  assertCanWrite('Restore all logs');
  if (!ids.length) return;
  const { error } = await supabase
    .from('vehicle_logs')
    .update({
      is_deleted: false,
      deleted_at: null,
      updated_at: new Date().toISOString(),
    })
    .in('id', ids);

  if (error) throw error;
}

export async function permanentDeleteLog(id: string): Promise<void> {
  assertCanWrite('Permanent delete');
  const { error } = await supabase.from('vehicle_logs').delete().eq('id', id);
  if (error) throw error;
}

export async function permanentDeleteAllLogs(ids: string[]): Promise<void> {
  assertCanWrite('Empty Recycle Bin');
  if (!ids.length) return;
  const { error } = await supabase.from('vehicle_logs').delete().in('id', ids);
  if (error) throw error;
}

export async function bulkInsertImportedLogs(
  rows: Array<Partial<VehicleLogRow>>
): Promise<void> {
  assertCanWrite('Import Excel logs');
  if (!rows.length) return;
  const { error } = await supabase.from('vehicle_logs').insert(rows);
  if (error) throw error;
}