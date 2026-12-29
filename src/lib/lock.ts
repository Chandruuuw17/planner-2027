import * as Auth from 'expo-local-authentication';

/** Whether the phone itself has a PIN, pattern, fingerprint or face set up. */
export const canLock = async () => (await Auth.getEnrolledLevelAsync()) !== Auth.SecurityLevel.NONE;

/** Fingerprint or face, with the phone's own PIN as the way in when those fail. */
export async function unlock(promptMessage: string): Promise<boolean> {
  // Turning off the phone's screen lock needs its PIN, so with none left
  // there is nothing to check, and refusing would shut the owner out for good.
  if (!(await canLock())) return true;
  return (await Auth.authenticateAsync({ promptMessage, cancelLabel: 'Cancel' })).success;
}
export const lockSupported = true;
