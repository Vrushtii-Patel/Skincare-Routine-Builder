import { describe, it, expect, beforeEach } from 'vitest';
import { validateImport, validateProduct, validateProfile } from '../validateImport';
import { getActiveStatuses } from '../reproductivePolicy';
import { mergeRemoteData } from '../mergeRemote';
import { useStore } from '../../store/useStore';

const goodProduct = {
    id: 'p1',
    name: 'Gentle Cleanser',
    type: 'cleanser',
    ingredients: ['glycerin'],
    productForm: 'rinse-off',
    openedOn: '2026-10-01',
    monthsValid: 12,
    bottle: 'pump',
    color: '#fff',
    isCombinationProduct: false,
};

describe('validateProduct', () => {
    it('accepts a well-formed product', () => {
        expect(validateProduct(goodProduct)).toMatchObject({ id: 'p1', type: 'cleanser' });
    });

    it.each([
        ['empty object', {}],
        ['null', null],
        ['missing ingredients', { ...goodProduct, ingredients: undefined }],
        ['ingredients not strings', { ...goodProduct, ingredients: [1, 2] }],
        ['unknown type', { ...goodProduct, type: 'potion' }],
        ['blank name', { ...goodProduct, name: '  ' }],
        ['slash in id', { ...goodProduct, id: 'folder/product' }],
        ['dot id', { ...goodProduct, id: '.' }],
        ['double-dot id', { ...goodProduct, id: '..' }],
    ])('rejects %s', (_label, raw) => {
        expect(validateProduct(raw)).toBeNull();
    });

    it('fills safe defaults for bad optional fields', () => {
        const p = validateProduct({ ...goodProduct, bottle: 'barrel', monthsValid: -3, openedOn: 'yesterday' });
        expect(p).toMatchObject({ bottle: 'jar', monthsValid: 12, openedOn: '' });
    });

    it('accepts valid nested direction fields', () => {
        const p = validateProduct({
            ...goodProduct,
            directions: {
                source: 'clinician',
                nightsPerWeek: 2,
                fixedDays: ['mon', 'thu'],
                time: 'PM',
                directedTogetherWith: ['p2'],
            },
        });

        expect(p?.directions).toEqual({
            source: 'clinician',
            nightsPerWeek: 2,
            fixedDays: ['mon', 'thu'],
            time: 'PM',
            directedTogetherWith: ['p2'],
        });
    });

    it.each([
        ['invalid source', { source: 'prescriber' }],
        ['negative frequency', { source: 'label', nightsPerWeek: -1 }],
        ['frequency above seven', { source: 'label', nightsPerWeek: 8 }],
        ['fractional frequency', { source: 'label', nightsPerWeek: 1.5 }],
        ['invalid fixed weekday', { source: 'clinician', fixedDays: ['monday'] }],
        ['duplicate fixed weekdays', { source: 'clinician', fixedDays: ['mon', 'mon'] }],
        ['fixed days without clinician source', { source: 'label', fixedDays: ['mon'] }],
        ['invalid time', { source: 'label', time: 'night' }],
        ['invalid directed-together list', { source: 'clinician', directedTogetherWith: [1] }],
    ])('rejects product with %s directions', (_label, directions) => {
        expect(validateProduct({ ...goodProduct, directions })).toBeNull();
    });
});

describe('validateImport', () => {
    it('rejects non-objects and files with nothing usable', () => {
        expect(validateImport(null)).toBeNull();
        expect(validateImport([1, 2])).toBeNull();
        expect(validateImport({ products: [{}, null] })).toBeNull();
    });

    it('skips bad and duplicate products but keeps good ones', () => {
        const r = validateImport({ products: [goodProduct, {}, goodProduct, null] });
        expect(r?.products).toHaveLength(1);
        expect(r?.skippedProducts).toBe(3);
    });

    it('skips products with invalid scheduling directions', () => {
        const r = validateImport({
            products: [
                goodProduct,
                { ...goodProduct, id: 'p2', directions: { source: 'clinician', fixedDays: ['funday'] } },
            ],
        });

        expect(r?.products).toHaveLength(1);
        expect(r?.products?.[0].id).toBe('p1');
        expect(r?.skippedProducts).toBe(1);
    });

    it('ignores check-ins that are arrays or have non-date keys', () => {
        expect(validateImport({ profile: { sensitive: true }, checkIns: [1, 2] })?.checkIns).toBeUndefined();
        const r = validateImport({ checkIns: { '2026-12-01': { am: true }, nope: { am: true } } });
        expect(Object.keys(r?.checkIns ?? {})).toEqual(['2026-12-01']);
        expect(r?.skippedCheckIns).toBe(1);
    });
});

describe('store.importData', () => {
    beforeEach(() => useStore.getState().resetLocalState());

    it('refuses a file whose products are all malformed and keeps the current shelf', () => {
        useStore.getState().enterGuestMode();
        const before = useStore.getState().products.length;
        const res = useStore.getState().importData(JSON.stringify({ products: [{}, null] }));
        expect(res.success).toBe(false);
        expect(useStore.getState().products).toHaveLength(before);
    });

    it('imports valid data from an exported-style wrapper and reports skipped items', () => {
        const res = useStore
            .getState()
            .importData(JSON.stringify({ data: { products: [goodProduct, {}], checkIns: { '2026-12-01': { am: true, pm: false } } } }));
        expect(res.success).toBe(true);
        expect(res.message).toMatch(/1 invalid/);
        expect(useStore.getState().products).toHaveLength(1);
        expect(useStore.getState().checkIns['2026-12-01']).toMatchObject({ am: true, pm: false });
    });

    it('returns a clean error for invalid JSON', () => {
        expect(useStore.getState().importData('{nope').success).toBe(false);
    });

    it('unions preferNotIngredients into excludedIngredients in validateProfile', () => {
        const p = validateProfile({
            preferNotIngredients: ['fragrance', 'alcohol'],
            excludedIngredients: [],
        });
        expect(p?.excludedIngredients).toEqual(['fragrance', 'alcohol']);
    });

    it('clears matching deletion tombstones when restoring deleted items from an older backup', () => {
        useStore.setState({
            products: [],
            checkIns: {},
            productDeletions: { [goodProduct.id]: '2026-12-10T00:00:00.000Z', 'other-id': '2026-12-10T00:00:00.000Z' },
            checkInDeletions: { '2026-12-01': '2026-12-10T00:00:00.000Z' },
        });

        const res = useStore.getState().importData(
            JSON.stringify({
                products: [{ ...goodProduct, updatedAt: '2026-11-01T00:00:00.000Z' }],
                checkIns: { '2026-12-01': { am: true, pm: true, updatedAt: '2026-11-01T00:00:00.000Z' } },
            })
        );
        expect(res.success).toBe(true);

        const state = useStore.getState();
        expect(state.productDeletions[goodProduct.id]).toBeUndefined();
        expect(state.productDeletions['other-id']).toBe('2026-12-10T00:00:00.000Z');
        expect(state.checkInDeletions['2026-12-01']).toBeUndefined();

        // Next sync merge against cloud still holding the older tombstone keeps the restored items
        const merged = mergeRemoteData(
            {
                profile: state.profile,
                products: [],
                checkIns: {},
                productDeletions: { [goodProduct.id]: '2026-12-10T00:00:00.000Z' },
                checkInDeletions: { '2026-12-01': '2026-12-10T00:00:00.000Z' },
            },
            {
                upsertProducts: state.products,
                upsertDeletions: {},
                deleteProductIds: [],
                removeDeletionIds: [goodProduct.id],
                upsertCheckIns: state.checkIns,
                upsertCheckInDeletions: {},
                deleteCheckInDates: [],
                removeCheckInDeletionIds: ['2026-12-01'],
            }
        );
        expect(merged.products.map((p) => p.id)).toContain(goodProduct.id);
        expect(merged.checkIns['2026-12-01']).toBeDefined();
    });

    it('keeps reproductiveStatus and pregnancyOrNursing consistent when importing legacy backups', () => {
        useStore.setState({
            profile: {
                concerns: [],
                sensitive: false,
                excludedIngredients: [],
                reproductiveStatus: ['none'],
                pregnancyOrNursing: false,
                isOnboarded: true,
            },
        });

        // Legacy backup with pregnancyOrNursing: true and no reproductiveStatus
        useStore.getState().importData(JSON.stringify({ profile: { pregnancyOrNursing: true } }));
        let profile = useStore.getState().profile;
        expect(getActiveStatuses(profile)).toEqual(['pregnant']);
        expect(profile.pregnancyOrNursing).toBe(true);

        // Legacy backup with pregnancyOrNursing: false clears active reproductiveStatus
        useStore.getState().importData(JSON.stringify({ profile: { pregnancyOrNursing: false } }));
        profile = useStore.getState().profile;
        expect(getActiveStatuses(profile)).toEqual([]);
        expect(profile.pregnancyOrNursing).toBe(false);
    });

    it('keeps excludedIngredients unioned across avoid and preferNot on importData', () => {
        useStore.getState().importData(
            JSON.stringify({
                profile: {
                    avoidIngredients: ['salicylic-acid'],
                    preferNotIngredients: ['fragrance'],
                    excludedIngredients: [],
                },
            })
        );
        const profile = useStore.getState().profile;
        expect(profile.excludedIngredients).toContain('salicylic-acid');
        expect(profile.excludedIngredients).toContain('fragrance');
    });

    it('rejects invalid addProduct and updateProduct payloads so valid shelf items are never dropped on reload', () => {
        const validId = useStore.getState().addProduct({
            name: 'Night Serum',
            type: 'serum',
            ingredients: ['retinol'],
            productForm: 'leave-on',
            openedOn: '2026-10-01',
            monthsValid: 6,
            bottle: 'dropper',
            color: '#C496A1',
            isCombinationProduct: false,
            directions: { source: 'label', nightsPerWeek: 3 },
        });
        expect(validId).not.toBe('');

        // Invalid addProduct with blank name is rejected cleanly
        const rejectedId = useStore.getState().addProduct({
            name: '   ',
            type: 'serum',
            ingredients: ['retinol'],
            productForm: 'leave-on',
            openedOn: '2026-10-01',
            monthsValid: 6,
            bottle: 'dropper',
            color: '#C496A1',
            isCombinationProduct: false,
        });
        expect(rejectedId).toBe('');
        expect(useStore.getState().products).toHaveLength(1);

        // Invalid updateProduct (e.g. cleared nightsPerWeek = 0 or non-clinician fixedDays) leaves existing item intact
        useStore.getState().updateProduct(validId, {
            directions: { source: 'label', nightsPerWeek: 0 },
        });
        useStore.getState().updateProduct(validId, {
            directions: { source: 'label', fixedDays: ['mon'] },
        });

        const stored = useStore.getState().products[0];
        expect(stored.directions).toEqual({ source: 'label', nightsPerWeek: 3 });
        expect(validateProduct(stored)).not.toBeNull();
    });
});