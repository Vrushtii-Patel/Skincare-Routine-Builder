import { describe, it, expect, beforeEach } from 'vitest';
import { useStore, SAMPLE_PRODUCTS } from '../useStore';

describe('importData stamps imported records with the import time', () => {
    beforeEach(() => {
        useStore.setState({ products: [], checkIns: {}, productDeletions: {}, checkInDeletions: {} });
    });

    it('gives imported products and check-ins an updatedAt, so they beat older cloud copies', () => {
        const { updatedAt: _ignored, ...productWithoutStamp } = SAMPLE_PRODUCTS[0];
        void _ignored;
        const backup = JSON.stringify({
            products: [productWithoutStamp],
            checkIns: { '2026-12-01': { am: true, pm: false } },
        });

        const before = Date.now();
        const result = useStore.getState().importData(backup);
        expect(result.success).toBe(true);

        const { products, checkIns } = useStore.getState();
        const importedProduct = products.find((p) => p.id === productWithoutStamp.id);
        expect(importedProduct?.updatedAt).toBeDefined();
        expect(Date.parse(importedProduct!.updatedAt!)).toBeGreaterThanOrEqual(before);

        const importedCheckIn = checkIns['2026-12-01'];
        expect(importedCheckIn?.updatedAt).toBeDefined();
        expect(Date.parse(importedCheckIn!.updatedAt!)).toBeGreaterThanOrEqual(before);
    });

    it('keeps a timestamp that the backup already has', () => {
        const backup = JSON.stringify({
            products: [{ ...SAMPLE_PRODUCTS[0], updatedAt: '2026-01-01T00:00:00.000Z' }],
        });
        useStore.getState().importData(backup);
        const product = useStore.getState().products.find((p) => p.id === SAMPLE_PRODUCTS[0].id);
        expect(product?.updatedAt).toBe('2026-01-01T00:00:00.000Z');
    });
});