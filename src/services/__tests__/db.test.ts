import { describe, it, expect, vi } from 'vitest';
import { parseRemoteProducts, parseRemoteCheckIns } from '../db';
import { validateRemoteProfile } from '../../lib/validateImport';
import { buildWeeklyPlan } from '../../lib/buildWeeklyPlan';
import { loadReferenceData } from '../../lib/loadData';

const doc = (id: string, data: unknown) => ({ id, data: () => data });

describe('cloud documents are validated before reaching the app', () => {
    it('skips a product missing its ingredients array, so the planner cannot crash on it', () => {
        vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const products = parseRemoteProducts([
            doc('good', { name: 'Cleanser', type: 'cleanser', ingredients: ['glycerin'] }),
            doc('bad', { name: 'Broken', type: 'serum' }),
            doc('worse', null),
        ]);
        expect(products.map((p) => p.id)).toEqual(['good']);

        const profile = { concerns: [], sensitive: false, excludedIngredients: [], isOnboarded: true };
        expect(() => buildWeeklyPlan(products, profile, loadReferenceData())).not.toThrow();
    });

    it('uses the document id when the stored product lacks one', () => {
        const [p] = parseRemoteProducts([doc('abc', { name: 'X', type: 'toner', ingredients: [] })]);
        expect(p.id).toBe('abc');
    });

    it('drops javascript: links coming from the cloud', () => {
        const [p] = parseRemoteProducts([
            doc('a', { name: 'X', type: 'toner', ingredients: [], productUrl: 'javascript:alert(1)', imageUrl: 'https://img.example/x.png' }),
        ]);
        expect(p.productUrl).toBeUndefined();
        expect(p.imageUrl).toBe('https://img.example/x.png');
    });

    it('keeps only well-formed check-ins keyed by date', () => {
        vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const c = parseRemoteCheckIns([
            doc('2026-12-01', { am: true, pm: false, skinFeel: 'great' }),
            doc('not-a-date', { am: true, pm: true }),
            doc('2026-12-02', 'nope'),
        ]);
        expect(Object.keys(c)).toEqual(['2026-12-01']);
    });

    it('fills defaults for a partial profile and treats junk as "no profile"', () => {
        const p = validateRemoteProfile({ skinType: 'oily', isOnboarded: true });
        expect(p).toMatchObject({ skinType: 'oily', isOnboarded: true, concerns: [], excludedIngredients: [], sensitive: false });
        expect(validateRemoteProfile('junk')).toBeUndefined();
        expect(validateRemoteProfile({ skinType: 'purple' })).toBeUndefined();
    });
});
