import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { Data, upcomingReminders } from './model';

const CHANNEL = 'reminders';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

/** Asks the first time; returns whether reminders can be shown. */
export async function requestReminders(): Promise<boolean> {
  // Android 13+ only shows the question once a channel exists.
  if (Platform.OS === 'android')
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Reminders', importance: Notifications.AndroidImportance.HIGH });
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  return (await Notifications.requestPermissionsAsync()).granted;
}

async function replaceAll(data: Data) {
  if (!(await Notifications.getPermissionsAsync()).granted) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const r of upcomingReminders(data, new Date()))
    await Notifications.scheduleNotificationAsync({
      identifier: r.id,
      content: { title: r.title, body: r.body, sound: true },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL },
    });
}

// One run at a time, so two quick changes cannot mix their schedules.
let queue: Promise<void> = Promise.resolve();
export function syncReminders(data: Data) {
  queue = queue.then(() => replaceAll(data)).catch((e) => console.warn('Reminders could not be scheduled', e));
  return queue;
}
