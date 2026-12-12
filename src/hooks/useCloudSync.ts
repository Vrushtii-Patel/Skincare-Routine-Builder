import { useEffect, useRef } from 'react';
import { useStore } from '../store/useStore';
import { subscribeToAuth } from '../services/auth';
import {
  fetchUserDataFromRemote,
  pushUserDataChanges,
  subscribeToUserData,
  syncUserDataToRemote,
  type UserDataChanges,
  type UserDataPayload,
} from '../services/db';

const DEBOUNCE_MS = 1000;
const LAST_UID_KEY = 'skincare-last-uid';

function readLastUid(): string | null {
  try {
    return window.localStorage.getItem(LAST_UID_KEY);
  } catch {
    return null;
  }
}

function writeLastUid(uid: string): void {
  try {
    window.localStorage.setItem(LAST_UID_KEY, uid);
  } catch {
    /* storage unavailable: the guard below just won't have a last uid */
  }
}

function pickData(state: ReturnType<typeof useStore.getState>): UserDataPayload {
  return { profile: state.profile, products: state.products, checkIns: state.checkIns };
}

/** JSON with sorted keys, so two objects that differ only in key order compare equal. */
function stableStringify(value: unknown): string {
  return JSON.stringify(value, (_key, v) => {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      return Object.fromEntries(
        Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b))
      );
    }
    return v;
  });
}

function sameValue(a: unknown, b: unknown): boolean {
  return stableStringify(a) === stableStringify(b);
}

function getChanges(previous: UserDataPayload, next: UserDataPayload): UserDataChanges {
  const previousProducts = new Map(previous.products.map((product) => [product.id, product]));
  const nextProductIds = new Set(next.products.map((product) => product.id));
  const upsertCheckIns: UserDataChanges['upsertCheckIns'] = {};

  for (const [date, record] of Object.entries(next.checkIns)) {
    if (!sameValue(previous.checkIns[date], record)) upsertCheckIns[date] = record;
  }

  return {
    profile: sameValue(previous.profile, next.profile) ? undefined : next.profile,
    upsertProducts: next.products.filter(
      (product) => !sameValue(previousProducts.get(product.id), product)
    ),
    deleteProductIds: previous.products
      .filter((product) => !nextProductIds.has(product.id))
      .map((product) => product.id),
    upsertCheckIns,
    deleteCheckInDates: Object.keys(previous.checkIns).filter(
      (date) => !(date in next.checkIns)
    ),
  };
}

function hasChanges(changes: UserDataChanges): boolean {
  return (
    changes.profile !== undefined ||
    changes.upsertProducts.length > 0 ||
    changes.deleteProductIds.length > 0 ||
    Object.keys(changes.upsertCheckIns).length > 0 ||
    changes.deleteCheckInDates.length > 0
  );
}

function mergeRemoteData(
  remote: UserDataPayload,
  localChanges: UserDataChanges
): UserDataPayload {
  const products = new Map(remote.products.map((product) => [product.id, product]));
  localChanges.deleteProductIds.forEach((id) => products.delete(id));
  localChanges.upsertProducts.forEach((product) => products.set(product.id, product));

  const checkIns = { ...remote.checkIns };
  localChanges.deleteCheckInDates.forEach((date) => delete checkIns[date]);
  Object.assign(checkIns, localChanges.upsertCheckIns);

  return {
    profile: localChanges.profile ?? remote.profile,
    products: Array.from(products.values()),
    checkIns,
  };
}

function isOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine;
}

/**
 * Mount once (in App). Keeps the Zustand store (source of truth in the UI)
 * and Firestore in sync:
 *  1. mirrors Firebase auth state into the store
 *  2. on sign-in: remote data wins; if the account is new, local data is uploaded,
 *     except demo data and data left behind by a different account
 *  3. listens for remote changes and debounces local writes
 */
export function useCloudSync(): void {
  const uid = useStore((state) => state.user?.uid);
  const activeUid = useRef<string | null>(null);

  // 1. Auth state -> store
  useEffect(() => {
    return subscribeToAuth((user) => {
      const state = useStore.getState();
      state.setUser(user);
      state.setAuthReady();
    });
  }, []);

  // 2 + 3. Initial reconcile, then live push
  useEffect(() => {
    if (!uid) {
      useStore.setState({ cloudSyncStatus: 'idle', cloudSyncError: null });
      return;
    }

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let unsubscribeStore: (() => void) | undefined;
    let unsubscribeRemote: (() => void) | undefined;
    let last: UserDataPayload | null = null;
    let initialized = false;
    let initializing: Promise<void> | null = null;
    let flushing: Promise<void> | null = null;
    let applyingRemote = false;
    let initialLocal: UserDataPayload;

    const setStatus = (
      status: 'idle' | 'syncing' | 'synced' | 'offline' | 'error',
      error: string | null = null
    ) => {
      const current = useStore.getState();
      if (
        status !== 'synced' &&
        current.cloudSyncStatus === status &&
        current.cloudSyncError === error
      ) {
        return;
      }
      useStore.setState({
        cloudSyncStatus: status,
        cloudSyncError: error,
        ...(status === 'synced' ? { lastCloudSyncAt: Date.now() } : {}),
      });
    };

    const setSynced = () => {
      setStatus(isOnline() ? 'synced' : 'offline');
    };

    const handleError = (error: unknown) => {
      console.error('Cloud sync failed:', error);
      if (!isOnline()) {
        setStatus('offline');
        return;
      }
      const message = error instanceof Error ? error.message : 'Unknown sync error.';
      setStatus('error', message);
    };

    const applyRemote = (remote: UserDataPayload, baseline: UserDataPayload) => {
      const localChanges = getChanges(baseline, pickData(useStore.getState()));
      const merged = mergeRemoteData(remote, localChanges);
      applyingRemote = true;
      useStore.setState({
        profile: merged.profile,
        products: merged.products,
        checkIns: merged.checkIns,
      });
      applyingRemote = false;
      last = remote;

      if (hasChanges(getChanges(remote, merged))) {
        setStatus(isOnline() ? 'syncing' : 'offline');
        if (timer) clearTimeout(timer);
        if (isOnline()) timer = setTimeout(() => void flush(), 0);
      } else {
        setSynced();
      }
    };

    const startRemoteListener = () => {
      if (unsubscribeRemote || cancelled) return;
      unsubscribeRemote = subscribeToUserData(
        uid,
        (remote) => {
          const base = last;
          if (cancelled || !base) return;
          // A missing profile document keeps the profile this device already has.
          applyRemote({ ...remote, profile: remote.profile ?? base.profile }, base);
        },
        (error) => {
          unsubscribeRemote?.();
          unsubscribeRemote = undefined;
          handleError(error);
        }
      );
    };

    const initialize = async (): Promise<void> => {
      if (initialized || initializing) return initializing ?? Promise.resolve();
      if (!isOnline()) {
        setStatus('offline');
        return;
      }
      setStatus('syncing');
      initializing = (async () => {
        const remote = await fetchUserDataFromRemote(uid);
        if (cancelled) return;

        if (remote) {
          applyRemote(remote, initialLocal);
        } else {
          const localData = pickData(useStore.getState());
          const uploaded = await syncUserDataToRemote(uid, localData);
          if (!uploaded) throw new Error('Cloud sync is unavailable. Check your connection and Firebase configuration.');
          if (cancelled) return;
          last = localData;
          initialized = true;
        }

        initialized = true;
        startRemoteListener();
        if (last && hasChanges(getChanges(last, pickData(useStore.getState())))) {
          setStatus('syncing');
          if (timer) clearTimeout(timer);
          timer = setTimeout(() => void flush(), 0);
        } else {
          setSynced();
        }
      })()
        .catch(handleError)
        .finally(() => {
          initializing = null;
        });
      return initializing;
    };

    const flush = async (): Promise<void> => {
      if (cancelled) return;
      if (!isOnline()) {
        setStatus('offline');
        return;
      }
      if (!initialized || !last) {
        await initialize();
        return;
      }
      if (flushing) return flushing;

      const next = pickData(useStore.getState());
      const changes = getChanges(last, next);
      if (!hasChanges(changes)) {
        startRemoteListener();
        setSynced();
        return;
      }

      setStatus('syncing');
      flushing = pushUserDataChanges(uid, changes)
        .then(() => {
          if (cancelled) return;
          last = next;
          startRemoteListener();
          setSynced();
        })
        .catch(handleError)
        .finally(() => {
          flushing = null;
        });
      return flushing;
    };

    // Never upload sample data from the demo to a real account.
    // Never carry another account's profile, shelf, or check-ins into this one
    // (a backstop for when sign-out didn't get to clear the store).
    const local = useStore.getState();
    const lastUid = activeUid.current ?? readLastUid();
    if (local.isGuest) {
      local.resetLocalState();
    } else if (lastUid && lastUid !== uid) {
      local.resetLocalState();
    }
    initialLocal = pickData(useStore.getState());
    // Record the account before fetching, so a rapid switch also clears this account's data.
    activeUid.current = uid;
    writeLastUid(uid);

    unsubscribeStore = useStore.subscribe((state, previousState) => {
      if (state.cloudSyncRequest !== previousState.cloudSyncRequest) {
        if (timer) clearTimeout(timer);
        void flush();
        return;
      }
      if (!sameValue(pickData(state), pickData(previousState))) {
        if (applyingRemote || !initialized || !last) return;
        if (!hasChanges(getChanges(last, pickData(state)))) return;

        if (timer) clearTimeout(timer);
        if (!isOnline()) {
          setStatus('offline');
          return;
        }
        setStatus('syncing');
        timer = setTimeout(() => void flush(), DEBOUNCE_MS);
      }
    });

    const handleOffline = () => {
      if (timer) clearTimeout(timer);
      setStatus('offline');
    };
    const handleOnline = () => {
      void flush();
    };
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    void initialize();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      unsubscribeStore?.();
      unsubscribeRemote?.();
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [uid]);
}