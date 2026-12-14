import { describe, it, expect } from 'vitest';
import { getChanges, hasChanges, sameValue } from '../syncDiff';
import type { MergeablePayload } from '../mergeRemote';
import type { Product } from '../../types';

const product = (id: string, name: string): Product => ({
    id, name, type: 'serum', ingredients: [], productForm: 'leave-on', openedOn: '',
    monthsValid: 12, bottle: 'dropper', color: '#C496A1', isCombinationProduct: false,
});

const base = (over: Partial<MergeablePayload> = {}): MergeablePayload => ({
    profile: { concerns: [], sensitive: false, excludedIngredients: [], isOnboarded: true },
    products: [product('p1', 'One')],
    checkIns: { '2026-12-01': { am: true, pm: false } },
    productDeletions: {},
    checkInDeletions: {},
    ...over,
});

describe('sameValue', () => {
    it('ignores key order', () => {
        expect(sameValue({ a: 1, b: 2 }, { b: 2, a: 1 })).toBe(true);
    });
    it('detects a changed value', () => {
        expect(sameValue({ a: 1 }, { a: 2 })).toBe(false);
    });
});

describe('getChanges', () => {
    it('reports nothing when the data is identical', () => {
        const changes = getChanges(base(), base());
        expect(hasChanges(changes)).toBe(false);
    });

    it('reports a changed product as an upsert', () => {
        const changes = getChanges(base(), base({ products: [product('p1', 'Renamed')] }));
        expect(changes.upsertProducts.map((p) => p.name)).toEqual(['Renamed']);
        expect(changes.deleteProductIds).toEqual([]);
    });

    it('reports a removed product as a delete', () => {
        const changes = getChanges(base(), base({ products: [] }));
        expect(changes.deleteProductIds).toEqual(['p1']);
    });

    it('reports a new and a changed check-in, and a removed check-in date', () => {
        const next = base({
            checkIns: {
                '2026-12-01': { am: true, pm: true },
                '2026-12-02': { am: false, pm: false },
            },
        });
        const changes = getChanges(base(), next);
        expect(Object.keys(changes.upsertCheckIns).sort()).toEqual(['2026-12-01', '2026-12-02']);

        const removed = getChanges(base(), base({ checkIns: {} }));
        expect(removed.deleteCheckInDates).toEqual(['2026-12-01']);
    });

    it('reports a profile change only when the profile differs', () => {
        const same = getChanges(base(), base());
        expect(same.profile).toBeUndefined();

        const changed = getChanges(base(), base({
            profile: { concerns: ['acne'], sensitive: false, excludedIngredients: [], isOnboarded: true },
        }));
        expect(changed.profile?.concerns).toEqual(['acne']);
    });

    it('records a new product deletion with its timestamp', () => {
        const changes = getChanges(base(), base({ products: [], productDeletions: { p1: '2026-12-05T00:00:00Z' } }));
        expect(changes.upsertDeletions).toEqual({ p1: '2026-12-05T00:00:00Z' });
        expect(changes.deleteProductIds).toEqual(['p1']);
        expect(hasChanges(changes)).toBe(true);
    });

    it('reports a cleared tombstone so it is removed from the cloud', () => {
        const changes = getChanges(
            base({ productDeletions: { p1: '2026-12-05T00:00:00Z' } }),
            base({ productDeletions: {} })
        );
        expect(changes.removeDeletionIds).toEqual(['p1']);
    });

    it('records a check-in deletion with its timestamp, and reports it as a delete', () => {
        const changes = getChanges(base(), base({ checkIns: {}, checkInDeletions: { '2026-12-01': '2026-12-05T00:00:00Z' } }));
        expect(changes.upsertCheckInDeletions).toEqual({ '2026-12-01': '2026-12-05T00:00:00Z' });
        expect(changes.deleteCheckInDates).toEqual(['2026-12-01']);
        expect(hasChanges(changes)).toBe(true);
    });
});