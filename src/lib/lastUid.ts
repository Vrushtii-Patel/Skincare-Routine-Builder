const LAST_UID_KEY = 'skincare-last-uid';

export function readLastUid(): string | null {
  try {
    return window.localStorage.getItem(LAST_UID_KEY);
  } catch {
    return null;
  }
}

export function writeLastUid(uid: string): void {
  try {
    window.localStorage.setItem(LAST_UID_KEY, uid);
  } catch {
    /* storage unavailable */
  }
}

/** Forget which account this browser last synced (used on sign-out and account deletion). */
export function clearLastUid(): void {
  try {
    window.localStorage.removeItem(LAST_UID_KEY);
  } catch {
    /* storage unavailable */
  }
}
