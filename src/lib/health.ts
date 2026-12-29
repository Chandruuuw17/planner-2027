// Which phone health service is used. health.ios.ts and health.android.ts
// replace this file on phones; this one serves the browser preview.

export type HealthResult = 'connected' | 'refused' | 'missing' | 'failed';
export type Health = {
  name: string;
  /** False in Expo Go and the browser, which cannot read health data. */
  supported: boolean;
  connect: () => Promise<HealthResult>;
  /** Km per local day, both dates included. Days without distance are left out. */
  readDays: (from: string, to: string) => Promise<Record<string, number>>;
};

export const health: Health = {
  name: 'your phone',
  supported: false,
  connect: async () => 'missing',
  readDays: async () => ({}),
};
