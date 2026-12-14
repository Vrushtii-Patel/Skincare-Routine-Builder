import { describe, it, expect } from 'vitest';
import { loadReferenceData } from '../loadData';
import { recommendProducts, getStarterKitRecommendations } from '../recommendProducts';
import { buildWeeklyPlan } from '../buildWeeklyPlan';
import { isStrongActive, toggleTreatment } from '../carePolicy';
import { validateProfile } from '../validateImport';
import type { Product, Profile } from '../../types';

const data = loadReferenceData();
const base: Profile = { concerns: ['acne', 'texture'], sensitive: false, excludedIngredients: [], isOnboarded: true };
const product = (id: string, ingredient: string, extra: Partial<Product> = {}): Product => ({
    id, name: id, type: 'serum', ingredients: [ingredient], productForm: 'leave-on',
    openedOn: '2026-12-01', monthsValid: 12, bottle: 'dropper', color: '#fff',
    isCombinationProduct: false, ...extra,
});
const codes = (p: Product, profile: Profile) => buildWeeklyPlan([p], profile, data).decisions.map((d) => d.code);

describe('current treatments and irritation', () => {
    it.each([{ currentTreatments: ['isotretinoin' as const] }, { skinIrritated: true }])(
        'suggests no strong actives for %o',
        (patch) => {
            const recs = recommendProducts({ ...base, ...patch }, [], data);
            expect(recs.length).toBeGreaterThan(0);
            expect(recs.some((r) => r.catalogProduct.ingredients.some((i) => isStrongActive(i, data)))).toBe(false);
        }
    );

    it('holds an extra exfoliant but not the declared treatment', () => {
        const profile: Profile = { ...base, currentTreatments: ['adapalene'] };
        expect(codes(product('aha', 'glycolic-acid'), profile)).toContain('TREATMENT_HOLD');
        expect(codes(product('ada', 'adapalene'), profile)).toEqual([]);
    });

    it('pauses actives on irritated skin unless a clinician directed them', () => {
        const profile: Profile = { ...base, skinIrritated: true };
        expect(codes(product('r', 'retinol'), profile)).toContain('IRRITATION_PAUSE');
        const directed = product('r', 'retinol', { directions: { source: 'clinician', nightsPerWeek: 2 } });
        expect(codes(directed, profile)).toEqual([]);
    });

    it('skips the treatment step for a minimal routine', () => {
        const kit = getStarterKitRecommendations({ ...base, routineLength: 'minimal' }, [], data);
        expect(kit.every((r) => ['cleanser', 'moisturizer', 'sunscreen'].includes(r.catalogProduct.type))).toBe(true);
    });

    it("keeps 'none' exclusive and survives import", () => {
        expect(toggleTreatment(['adapalene'], 'none')).toEqual(['none']);
        expect(validateProfile({ currentTreatments: ['none', 'adapalene', 'bogus'], skinIrritated: true }))
            .toEqual({ currentTreatments: ['adapalene'], skinIrritated: true });
    });
});