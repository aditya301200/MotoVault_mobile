// src/types/motovault.ts
export type EntryType = 'fuel' | 'maintenance';
export type VehicleFilter = 'All' | 'Apache' | 'Jupiter';
export type SettlementMode = 'net' | 'gross';
export type RollupMode = 'billing' | 'calendar';

export interface VehicleLogRow {
  id: string;
  entry_type: EntryType;
  excel_id?: number | null;
  log_date: string; // YYYY-MM-DD
  fill_time?: string | null; // HH:mm:ss IST
  vehicle: string;
  rider: string;
  entry_mode?: string | null;
  odo_before?: number | null;
  odo_after?: number | null;
  distance_km?: number | null;
  litres?: number | null;
  total_cost?: number | null;
  price_per_litre?: number | null;
  mileage_kmpl?: number | null;
  fuel_cost_per_km?: number | null;
  station?: string | null;
  payment_method?: string | null;
  fuel_points?: number | null;
  service_type?: string | null;
  notes?: string | null;
  settled_cycle_id?: string | null;
  is_deleted: boolean;
  deleted_at?: number | null;
  created_by_email?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface ProcessedFuelLog extends VehicleLogRow {
  isoDate: string;
  displayDate: string;
  odo_before: number;
  odo_after: number;
  isBaselineOdo: boolean;
  distance_km: number;
  litres: number;
  total_cost: number;
  price_per_litre: number;
  mileage_kmpl: number;
  fuel_cost_per_km: number;
  station: string;
  payment_method: string;
  fuel_points: number;
  roundedFP: number;
  fpValue: number;
}

export interface VehicleDocs {
  id?: string;
  apache_puc: string;
  apache_insurance: string;
  jupiter_puc: string;
  jupiter_insurance: string;
  updated_by?: string | null;
  updated_at?: string;
}

export interface FpRedemption {
  id: string;
  iso_date: string;
  fp: number;
  rupee_value: number;
  note: string;
  created_at?: string;
}

export interface PartialPayment {
  id: string;
  iso_date: string;
  amount: number;
  note: string;
  created_at?: string;
}

export interface SettlementCycle {
  id: string;
  settled_date: string;
  amount: number;
  mode: SettlementMode;
  log_ids: string[];
  log_count: number;
  date_range: string;
  bits_included: PartialPayment[];
  created_at?: string;
}