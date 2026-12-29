import { isRunningInExpoGo } from 'expo';
import { addDays, toDate } from './dates';
import type { Health } from './health';

// Loaded only when used: the native part is missing in Expo Go and would crash it.
const connectLib = () => require('react-native-health-connect') as typeof import('react-native-health-connect');

export const health: Health = {
  name: 'Health Connect',
  supported: !isRunningInExpoGo(),
  connect: async () => {
    const hc = connectLib();
    if ((await hc.getSdkStatus()) !== hc.SdkAvailabilityStatus.SDK_AVAILABLE) return 'missing';
    await hc.initialize();
    const granted = await hc.requestPermission([{ accessType: 'read', recordType: 'Distance' }]);
    return granted.some((p) => p.recordType === 'Distance') ? 'connected' : 'refused';
  },
  readDays: async (from, to) => {
    const hc = connectLib();
    await hc.initialize();
    const days = await hc.aggregateGroupByPeriod({
      recordType: 'Distance',
      timeRangeFilter: { operator: 'between', startTime: toDate(from).toISOString(), endTime: toDate(addDays(to, 1)).toISOString() },
      timeRangeSlicer: { period: 'DAYS', length: 1 },
    });
    const out: Record<string, number> = {};
    // startTime is the phone's local time here, such as "2027-01-05T00:00".
    for (const d of days) if (d.result.DISTANCE?.inKilometers) out[d.startTime.slice(0, 10)] = d.result.DISTANCE.inKilometers;
    return out;
  },
};
