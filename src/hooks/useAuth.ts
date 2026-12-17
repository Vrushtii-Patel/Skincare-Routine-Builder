import { useState } from 'react';
import { useStore } from '../store/useStore';

/**
 * The Firebase Auth service is loaded on first use (sign-in or sign-out), so it is not part of
 * the main bundle.
 */
export function useAuth() {
  const user = useStore((state) => state.user);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The store's user is set by onAuthStateChanged (see useCloudSync),
  // so these only trigger the Firebase calls.
  const loginWithGoogle = async () => {
    setLoading(true);
    setError(null);
    try {
      const { signInWithGoogleService } = await import('../services/auth');
      const session = await signInWithGoogleService();
      // The auth listener may not be running yet on a first-time visit, so set the user directly.
      useStore.getState().setUser(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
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
      // The data stays in the account's cloud copy. Wiping it locally stops the
      // next person on this browser from seeing it (or uploading it to their own account).
      useStore.getState().resetLocalState();
    } finally {
      setLoading(false);
    }
  };

  return { user, isAuthenticated: !!user, loading, error, loginWithGoogle, logout };
}
