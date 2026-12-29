import { isRunningInExpoGo } from 'expo';
import { addDays, toDate, toKey } from './dates';
import type { Health } from './health';

const DISTANCE = 'HKQuantityTypeIdentifierDistanceWalkingRunning';
// Loaded only when used: the native part is missing in Expo Go and would crash it.
const kit = () => require('@kingstinct/react-native-healthkit') as typeof import('@kingstinct/react-native-healthkit');

// Apple requires asking before every first read. It only shows the question once.
const ask = () => kit().requestAuthorization({ toRead: [DISTANCE] });

export const health: Health = {
  name: 'Apple Health',
  supported: !isRunningInExpoGo(),
  connect: async () => {
    if (!kit().isHealthDataAvailable()) return 'missing';
    // Apple never tells an app that reading was refused, only that the question was answered.
    return (await ask()) ? 'connected' : 'failed';
  },
  readDays: async (from, to) => {
    await ask();
    const start = toDate(from);
    const days = await kit().queryStatisticsCollectionForQuantity(DISTANCE, ['cumulativeSum'], start, { day: 1 }, {
      unit: 'km',
      filter: { date: { startDate: start, endDate: toDate(addDays(to, 1)) } },
    });
    const out: Record<string, number> = {};
    for (const d of days) if (d.startDate && d.sumQuantity?.quantity) out[toKey(new Date(d.startDate))] = d.sumQuantity.quantity;
    return out;
  },
};
