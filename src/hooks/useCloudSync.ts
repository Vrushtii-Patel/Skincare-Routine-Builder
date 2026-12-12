import { useEffect, useRef } from 'react';
import { useStore } from '../store/useStore';
import { hasSignedInBefore, subscribeToAuth } from '../services/auth';
import { startCloudSync } from '../sync/cloudSyncEngine';

/**
 * Mount once (in App). Mirrors Firebase auth state into the store, then keeps the store and
 * Firestore in sync for the signed-in account (see sync/cloudSyncEngine.ts).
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
    return subscribeToAuth((user) => {
      const state = useStore.getState();
      state.setUser(user);
      state.setAuthReady();
    });
  }, []);

  // 2. Sync for the signed-in account
  useEffect(() => {
    if (!uid) {
      useStore.setState({ cloudSyncStatus: 'idle', cloudSyncError: null });
      return;
    }
    const stop = startCloudSync(uid, activeUid.current);
    // Recorded after the engine's account-switch check, which reads the previous value.
    activeUid.current = uid;
    return stop;
  }, [uid]);
}