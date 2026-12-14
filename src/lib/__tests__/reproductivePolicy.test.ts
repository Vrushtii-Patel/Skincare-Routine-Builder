import { describe, it, expect } from 'vitest';
import { loadProductCatalog, loadReferenceData } from '../loadData';
import { recommendProducts } from '../recommendProducts';
import { buildWeeklyPlan } from '../buildWeeklyPlan';
import {
    evaluateIngredients,
    getActiveStatuses,
    hasActiveStatus,
    normalizeSelection,
} from '../reproductivePolicy';
import { validateProfile } from '../validateImport';
import { useStore } from '../../store/useStore';
import type { Product, Profile } from '../../types';

const data = loadReferenceData();
const map = new Map(data.ingredients.map((i) => [i.id, i]));
const catalog = loadProductCatalog();

const base: Profile = {
    concerns: ['acne'],
    sensitive: false,
    excludedIngredients: [],
    isOnboarded: true,
};

const product = (id: string, name: string, ingredients: string[], extra: Partial<Product> = {}): Product => ({
    id,
    name,
    type: 'treatment',
    ingredients,
    productForm: 'leave-on',
    openedOn: '2026-10-01',
    monthsValid: 6,
    bottle: 'tube',
    color: '#919D85',
    isCombinationProduct: false,
    ...extra,
});

describe('selection handling', () => {
    it('opt-outs stand alone and real statuses win', () => {
        expect(normalizeSelection(['none', 'pregnant'])).toEqual(['pregnant']);
        expect(normalizeSelection(['prefer-not-to-say', 'none'])).toEqual(['prefer-not-to-say']);
        expect(normalizeSelection(['breastfeeding', 'pregnant', 'pregnant', 'bogus'])).toEqual(['pregnant', 'breastfeeding']);
        expect(normalizeSelection('nope')).toEqual([]);
    });

    it('old boolean-only data reads as pregnant; an explicit answer overrides it', () => {
        expect(getActiveStatuses({ pregnancyOrNursing: true })).toEqual(['pregnant']);
        expect(getActiveStatuses({ pregnancyOrNursing: true, reproductiveStatus: ['none'] })).toEqual([]);
        expect(hasActiveStatus(['prefer-not-to-say'])).toBe(false);
        expect(hasActiveStatus(['planning'])).toBe(true);
    });
});

describe('policy differs by status', () => {
    const ids = ['retinol', 'adapalene', 'tretinoin', 'tazarotene', 'salicylic-acid', 'benzoyl-peroxide', 'niacinamide', 'bakuchiol'];
    const actions = (statuses: Parameters<typeof evaluateIngredients>[1]) =>
        Object.fromEntries(evaluateIngredients(ids, statuses, map).map((f) => [f.ingredientId, f.action]));

    it('pregnant: holds every retinoid, reviews salicylic acid and benzoyl peroxide', () => {
        expect(actions(['pregnant'])).toEqual({
            retinol: 'hold', adapalene: 'hold', tretinoin: 'hold', tazarotene: 'hold',
            'salicylic-acid': 'review', 'benzoyl-peroxide': 'review',
        });
    });

    it('planning: holds retinoids only', () => {
        expect(actions(['planning'])).toEqual({
            retinol: 'hold', adapalene: 'hold', tretinoin: 'hold', tazarotene: 'hold',
        });
    });

    it('breastfeeding: reviews retinoids, holds nothing, no pregnancy-only flags', () => {
        expect(actions(['breastfeeding'])).toEqual({
            retinol: 'review', adapalene: 'review', tretinoin: 'review', tazarotene: 'review',
        });
    });

    it('combined statuses use the stricter action', () => {
        expect(actions(['pregnant', 'breastfeeding']).retinol).toBe('hold');
    });

    it('never claims anything is safe, and no flag for untracked or alternative ingredients', () => {
        const flags = evaluateIngredients(ids, ['pregnant', 'planning', 'breastfeeding'], map);
        for (const f of flags) expect(f.reason).not.toMatch(/\bis safe\b|pregnancy-safe|safe alternative/i);
        expect(flags.some((f) => f.ingredientId === 'bakuchiol' || f.ingredientId === 'niacinamide')).toBe(false);
    });

    it('distinguishes prescription, dual-use and OTC retinoids in the wording', () => {
        const reason = (id: string) => evaluateIngredients([id], ['pregnant'], map)[0].reason;
        expect(reason('tretinoin')).toMatch(/prescription retinoid/);
        expect(reason('tretinoin')).toMatch(/contact your prescriber/);
        expect(reason('adapalene')).toMatch(/over the counter or prescribed/);
        expect(reason('retinol')).toMatch(/over-the-counter retinoid/);
        expect(reason('retinol')).not.toMatch(/prescriber/);
    });
});

describe('planner and recommender apply the policy', () => {
    const shelf = [
        product('p-retinol', 'Night Retinol', ['retinol']),
        product('p-bha', 'BHA Serum', ['salicylic-acid']),
        product('p-hydrate', 'Hydrating Serum', ['hyaluronic-acid'], { type: 'serum' }),
    ];
    const inGrid = (plan: ReturnType<typeof buildWeeklyPlan>, id: string) =>
        Object.values(plan.grid.PM).some((d) => d.includes(id)) || Object.values(plan.grid.AM).some((d) => d.includes(id));

    it('pregnant: retinol is held with a decision; salicylic acid stays but carries a caution', () => {
        const plan = buildWeeklyPlan(shelf, { ...base, reproductiveStatus: ['pregnant'], pregnancyOrNursing: true }, data);
        expect(plan.decisions.find((d) => d.productId === 'p-retinol')?.code).toBe('REPRODUCTIVE_HOLD');
        expect(inGrid(plan, 'p-retinol')).toBe(false);
        expect(plan.warnings.find((w) => w.code === 'REPRODUCTIVE_REVIEW')?.productIds).toEqual(['p-bha']);
        expect(plan.explanations.join(' ')).not.toMatch(/pregnancy-safe/i);
    });

    it('breastfeeding: retinol is not held, it carries a review caution', () => {
        const plan = buildWeeklyPlan([shelf[0]], { ...base, reproductiveStatus: ['breastfeeding'], pregnancyOrNursing: true }, data);
        expect(plan.decisions.find((d) => d.code === 'REPRODUCTIVE_HOLD')).toBeUndefined();
        expect(plan.warnings.some((w) => w.code === 'REPRODUCTIVE_REVIEW' && w.productIds.includes('p-retinol'))).toBe(true);
        expect(inGrid(plan, 'p-retinol')).toBe(true);
    });

    it('none / prefer not to say apply no rules', () => {
        for (const sel of [['none'], ['prefer-not-to-say'], []] as const) {
            const plan = buildWeeklyPlan(shelf, { ...base, reproductiveStatus: [...sel] }, data);
            expect(plan.decisions.some((d) => d.code === 'REPRODUCTIVE_HOLD')).toBe(false);
            expect(plan.warnings.some((w) => w.code === 'REPRODUCTIVE_REVIEW')).toBe(false);
        }
    });

    it('recommender skips held and review-flagged products for pregnant users', () => {
        const recs = recommendProducts({ ...base, reproductiveStatus: ['pregnant'] }, [], data);
        expect(recs.length).toBeGreaterThan(0);
        const flagged = new Set(['retinol', 'adapalene', 'tretinoin', 'tazarotene', 'salicylic-acid', 'benzoyl-peroxide']);
        for (const r of recs) expect(r.catalogProduct.ingredients.some((i) => flagged.has(i))).toBe(false);
        expect(catalog.some((c) => c.ingredients.some((i) => flagged.has(i)))).toBe(true);
    });

    it('recommender only skips retinoid products for breastfeeding users', () => {
        const recs = recommendProducts({ ...base, reproductiveStatus: ['breastfeeding'] }, [], data);
        for (const r of recs) expect(r.catalogProduct.ingredients).not.toContain('retinol');
    });
});

describe('persistence', () => {
    it('validateProfile keeps the selection and derives the flag from it', () => {
        const p = validateProfile({ reproductiveStatus: ['none', 'planning'], pregnancyOrNursing: false });
        expect(p?.reproductiveStatus).toEqual(['planning']);
        expect(p?.pregnancyOrNursing).toBe(true);
        expect(validateProfile({ reproductiveStatus: ['prefer-not-to-say'], pregnancyOrNursing: true })?.pregnancyOrNursing).toBe(false);
    });

    it('store keeps the derived flag in step with the answer', () => {
        useStore.getState().updateProfile({ reproductiveStatus: ['breastfeeding'] });
        expect(useStore.getState().profile.pregnancyOrNursing).toBe(true);
        useStore.getState().updateProfile({ reproductiveStatus: ['none'] });
        expect(useStore.getState().profile.pregnancyOrNursing).toBe(false);
        useStore.getState().resetOnboarding();
    });
});