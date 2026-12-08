// src/components/modals/LogModal.tsx
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
} from 'react-native';
import {
  Fuel,
  Wrench,
  RotateCcw,
  ChevronDown,
  Gauge,
  X,
} from 'lucide-react-native';
import {
  EntryType,
  ProcessedFuelLog,
  VehicleLogRow,
} from '../../types/motovault';
import {
  calculateSmartFuelPoints,
  computeHdfcFpStats,
  getCurrentISTTime24,
  getPreviousJupiterOdometer,
  getTodayISTISO,
  isJupiterVehicle,
  normalizeDate,
} from '../../utils/calculations';
import MobileSingleDatePicker from '../MobileSingleDatePicker';

interface LogModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (payload: Partial<VehicleLogRow>) => Promise<void> | void;
  editingItem?: VehicleLogRow | ProcessedFuelLog | null;
  defaultType: EntryType;
  logsChronological: ProcessedFuelLog[];
}

const VEHICLE_OPTIONS = [
  "Aditya's Bike (Apache RTR 160 4V)",
  "Abhijit's Jupiter",
];

const STATION_OPTIONS = [
  'Dwaraka Service Station (IndianOil)',
  'Mira Service Station (IndianOil)',
  'Other IndianOil Outlet',
  'Murliwala Filling Station',
];

const PAYMENT_OPTIONS = [
  'HDFC IndianOil Credit Card (5% Fuel Points)',
  'UPI / Cash',
];

const SERVICE_TYPE_OPTIONS = [
  'Normal Service',
  'Engine Oil & Filter Change',
  'Tyre Puncture Fix',
  'Chain Clean, Lube & Adjust',
  'Brake Pad / Shoe Replacement',
  'Air Filter / Spark Plug Change',
  'Battery Replacement',
  'Clutch / Accelerator Cable',
  'General Repair / Other',
];

export default function LogModal({
  visible,
  onClose,
  onSave,
  editingItem,
  defaultType,
  logsChronological,
}: LogModalProps) {
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const [entryType, setEntryType] = useState<EntryType>(defaultType);
  const [logDate, setLogDate] = useState<string>(() => getTodayISTISO());
  const [vehicle, setVehicle] = useState<string>(VEHICLE_OPTIONS[0]);
  const [rider, setRider] = useState<string>('Aditya Das');

  // Trip B / Distance
  const [distanceInput, setDistanceInput] = useState<string>('');
  const [odoAfterInput, setOdoAfterInput] = useState<string>('');

  // Cost / Price / Litres
  const [totalCostInput, setTotalCostInput] = useState<string>('');
  const [pricePerLitreInput, setPricePerLitreInput] = useState<string>('0');
  const [litresInput, setLitresInput] = useState<string>('');
  const [lastEditedField, setLastEditedField] = useState<'cost' | 'price' | 'litres'>('cost');

  const [station, setStation] = useState<string>(STATION_OPTIONS[0]);
  const [stationDropdownOpen, setStationDropdownOpen] = useState<boolean>(false);
  const [paymentMethod, setPaymentMethod] = useState<string>(PAYMENT_OPTIONS[0]);
  const [serviceType, setServiceType] = useState<string>(SERVICE_TYPE_OPTIONS[0]);
  const [serviceDropdownOpen, setServiceDropdownOpen] = useState<boolean>(false);
  const [notes, setNotes] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', (e) => {
      setKeyboardHeight(e.endCoordinates?.height || 260);
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const getLatestPriceForVehicle = (vehName: string): string => {
    const isJup = isJupiterVehicle(vehName);
    for (let i = logsChronological.length - 1; i >= 0; i--) {
      const l = logsChronological[i];
      if (isJupiterVehicle(l.vehicle) === isJup) {
        const rate = Number(l.price_per_litre);
        if (rate > 0) return String(rate);
      }
    }
    return '0';
  };

  useEffect(() => {
    if (!visible) return;

    if (editingItem) {
      setEntryType(editingItem.entry_type || 'fuel');
      setLogDate(normalizeDate(editingItem.log_date));
      const veh = editingItem.vehicle || VEHICLE_OPTIONS[0];
      setVehicle(veh);
      setRider(editingItem.rider || (isJupiterVehicle(veh) ? 'Abhijit Das' : 'Aditya Das'));
      setDistanceInput(editingItem.distance_km ? String(editingItem.distance_km) : '');
      setOdoAfterInput(editingItem.odo_after ? String(editingItem.odo_after) : '');
      setTotalCostInput(editingItem.total_cost ? String(editingItem.total_cost) : '');
      setPricePerLitreInput(
        Number(editingItem.price_per_litre) > 0
          ? String(editingItem.price_per_litre)
          : '0'
      );
      setLitresInput(editingItem.litres ? String(editingItem.litres) : '');
      setStation(editingItem.station || STATION_OPTIONS[0]);
      setPaymentMethod(editingItem.payment_method || PAYMENT_OPTIONS[0]);
      setServiceType(editingItem.service_type || SERVICE_TYPE_OPTIONS[0]);
      setNotes(editingItem.notes || '');
    } else {
      const initialVeh = VEHICLE_OPTIONS[0];
      setEntryType(defaultType);
      setLogDate(getTodayISTISO());
      setVehicle(initialVeh);
      setRider('Aditya Das');
      setDistanceInput('');
      setOdoAfterInput('');
      setTotalCostInput('');
      setPricePerLitreInput(getLatestPriceForVehicle(initialVeh));
      setLitresInput('');
      setStation(STATION_OPTIONS[0]);
      setPaymentMethod(PAYMENT_OPTIONS[0]);
      setServiceType(SERVICE_TYPE_OPTIONS[0]);
      setNotes('');
    }
  }, [visible, editingItem, defaultType, logsChronological]);

  const handleSelectVehicle = (nextVeh: string) => {
    setVehicle(nextVeh);
    setRider(isJupiterVehicle(nextVeh) ? 'Abhijit Das' : 'Aditya Das');
    if (!editingItem) {
      setPricePerLitreInput(getLatestPriceForVehicle(nextVeh));
    }
  };

  const isJup = isJupiterVehicle(vehicle);
  const lastJupiterOdo = useMemo(() => {
    if (!isJup) return 0;
    return getPreviousJupiterOdometer(
      logsChronological,
      logDate,
      editingItem?.id || null,
      editingItem?.fill_time || ''
    );
  }, [isJup, logsChronological, logDate, editingItem]);

  // Auto-calculate third value when two of Total Cost, Price/L, Litres are provided
  const computedMetrics = useMemo(() => {
      const rawCost = parseFloat(totalCostInput);
      const rawPrice = parseFloat(pricePerLitreInput);
      const rawLitres = parseFloat(litresInput);

      let cost = !isNaN(rawCost) && rawCost > 0 ? rawCost : 0;
      let price = !isNaN(rawPrice) && rawPrice > 0 ? rawPrice : 0;
      let lit = !isNaN(rawLitres) && rawLitres > 0 ? rawLitres : 0;

      if (lastEditedField === 'litres' && lit > 0 && price > 0 && !cost) {
        cost = +(lit * price).toFixed(2);
      } else if (lastEditedField === 'cost' && cost > 0 && price > 0 && !lit) {
        lit = +(cost / price).toFixed(2);
      } else if (lastEditedField === 'price' && cost > 0 && lit > 0) {
        price = +(cost / lit).toFixed(2);
      } else if (cost > 0 && lit > 0 && !price) {
        price = +(cost / lit).toFixed(2);
      }

      const parsedOdoAfter = parseFloat(odoAfterInput) || 0;
      const dist = isJup
        ? parsedOdoAfter > 0 && lastJupiterOdo > 0 && parsedOdoAfter > lastJupiterOdo
          ? +(parsedOdoAfter - lastJupiterOdo).toFixed(1)
          : 0
        : parseFloat(distanceInput) || 0;

      const mileage = dist > 0 && lit > 0 ? +(dist / lit).toFixed(2) : 0;
      const costPerKm = dist > 0 && cost > 0 ? +(cost / dist).toFixed(2) : 0;

      const ym = (logDate || getTodayISTISO()).slice(0, 7);
      const monthStats = computeHdfcFpStats(logsChronological, ym);
      const isHdfcCard = paymentMethod.toLowerCase().includes('hdfc');
      const earnedFP = isHdfcCard
        ? calculateSmartFuelPoints(cost, monthStats.calendarMonthFP, ym)
        : 0;
      const fpRupees = +(earnedFP * 0.9).toFixed(2);

      return {
        cost,
        price,
        lit,
        dist,
        mileage,
        costPerKm,
        earnedFP,
        fpRupees,
      };
    }, [
      totalCostInput,
      pricePerLitreInput,
      litresInput,
      lastEditedField,
      distanceInput,
      logDate,
      logsChronological,
      paymentMethod,
    ]);

    const scrollToOffset = (y: number) => {
      setTimeout(() => {
        scrollRef.current?.scrollTo({ y, animated: true });
      }, 120);
    };

    const handleSubmit = async () => {
      setSaving(true);
      try {
        if (entryType === 'maintenance') {
          await onSave({
            entry_type: 'maintenance',
            log_date: logDate,
            fill_time: editingItem?.fill_time || getCurrentISTTime24(),
            vehicle,
            rider,
            service_type: serviceType.trim() || 'Service',
            distance_km: computedMetrics.dist,
            total_cost: computedMetrics.cost,
            notes: notes.trim(),
          });
        } else {
          await onSave({
            entry_type: 'fuel',
            log_date: logDate,
            fill_time: editingItem?.fill_time || getCurrentISTTime24(),
            vehicle,
            rider,
            entry_mode: isJupiterVehicle(vehicle)
              ? 'Odometer Reading (Auto from Last Odo)'
              : 'Trip B Reset (Direct KMs Driven)',
            odo_after: parseFloat(odoAfterInput) || 0,
            distance_km: computedMetrics.dist,
            litres: computedMetrics.lit,
            total_cost: computedMetrics.cost,
            price_per_litre: computedMetrics.price,
            mileage_kmpl: computedMetrics.mileage,
            fuel_cost_per_km: computedMetrics.costPerKm,
            station,
            payment_method: paymentMethod,
            fuel_points: computedMetrics.earnedFP,
            notes: notes.trim(),
          });
        }
      } finally {
        setSaving(false);
      }
    };

    if (!visible) return null;

    return (
      <Modal
        visible={visible}
        transparent
        animationType="slide"
        onRequestClose={onClose}
      >
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            {/* Modal Header */}
            <View style={styles.header}>
              <View style={{ flex: 1 }}>
                <View style={styles.titleRow}>
                  <Fuel color="#f59e0b" size={18} />
                  <Text style={styles.title}>
                    {editingItem ? 'Edit Log Entry' : 'Add New Log Entry'}
                  </Text>
                </View>
                <Text style={styles.autoFillHint}>
                  Auto-filled latest rate & station for {vehicle}
                </Text>
              </View>
              <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
                <X color="#94a3b8" size={18} />
              </TouchableOpacity>
            </View>

            <ScrollView
              ref={scrollRef}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={[
                styles.scrollContent,
                { paddingBottom: keyboardHeight > 0 ? keyboardHeight + 48 : 24 },
              ]}
            >
              {/* Entry Type Switcher (Fuel Refill / Maintenance / Service) */}
              <View style={styles.typeBar}>
                <TouchableOpacity
                  style={[
                    styles.typeBtn,
                    entryType === 'fuel' && styles.typeBtnActive,
                  ]}
                  onPress={() => {
                    setEntryType('fuel');
                    scrollToOffset(0);
                  }}
                >
                  <Fuel
                    color={entryType === 'fuel' ? '#020617' : '#cbd5e1'}
                    size={15}
                  />
                  <Text
                    style={[
                      styles.typeText,
                      entryType === 'fuel' && styles.typeTextActive,
                    ]}
                  >
                    Fuel Refill
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.typeBtn,
                    entryType === 'maintenance' && styles.typeBtnActive,
                  ]}
                  onPress={() => {
                    setEntryType('maintenance');
                    scrollToOffset(0);
                  }}
                >
                  <Wrench
                    color={entryType === 'maintenance' ? '#020617' : '#cbd5e1'}
                    size={15}
                  />
                  <Text
                    style={[
                      styles.typeText,
                      entryType === 'maintenance' && styles.typeTextActive,
                    ]}
                  >
                    Maintenance / Service
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Log Date */}
              <View style={styles.group}>
                <Text style={styles.label}>Log Date</Text>
                <MobileSingleDatePicker
                  value={logDate}
                  onChange={(iso) => setLogDate(iso)}
                />
              </View>

              {/* Vehicle Selector */}
              <View style={styles.group}>
                <Text style={styles.label}>Vehicle</Text>
                <View style={styles.choiceRow}>
                  {VEHICLE_OPTIONS.map((v) => {
                    const active = vehicle === v;
                    return (
                      <TouchableOpacity
                        key={v}
                        style={[styles.choiceChip, active && styles.choiceChipActive]}
                        onPress={() => handleSelectVehicle(v)}
                      >
                        <Text
                          style={[
                            styles.choiceText,
                            active && styles.choiceTextActive,
                          ]}
                          numberOfLines={1}
                        >
                          {v}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Rider */}
              <View style={styles.group}>
                <Text style={styles.label}>Rider</Text>
                <View style={styles.choiceRow}>
                  {['Aditya Das', 'Abhijit Das'].map((r) => {
                    const active = rider === r;
                    return (
                      <TouchableOpacity
                        key={r}
                        style={[styles.choiceChip, active && styles.choiceChipActive]}
                        onPress={() => setRider(r)}
                      >
                        <Text
                          style={[
                            styles.choiceText,
                            active && styles.choiceTextActive,
                          ]}
                        >
                          {r}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {entryType === 'fuel' ? (
                <>
                  {isJup ? (
                    /* Abhijit's Jupiter Odometer Box */
                    <View style={styles.jupiterOdoBox}>
                      <View style={styles.tripHeaderRow}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Gauge color="#c084fc" size={15} />
                          <Text style={styles.jupiterOdoTitle}>
                            Odometer Reading After Refill
                          </Text>
                        </View>
                        <View style={styles.lastOdoPill}>
                          <Text style={styles.lastOdoPillText}>
                            Last Odo: {lastJupiterOdo} km
                          </Text>
                        </View>
                      </View>

                      <Text style={styles.tripSubLabel}>
                        Current Odometer Reading (KM)
                      </Text>
                      <TextInput
                        style={styles.darkInput}
                        keyboardType="numeric"
                        placeholder={`Greater than ${lastJupiterOdo} km`}
                        placeholderTextColor="#64748b"
                        value={odoAfterInput}
                        onChangeText={setOdoAfterInput}
                        onFocus={() => scrollToOffset(150)}
                      />

                      <View style={styles.distanceDrivenBox}>
                        <Text style={styles.distanceDrivenCaption}>
                          DISTANCE DRIVEN
                        </Text>
                        <Text style={styles.distanceDrivenVal}>
                          {computedMetrics.dist} km
                        </Text>
                      </View>
                    </View>
                  ) : (
                    /* Aditya's Apache Trip B Reset Box */
                    <View style={styles.tripBox}>
                      <View style={styles.tripHeaderRow}>
                        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <RotateCcw color="#38bdf8" size={14} />
                          <Text style={styles.tripTitle}>
                            Trip B Reset Mode (Always 0 after refill)
                          </Text>
                        </View>
                        <TouchableOpacity
                          style={styles.setZeroBtn}
                          onPress={() => setDistanceInput('0')}
                        >
                          <Text style={styles.setZeroText}>Set 0 km (New Reset)</Text>
                        </TouchableOpacity>
                      </View>

                      <Text style={styles.tripSubLabel}>
                        Trip B Reading Before Resetting to 0 (KM)
                      </Text>
                      <TextInput
                        style={styles.darkInput}
                        keyboardType="numeric"
                        placeholder="e.g. 292.6 (or 0 if first reset)"
                        placeholderTextColor="#64748b"
                        value={distanceInput}
                        onChangeText={setDistanceInput}
                        onFocus={() => scrollToOffset(150)}
                      />
                    </View>
                  )}

                  {/* Total Cost / Price / L / Litres */}
                  <View style={styles.group}>
                    <View style={styles.threeCol}>
                      <View style={{ flex: 1, gap: 4 }}>
                        <Text style={styles.label}>Total Cost (₹)</Text>
                        <TextInput
                          style={styles.darkInput}
                          keyboardType="numeric"
                          placeholder="e.g. 902.25"
                          placeholderTextColor="#64748b"
                          value={totalCostInput}
                          onChangeText={(txt) => {
                            setLastEditedField('cost');
                            setTotalCostInput(txt);
                          }}
                          onFocus={() => scrollToOffset(220)}
                        />
                      </View>

                      <View style={{ flex: 1, gap: 4 }}>
                        <Text style={styles.label}>Price / L (₹)</Text>
                        <TextInput
                          style={styles.darkInput}
                          keyboardType="numeric"
                          placeholder="0"
                          placeholderTextColor="#64748b"
                          value={pricePerLitreInput}
                          onChangeText={(txt) => {
                            setLastEditedField('price');
                            setPricePerLitreInput(txt);
                          }}
                          onFocus={() => scrollToOffset(220)}
                        />
                      </View>

                      <View style={{ flex: 1, gap: 4 }}>
                        <Text style={styles.label}>Litres (L)</Text>
                        <TextInput
                          style={styles.darkInput}
                          keyboardType="numeric"
                          placeholder="e.g. 7.87"
                          placeholderTextColor="#64748b"
                          value={litresInput}
                          onChangeText={(txt) => {
                            setLastEditedField('litres');
                            setLitresInput(txt);
                          }}
                          onFocus={() => scrollToOffset(220)}
                        />
                      </View>
                    </View>
                    <Text style={styles.helperCaption}>
                      Fill any two of Total Cost, Price/L, or Litres — the third calculates automatically.
                    </Text>
                  </View>

                  {/* Fuel Station Dropdown */}
                  <View style={styles.group}>
                    <Text style={styles.label}>Fuel Station</Text>
                    <TouchableOpacity
                      style={styles.dropdownTrigger}
                      onPress={() => setStationDropdownOpen(true)}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.dropdownTriggerText} numberOfLines={1}>
                        {station}
                      </Text>
                      <ChevronDown color="#94a3b8" size={16} />
                    </TouchableOpacity>

                    <Modal
                      visible={stationDropdownOpen}
                      transparent
                      animationType="fade"
                      onRequestClose={() => setStationDropdownOpen(false)}
                    >
                      <TouchableOpacity
                        style={styles.stationBackdrop}
                        activeOpacity={1}
                        onPress={() => setStationDropdownOpen(false)}
                      >
                        <View style={styles.stationMenuCard}>
                          <Text style={styles.stationMenuTitle}>Select Fuel Station</Text>
                          {STATION_OPTIONS.map((st) => {
                            const active = station === st;
                            return (
                              <TouchableOpacity
                                key={st}
                                style={[
                                  styles.stationMenuItem,
                                  active && styles.stationMenuItemActive,
                                ]}
                                onPress={() => {
                                  setStation(st);
                                  setStationDropdownOpen(false);
                                }}
                              >
                                <Text
                                  style={[
                                    styles.stationMenuText,
                                    active && styles.stationMenuTextActive,
                                  ]}
                                >
                                  {st}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      </TouchableOpacity>
                    </Modal>
                  </View>

                  {/* Payment Method */}
                  <View style={styles.group}>
                    <Text style={styles.label}>Payment Method</Text>
                    <View style={styles.choiceRow}>
                      {PAYMENT_OPTIONS.map((pm) => {
                        const active = paymentMethod === pm;
                        return (
                          <TouchableOpacity
                            key={pm}
                            style={[
                              styles.choiceChip,
                              active && styles.choiceChipActive,
                            ]}
                            onPress={() => setPaymentMethod(pm)}
                          >
                            <Text
                              style={[
                                styles.choiceText,
                                active && styles.choiceTextActive,
                              ]}
                              numberOfLines={1}
                            >
                              {pm}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>

                  {/* Live Summary Box */}
                  <View style={styles.liveSummaryBox}>
                    <View style={styles.summaryCol}>
                      <Text style={styles.summaryCap}>Calculated Mileage</Text>
                      <Text style={styles.summaryGreen}>
                        {computedMetrics.mileage > 0
                          ? `${computedMetrics.mileage} KMPL`
                          : 'Baseline (0 km)'}
                      </Text>
                    </View>

                    <View style={styles.summaryCol}>
                      <Text style={styles.summaryCap}>Fuel Cost / KM</Text>
                      <Text style={styles.summaryWhite}>
                        ₹{computedMetrics.costPerKm.toFixed(2)}/km
                      </Text>
                    </View>

                    <View style={styles.summaryCol}>
                      <Text style={styles.summaryCap}>Auto Fuel Points</Text>
                      <Text style={styles.summarySky}>
                        {computedMetrics.earnedFP} FP
                      </Text>
                      <Text style={styles.summaryFpSub}>
                        +{computedMetrics.earnedFP} FP (₹{computedMetrics.fpRupees.toFixed(2)})
                      </Text>
                    </View>
                  </View>
                </>
              ) : (
              <>
                <View style={styles.group}>
                  <Text style={styles.label}>Service Type</Text>
                  <TouchableOpacity
                    style={styles.dropdownTrigger}
                    onPress={() => setServiceDropdownOpen(true)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.dropdownTriggerText} numberOfLines={1}>
                      {serviceType}
                    </Text>
                    <ChevronDown color="#94a3b8" size={16} />
                  </TouchableOpacity>

                  <Modal
                    visible={serviceDropdownOpen}
                    transparent
                    animationType="fade"
                    onRequestClose={() => setServiceDropdownOpen(false)}
                  >
                    <TouchableOpacity
                      style={styles.stationBackdrop}
                      activeOpacity={1}
                      onPress={() => setServiceDropdownOpen(false)}
                    >
                      <View style={styles.stationMenuCard}>
                        <Text style={styles.stationMenuTitle}>
                          Select Service Type
                        </Text>
                        <ScrollView style={{ maxHeight: 320 }}>
                          {SERVICE_TYPE_OPTIONS.map((srv) => {
                            const active = serviceType === srv;
                            return (
                              <TouchableOpacity
                                key={srv}
                                style={[
                                  styles.stationMenuItem,
                                  active && styles.stationMenuItemActive,
                                  { marginBottom: 6 },
                                ]}
                                onPress={() => {
                                  setServiceType(srv);
                                  setServiceDropdownOpen(false);
                                }}
                              >
                                <Text
                                  style={[
                                    styles.stationMenuText,
                                    active && styles.stationMenuTextActive,
                                  ]}
                                >
                                  {srv}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </ScrollView>
                      </View>
                    </TouchableOpacity>
                  </Modal>
                </View>

                <View style={styles.group}>
                  <Text style={styles.label}>Service Cost (₹)</Text>
                  <TextInput
                    style={styles.darkInput}
                    keyboardType="numeric"
                    value={totalCostInput}
                    onChangeText={setTotalCostInput}
                    placeholder="e.g. 650"
                    placeholderTextColor="#64748b"
                    onFocus={() => scrollToOffset(220)}
                  />
                </View>
              </>
            )}

              {/* Notes / Remarks */}
              <View style={styles.group}>
                <Text style={styles.label}>Notes / Remarks</Text>
                <TextInput
                  style={styles.darkInput}
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="Optional station or service remarks..."
                  placeholderTextColor="#64748b"
                  onFocus={() => scrollToOffset(320)}
                />
              </View>
            </ScrollView>

            {/* Footer Buttons */}
            <View style={styles.footer}>
              <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.saveBtn}
                onPress={handleSubmit}
                disabled={saving}
              >
                <Text style={styles.saveText}>
                  {saving ? 'Saving...' : 'Save Entry'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    );
  }

const styles = StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(2, 6, 23, 0.85)',
      justifyContent: 'flex-end',
    },
    sheet: {
      backgroundColor: '#0c1528',
      borderTopColor: '#1e293b',
      borderTopWidth: 1,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      maxHeight: '92%',
      padding: 16,
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: 12,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    title: {
      color: '#ffffff',
      fontSize: 17,
      fontWeight: '800',
    },
    autoFillHint: {
      color: '#34d399',
      fontSize: 11,
      fontWeight: '600',
      marginTop: 4,
    },
    closeBtn: {
      padding: 6,
      borderRadius: 10,
      backgroundColor: '#020617',
    },
    scrollContent: {
      gap: 12,
    },
    typeBar: {
      flexDirection: 'row',
      backgroundColor: '#020617',
      borderColor: '#1e293b',
      borderWidth: 1,
      borderRadius: 14,
      padding: 4,
      gap: 4,
    },
    typeBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 10,
      borderRadius: 11,
    },
    typeBtnActive: {
      backgroundColor: '#f59e0b',
    },
    typeText: {
      color: '#cbd5e1',
      fontSize: 12,
      fontWeight: '700',
    },
    typeTextActive: {
      color: '#020617',
      fontWeight: '800',
    },
    group: {
      gap: 6,
    },
    label: {
      color: '#e2e8f0',
      fontSize: 12,
      fontWeight: '700',
    },
    choiceRow: {
      flexDirection: 'row',
      gap: 8,
    },
    choiceChip: {
      flex: 1,
      backgroundColor: '#020617',
      borderColor: '#1e293b',
      borderWidth: 1,
      borderRadius: 12,
      paddingHorizontal: 10,
      paddingVertical: 9,
    },
    choiceChipActive: {
      borderColor: '#f59e0b',
      backgroundColor: 'rgba(245, 158, 11, 0.14)',
    },
    choiceText: {
      color: '#cbd5e1',
      fontSize: 11,
      fontWeight: '700',
    },
    choiceTextActive: {
      color: '#fbbf24',
      fontWeight: '800',
    },
    tripBox: {
      backgroundColor: 'rgba(14, 116, 144, 0.14)',
      borderColor: 'rgba(56, 189, 248, 0.3)',
      borderWidth: 1,
      borderRadius: 16,
      padding: 12,
      gap: 8,
    },
    tripHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    tripTitle: {
      color: '#7dd3fc',
      fontSize: 12,
      fontWeight: '800',
      flex: 1,
    },
    jupiterOdoBox: {
      backgroundColor: 'rgba(107, 33, 168, 0.2)',
      borderColor: 'rgba(168, 85, 247, 0.45)',
      borderWidth: 1,
      borderRadius: 18,
      padding: 13,
      gap: 9,
    },
    jupiterOdoTitle: {
      color: '#e9d5ff',
      fontSize: 13,
      fontWeight: '800',
    },
    lastOdoPill: {
      backgroundColor: '#1e1b4b',
      borderColor: 'rgba(168, 85, 247, 0.4)',
      borderWidth: 1,
      borderRadius: 9,
      paddingHorizontal: 9,
      paddingVertical: 4,
    },
    lastOdoPillText: {
      color: '#e2e8f0',
      fontSize: 11,
      fontWeight: '700',
    },
    distanceDrivenBox: {
      backgroundColor: '#040916',
      borderColor: '#1e293b',
      borderWidth: 1,
      borderRadius: 14,
      paddingVertical: 11,
      alignItems: 'center',
      gap: 2,
    },
    distanceDrivenCaption: {
      color: '#94a3b8',
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 0.6,
    },
    distanceDrivenVal: {
      color: '#34d399',
      fontSize: 15,
      fontWeight: '900',
    },
    dropdownTrigger: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: '#020617',
      borderColor: '#1e293b',
      borderWidth: 1,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 11,
    },
    dropdownTriggerText: {
      color: '#ffffff',
      fontSize: 13,
      fontWeight: '600',
      flex: 1,
    },
    stationBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(2, 6, 23, 0.8)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: 20,
    },
    stationMenuCard: {
      width: '100%',
      maxWidth: 340,
      backgroundColor: '#0f172a',
      borderColor: '#334155',
      borderWidth: 1,
      borderRadius: 20,
      padding: 16,
      gap: 8,
    },
    stationMenuTitle: {
      color: '#94a3b8',
      fontSize: 11,
      fontWeight: '800',
      textTransform: 'uppercase',
      marginBottom: 2,
    },
    stationMenuItem: {
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: 12,
      backgroundColor: '#020617',
    },
    stationMenuItemActive: {
      backgroundColor: '#f59e0b',
    },
    stationMenuText: {
      color: '#e2e8f0',
      fontSize: 12,
      fontWeight: '700',
    },
    stationMenuTextActive: {
      color: '#020617',
      fontWeight: '900',
    },
    setZeroBtn: {
      backgroundColor: '#020617',
      borderColor: '#334155',
      borderWidth: 1,
      borderRadius: 10,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    setZeroText: {
      color: '#e2e8f0',
      fontSize: 11,
      fontWeight: '700',
    },
    tripSubLabel: {
      color: '#cbd5e1',
      fontSize: 11,
      fontWeight: '600',
    },
    darkInput: {
      backgroundColor: '#020617',
      borderColor: '#1e293b',
      borderWidth: 1,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      color: '#ffffff',
      fontSize: 13,
      fontWeight: '600',
    },
    threeCol: {
      flexDirection: 'row',
      gap: 8,
    },
    helperCaption: {
      color: '#64748b',
      fontSize: 11,
    },
    horizontalChips: {
      flexDirection: 'row',
      gap: 8,
    },
    stationChip: {
      backgroundColor: '#020617',
      borderColor: '#1e293b',
      borderWidth: 1,
      borderRadius: 11,
      paddingHorizontal: 11,
      paddingVertical: 8,
    },
    stationChipActive: {
      borderColor: '#f59e0b',
      backgroundColor: 'rgba(245, 158, 11, 0.14)',
    },
    stationChipText: {
      color: '#cbd5e1',
      fontSize: 11,
      fontWeight: '600',
    },
    stationChipTextActive: {
      color: '#fbbf24',
      fontWeight: '800',
    },
    liveSummaryBox: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      backgroundColor: '#020617',
      borderColor: '#1e293b',
      borderWidth: 1,
      borderRadius: 16,
      padding: 12,
      gap: 8,
    },
    summaryCol: {
      flex: 1,
      gap: 3,
    },
    summaryCap: {
      color: '#94a3b8',
      fontSize: 11,
      fontWeight: '600',
    },
    summaryGreen: {
      color: '#34d399',
      fontSize: 13,
      fontWeight: '800',
    },
    summaryWhite: {
      color: '#f8fafc',
      fontSize: 13,
      fontWeight: '800',
    },
    summarySky: {
      color: '#38bdf8',
      fontSize: 13,
      fontWeight: '800',
    },
    summaryFpSub: {
      color: '#34d399',
      fontSize: 10,
      fontWeight: '700',
    },
    footer: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: 10,
      paddingTop: 12,
      borderTopColor: '#1e293b',
      borderTopWidth: 1,
    },
    cancelBtn: {
      paddingHorizontal: 18,
      paddingVertical: 11,
      borderRadius: 12,
      backgroundColor: '#1e293b',
    },
    cancelText: {
      color: '#e2e8f0',
      fontSize: 13,
      fontWeight: '700',
    },
    saveBtn: {
      paddingHorizontal: 20,
      paddingVertical: 11,
      borderRadius: 12,
      backgroundColor: '#f59e0b',
    },
    saveText: {
      color: '#020617',
      fontSize: 13,
      fontWeight: '900',
    },
  });