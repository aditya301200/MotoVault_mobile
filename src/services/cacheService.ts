
import AsyncStorage from '@react-native-async-storage/async-storage';
import { APP_ENV } from '../config/env';
import {
  VehicleLogRow,
  VehicleDocs,
  FpRedemption,
  PartialPayment,
  SettlementCycle,
} from '../types/motovault';

const PREFIX = `@motovault_${APP_ENV}_`;

const KEYS = {
  SNAPSHOT: `${PREFIX}snapshot_v1`,
  BIOMETRIC_ENABLED: `${PREFIX}biometric_enabled`,
};

export interface MotoVaultSnapshot {
  logs: VehicleLogRow[];
  docs: VehicleDocs | null;
  redemptions: FpRedemption[];
  partialPayments: PartialPayment[];
  settlementHistory: SettlementCycle[];
  lastSyncedIST: string;
}

export async function saveSnapshotCache(snapshot: MotoVaultSnapshot): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.SNAPSHOT, JSON.stringify(snapshot));
  } catch {
    // Ignore storage write errors on low memory
  }
}

export async function loadSnapshotCache(): Promise<MotoVaultSnapshot | null> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.SNAPSHOT);
    if (!raw) return null;
    return JSON.parse(raw) as MotoVaultSnapshot;
  } catch {
    return null;
  }
}

export async function setBiometricEnabledPref(enabled: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.BIOMETRIC_ENABLED, enabled ? '1' : '0');
  } catch {
    // Ignore preference write errors
  }
}

export async function getBiometricEnabledPref(): Promise<boolean> {
  try {
    const val = await AsyncStorage.getItem(KEYS.BIOMETRIC_ENABLED);
    return val === '1';
  } catch {
    return false;
  }
}