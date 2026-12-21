import { useState } from 'react';
import { useStore } from '../store/useStore';
import { clearLastUid, readLastUid, writeLastUid } from '../lib/lastUid';
import { friendlySignInError, isCancelledSignIn } from '../lib/signInErrors';
import { logError } from '../lib/safeLog';

/**
 * The Firebase Auth service is loaded on first use (sign-in or sign-out), so it is not part of
 * the main bundle.
 */
export function useAuth() {
  const user = useStore((state) => state.user);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loginWithGoogle = async (): Promise<'today' | 'quiz' | 'stay' | null> => {
    setLoading(true);
    setError(null);
    try {
      const [{ signInWithGoogleService }, { fetchUserDataFromRemote }] = await Promise.all([
        import('../services/auth'),
        import('../services/db'),
      ]);
      const session = await signInWithGoogleService();
      const store = useStore.getState();
      const wasGuest = store.isGuest;
      const prevLastUid = readLastUid();
      const remote = await fetchUserDataFromRemote(session.uid);

      if (remote?.profile.isOnboarded) {
        useStore.setState({
          user: session,
          isGuest: false,
          isLocalOnly: false,
          profile: remote.profile,
          products: remote.products,
          checkIns: remote.checkIns,
          productDeletions: remote.productDeletions,
          checkInDeletions: remote.checkInDeletions,
        });
        writeLastUid(session.uid);
        return 'today';
      }

      if (wasGuest || (prevLastUid && prevLastUid !== session.uid)) {
        store.resetLocalState();
      }
      writeLastUid(session.uid);
      useStore.getState().setUser(session);
      return useStore.getState().profile.isOnboarded ? 'stay' : 'quiz';
    } catch (err) {
      if (!isCancelledSignIn(err)) {
        logError('Account sign-in', err);
        setError(friendlySignInError(err));
      }
      return null;
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    setLoading(true);
    try {
      const { signOutService } = await import('../services/auth');
      await signOutService();
      useStore.getState().setUser(null);
      // The data stays in the account's cloud copy. Wiping it locally and clearing the
      // last-UID marker stops the next person on this browser from inheriting or losing quiz data.
      useStore.getState().resetLocalState();
      clearLastUid();
    } catch (err) {
      logError('Sign-out failed', err);
      setError(err instanceof Error ? err.message : 'Sign-out failed');
    } finally {
      setLoading(false);
    }
  };

  return { user, isAuthenticated: !!user, loading, error, loginWithGoogle, logout };
}
