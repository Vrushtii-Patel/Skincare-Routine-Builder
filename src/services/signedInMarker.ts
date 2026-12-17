/**
 * A small marker that this browser has signed in before. It lives in its own module so the
 * app can read it on every page load without importing Firebase Auth. Firebase Auth (and its
 * third-party iframe script) is only loaded on a device that might have a session to restore.
 */

const SIGNED_IN_BEFORE_KEY = 'skincare-signed-in-before';

export function hasSignedInBefore(): boolean {
  try {
    return window.localStorage.getItem(SIGNED_IN_BEFORE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSignedInBefore(value: boolean): void {
  try {
    if (value) window.localStorage.setItem(SIGNED_IN_BEFORE_KEY, '1');
    else window.localStorage.removeItem(SIGNED_IN_BEFORE_KEY);
  } catch {
    /* storage unavailable: the next visit simply loads auth again */
  }
}
