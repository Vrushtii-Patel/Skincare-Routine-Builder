/**
 * Keeps the Zustand store and Firestore in sync for one signed-in account.
 *
 *  1. On start: remote data wins if the account exists; otherwise local data is uploaded
 *     (but never demo data, and never another account's data).
 *  2. While running: remote snapshots are merged in, and local edits are debounced and pushed.
 *
 * Call startCloudSync from a React effect (see hooks/useCloudSync.ts) and call the returned
 * function to stop. This module has no React dependency.
 */

import { useStore } from '../store/useStore';
import { logError } from '../lib/safeLog';
import { clearLastUid, readLastUid, writeLastUid } from '../lib/lastUid';
import { mergeRemoteData } from '../lib/mergeRemote';
import { getChanges, hasChanges, sameValue } from '../lib/syncDiff';
import {
    fetchUserDataFromRemote,
    pushUserDataChanges,
    subscribeToUserData,
    syncUserDataToRemote,
    type UserDataPayload,
} from '../services/db';

export { clearLastUid };

const DEBOUNCE_MS = 1000;

function pickData(state: ReturnType<typeof useStore.getState>): UserDataPayload {
    return {
        profile: state.profile,
        products: state.products,
        checkIns: state.checkIns,
        productDeletions: state.productDeletions,
        checkInDeletions: state.checkInDeletions,
    };
}

function isOnline(): boolean {
    return typeof navigator === 'undefined' || navigator.onLine;
}

/**
 * @param uid the signed-in account
 * @param previousUid the account this hook last synced, if known (for account-switch cleanup)
 * @returns a function that stops syncing
 */
export function startCloudSync(uid: string, previousUid: string | null): () => void {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let unsubscribeStore: (() => void) | undefined;
    let unsubscribeRemote: (() => void) | undefined;
    let last: UserDataPayload | null = null;
    let initialized = false;
    let initializing: Promise<void> | null = null;
    let flushing: Promise<void> | null = null;
    let flushPending = false;
    let remoteVersion = 0;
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
        logError('Cloud sync failed', error);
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
            productDeletions: merged.productDeletions,
            checkInDeletions: merged.checkInDeletions,
        });
        applyingRemote = false;
        remoteVersion += 1;
        last = remote;

        if (hasChanges(getChanges(remote, merged))) {
            setStatus(isOnline() ? 'syncing' : 'offline');
            if (flushing) {
                flushPending = true;
            } else {
                if (timer) clearTimeout(timer);
                if (isOnline()) timer = setTimeout(() => void flush(), 0);
            }
        } else {
            if (!flushing) setSynced();
        }
    };

    const startRemoteListener = () => {
        if (unsubscribeRemote || cancelled) return;
        unsubscribeRemote = subscribeToUserData(
            uid,
            (remote) => {
                const base = last;
                if (cancelled || !base || isPaused()) return;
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

    const isPaused = () => useStore.getState().cloudSyncPaused;

    const flush = async (): Promise<void> => {
        if (cancelled || isPaused()) return;
        if (!isOnline()) {
            setStatus('offline');
            return;
        }
        if (!initialized || !last) {
            await initialize();
            return;
        }
        if (flushing) {
            flushPending = true;
            return flushing;
        }

        const next = pickData(useStore.getState());
        const changes = getChanges(last, next);
        if (!hasChanges(changes)) {
            startRemoteListener();
            setSynced();
            return;
        }

        const flushRemoteVersion = remoteVersion;
        let hadError = false;
        setStatus('syncing');
        flushing = pushUserDataChanges(uid, changes)
            .then(() => {
                if (cancelled) return;
                // Only advance `last` if no remote snapshot superseded it while this write was in flight.
                if (remoteVersion === flushRemoteVersion) {
                    last = next;
                }
                startRemoteListener();
                if (last && hasChanges(getChanges(last, pickData(useStore.getState())))) {
                    flushPending = true;
                    setStatus(isOnline() ? 'syncing' : 'offline');
                } else if (!flushPending) {
                    setSynced();
                }
            })
            .catch((err) => {
                hadError = true;
                handleError(err);
            })
            .finally(() => {
                flushing = null;
                const shouldFlushAgain = !hadError && flushPending && !cancelled && !isPaused() && isOnline();
                flushPending = false;
                if (shouldFlushAgain) {
                    void flush();
                }
            });
        return flushing;
    };

    // Never upload sample data from the demo to a real account.
    // Never carry another account's profile, shelf, or check-ins into this one
    // (a backstop for when sign-out didn't get to clear the store).
    const local = useStore.getState();
    const lastUid = previousUid ?? readLastUid();
    if (local.isGuest) {
        local.resetLocalState();
    } else if (lastUid && lastUid !== uid) {
        local.resetLocalState();
    }
    initialLocal = pickData(useStore.getState());
    // Record the account before fetching, so a rapid switch also clears this account's data.
    writeLastUid(uid);

    unsubscribeStore = useStore.subscribe((state, previousState) => {
        if (state.cloudSyncRequest !== previousState.cloudSyncRequest) {
            if (timer) clearTimeout(timer);
            void flush();
            return;
        }
        if (!sameValue(pickData(state), pickData(previousState))) {
            if (applyingRemote || !initialized || !last || isPaused()) return;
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
}