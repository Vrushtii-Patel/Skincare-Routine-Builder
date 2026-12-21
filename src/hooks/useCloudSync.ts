import { useEffect, useRef } from 'react';
import { useStore } from '../store/useStore';
import { hasSignedInBefore } from '../services/signedInMarker';

/**
 * Mount once (in App). Mirrors Firebase auth state into the store, then keeps the store and
 * Firestore in sync for the signed-in account (see sync/cloudSyncEngine.ts).
 *
 * The Firebase SDK and the sync engine are loaded with dynamic import(). Visitors who have
 * never signed in, and guests, never download them.
 */
export function useCloudSync(): void {
  const uid = useStore((state) => state.user?.uid);
  const activeUid = useRef<string | null>(null);

  // 1. Auth state -> store. First-time visitors skip Firebase Auth entirely (it is loaded on
  //    sign-in instead, see signInWithGoogleService); returning visitors restore their session.
  useEffect(() => {
    if (!hasSignedInBefore()) {
      useStore.getState().setAuthReady();
      return;
    }
    let unsubscribe: (() => void) | undefined;
    let cancelled = false;
    void import('../services/auth').then(({ subscribeToAuth }) => {
      if (cancelled) return;
      unsubscribe = subscribeToAuth((user) => {
        const state = useStore.getState();
        state.setUser(user);
        state.setAuthReady();
      });
    });
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  // 2. Sync for the signed-in account
  useEffect(() => {
    if (!uid) {
      activeUid.current = null;
      useStore.setState({ cloudSyncStatus: 'idle', cloudSyncError: null });
      return;
    }
    // Read the previous account before recording this one, as the engine's account-switch
    // check expects. Done synchronously so a quick account change is never missed.
    const previousUid = activeUid.current;
    activeUid.current = uid;
    let stop: (() => void) | undefined;
    let cancelled = false;
    void import('../sync/cloudSyncEngine').then(({ startCloudSync }) => {
      if (cancelled) return;
      stop = startCloudSync(uid, previousUid);
    });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [uid]);
}
