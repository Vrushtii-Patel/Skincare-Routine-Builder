/**
 * "Delete my account and data": removes the cloud copy first, then the sign-in account, then
 * everything this browser holds. Unlike Settings > Reset, which syncs deletions as tombstones
 * and keeps the account, nothing is left behind in Firestore.
 */

import { useStore } from '../store/useStore';
import { deleteRemoteUserData } from './db';
import { deleteAuthAccountService, signOutService } from './auth';
import { clearLastUid } from '../sync/cloudSyncEngine';
import { logError } from '../lib/safeLog';

export type DeleteAccountOutcome =
    | {
        ok: true;
        /** False when the data is gone but Firebase refused to remove the sign-in itself. */
        accountRemoved: boolean;
    }
    | { ok: false; reason: 'offline' | 'failed' };

export async function deleteAccountAndData(uid: string): Promise<DeleteAccountOutcome> {
    // A delete made offline is only queued, which would leave the data in the cloud.
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
        return { ok: false, reason: 'offline' };
    }

    // Stop the sync engine first, or it would write the data back as it is deleted.
    useStore.getState().setCloudSyncPaused(true);

    try {
        const deleted = await deleteRemoteUserData(uid);
        if (!deleted) throw new Error('Cloud storage is not available.');
    } catch (err) {
        logError('Cloud data deletion failed', err);
        useStore.getState().setCloudSyncPaused(false);
        return { ok: false, reason: 'failed' };
    }

    let accountRemoved = true;
    try {
        await deleteAuthAccountService();
    } catch (err) {
        accountRemoved = false;
        logError('Account removal failed', err);
        try {
            await signOutService();
        } catch {
            /* already signed out */
        }
    }

    const store = useStore.getState();
    store.setUser(null);
    store.resetLocalState();
    clearLastUid();
    // resetLocalState re-persists an empty profile; drop the stored entry altogether.
    useStore.persist.clearStorage();
    return { ok: true, accountRemoved };
}