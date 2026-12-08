// App.tsx
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import CustomConfirmModal, {
  ConfirmVariant,
} from './src/components/modals/CustomConfirmModal';
import {
  Alert,
  Dimensions,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import {
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import NetInfo from '@react-native-community/netinfo';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './src/config/supabase';
import { ALLOW_WRITES, IS_PROD } from './src/config/env';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { BiometricGate } from './src/context/BiometricGate';
import {
  EntryType,
  FpRedemption,
  PartialPayment,
  ProcessedFuelLog,
  RollupMode,
  SettlementCycle,
  SettlementMode,
  VehicleDocs,
  VehicleFilter,
  VehicleLogRow,
} from './src/types/motovault';
import {
  formatDisplayDate,
  formatIST,
  getTodayISTISO,
  processFuelLogs,
} from './src/utils/calculations';
import {
  bulkSoftDeleteLogs,
  createLog,
  fetchAllLogs,
  permanentDeleteAllLogs,
  permanentDeleteLog,
  purgeExpiredRecycleBinLogs,
  restoreAllLogs,
  restoreLog,
  softDeleteLog,
  updateLog,
} from './src/services/logsService';
import {
  addFpRedemption,
  addPartialPayment,
  deleteFpRedemption,
  deletePartialPayment,
  fetchSettingsSnapshot,
  revertSettlementCycle,
  saveVehicleDocs,
  settleAbhijitCycle,
} from './src/services/settingsService';
import {
  exportFullJsonBackup,
  exportLogsToExcelFile,
  importFuelRowsWithDedupe,
  LAST_BACKUP_STORAGE_KEY,
  pickAndParseSpreadsheet,
} from './src/services/excelService';
import { syncDocumentExpiryReminders } from './src/services/notificationService';
import {
  loadSnapshotCache,
  saveSnapshotCache,
} from './src/services/cacheService';
import TopHeader from './src/components/TopHeader';
import CurvedBottomNav, {
  MotoVaultTabId,
} from './src/components/CurvedBottomNav';
import QuickActionMenu from './src/components/QuickActionMenu';
import LoadingOverlay from './src/components/LoadingOverlay';
import UndoToast from './src/components/UndoToast';
import LogModal from './src/components/modals/LogModal';
import VehicleDocsModal from './src/components/modals/VehicleDocsModal';
import RecycleBinModal from './src/components/modals/RecycleBinModal';
import ProfileModal from './src/components/modals/ProfileModal';
import LoginScreen from './src/tabs/LoginScreen';
import FuelRangeTab from './src/tabs/FuelRangeTab';
import TrendsTab from './src/tabs/TrendsTab';
import ServiceDocsTab from './src/tabs/ServiceDocsTab';
import HistoryTab from './src/tabs/HistoryTab';

const TEST_SANDBOX_KEY = '@motovault_test_sandbox_v1';

const TAB_ORDER: MotoVaultTabId[] = [
  'fuel',
  'trends',
  'service',
  'history',
];

const EMPTY_DOCS: VehicleDocs = {
  id: 'default',
  apache_puc: '',
  apache_insurance: '',
  jupiter_puc: '',
  jupiter_insurance: '',
};

function MotoVaultShell() {
  const { user, loading: authInitLoading, authLoading, logout, recordActivity } =
    useAuth();

  const [allRecords, setAllRecords] = useState<VehicleLogRow[]>([]);
  const [vehicleDocs, setVehicleDocs] = useState<VehicleDocs>(EMPTY_DOCS);
  const [redemptions, setRedemptions] = useState<FpRedemption[]>([]);
  const [partialPayments, setPartialPayments] = useState<PartialPayment[]>([]);
  const [settlementHistory, setSettlementHistory] = useState<SettlementCycle[]>(
    []
  );

  const [activeTab, setActiveTab] = useState<MotoVaultTabId>('fuel');
  const [vehicleFilter, setVehicleFilter] = useState<VehicleFilter>('All');
  const [lastSyncedIST, setLastSyncedIST] = useState<string>(() => formatIST());
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [busyMessage, setBusyMessage] = useState<string>('');
  const [bannerMsg, setBannerMsg] = useState<string>('');

  // Modals & Undo state
  const [quickMenuOpen, setQuickMenuOpen] = useState<boolean>(false);
  const [logModalOpen, setLogModalOpen] = useState<boolean>(false);
  const [logModalDefaultType, setLogModalDefaultType] =
    useState<EntryType>('fuel');
  const [editingLog, setEditingLog] = useState<
    VehicleLogRow | ProcessedFuelLog | null
  >(null);
  const [docsModalOpen, setDocsModalOpen] = useState<boolean>(false);
  const [binModalOpen, setBinModalOpen] = useState<boolean>(false);
  const [profileOpen, setProfileOpen] = useState<boolean>(false);
  const [lastBackupIST, setLastBackupIST] = useState<string | null>(null);
  const [undoItem, setUndoItem] = useState<VehicleLogRow | null>(null);
  const [confirmState, setConfirmState] = useState<{
    visible: boolean;
    variant: ConfirmVariant;
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => void;
  }>({
    visible: false,
    variant: 'soft-delete',
    title: '',
    message: '',
    confirmLabel: 'Confirm',
    onConfirm: () => { },
  });

  const openConfirm = useCallback(
    (
      variant: ConfirmVariant,
      title: string,
      message: string,
      confirmLabel: string,
      onConfirm: () => void
    ) => {
      setConfirmState({
        visible: true,
        variant,
        title,
        message,
        confirmLabel,
        onConfirm: () => {
          setConfirmState((prev) => ({ ...prev, visible: false }));
          onConfirm();
        },
      });
    },
    []
  );

  const pagerRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const screenWidth = Dimensions.get('window').width;
  const isSyncPaused = logModalOpen || docsModalOpen || binModalOpen;
  const isSyncPausedRef = useRef(false);
  const queuedLogsRef = useRef<VehicleLogRow[] | null>(null);

  useEffect(() => {
    isSyncPausedRef.current = isSyncPaused;
    if (!isSyncPaused && queuedLogsRef.current !== null) {
      setAllRecords(queuedLogsRef.current);
      queuedLogsRef.current = null;
      setLastSyncedIST(formatIST());
    }
  }, [isSyncPaused]);

  const showBanner = useCallback((msg: string) => {
    setBannerMsg(msg);
    setTimeout(() => {
      setBannerMsg((curr) => (curr === msg ? '' : curr));
    }, 5000);
  }, []);

  // Network reachability listener
  useEffect(() => {
    const sub = NetInfo.addEventListener((state) => {
      setIsOnline(Boolean(state.isConnected && state.isInternetReachable !== false));
    });
    return () => sub();
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(LAST_BACKUP_STORAGE_KEY).then((val) => {
      if (val) setLastBackupIST(val);
    });
  }, []);

  const persistTestSandbox = useCallback(
    async (next: {
      logs: VehicleLogRow[];
      docs: VehicleDocs;
      redemptions: FpRedemption[];
      partialPayments: PartialPayment[];
      settlementHistory: SettlementCycle[];
    }) => {
      await AsyncStorage.setItem(TEST_SANDBOX_KEY, JSON.stringify(next));
    },
    []
  );

  // Load cached offline snapshot first so startup is instant even on the road
  useEffect(() => {
    loadSnapshotCache().then((cached) => {
      if (!cached) return;
      if (Array.isArray(cached.logs)) setAllRecords(cached.logs);
      if (cached.docs) setVehicleDocs(cached.docs);
      if (Array.isArray(cached.redemptions)) setRedemptions(cached.redemptions);
      if (Array.isArray(cached.partialPayments))
        setPartialPayments(cached.partialPayments);
      if (Array.isArray(cached.settlementHistory))
        setSettlementHistory(cached.settlementHistory);
      if (cached.lastSyncedIST) setLastSyncedIST(cached.lastSyncedIST);
    });
  }, []);

  const cloneProdIntoTestSandbox = useCallback(async () => {
    const [freshLogs, settingsSnap] = await Promise.all([
      fetchAllLogs(),
      fetchSettingsSnapshot(),
    ]);
    const sandboxState = {
      logs: freshLogs,
      docs: settingsSnap.docs,
      redemptions: settingsSnap.redemptions,
      partialPayments: settingsSnap.partialPayments,
      settlementHistory: settingsSnap.settlementHistory,
    };
    await persistTestSandbox(sandboxState);
    setAllRecords(sandboxState.logs);
    setVehicleDocs(sandboxState.docs);
    setRedemptions(sandboxState.redemptions);
    setPartialPayments(sandboxState.partialPayments);
    setSettlementHistory(sandboxState.settlementHistory);
    setLastSyncedIST(`${formatIST()} (Prod Clone)`);
  }, [persistTestSandbox]);

  const pullLatestFromSupabase = useCallback(
    async (showSpinner = false) => {
      if (!user) return;
      if (showSpinner) setIsRefreshing(true);
      try {
        // In Test mode, keep local sandbox changes isolated from Prod unless sandbox is empty
        if (!IS_PROD) {
          const rawSandbox = await AsyncStorage.getItem(TEST_SANDBOX_KEY);
          if (rawSandbox) {
            const sb = JSON.parse(rawSandbox);
            setAllRecords(sb.logs || []);
            setVehicleDocs(sb.docs || EMPTY_DOCS);
            setRedemptions(sb.redemptions || []);
            setPartialPayments(sb.partialPayments || []);
            setSettlementHistory(sb.settlementHistory || []);
            setLastSyncedIST(`${formatIST()} (Local Sandbox)`);
            return;
          }
          await cloneProdIntoTestSandbox();
          return;
        }

        const [freshLogs, settingsSnap] = await Promise.all([
          fetchAllLogs(),
          fetchSettingsSnapshot(),
        ]);

        if (ALLOW_WRITES) {
          await purgeExpiredRecycleBinLogs(freshLogs);
        }

        const nowIst = formatIST();
        setVehicleDocs(settingsSnap.docs);
        setRedemptions(settingsSnap.redemptions);
        setPartialPayments(settingsSnap.partialPayments);
        setSettlementHistory(settingsSnap.settlementHistory);
        setLastSyncedIST(nowIst);

        if (isSyncPausedRef.current) {
          queuedLogsRef.current = freshLogs;
        } else {
          setAllRecords(freshLogs);
        }

        await saveSnapshotCache({
          logs: freshLogs,
          docs: settingsSnap.docs,
          redemptions: settingsSnap.redemptions,
          partialPayments: settingsSnap.partialPayments,
          settlementHistory: settingsSnap.settlementHistory,
          lastSyncedIST: nowIst,
        });
      } catch (err: any) {
        showBanner(err?.message || 'Could not sync with Supabase.');
      } finally {
        if (showSpinner) setIsRefreshing(false);
      }
    },
    [user, showBanner, cloneProdIntoTestSandbox]
  );

  // Initial fetch + Supabase Realtime subscription (Prod only so Test sandbox stays isolated)
  useEffect(() => {
    if (!user) return;

    pullLatestFromSupabase(false);
    if (!IS_PROD) return;

    const channel = supabase
      .channel('motovault-realtime-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'vehicle_logs' },
        async () => {
          const fresh = await fetchAllLogs().catch(() => null);
          if (!fresh) return;
          if (isSyncPausedRef.current) {
            queuedLogsRef.current = fresh;
          } else {
            setAllRecords(fresh);
            setLastSyncedIST(formatIST());
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'vehicle_docs' },
        () => pullLatestFromSupabase(false)
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'fp_redemptions' },
        () => pullLatestFromSupabase(false)
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'settlement_partial_payments' },
        () => pullLatestFromSupabase(false)
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'settlement_cycles' },
        () => pullLatestFromSupabase(false)
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, pullLatestFromSupabase]);

  const activeFuelRaw = useMemo(
    () =>
      allRecords.filter(
        (r) => !r.is_deleted && (r.entry_type || 'fuel') === 'fuel'
      ),
    [allRecords]
  );

  const activeMaintenance = useMemo(
    () =>
      allRecords.filter((r) => !r.is_deleted && r.entry_type === 'maintenance'),
    [allRecords]
  );

  const deletedLogs = useMemo(
    () => allRecords.filter((r) => Boolean(r.is_deleted)),
    [allRecords]
  );

  const { logsNewestFirst, logsChronological } = useMemo(
    () => processFuelLogs(activeFuelRaw),
    [activeFuelRaw]
  );

  const handleSelectTab = (tabId: MotoVaultTabId) => {
    recordActivity();
    setActiveTab(tabId);
    const idx = TAB_ORDER.indexOf(tabId);
    if (idx >= 0) {
      pagerRef.current?.scrollTo({ x: idx * screenWidth, animated: true });
    }
  };

  const handlePagerMomentumEnd = (
    e: NativeSyntheticEvent<NativeScrollEvent>
  ) => {
    recordActivity();
    const offsetX = e.nativeEvent.contentOffset.x;
    const idx = Math.round(offsetX / screenWidth);
    const nextTab = TAB_ORDER[idx];
    if (nextTab && nextTab !== activeTab) {
      setActiveTab(nextTab);
    }
  };

  const applyLocalTestMutation = async (mutator: (curr: {
    logs: VehicleLogRow[];
    docs: VehicleDocs;
    redemptions: FpRedemption[];
    partialPayments: PartialPayment[];
    settlementHistory: SettlementCycle[];
  }) => {
    logs: VehicleLogRow[];
    docs: VehicleDocs;
    redemptions: FpRedemption[];
    partialPayments: PartialPayment[];
    settlementHistory: SettlementCycle[];
  }) => {
    const next = mutator({
      logs: allRecords,
      docs: vehicleDocs,
      redemptions,
      partialPayments,
      settlementHistory,
    });
    setAllRecords(next.logs);
    setVehicleDocs(next.docs);
    setRedemptions(next.redemptions);
    setPartialPayments(next.partialPayments);
    setSettlementHistory(next.settlementHistory);
    await persistTestSandbox(next);
  };

  const runWriteAction = async (
    label: string,
    fn: () => Promise<void>,
    successText?: string
  ) => {
    setBusyMessage(label);
    try {
      await fn();
      if (IS_PROD) {
        await pullLatestFromSupabase(false);
      }
      if (successText) showBanner(successText);
    } catch (err: any) {
      Alert.alert('Action Failed', err?.message || 'Could not complete action.');
    } finally {
      setBusyMessage('');
    }
  };

  const handleSaveLog = async (payload: Partial<VehicleLogRow>) => {
    await runWriteAction(
      editingLog ? 'Updating entry...' : 'Saving entry...',
      async () => {
        if (IS_PROD) {
          if (editingLog) {
            await updateLog(editingLog.id, payload);
          } else {
            await createLog(payload, user?.email);
          }
        } else {
          const nowIso = new Date().toISOString();
          await applyLocalTestMutation((curr) => ({
            ...curr,
            logs: editingLog
              ? curr.logs.map((item) =>
                item.id === editingLog.id
                  ? ({ ...item, ...payload, updated_at: nowIso } as VehicleLogRow)
                  : item
              )
              : [
                {
                  ...(payload as VehicleLogRow),
                  id: `sandbox-${Date.now()}`,
                  is_deleted: false,
                  deleted_at: null,
                  created_by_email: user?.email ?? null,
                  created_at: nowIso,
                  updated_at: nowIso,
                },
                ...curr.logs,
              ],
          }));
        }
        setLogModalOpen(false);
        setEditingLog(null);
      },
      editingLog ? 'Entry updated!' : 'Entry saved!'
    );
  };

  const handleDeleteLog = (item: VehicleLogRow | ProcessedFuelLog) => {
    openConfirm(
      'soft-delete',
      'Move to Recycle Bin?',
      `Delete entry from ${formatDisplayDate(item.log_date)} (${item.vehicle})? It stays in the Recycle Bin for 3 days.`,
      'Move to Bin',
      async () => {
        await runWriteAction('Moving to Recycle Bin...', async () => {
          if (IS_PROD) {
            await softDeleteLog(item.id);
          } else {
            const deletedAtMs = Date.now();
            await applyLocalTestMutation((curr) => ({
              ...curr,
              logs: curr.logs.map((l) =>
                l.id === item.id
                  ? { ...l, is_deleted: true, deleted_at: deletedAtMs }
                  : l
              ),
            }));
          }
          setUndoItem(item);
          setTimeout(() => {
            setUndoItem((curr) => (curr?.id === item.id ? null : curr));
          }, 7000);
        });
      }
    );
  };

  const handleBulkDeleteIds = (ids: string[]) => {
    if (!ids.length) return;
    openConfirm(
      'soft-delete',
      `Move ${ids.length} Logs to Bin?`,
      'Selected entries will move to the 3-Day Recycle Bin before permanent deletion.',
      'Move All',
      () =>
        runWriteAction(
          'Moving selected logs...',
          async () => {
            if (IS_PROD) {
              await bulkSoftDeleteLogs(ids);
            } else {
              const idSet = new Set(ids);
              const deletedAtMs = Date.now();
              await applyLocalTestMutation((curr) => ({
                ...curr,
                logs: curr.logs.map((l) =>
                  idSet.has(l.id)
                    ? { ...l, is_deleted: true, deleted_at: deletedAtMs }
                    : l
                ),
              }));
            }
          },
          `Moved ${ids.length} logs to Recycle Bin.`
        )
    );
  };

  const handleImportExcel = async () => {
    try {
      const rows = await pickAndParseSpreadsheet();
      if (!rows.length) return;
      await runWriteAction('Importing Excel rows...', async () => {
        const res = await importFuelRowsWithDedupe(
          rows,
          activeFuelRaw,
          user?.email
        );
        if (!IS_PROD && res.insertedRows.length > 0) {
          await applyLocalTestMutation((curr) => ({
            ...curr,
            logs: [...res.insertedRows, ...curr.logs],
          }));
        }
        showBanner(
          `Imported ${res.addedCount} new row(s), ${res.skippedCount} duplicate(s) skipped.`
        );
      });
    } catch (err: any) {
      Alert.alert('Import Error', err?.message || 'Failed to read spreadsheet.');
    }
  };

  const handleExportExcel = async () => {
    if (!logsChronological.length) return;
    setBusyMessage('Exporting .xlsx...');
    try {
      const fileName = await exportLogsToExcelFile(
        logsChronological,
        IS_PROD ? 'MotoVault_Prod' : 'MotoVault_Test_Sandbox'
      );
      const latestBackup = await AsyncStorage.getItem(LAST_BACKUP_STORAGE_KEY);
      if (latestBackup) setLastBackupIST(latestBackup);
      showBanner(`Exported ${fileName}`);
    } catch (err: any) {
      Alert.alert('Export Error', err?.message || 'Could not export Excel file.');
    } finally {
      setBusyMessage('');
    }
  };

  const handleExportJsonBackup = async () => {
    setBusyMessage('Creating JSON backup...');
    try {
      const fileName = await exportFullJsonBackup({
        environment: IS_PROD ? 'production' : 'test',
        logs: allRecords,
        vehicleDocs,
        redemptions,
        partialPayments,
        settlementHistory,
      });
      const latestBackup = await AsyncStorage.getItem(LAST_BACKUP_STORAGE_KEY);
      if (latestBackup) setLastBackupIST(latestBackup);
      showBanner(`Saved JSON backup: ${fileName}`);
    } catch (err: any) {
      Alert.alert('Backup Error', err?.message || 'Could not create JSON backup.');
    } finally {
      setBusyMessage('');
    }
  };

  const handleSyncReminders = async () => {
    setBusyMessage('Scheduling OS reminders...');
    try {
      const count = await syncDocumentExpiryReminders(vehicleDocs);
      showBanner(
        count > 0
          ? `Scheduled ${count} PUC/Insurance OS reminder(s).`
          : 'No future expiry dates to schedule (or notifications not permitted).'
      );
    } catch (err: any) {
      Alert.alert('Reminder Error', err?.message || 'Could not schedule alerts.');
    } finally {
      setBusyMessage('');
    }
  };

  if (authInitLoading) {
    return <LoadingOverlay visible={true} message="Loading MotoVault..." />;
  }

  if (!user) {
    return (
      <>
        <LoadingOverlay visible={authLoading} message="Signing in with Google..." />
        <LoginScreen />
      </>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <LoadingOverlay
        visible={authLoading || Boolean(busyMessage)}
        message={authLoading ? 'Signing out...' : busyMessage}
      />

      <TopHeader onOpenProfile={() => setProfileOpen(true)} />

      {/* Sticky Global Vehicle Selector */}
      <View style={styles.stickyVehicleWrap}>
        <View style={styles.stickyVehicleBar}>
          {(
            [
              { id: 'All', label: 'All Vehicles' },
              { id: 'Apache', label: "Aditya's Apache" },
              { id: 'Jupiter', label: "Abhijit's Jupiter" },
            ] as Array<{ id: VehicleFilter; label: string }>
          ).map((tab) => {
            const active = vehicleFilter === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[
                  styles.stickyVehPill,
                  active && styles.stickyVehPillActive,
                ]}
                onPress={() => {
                  recordActivity();
                  setVehicleFilter(tab.id);
                }}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.stickyVehText,
                    active && styles.stickyVehTextActive,
                  ]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {bannerMsg ? (
        <View style={styles.banner}>
          <Text style={styles.bannerText}>{bannerMsg}</Text>
        </View>
      ) : null}

      {/* 4 Swipeable Tabs */}
      <ScrollView
        ref={pagerRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handlePagerMomentumEnd}
        style={styles.pager}
      >
        <View style={{ width: screenWidth, flex: 1 }}>
          <FuelRangeTab
            logsChronological={logsChronological}
            redemptions={redemptions}
            onRedeemFP={(fp, note, isoDate) =>
              runWriteAction(
                'Recording FP redemption...',
                async () => {
                  if (IS_PROD) {
                    await addFpRedemption(fp, note, isoDate);
                  } else {
                    await applyLocalTestMutation((curr) => ({
                      ...curr,
                      redemptions: [
                        {
                          id: `sb-fp-${Date.now()}`,
                          iso_date: isoDate || getTodayISTISO(),
                          fp,
                          rupee_value: Math.round(fp * 0.9 * 100) / 100,
                          note: note || '',
                          created_at: new Date().toISOString(),
                        },
                        ...curr.redemptions,
                      ],
                    }));
                  }
                },
                `Redeemed ${fp} FP!`
              )
            }
            onDeleteRedemption={(id) =>
              runWriteAction(
                'Deleting FP redemption...',
                async () => {
                  if (IS_PROD) {
                    await deleteFpRedemption(id);
                  } else {
                    await applyLocalTestMutation((curr) => ({
                      ...curr,
                      redemptions: curr.redemptions.filter((r) => r.id !== id),
                    }));
                  }
                },
                'Deleted FP redemption.'
              )
            }
            vehicleFilter={vehicleFilter}
            onChangeVehicleFilter={setVehicleFilter}
            refreshing={isRefreshing}
            onRefresh={() => pullLatestFromSupabase(true)}
            onScrollActivity={recordActivity}
          />
        </View>

        <View style={{ width: screenWidth, flex: 1 }}>
          <TrendsTab
            logsChronological={logsChronological}
            vehicleFilter={vehicleFilter}
            partialPayments={partialPayments}
            settlementHistory={settlementHistory}
            onAddPartialPayment={(amt, note, isoDate) =>
              runWriteAction(
                'Saving bit payment...',
                async () => {
                  if (IS_PROD) {
                    await addPartialPayment(amt, note, isoDate);
                  } else {
                    await applyLocalTestMutation((curr) => ({
                      ...curr,
                      partialPayments: [
                        {
                          id: `sb-bit-${Date.now()}`,
                          iso_date: isoDate || getTodayISTISO(),
                          amount: amt,
                          note: note || '',
                          created_at: new Date().toISOString(),
                        },
                        ...curr.partialPayments,
                      ],
                    }));
                  }
                },
                `Recorded ₹${amt} bit payment.`
              )
            }
            onDeletePartialPayment={(id) =>
              runWriteAction(
                'Removing bit payment...',
                async () => {
                  if (IS_PROD) {
                    await deletePartialPayment(id);
                  } else {
                    await applyLocalTestMutation((curr) => ({
                      ...curr,
                      partialPayments: curr.partialPayments.filter(
                        (p) => p.id !== id
                      ),
                    }));
                  }
                },
                'Removed bit payment.'
              )
            }
            onSettleCycle={(
              logIds,
              amount,
              mode,
              dateRangeLabel,
              activeBits,
              paidDate
            ) => {
              const effectivePaidDate = paidDate || getTodayISTISO();
              openConfirm(
                'warning',
                'Confirm Settlement?',
                `Settle ₹${amount.toLocaleString('en-IN')} (${mode.toUpperCase()}) for ${logIds.length} Jupiter refill(s) marked paid on ${formatDisplayDate(effectivePaidDate)}?`,
                'Confirm Settle',
                () =>
                  runWriteAction(
                    'Settling Jupiter cycle...',
                    async () => {
                      if (IS_PROD) {
                        await settleAbhijitCycle(
                          logIds,
                          amount,
                          mode,
                          dateRangeLabel,
                          activeBits
                        );
                      } else {
                        const cycleId = `sb-cyc-${Date.now()}`;
                        const bitIdSet = new Set(activeBits.map((b) => b.id));
                        const logIdSet = new Set(logIds);
                        await applyLocalTestMutation((curr) => ({
                          ...curr,
                          logs: curr.logs.map((l) =>
                            logIdSet.has(l.id)
                              ? { ...l, settled_cycle_id: cycleId }
                              : l
                          ),
                          partialPayments: curr.partialPayments.filter(
                            (p) => !bitIdSet.has(p.id)
                          ),
                          settlementHistory: [
                            {
                              id: cycleId,
                              settled_date: effectivePaidDate,
                              amount,
                              mode,
                              log_ids: logIds,
                              log_count: logIds.length,
                              date_range: dateRangeLabel,
                              bits_included: activeBits,
                              created_at: new Date().toISOString(),
                            },
                            ...curr.settlementHistory,
                          ],
                        }));
                      }
                    },
                    `Settled ₹${amount} cycle on ${formatDisplayDate(effectivePaidDate)}!`
                  )
              );
              return Promise.resolve();
            }
            }
            onRevertCycle={(cycle) =>
              runWriteAction(
                'Reverting settlement...',
                async () => {
                  if (IS_PROD) {
                    await revertSettlementCycle(cycle);
                  } else {
                    const logIdSet = new Set(cycle.log_ids || []);
                    const restoredBits = cycle.bits_included || [];
                    await applyLocalTestMutation((curr) => ({
                      ...curr,
                      logs: curr.logs.map((l) =>
                        logIdSet.has(l.id) ? { ...l, settled_cycle_id: null } : l
                      ),
                      partialPayments: [...restoredBits, ...curr.partialPayments],
                      settlementHistory: curr.settlementHistory.filter(
                        (c) => c.id !== cycle.id
                      ),
                    }));
                  }
                },
                `Reverted ${cycle.settled_date} settlement.`
              )
            }
            refreshing={isRefreshing}
            onRefresh={() => pullLatestFromSupabase(true)}
            onScrollActivity={recordActivity}
          />
        </View>

        <View style={{ width: screenWidth, flex: 1 }}>
          <ServiceDocsTab
            maintenanceLogs={activeMaintenance}
            vehicleDocs={vehicleDocs}
            onEditDocs={() => setDocsModalOpen(true)}
            onSyncReminders={handleSyncReminders}
            onEditLog={(item) => {
              setEditingLog(item);
              setLogModalDefaultType('maintenance');
              setLogModalOpen(true);
            }}
            onDeleteLog={handleDeleteLog}
            refreshing={isRefreshing}
            onRefresh={() => pullLatestFromSupabase(true)}
            onScrollActivity={recordActivity}
          />
        </View>

        <View style={{ width: screenWidth, flex: 1 }}>
          <HistoryTab
            logsNewestFirst={logsNewestFirst}
            vehicleFilter={vehicleFilter}
            onEditLog={(log) => {
              setEditingLog(log);
              setLogModalDefaultType('fuel');
              setLogModalOpen(true);
            }}
            onDeleteLog={handleDeleteLog}
            onBulkDeleteIds={handleBulkDeleteIds}
            refreshing={isRefreshing}
            onRefresh={() => pullLatestFromSupabase(true)}
            onScrollActivity={recordActivity}
          />
        </View>
      </ScrollView>

      <UndoToast
        label={
          undoItem
            ? `Deleted ${formatDisplayDate(undoItem.log_date)} (${undoItem.vehicle})`
            : null
        }
        onUndo={() => {
          if (!undoItem) return;
          const id = undoItem.id;
          setUndoItem(null);
          runWriteAction(
            'Restoring entry...',
            async () => {
              if (IS_PROD) {
                await restoreLog(id);
              } else {
                await applyLocalTestMutation((curr) => ({
                  ...curr,
                  logs: curr.logs.map((l) =>
                    l.id === id
                      ? { ...l, is_deleted: false, deleted_at: null }
                      : l
                  ),
                }));
              }
            },
            'Restored!'
          );
        }}
      />
      <CurvedBottomNav
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onPressCenterAction={() => {
          recordActivity();
          setQuickMenuOpen((v) => !v);
        }}
        isMenuOpen={quickMenuOpen}
      />

      <QuickActionMenu
        visible={quickMenuOpen}
        onClose={() => setQuickMenuOpen(false)}
        onAddFuel={() => {
          setEditingLog(null);
          setLogModalDefaultType('fuel');
          setLogModalOpen(true);
        }}
        onAddMaintenance={() => {
          setEditingLog(null);
          setLogModalDefaultType('maintenance');
          setLogModalOpen(true);
        }}
        onImportExcel={handleImportExcel}
        onExportExcel={handleExportExcel}
        onExportJsonBackup={handleExportJsonBackup}
        onSyncReminders={handleSyncReminders}
      />

      <LogModal
        visible={logModalOpen}
        onClose={() => {
          setLogModalOpen(false);
          setEditingLog(null);
        }}
        onSave={handleSaveLog}
        editingItem={editingLog}
        defaultType={logModalDefaultType}
        logsChronological={logsChronological}
      />

      <VehicleDocsModal
        visible={docsModalOpen}
        onClose={() => setDocsModalOpen(false)}
        docs={vehicleDocs}
        onSave={(updated) =>
          runWriteAction('Saving document dates...', async () => {
            const merged = { ...vehicleDocs, ...updated };
            if (IS_PROD) {
              await saveVehicleDocs(updated, user?.email);
            } else {
              await applyLocalTestMutation((curr) => ({
                ...curr,
                docs: merged,
              }));
            }
            await syncDocumentExpiryReminders(merged);
          }, 'Saved PUC/Insurance dates & reminders!')
        }
      />

      <RecycleBinModal
        visible={binModalOpen}
        onClose={() => setBinModalOpen(false)}
        deletedLogs={deletedLogs}
        onRestore={(id) => {
          openConfirm(
            'warning',
            'Restore Entry?',
            'Move this log back into your active MotoVault records?',
            'Restore',
            () =>
              runWriteAction(
                'Restoring entry...',
                async () => {
                  if (IS_PROD) {
                    await restoreLog(id);
                  } else {
                    await applyLocalTestMutation((curr) => ({
                      ...curr,
                      logs: curr.logs.map((l) =>
                        l.id === id
                          ? { ...l, is_deleted: false, deleted_at: null }
                          : l
                      ),
                    }));
                  }
                },
                'Restored.'
              )
          );
          return Promise.resolve();
        }}
        onRestoreAll={() => {
          openConfirm(
            'warning',
            'Restore All Entries?',
            `Restore all ${deletedLogs.length} item(s) from the Recycle Bin?`,
            'Restore All',
            () =>
              runWriteAction(
                'Restoring all entries...',
                async () => {
                  const ids = deletedLogs.map((d) => d.id);
                  if (IS_PROD) {
                    await restoreAllLogs(ids);
                  } else {
                    const idSet = new Set(ids);
                    await applyLocalTestMutation((curr) => ({
                      ...curr,
                      logs: curr.logs.map((l) =>
                        idSet.has(l.id)
                          ? { ...l, is_deleted: false, deleted_at: null }
                          : l
                      ),
                    }));
                  }
                },
                'Restored all entries!'
              )
          );
          return Promise.resolve();
        }}
        onPermanentDelete={(id) => {
          openConfirm(
            'full-delete',
            'Delete Permanently?',
            'This entry will be permanently erased and cannot be recovered.',
            'Delete Forever',
            () =>
              runWriteAction(
                'Deleting permanently...',
                async () => {
                  if (IS_PROD) {
                    await permanentDeleteLog(id);
                  } else {
                    await applyLocalTestMutation((curr) => ({
                      ...curr,
                      logs: curr.logs.filter((l) => l.id !== id),
                    }));
                  }
                },
                'Deleted permanently.'
              )
          );
          return Promise.resolve();
        }}
        onPermanentDeleteAll={() => {
          openConfirm(
            'full-delete',
            'Empty Entire Recycle Bin?',
            `All ${deletedLogs.length} deleted entry(ies) will be permanently removed.`,
            'Delete All',
            () =>
              runWriteAction(
                'Emptying Recycle Bin...',
                async () => {
                  const ids = deletedLogs.map((d) => d.id);
                  if (IS_PROD) {
                    await permanentDeleteAllLogs(ids);
                  } else {
                    const idSet = new Set(ids);
                    await applyLocalTestMutation((curr) => ({
                      ...curr,
                      logs: curr.logs.filter((l) => !idSet.has(l.id)),
                    }));
                  }
                },
                'Recycle Bin emptied.'
              )
          );
          return Promise.resolve();
        }}
      />

      <ProfileModal
        visible={profileOpen}
        onClose={() => setProfileOpen(false)}
        userEmail={user.email}
        userName={
          (user.user_metadata?.full_name as string | undefined) ||
          (user.user_metadata?.name as string | undefined) ||
          null
        }
        lastBackupIST={lastBackupIST}
        deletedCount={deletedLogs.length}
        onOpenRecycleBin={() => {
          setProfileOpen(false);
          setBinModalOpen(true);
        }}
        onRequestLogout={() => {
          setProfileOpen(false);
          openConfirm(
            'logout',
            'Sign Out of MotoVault?',
            'Are you sure you want to log out of your current session?',
            'Logout',
            () => logout(false)
          );
        }}
        onResetTestSandbox={!IS_PROD ? cloneProdIntoTestSandbox : undefined}
      />

      <CustomConfirmModal
        visible={confirmState.visible}
        variant={confirmState.variant}
        title={confirmState.title}
        message={confirmState.message}
        confirmLabel={confirmState.confirmLabel}
        onConfirm={confirmState.onConfirm}
        onCancel={() =>
          setConfirmState((prev) => ({ ...prev, visible: false }))
        }
      />
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <BiometricGate>
          <MotoVaultShell />
        </BiometricGate>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#020617',
  },
  stickyVehicleWrap: {
    backgroundColor: '#020617',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 4,
    borderBottomColor: '#0f172a',
    borderBottomWidth: 1,
  },
  stickyVehicleBar: {
    flexDirection: 'row',
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 16,
    padding: 4,
    gap: 4,
  },
  stickyVehPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 12,
    alignItems: 'center',
  },
  stickyVehPillActive: {
    backgroundColor: '#f59e0b',
  },
  stickyVehText: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '600',
  },
  stickyVehTextActive: {
    color: '#020617',
    fontWeight: '800',
  },
  pager: {
    flex: 1,
  },
  banner: {
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    borderBottomColor: 'rgba(16, 185, 129, 0.35)',
    borderBottomWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  bannerText: {
    color: '#6ee7b7',
    fontSize: 12,
    fontWeight: '700',
  },
});