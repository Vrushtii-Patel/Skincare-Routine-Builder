/**
 * Pure merge of a remote snapshot with this device's unsynced changes.
 *
 * Every product has an event time: its `updatedAt` for an edit, or the `deletedAt` of its
 * tombstone for a deletion. When this device and the cloud both changed the same product,
 * the newer event wins, so neither an older edit nor an older deletion can overwrite a newer
 * one from another device. Ties go to the local change. Check-ins use the same rule.
 *
 * Remote profile changes are applied unless this device changed the profile itself.
 */

import type { CheckInRecord, Product, Profile } from '../types';

/** product id -> ISO time it was deleted */
export type Tombstones = Record<string, string>;

export interface MergeablePayload {
    profile: Profile;
    products: Product[];
    checkIns: Record<string, CheckInRecord>;
    productDeletions: Tombstones;
}

export interface MergeableChanges {
    profile?: Profile;
    upsertProducts: Product[];
    /** Products this device deleted since the last sync (id -> deletedAt). */
    upsertDeletions: Tombstones;
    deleteProductIds: string[];
    removeDeletionIds: string[];
    upsertCheckIns: Record<string, CheckInRecord>;
    deleteCheckInDates: string[];
}

/** True when the local copy should replace the remote one. Missing timestamps count as oldest. */
export function localIsNewer(local: { updatedAt?: string }, remote: { updatedAt?: string } | undefined): boolean {
    if (!remote) return true;
    return (local.updatedAt ?? '') >= (remote.updatedAt ?? '');
}

export function mergeRemoteData(remote: MergeablePayload, local: MergeableChanges): MergeablePayload {
    const products = new Map(remote.products.map((product) => [product.id, product]));
    const deletions: Tombstones = { ...remote.productDeletions };

    // Local edits: a product replaces the remote copy only if nothing newer exists remotely.
    local.upsertProducts.forEach((product) => {
        const remoteEdit = products.get(product.id)?.updatedAt ?? '';
        const remoteDeletion = deletions[product.id];
        const remoteTime = remoteDeletion !== undefined && remoteDeletion > remoteEdit ? remoteDeletion : remoteEdit;
        const existsRemotely = products.has(product.id) || remoteDeletion !== undefined;
        if (!existsRemotely || (product.updatedAt ?? '') >= remoteTime) {
            products.set(product.id, product);
            delete deletions[product.id];
        }
    });

    // Local deletions: a deletion applies only if nothing newer exists remotely.
    Object.entries(local.upsertDeletions).forEach(([id, deletedAt]) => {
        const remoteEdit = products.get(id)?.updatedAt ?? '';
        const remoteDeletion = deletions[id] ?? '';
        const remoteTime = remoteDeletion > remoteEdit ? remoteDeletion : remoteEdit;
        if (deletedAt >= remoteTime) {
            products.delete(id);
            deletions[id] = deletedAt;
        }
    });

    // A product and a tombstone for the same id can both reach here. Keep whichever is newer.
    for (const id of Object.keys(deletions)) {
        const product = products.get(id);
        if (product && (product.updatedAt ?? '') > deletions[id]) {
            delete deletions[id];
        } else if (product) {
            products.delete(id);
        }
    }

    const checkIns = { ...remote.checkIns };
    Object.entries(local.upsertCheckIns).forEach(([date, record]) => {
        if (localIsNewer(record, checkIns[date])) checkIns[date] = record;
    });
    local.deleteCheckInDates.forEach((date) => delete checkIns[date]);

    return {
        profile: local.profile ?? remote.profile,
        products: Array.from(products.values()),
        checkIns,
        productDeletions: deletions,
    };
}