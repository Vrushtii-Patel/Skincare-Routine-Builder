/**
 * Pure change detection for cloud sync: compares the local data with the last synced
 * snapshot and reports what must be written. No React, Firebase or clock access.
 */

import type { MergeableChanges, MergeablePayload, Tombstones } from './mergeRemote';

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

export function sameValue(a: unknown, b: unknown): boolean {
    return stableStringify(a) === stableStringify(b);
}

/** Tombstones that are new or changed in `next`. */
function diffTombstones(previous: Tombstones, next: Tombstones): Tombstones {
    const changed: Tombstones = {};
    for (const [id, deletedAt] of Object.entries(next)) {
        if (previous[id] !== deletedAt) changed[id] = deletedAt;
    }
    return changed;
}

/** Ids of tombstones that existed before but are gone now. */
function removedTombstones(previous: Tombstones, next: Tombstones): string[] {
    return Object.keys(previous).filter((id) => !(id in next));
}

export function getChanges(previous: MergeablePayload, next: MergeablePayload): MergeableChanges {
    const previousProducts = new Map(previous.products.map((product) => [product.id, product]));
    const nextProductIds = new Set(next.products.map((product) => product.id));
    const upsertCheckIns: MergeableChanges['upsertCheckIns'] = {};

    for (const [date, record] of Object.entries(next.checkIns)) {
        if (!sameValue(previous.checkIns[date], record)) upsertCheckIns[date] = record;
    }

    return {
        profile: sameValue(previous.profile, next.profile) ? undefined : next.profile,
        upsertProducts: next.products.filter(
            (product) => !sameValue(previousProducts.get(product.id), product)
        ),
        upsertDeletions: diffTombstones(previous.productDeletions, next.productDeletions),
        deleteProductIds: previous.products
            .filter((product) => !nextProductIds.has(product.id))
            .map((product) => product.id),
        removeDeletionIds: removedTombstones(previous.productDeletions, next.productDeletions),
        upsertCheckIns,
        upsertCheckInDeletions: diffTombstones(previous.checkInDeletions, next.checkInDeletions),
        deleteCheckInDates: Object.keys(previous.checkIns).filter((date) => !(date in next.checkIns)),
        removeCheckInDeletionIds: removedTombstones(previous.checkInDeletions, next.checkInDeletions),
    };
}

export function hasChanges(changes: MergeableChanges): boolean {
    return (
        changes.profile !== undefined ||
        changes.upsertProducts.length > 0 ||
        changes.deleteProductIds.length > 0 ||
        Object.keys(changes.upsertDeletions).length > 0 ||
        changes.removeDeletionIds.length > 0 ||
        Object.keys(changes.upsertCheckIns).length > 0 ||
        Object.keys(changes.upsertCheckInDeletions).length > 0 ||
        changes.removeCheckInDeletionIds.length > 0 ||
        changes.deleteCheckInDates.length > 0
    );
}