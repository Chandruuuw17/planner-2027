import type { Data } from './model';

// The browser preview has no phone reminders.
export const requestReminders = async () => false;
export const syncReminders = async (_: Data) => {};
