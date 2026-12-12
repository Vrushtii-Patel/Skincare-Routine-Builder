/**
 * Pure change detection for cloud sync: compares the local data with the last synced
 * snapshot and reports what must be written. No React, Firebase or clock access.
 */

import type { MergeableChanges, MergeablePayload } from './mergeRemote';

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
        deleteProductIds: previous.products
            .filter((product) => !nextProductIds.has(product.id))
            .map((product) => product.id),
        upsertCheckIns,
        deleteCheckInDates: Object.keys(previous.checkIns).filter(
            (date) => !(date in next.checkIns)
        ),
    };
}

export function hasChanges(changes: MergeableChanges): boolean {
    return (
        changes.profile !== undefined ||
        changes.upsertProducts.length > 0 ||
        changes.deleteProductIds.length > 0 ||
        Object.keys(changes.upsertCheckIns).length > 0 ||
        changes.deleteCheckInDates.length > 0
    );
}