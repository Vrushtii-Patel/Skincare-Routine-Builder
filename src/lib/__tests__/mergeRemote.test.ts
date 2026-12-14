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
    productDeletions: {},
    checkInDeletions: {},
    ...over,
});

const noChanges: MergeableChanges = {
    upsertProducts: [],
    upsertDeletions: {},
    deleteProductIds: [],
    removeDeletionIds: [],
    upsertCheckIns: {},
    upsertCheckInDeletions: {},
    deleteCheckInDates: [],
    removeCheckInDeletionIds: [],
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

describe('mergeRemoteData: product deletions carry timestamps', () => {
    it('applies a local deletion that is newer than the remote copy', () => {
        const merged = mergeRemoteData(
            remote({ products: [product('p1', 'Gone', '2026-12-01T10:00:00Z')] }),
            { ...noChanges, upsertDeletions: { p1: '2026-12-02T10:00:00Z' } }
        );
        expect(merged.products).toEqual([]);
        expect(merged.productDeletions).toEqual({ p1: '2026-12-02T10:00:00Z' });
    });

    it('does not let a local delete overwrite a newer remote edit (the lost-delete case)', () => {
        const merged = mergeRemoteData(
            remote({ products: [product('p1', 'Renamed on laptop', '2026-12-03T09:00:00Z')] }),
            { ...noChanges, upsertDeletions: { p1: '2026-12-02T10:00:00Z' } }
        );
        expect(merged.products.map((p) => p.name)).toEqual(['Renamed on laptop']);
        expect(merged.productDeletions).toEqual({});
    });

    it('does not resurrect a product that a newer remote deletion removed', () => {
        const merged = mergeRemoteData(
            remote({ productDeletions: { p1: '2026-12-03T09:00:00Z' } }),
            { ...noChanges, upsertProducts: [product('p1', 'Edited offline', '2026-12-02T10:00:00Z')] }
        );
        expect(merged.products).toEqual([]);
        expect(merged.productDeletions).toEqual({ p1: '2026-12-03T09:00:00Z' });
    });

    it('brings back a product when a local edit is newer than the remote deletion', () => {
        const merged = mergeRemoteData(
            remote({ productDeletions: { p1: '2026-12-02T10:00:00Z' } }),
            { ...noChanges, upsertProducts: [product('p1', 'Edited after deleting', '2026-12-03T10:00:00Z')] }
        );
        expect(merged.products.map((p) => p.name)).toEqual(['Edited after deleting']);
        expect(merged.productDeletions).toEqual({});
    });

    it('applies a remote deletion to a product this device has not changed', () => {
        const merged = mergeRemoteData(
            remote({ productDeletions: { p1: '2026-12-03T09:00:00Z' } }),
            noChanges
        );
        expect(merged.products).toEqual([]);
        expect(merged.productDeletions).toEqual({ p1: '2026-12-03T09:00:00Z' });
    });
});

describe('mergeRemoteData: check-in deletions carry timestamps', () => {
    const checkIn = (updatedAt: string) => ({ am: true, pm: false, updatedAt });

    it('does not let an older local check-in deletion remove a newer remote check-in', () => {
        const merged = mergeRemoteData(
            remote({ checkIns: { '2026-12-01': checkIn('2026-12-03T09:00:00Z') } }),
            { ...noChanges, upsertCheckInDeletions: { '2026-12-01': '2026-12-02T10:00:00Z' } }
        );
        expect(merged.checkIns['2026-12-01']).toBeDefined();
        expect(merged.checkInDeletions).toEqual({});
    });

    it('applies a local check-in deletion that is newer than the remote record', () => {
        const merged = mergeRemoteData(
            remote({ checkIns: { '2026-12-01': checkIn('2026-12-01T09:00:00Z') } }),
            { ...noChanges, upsertCheckInDeletions: { '2026-12-01': '2026-12-02T10:00:00Z' } }
        );
        expect(merged.checkIns['2026-12-01']).toBeUndefined();
        expect(merged.checkInDeletions).toEqual({ '2026-12-01': '2026-12-02T10:00:00Z' });
    });

    it('does not bring back a check-in that a newer remote deletion removed', () => {
        const merged = mergeRemoteData(
            remote({ checkInDeletions: { '2026-12-01': '2026-12-03T09:00:00Z' } }),
            { ...noChanges, upsertCheckIns: { '2026-12-01': checkIn('2026-12-02T10:00:00Z') } }
        );
        expect(merged.checkIns['2026-12-01']).toBeUndefined();
        expect(merged.checkInDeletions).toEqual({ '2026-12-01': '2026-12-03T09:00:00Z' });
    });
});

describe('mergeRemoteData: other behaviour is unchanged', () => {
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