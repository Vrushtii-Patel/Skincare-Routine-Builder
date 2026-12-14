/**
 * Auth service: Google sign-in only.
 */

import {
  GoogleAuthProvider,
  deleteUser,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { getFirebase } from './firebase';

export interface UserSession {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
}

function toSession(user: User): UserSession {
  return {
    uid: user.uid,
    displayName: user.displayName ?? 'Skincare friend',
    email: user.email ?? '',
    photoURL: user.photoURL ?? undefined,
  };
}

const SIGNED_IN_BEFORE_KEY = 'skincare-signed-in-before';

/**
 * A small marker that this browser has signed in before. Firebase Auth (and its
 * third-party iframe script) only has to load on a device that might have a session
 * to restore, so first-time visitors don't download it on the landing page.
 */
export function hasSignedInBefore(): boolean {
  try {
    return window.localStorage.getItem(SIGNED_IN_BEFORE_KEY) === '1';
  } catch {
    return false;
  }
}

function setSignedInBefore(value: boolean): void {
  try {
    if (value) window.localStorage.setItem(SIGNED_IN_BEFORE_KEY, '1');
    else window.localStorage.removeItem(SIGNED_IN_BEFORE_KEY);
  } catch {
    /* storage unavailable: the next visit simply loads auth again */
  }
}

export async function signInWithGoogleService(): Promise<UserSession> {
  const fb = getFirebase();
  if (!fb) {
    throw new Error('Firebase is not configured. Add the VITE_FIREBASE_* keys to .env.');
  }
  const credential = await signInWithPopup(fb.auth, new GoogleAuthProvider());
  setSignedInBefore(true);
  return toSession(credential.user);
}

export async function signOutService(): Promise<void> {
  setSignedInBefore(false);
  const fb = getFirebase();
  if (fb) await signOut(fb.auth);
}

/**
 * Permanently deletes the signed-in Google-linked account from Firebase Auth. Firebase only
 * allows this shortly after a sign-in, so an older session is asked to confirm with Google
 * once more and the deletion is retried.
 */
export async function deleteAuthAccountService(): Promise<void> {
  const fb = getFirebase();
  const user = fb?.auth.currentUser;
  if (!fb || !user) return;
  try {
    await deleteUser(user);
  } catch (err) {
    if ((err as { code?: string } | null)?.code !== 'auth/requires-recent-login') throw err;
    await reauthenticateWithPopup(user, new GoogleAuthProvider());
    await deleteUser(user);
  }
  setSignedInBefore(false);
}

/** Fires on page load (restored session) and on every sign-in / sign-out. */
export function subscribeToAuth(callback: (user: UserSession | null) => void): () => void {
  const fb = getFirebase();
  if (!fb) {
    callback(null);
    return () => undefined;
  }
  return onAuthStateChanged(fb.auth, (user) => callback(user ? toSession(user) : null));
}