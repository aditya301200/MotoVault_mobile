// src/services/excelService.ts
import * as XLSX from 'xlsx';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { StorageAccessFramework } from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { VehicleLogRow, ProcessedFuelLog } from '../types/motovault';
import { IS_PROD } from '../config/env';
import {
  normalizeDate,
  normalizeVehicleName,
  buildLogFingerprint,
  formatLogsForExcelExport,
  getTodayISTISO,
  formatIST,
} from '../utils/calculations';
import { bulkInsertImportedLogs } from './logsService';

export const LAST_BACKUP_STORAGE_KEY = '@motovault_last_backup_ist';

export async function pickAndParseSpreadsheet(): Promise<Record<string, any>[]> {
  const picked = await DocumentPicker.getDocumentAsync({
    type: [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
      'text/csv',
      '*/*',
    ],
    copyToCacheDirectory: true,
  });

  if (picked.canceled || !picked.assets?.length) {
    return [];
  }

  const asset = picked.assets[0];
    const base64 = await new File(asset.uri).base64();

  const workbook = XLSX.read(base64, { type: 'base64' });
  const firstSheet = workbook.SheetNames[0];
  if (!firstSheet) return [];

  return XLSX.utils.sheet_to_json<Record<string, any>>(
    workbook.Sheets[firstSheet]
  );
}

export async function importFuelRowsWithDedupe(
  rows: Record<string, any>[],
  existingFuelLogs: VehicleLogRow[],
  userEmail?: string | null
): Promise<{
  addedCount: number;
  skippedCount: number;
  insertedRows: VehicleLogRow[];
}> {
  if (!rows.length) {
    throw new Error('The selected Excel/CSV file is empty.');
  }

  const existingFingerprints = new Set(
    existingFuelLogs.map((item) => buildLogFingerprint(item))
  );

  const toInsert: Array<Partial<VehicleLogRow>> = [];
  let skippedCount = 0;

  for (const row of rows) {
    const fp = buildLogFingerprint(row);
    if (existingFingerprints.has(fp)) {
      skippedCount++;
      continue;
    }
    existingFingerprints.add(fp);

    toInsert.push({
      entry_type: 'fuel',
      fill_time: '',
      excel_id: Number(row.id) || null,
      log_date: normalizeDate(row.log_date || row.date),
      vehicle: normalizeVehicleName(row.vehicle),
      rider: row.rider || 'Aditya Das',
      entry_mode: row.entry_mode || 'Trip B Reset (Direct KMs Driven)',
      odo_before: Number(row.odo_before) || 0,
      odo_after: Number(row.odo_after) || 0,
      distance_km: Number(row.distance_km) || 0,
      litres: Number(row.litres ?? row.liters) || 0,
      total_cost: Number(row.total_cost ?? row.totalCost) || 0,
      price_per_litre: Number(row.price_per_litre ?? row.pricePerLiter) || 0,
      mileage_kmpl: Number(row.mileage_kmpl) || 0,
      fuel_cost_per_km: Number(row.fuel_cost_per_km) || 0,
      station: row.station || 'Dwaraka Service Station (IndianOil)',
      payment_method:
        row.payment_method || 'HDFC IndianOil Credit Card (5% Fuel Points)',
      fuel_points: Number(row.fuel_points ?? row.fuelPoints) || 0,
      is_deleted: false,
      deleted_at: null,
      created_by_email: userEmail ?? null,
    });
  }

  const nowIso = new Date().toISOString();
  const normalizedRows: VehicleLogRow[] = toInsert.map((item, idx) => ({
    ...(item as VehicleLogRow),
    id: `sandbox-imp-${Date.now()}-${idx}`,
    created_at: nowIso,
    updated_at: nowIso,
  }));

  if (normalizedRows.length > 0 && IS_PROD) {
    await bulkInsertImportedLogs(toInsert);
  }

  return {
    addedCount: normalizedRows.length,
    skippedCount,
    insertedRows: normalizedRows,
  };
}

async function openSaveDestination(params: {
  fileName: string;
  mimeType: string;
  content: string;
  encoding: 'base64' | 'utf8';
  cacheUri: string;
  dialogTitle: string;
  uti: string;
}): Promise<void> {
  if (Platform.OS === 'android') {
    const permissions =
      await StorageAccessFramework.requestDirectoryPermissionsAsync();
    if (permissions.granted && permissions.directoryUri) {
      const destUri = await StorageAccessFramework.createFileAsync(
        permissions.directoryUri,
        params.fileName,
        params.mimeType
      );
      await StorageAccessFramework.writeAsStringAsync(destUri, params.content, {
        encoding: params.encoding,
      });
      return;
    }
  }

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(params.cacheUri, {
      mimeType: params.mimeType,
      dialogTitle: params.dialogTitle,
      UTI: params.uti,
    });
  }
}

export async function exportLogsToExcelFile(
  logsChronological: ProcessedFuelLog[],
  filePrefix = 'MotoVault_Fuel_Log'
): Promise<string> {
  const exportRows = formatLogsForExcelExport(logsChronological);
  const worksheet = XLSX.utils.json_to_sheet(exportRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Fuel_Logs');

  const wbBase64 = XLSX.write(workbook, {
    type: 'base64',
    bookType: 'xlsx',
  });

  const fileName = `${filePrefix}_${getTodayISTISO()}.xlsx`;
  const outFile = new File(Paths.cache, fileName);
  outFile.write(wbBase64, { encoding: 'base64' });

  await openSaveDestination({
    fileName,
    mimeType:
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    content: wbBase64,
    encoding: 'base64',
    cacheUri: outFile.uri,
    dialogTitle: 'Save MotoVault Fuel Logs (.xlsx)',
    uti: 'org.openxmlformats.spreadsheetml.sheet',
  });

  const backupStamp = formatIST();
  await AsyncStorage.setItem(LAST_BACKUP_STORAGE_KEY, backupStamp);
  return fileName;
}

export async function exportFullJsonBackup(payload: {
  environment: 'production' | 'test';
  logs: VehicleLogRow[];
  vehicleDocs: any;
  redemptions: any[];
  partialPayments: any[];
  settlementHistory: any[];
}): Promise<string> {
  const backupObj = {
    app: 'MotoVault',
    exportedAtIST: formatIST(),
    environment: payload.environment,
    counts: {
      totalLogs: payload.logs.length,
      redemptions: payload.redemptions.length,
      partialPayments: payload.partialPayments.length,
      settlementCycles: payload.settlementHistory.length,
    },
    data: {
      vehicle_logs: payload.logs,
      vehicle_docs: payload.vehicleDocs,
      fp_redemptions: payload.redemptions,
      settlement_partial_payments: payload.partialPayments,
      settlement_cycles: payload.settlementHistory,
    },
  };

  const jsonText = JSON.stringify(backupObj, null, 2);
  const fileName = `MotoVault_Full_Backup_${getTodayISTISO()}.json`;
  const outFile = new File(Paths.cache, fileName);
  outFile.write(jsonText);

  await openSaveDestination({
    fileName,
    mimeType: 'application/json',
    content: jsonText,
    encoding: 'utf8',
    cacheUri: outFile.uri,
    dialogTitle: 'Save MotoVault Full Backup (.json)',
    uti: 'public.json',
  });

  const backupStamp = formatIST();
  await AsyncStorage.setItem(LAST_BACKUP_STORAGE_KEY, backupStamp);
  return fileName;
}