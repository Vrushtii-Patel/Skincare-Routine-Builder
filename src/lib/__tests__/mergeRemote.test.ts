import { describe, it, expect } from 'vitest';
import { mergeRemoteData, localIsNewer, type MergeableChanges, type MergeablePayload } from '../mergeRemote';
import type { Product } from '../../types';

const product = (id: string, name: string, updatedAt?: string): Product => ({
    id, name, type: 'serum', ingredients: [], productForm: 'leave-on', openedOn: '',
    monthsValid: 12, bottle: 'dropper', color: '#C496A1', isCombinationProduct: false, updatedAt,
});

const remote = (over: Partial<MergeablePayload> = {}): MergeablePayload => ({
    profile: { concerns: ['barrier'], sensitive: false, excludedIngredients: [], isOnboarded: true },
    products: [],
    checkIns: {},
    ...over,
});

const noChanges: MergeableChanges = {
    upsertProducts: [], deleteProductIds: [], upsertCheckIns: {}, deleteCheckInDates: [],
};

describe('mergeRemoteData: newer edit wins', () => {
    it('keeps a newer local product edit over an older remote copy', () => {
        const merged = mergeRemoteData(
            remote({ products: [product('p1', 'Old name', '2026-12-01T10:00:00Z')] }),
            { ...noChanges, upsertProducts: [product('p1', 'New name', '2026-12-02T10:00:00Z')] }
        );
        expect(merged.products[0].name).toBe('New name');
    });

    it('keeps a newer remote product edit over an older local change (the lost-update case)', () => {
        const merged = mergeRemoteData(
            remote({ products: [product('p1', 'Edited on laptop', '2026-12-03T09:00:00Z')] }),
            { ...noChanges, upsertProducts: [product('p1', 'Edited on phone earlier', '2026-12-02T10:00:00Z')] }
        );
        expect(merged.products[0].name).toBe('Edited on laptop');
    });

    it('lets the local change win a tie', () => {
        const merged = mergeRemoteData(
            remote({ products: [product('p1', 'Remote', '2026-12-01T10:00:00Z')] }),
            { ...noChanges, upsertProducts: [product('p1', 'Local', '2026-12-01T10:00:00Z')] }
        );
        expect(merged.products[0].name).toBe('Local');
    });

    it('treats records without timestamps as oldest, so legacy data still syncs', () => {
        const merged = mergeRemoteData(
            remote({ products: [product('p1', 'Remote')] }),
            { ...noChanges, upsertProducts: [product('p1', 'Local')] }
        );
        expect(merged.products[0].name).toBe('Local');
    });

    it('keeps a newer remote check-in over an older local one', () => {
        const merged = mergeRemoteData(
            remote({ checkIns: { '2026-12-01': { am: true, pm: true, updatedAt: '2026-12-01T22:00:00Z' } } }),
            { ...noChanges, upsertCheckIns: { '2026-12-01': { am: true, pm: false, updatedAt: '2026-12-01T08:00:00Z' } } }
        );
        expect(merged.checkIns['2026-12-01']).toMatchObject({ pm: true });
    });
});

describe('mergeRemoteData: other behaviour is unchanged', () => {
    it('still applies a local deletion', () => {
        const merged = mergeRemoteData(
            remote({ products: [product('p1', 'Gone', '2026-12-01T10:00:00Z')] }),
            { ...noChanges, deleteProductIds: ['p1'] }
        );
        expect(merged.products).toEqual([]);
    });

    it('keeps remote products that this device did not touch', () => {
        const merged = mergeRemoteData(
            remote({ products: [product('p1', 'Untouched', '2026-12-01T10:00:00Z'), product('p2', 'Other')] }),
            { ...noChanges, upsertProducts: [product('p2', 'Other edited', '2026-12-02T10:00:00Z')] }
        );
        expect(merged.products.map((p) => p.name).sort()).toEqual(['Other edited', 'Untouched']);
    });

    it('keeps the local profile when this device changed it', () => {
        const local = { concerns: ['acne' as const], sensitive: true, excludedIngredients: [], isOnboarded: true };
        const merged = mergeRemoteData(remote(), { ...noChanges, profile: local });
        expect(merged.profile).toEqual(local);
    });
});

describe('localIsNewer', () => {
    it('compares ISO timestamps', () => {
        expect(localIsNewer({ updatedAt: '2026-12-02T00:00:00Z' }, { updatedAt: '2026-12-01T00:00:00Z' })).toBe(true);
        expect(localIsNewer({ updatedAt: '2026-12-01T00:00:00Z' }, { updatedAt: '2026-12-02T00:00:00Z' })).toBe(false);
        expect(localIsNewer({}, undefined)).toBe(true);
    });
});