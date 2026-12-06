// src/components/modals/ProfileModal.tsx
import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import {
  X,
  User,
  Download,
  CheckCircle2,
  Database,
  RefreshCw,
  Shield,
  HardDrive,
  Trash2,
  LogOut,
} from 'lucide-react-native';
import { APP_VERSION, IS_PROD } from '../../config/env';
import {
  AppUpdateInfo,
  DownloadProgressState,
  checkForAppUpdate,
  downloadAndInstallApk,
} from '../../services/updateService';

interface ProfileModalProps {
  visible: boolean;
  onClose: () => void;
  userEmail?: string | null;
  userName?: string | null;
  lastBackupIST: string | null;
  onResetTestSandbox?: () => Promise<void>;
  deletedCount: number; onOpenRecycleBin: () => void; onRequestLogout: () => void;
}

export default function ProfileModal({
  visible,
  onClose,
  userEmail,
  userName,
  lastBackupIST,
  onResetTestSandbox,
  deletedCount,
  onOpenRecycleBin,
  onRequestLogout,
}: ProfileModalProps) {
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<AppUpdateInfo | null>(null);
  const [updateNotice, setUpdateNotice] = useState<string | null>(null);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [progress, setProgress] = useState<DownloadProgressState>({
    percent: 0,
    downloadedMB: '0.0',
    totalMB: '0.0',
  });
  const [resettingSandbox, setResettingSandbox] = useState(false);

  const displayName =
    userName ||
    (userEmail?.toLowerCase().includes('abhijit') ? 'Abhijit Das' : 'Aditya Das');

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    setUpdateError(null);
    setUpdateNotice(null);
    try {
      const info = await checkForAppUpdate();
      setUpdateInfo(info);
      if (!info.hasUpdate) {
        setUpdateNotice(`You're up to date — MotoVault v${APP_VERSION} is the latest build.`);
      }
    } catch (err: any) {
      setUpdateError(err?.message || 'Unable to check for updates.');
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleUpdateNow = async () => {
    if (!updateInfo?.apkUrl) return;
    setIsDownloading(true);
    setUpdateError(null);
    setProgress({
      percent: 0,
      downloadedMB: '0.0',
      totalMB: updateInfo.sizeMB,
    });

    try {
      await downloadAndInstallApk(
        updateInfo.apkUrl,
        updateInfo.sizeBytes,
        (state) => setProgress(state)
      );
    } catch (err: any) {
      setUpdateError(err?.message || 'Update failed.');
    } finally {
      setIsDownloading(false);
    }
  };

  const handleResetSandbox = () => {
    if (!onResetTestSandbox) return;
    Alert.alert(
      'Reset Test Sandbox?',
      'This will discard local test changes and reload fresh data from Prod (read-only).',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset Now',
          style: 'destructive',
          onPress: async () => {
            setResettingSandbox(true);
            try {
              await onResetTestSandbox();
              Alert.alert('Sandbox Synced', 'Test data refreshed from Prod.');
            } finally {
              setResettingSandbox(false);
            }
          },
        },
      ]
    );
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.avatarCircle}>
                <User color="#020617" size={20} />
              </View>
              <View>
                <Text style={styles.nameText}>{displayName}</Text>
                <Text style={styles.emailText} numberOfLines={1}>
                  {userEmail || 'Signed in'}
                </Text>
              </View>
            </View>
            {!isDownloading && (
              <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
                <X color="#94a3b8" size={18} />
              </TouchableOpacity>
            )}
          </View>

          {/* Updating Progress Screen */}
          {isDownloading ? (
            <View style={styles.progressScreen}>
              <ActivityIndicator size="large" color="#f59e0b" />
              <Text style={styles.progressTitle}>
                Downloading Update v{updateInfo?.latestVersion}
              </Text>
              <Text style={styles.progressSub}>
                {progress.downloadedMB} MB of {progress.totalMB} MB ({progress.percent}%)
              </Text>

              <View style={styles.progressBarTrack}>
                <View
                  style={[styles.progressBarFill, { width: `${progress.percent}%` }]}
                />
              </View>

              <Text style={styles.progressHint}>
                Android installer will open automatically once download finishes.
              </Text>
            </View>
          ) : (
            <>
              {/* Info Rows */}
              <View style={styles.infoBox}>
                <View style={styles.infoRow}>
                  <View style={styles.infoLabelRow}>
                    <Shield color="#34d399" size={15} />
                    <Text style={styles.infoLabel}>App Version</Text>
                  </View>
                  <Text style={styles.infoValue}>
                    v{APP_VERSION} ({IS_PROD ? 'PROD' : 'TEST SANDBOX'})
                  </Text>
                </View>

                <View style={styles.divider} />

                <View style={styles.infoRow}>
                  <View style={styles.infoLabelRow}>
                    <HardDrive color="#38bdf8" size={15} />
                    <Text style={styles.infoLabel}>Last Backup</Text>
                  </View>
                  <Text style={styles.infoValue}>
                    {lastBackupIST || 'No backup yet'}
                  </Text>
                </View>
              </View>

              {/* Update Prompt Card (Update Now / Later + MB Size) */}
              {updateInfo?.hasUpdate ? (
                <View style={styles.updatePromptBox}>
                  <View style={styles.updatePromptHeader}>
                    <Text style={styles.updatePromptTitle}>
                      Update Available · v{updateInfo.latestVersion}
                    </Text>
                    <View style={styles.sizePill}>
                      <Text style={styles.sizePillText}>{updateInfo.sizeMB} MB</Text>
                    </View>
                  </View>
                  <Text style={styles.releaseNotes}>{updateInfo.releaseNotes}</Text>

                  <View style={styles.updateChoiceRow}>
                    <TouchableOpacity
                      style={styles.laterBtn}
                      onPress={() => setUpdateInfo(null)}
                    >
                      <Text style={styles.laterBtnText}>Later</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.updateNowBtn}
                      onPress={handleUpdateNow}
                    >
                      <Download color="#020617" size={15} />
                      <Text style={styles.updateNowBtnText}>
                        Update Now ({updateInfo.sizeMB} MB)
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <TouchableOpacity
                  style={styles.actionBtn}
                  onPress={handleCheckUpdate}
                  disabled={checkingUpdate}
                >
                  {checkingUpdate ? (
                    <ActivityIndicator size="small" color="#f59e0b" />
                  ) : (
                    <Download color="#f59e0b" size={16} />
                  )}
                  <Text style={styles.actionBtnText}>
                    {checkingUpdate ? 'Checking for Updates...' : 'Update App'}
                  </Text>
                </TouchableOpacity>
              )}

              {updateNotice && (
                <View style={styles.noticeCard}>
                  <CheckCircle2 color="#34d399" size={16} />
                  <Text style={styles.noticeText}>{updateNotice}</Text>
                </View>
              )}

              {updateError && (
                <View style={styles.errorCard}>
                  <Text style={styles.errorText}>{updateError}</Text>
                </View>
              )}

              {/* Test-only Sandbox Reset */}
          {!IS_PROD && onResetTestSandbox && (
            <TouchableOpacity
              style={styles.sandboxBtn}
              onPress={handleResetSandbox}
              disabled={resettingSandbox}
            >
              {resettingSandbox ? (
                <ActivityIndicator size="small" color="#38bdf8" />
              ) : (
                <Database color="#38bdf8" size={15} />
              )}
              <Text style={styles.sandboxBtnText}>
                Reset Test Sandbox from Prod
              </Text>
            </TouchableOpacity>
          )}

          {/* Recycle Bin & Sign Out */}
          <View style={styles.bottomActionsRow}>
            <TouchableOpacity
              style={styles.binBtn}
              onPress={onOpenRecycleBin}
              activeOpacity={0.8}
            >
              <Trash2 color="#fb7185" size={15} />
              <Text style={styles.binBtnText}>
                Recycle Bin ({deletedCount})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.logoutBtn}
              onPress={onRequestLogout}
              activeOpacity={0.8}
            >
              <LogOut color="#fda4af" size={15} />
              <Text style={styles.logoutBtnText}>Sign Out</Text>
            </TouchableOpacity>
          </View>
        </>
      )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.82)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 24,
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  avatarCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#f59e0b',
    justifyContent: 'center',
    alignItems: 'center',
  },
  nameText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
  },
  emailText: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 1,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#020617',
    justifyContent: 'center',
    alignItems: 'center',
  },
  infoBox: {
    backgroundColor: '#020617',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  infoLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  infoLabel: {
    color: '#94a3b8',
    fontSize: 13,
    fontWeight: '600',
  },
  infoValue: {
    color: '#f8fafc',
    fontSize: 12,
    fontWeight: '700',
  },
  divider: {
    height: 1,
    backgroundColor: '#1e293b',
    marginVertical: 10,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderColor: 'rgba(245, 158, 11, 0.4)',
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 13,
  },
  actionBtnText: {
    color: '#fbbf24',
    fontSize: 14,
    fontWeight: '800',
  },
  updatePromptBox: {
    backgroundColor: 'rgba(245, 158, 11, 0.08)',
    borderColor: 'rgba(245, 158, 11, 0.35)',
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
  },
  updatePromptHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  updatePromptTitle: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
  },
  sizePill: {
    backgroundColor: '#f59e0b',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  sizePillText: {
    color: '#020617',
    fontSize: 11,
    fontWeight: '900',
  },
  releaseNotes: {
    color: '#cbd5e1',
    fontSize: 12,
    marginBottom: 12,
  },
  updateChoiceRow: {
    flexDirection: 'row',
    gap: 10,
  },
  laterBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#020617',
    borderColor: '#334155',
    borderWidth: 1,
    alignItems: 'center',
  },
  laterBtnText: {
    color: '#94a3b8',
    fontSize: 13,
    fontWeight: '700',
  },
  updateNowBtn: {
    flex: 2,
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#f59e0b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  updateNowBtnText: {
    color: '#020617',
    fontSize: 13,
    fontWeight: '900',
  },
  sandboxBtn: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
    borderColor: 'rgba(56, 189, 248, 0.3)',
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 11,
  },
  sandboxBtnText: {
    color: '#38bdf8',
    fontSize: 12,
    fontWeight: '700',
  },
  bottomActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  binBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(244, 63, 94, 0.1)',
    borderColor: 'rgba(244, 63, 94, 0.3)',
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 11,
  },
  binBtnText: {
    color: '#fda4af',
    fontSize: 12,
    fontWeight: '700',
  },
  logoutBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#020617',
    borderColor: '#334155',
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 11,
  },
  logoutBtnText: {
    color: '#e2e8f0',
    fontSize: 12,
    fontWeight: '700',
  },
  noticeCard: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderColor: 'rgba(52, 211, 153, 0.35)',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  noticeText: {
    color: '#6ee7b7',
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  errorCard: {
    marginTop: 10,
    backgroundColor: 'rgba(244, 63, 94, 0.12)',
    borderColor: 'rgba(244, 63, 94, 0.35)',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  errorText: {
    color: '#fda4af',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  progressScreen: {
    alignItems: 'center',
    paddingVertical: 18,
  },
  progressTitle: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
    marginTop: 14,
  },
  progressSub: {
    color: '#fbbf24',
    fontSize: 13,
    fontWeight: '700',
    marginTop: 4,
  },
  progressBarTrack: {
    width: '100%',
    height: 10,
    backgroundColor: '#020617',
    borderRadius: 6,
    overflow: 'hidden',
    marginTop: 14,
    borderColor: '#1e293b',
    borderWidth: 1,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#f59e0b',
  },
  progressHint: {
    color: '#94a3b8',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 12,
  },
});