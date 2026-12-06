// src/services/notificationService.ts
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { VehicleDocs } from '../types/motovault';
import { formatDisplayDate } from '../utils/calculations';

const CUSTOM_CHANNEL_ID = 'motovault-alerts-v2';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function ensureNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CUSTOM_CHANNEL_ID, {
      name: 'MotoVault Vehicle & Service Alerts',
      description: 'Custom PUC, Insurance, and Maintenance alerts for MotoVault',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 180, 120, 280],
      lightColor: '#f59e0b',
      enableLights: true,
      enableVibrate: true,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    });
  }

  const existing = await Notifications.getPermissionsAsync();
  if (existing.granted) return true;

  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

function parseReminderDate(yyyyMmDd: string, daysBefore: number): Date | null {
  if (!yyyyMmDd) return null;
  const parts = yyyyMmDd.split('-').map(Number);
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return null;

  const target = new Date(parts[0], parts[1] - 1, parts[2] - daysBefore, 9, 0, 0);
  if (target.getTime() <= Date.now()) return null;
  return target;
}

export async function syncDocumentExpiryReminders(
  docs: VehicleDocs
): Promise<number> {
  const granted = await ensureNotificationPermissions();
  if (!granted) return 0;

  await Notifications.cancelAllScheduledNotificationsAsync();

  const reminders: Array<{
    title: string;
    subtitle: string;
    body: string;
    expiryIso: string;
    daysBefore: number;
  }> = [
    {
      title: '🏍️ Apache RTR 160 4V · PUC Renewal',
      subtitle: '7-Day Expiry Alert',
      body: `PUC certificate expires on ${formatDisplayDate(docs.apache_puc)}. Renew before expiry to avoid fines.`,
      expiryIso: docs.apache_puc,
      daysBefore: 7,
    },
    {
      title: '🛡️ Apache RTR 160 4V · Insurance Alert',
      subtitle: '15-Day Expiry Alert',
      body: `Motor insurance expires on ${formatDisplayDate(docs.apache_insurance)}.`,
      expiryIso: docs.apache_insurance,
      daysBefore: 15,
    },
    {
      title: '🛵 TVS Jupiter · PUC Renewal',
      subtitle: '7-Day Expiry Alert',
      body: `Abhijit's Jupiter PUC expires on ${formatDisplayDate(docs.jupiter_puc)}.`,
      expiryIso: docs.jupiter_puc,
      daysBefore: 7,
    },
    {
      title: '🛡️ TVS Jupiter · Insurance Alert',
      subtitle: '15-Day Expiry Alert',
      body: `Abhijit's Jupiter insurance expires on ${formatDisplayDate(docs.jupiter_insurance)}.`,
      expiryIso: docs.jupiter_insurance,
      daysBefore: 15,
    },
  ];

  let scheduledCount = 0;
  for (const r of reminders) {
    const triggerDate = parseReminderDate(r.expiryIso, r.daysBefore);
    if (!triggerDate) continue;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: r.title,
        subtitle: r.subtitle,
        body: r.body,
        color: '#f59e0b',
        sound: true,
        priority: Notifications.AndroidNotificationPriority.MAX,
        ...(Platform.OS === 'android' ? { channelId: CUSTOM_CHANNEL_ID } : {}),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
      },
    });
    scheduledCount++;
  }

  return scheduledCount;
}