/**
 * Pure merge of a remote snapshot with this device's unsynced changes.
 *
 * Products and check-ins share one rule. Each record has an event time: its `updatedAt`
 * for an edit, or the `deletedAt` of its tombstone for a deletion. When this device and the
 * cloud both changed the same record, the newer event wins, so an older edit or an older
 * deletion can never overwrite a newer one from another device. Ties go to the local change.
 *
 * Remote profile changes are applied unless this device changed the profile itself.
 */

import type { CheckInRecord, Product, Profile } from '../types';

/** id (product id or check-in date) -> ISO time it was deleted */
export type Tombstones = Record<string, string>;

export interface MergeablePayload {
    profile: Profile;
    products: Product[];
    checkIns: Record<string, CheckInRecord>;
    productDeletions: Tombstones;
    checkInDeletions: Tombstones;
}

export interface MergeableChanges {
    profile?: Profile;
    upsertProducts: Product[];
    /** Products this device deleted since the last sync (id -> deletedAt). */
    upsertDeletions: Tombstones;
    deleteProductIds: string[];
    removeDeletionIds: string[];
    upsertCheckIns: Record<string, CheckInRecord>;
    upsertCheckInDeletions: Tombstones;
    deleteCheckInDates: string[];
    removeCheckInDeletionIds: string[];
}

/** True when the local copy should replace the remote one. Missing timestamps count as oldest. */
export function localIsNewer(local: { updatedAt?: string }, remote: { updatedAt?: string } | undefined): boolean {
    if (!remote) return true;
    return (local.updatedAt ?? '') >= (remote.updatedAt ?? '');
}

/** Merges one collection (products or check-ins) keyed by id. */
export function mergeCollection<T extends { updatedAt?: string }>(
    remoteItems: Record<string, T>,
    remoteDeletions: Tombstones,
    localUpserts: Record<string, T>,
    localDeletions: Tombstones
): { items: Record<string, T>; deletions: Tombstones } {
    const items: Record<string, T> = { ...remoteItems };
    const deletions: Tombstones = { ...remoteDeletions };

    // Local edits: replace the remote copy only if nothing newer exists remotely.
    for (const [id, item] of Object.entries(localUpserts)) {
        const remoteEdit = items[id]?.updatedAt ?? '';
        const remoteDeletion = deletions[id] ?? '';
        const existsRemotely = id in items || id in deletions;
        const remoteTime = remoteDeletion > remoteEdit ? remoteDeletion : remoteEdit;
        if (!existsRemotely || (item.updatedAt ?? '') >= remoteTime) {
            items[id] = item;
            delete deletions[id];
        }
    }

    // Local deletions: apply only if nothing newer exists remotely.
    for (const [id, deletedAt] of Object.entries(localDeletions)) {
        const remoteEdit = items[id]?.updatedAt ?? '';
        const remoteDeletion = deletions[id] ?? '';
        const remoteTime = remoteDeletion > remoteEdit ? remoteDeletion : remoteEdit;
        if (deletedAt >= remoteTime) {
            delete items[id];
            deletions[id] = deletedAt;
        }
    }

    // A record and a tombstone for the same id can both reach here. Keep whichever is newer.
    for (const id of Object.keys(deletions)) {
        if (!(id in items)) continue;
        if ((items[id].updatedAt ?? '') > deletions[id]) delete deletions[id];
        else delete items[id];
    }

    return { items, deletions };
}

function byId<T extends { id: string }>(list: T[]): Record<string, T> {
    return Object.fromEntries(list.map((item) => [item.id, item]));
}

export function mergeRemoteData(remote: MergeablePayload, local: MergeableChanges): MergeablePayload {
    const products = mergeCollection(
        byId(remote.products),
        remote.productDeletions,
        byId(local.upsertProducts),
        local.upsertDeletions
    );
    const checkIns = mergeCollection(
        remote.checkIns,
        remote.checkInDeletions,
        local.upsertCheckIns,
        local.upsertCheckInDeletions
    );

    return {
        profile: local.profile ?? remote.profile,
        products: Object.values(products.items),
        checkIns: checkIns.items,
        productDeletions: products.deletions,
        checkInDeletions: checkIns.deletions,
    };
}