/**
 * Pure merge of a remote snapshot with this device's unsynced changes.
 *
 * Products and check-ins carry an ISO `updatedAt`. When both the remote copy and a
 * local change touch the same record, the newer edit wins, so an older device cannot
 * overwrite a newer edit made on another device. Ties go to the local change.
 *
 * Deletions have no timestamp, so a local deletion still applies. Remote profile
 * changes are applied unless this device changed the profile itself.
 */

import type { CheckInRecord, Product, Profile } from '../types';

export interface MergeablePayload {
    profile: Profile;
    products: Product[];
    checkIns: Record<string, CheckInRecord>;
}

export interface MergeableChanges {
    profile?: Profile;
    upsertProducts: Product[];
    deleteProductIds: string[];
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
    local.deleteProductIds.forEach((id) => products.delete(id));
    local.upsertProducts.forEach((product) => {
        if (localIsNewer(product, products.get(product.id))) products.set(product.id, product);
    });

    const checkIns = { ...remote.checkIns };
    local.deleteCheckInDates.forEach((date) => delete checkIns[date]);
    Object.entries(local.upsertCheckIns).forEach(([date, record]) => {
        if (localIsNewer(record, checkIns[date])) checkIns[date] = record;
    });

    return {
        profile: local.profile ?? remote.profile,
        products: Array.from(products.values()),
        checkIns,
    };
}