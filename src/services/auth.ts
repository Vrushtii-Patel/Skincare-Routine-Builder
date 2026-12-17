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

import { setSignedInBefore } from './signedInMarker';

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