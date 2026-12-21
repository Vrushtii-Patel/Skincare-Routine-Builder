import { describe, it, expect } from 'vitest';
import { loadProductCatalog, loadReferenceData } from '../loadData';
import { recommendProducts } from '../recommendProducts';
import { buildWeeklyPlan } from '../buildWeeklyPlan';
import {
    findExclusionMatches,
    getPreferNotIds,
    resolveIngredientInput,
    unionExcluded,
} from '../ingredientExclusions';
import { validateProfile } from '../validateImport';
import { EXCLUSION_INGREDIENTS } from '../../data/exclusionIngredients';
import type { Profile, Product } from '../../types';

const data = loadReferenceData();
const catalog = loadProductCatalog();

const base: Profile = {
    skinType: 'normal',
    concerns: ['acne'],
    sensitive: false,
    excludedIngredients: [],
    isOnboarded: true,
};

describe('exclusion ingredient list', () => {
    it('offers far more than six ingredients, each with full guidance', () => {
        expect(EXCLUSION_INGREDIENTS.length).toBeGreaterThanOrEqual(15);
        const known = new Set(data.ingredients.map((i) => i.id));
        for (const item of EXCLUSION_INGREDIENTS) {
            if (item.id !== 'fragrance') expect(known.has(item.id)).toBe(true);
            expect(item.benefits.length).toBeGreaterThan(10);
            expect(item.irritationRisks.length).toBeGreaterThan(10);
            expect(item.precautions.length).toBeGreaterThan(10);
        }
    });
});

describe('resolveIngredientInput', () => {
    it('maps typed names to known ids and everything else to custom ids', () => {
        expect(resolveIngredientInput('  Salicylic Acid (BHA) ', data.ingredients)?.id).toBe('salicylic-acid');
        expect(resolveIngredientInput('VITAMIN C', data.ingredients)?.id).toBe('vitamin-c');
        expect(resolveIngredientInput('Parfum', data.ingredients)?.id).toBe('fragrance');
        expect(resolveIngredientInput('Tea Tree Oil', data.ingredients)).toEqual({
            id: 'custom:tea-tree-oil',
            label: 'Tea Tree Oil',
        });
        expect(resolveIngredientInput('   ', data.ingredients)).toBeNull();
        expect(resolveIngredientInput('!!!', data.ingredients)).toBeNull();
    });
});

describe('allergy vs preference', () => {
    it('treats legacy excludedIngredients as preferences', () => {
        expect(getPreferNotIds({ excludedIngredients: ['retinol'] })).toEqual(['retinol']);
    });

    it('never lists an allergy as a preference', () => {
        expect(
            getPreferNotIds({
                avoidIngredients: ['retinol'],
                preferNotIngredients: ['retinol', 'sulfur'],
                excludedIngredients: ['retinol', 'sulfur'],
            })
        ).toEqual(['sulfur']);
    });

    it('recommender drops products with allergy ingredients even when the union list is stale', () => {
        const profile: Profile = { ...base, avoidIngredients: ['glycerin'], excludedIngredients: [] };
        const recs = recommendProducts(profile, [], data);
        expect(recs.length).toBeGreaterThan(0);
        for (const r of recs) expect(r.catalogProduct.ingredients).not.toContain('glycerin');
    });

    it('keeps fragrance out using the catalog flag', () => {
        const profile: Profile = { ...base, skinType: undefined, avoidIngredients: ['fragrance'], excludedIngredients: ['fragrance'] };
        const recs = recommendProducts(profile, [], data);
        expect(catalog.some((c) => !c.fragranceFree)).toBe(true);
        for (const r of recs) expect(r.catalogProduct.fragranceFree).toBe(true);
    });

    it('matches custom entries against product names, best effort', () => {
        const labels = { 'custom:tea-tree-oil': 'Tea tree oil' };
        const hits = findExclusionMatches(
            { ingredients: [], name: 'Calming Tea Tree Oil Toner' },
            { avoidIngredients: ['custom:tea-tree-oil'], excludedIngredients: ['custom:tea-tree-oil'] },
            labels
        );
        expect(hits).toEqual([{ id: 'custom:tea-tree-oil', kind: 'avoid', via: 'text' }]);
    });

    it('matches fragrance and parfum text on shelf products without false-matching fragrance-free descriptions', () => {
        const profile = { avoidIngredients: ['fragrance'], excludedIngredients: ['fragrance'] };

        expect(
            findExclusionMatches(
                { ingredients: [], name: 'Scented Rose Mist', text: 'Contains parfum and botanicals' },
                profile
            )
        ).toEqual([{ id: 'fragrance', kind: 'avoid', via: 'text' }]);

        expect(
            findExclusionMatches(
                { ingredients: [], name: 'Gentle Cream', text: 'Fragrance-free barrier cream' },
                profile
            )
        ).toEqual([]);

        // Shelf products carried from catalog with fragranceFree: false are blocked in weekly plan
        const fragrancedShelfProduct: Product = {
            id: 'p-fragranced',
            name: 'Daily Mist',
            type: 'toner',
            ingredients: ['glycerin'],
            productForm: 'leave-on',
            openedOn: '2026-10-01',
            monthsValid: 12,
            bottle: 'pump',
            color: '#C496A1',
            isCombinationProduct: false,
            fragranceFree: false,
        };
        const plan = buildWeeklyPlan([fragrancedShelfProduct], { ...base, ...profile }, data);
        expect(plan.decisions[0]).toMatchObject({
            code: 'ALLERGY_INGREDIENT',
            productId: 'p-fragranced',
        });
    });

    it('planner flags allergy products with a distinct, non-overridable decision', () => {
        const shelf: Product[] = [
            {
                id: 'p-bha',
                name: 'BHA Exfoliant',
                type: 'treatment',
                ingredients: ['salicylic-acid'],
                productForm: 'leave-on',
                openedOn: '2026-10-01',
                monthsValid: 6,
                bottle: 'tube',
                color: '#919D85',
                isCombinationProduct: false,
            },
        ];
        const allergy = buildWeeklyPlan(
            shelf,
            { ...base, avoidIngredients: ['salicylic-acid'], excludedIngredients: ['salicylic-acid'] },
            data
        );
        expect(allergy.decisions[0].code).toBe('ALLERGY_INGREDIENT');
        expect(allergy.decisions[0].reason).toMatch(/cannot be overridden/);
        expect(Object.values(allergy.grid.PM).every((d) => !d.includes('p-bha'))).toBe(true);

        const pref = buildWeeklyPlan(
            shelf,
            { ...base, preferNotIngredients: ['salicylic-acid'], excludedIngredients: ['salicylic-acid'] },
            data
        );
        expect(pref.decisions[0].code).toBe('EXCLUDED_INGREDIENT');
    });
});

describe('validateProfile', () => {
    it('keeps both lists and folds allergies into the excluded union', () => {
        const p = validateProfile({
            avoidIngredients: ['retinol'],
            preferNotIngredients: ['sulfur'],
            excludedIngredients: ['sulfur'],
            customIngredientLabels: { 'custom:lanolin': 'Lanolin', bad: 'x', 'custom:n': 5 },
        });
        expect(p?.avoidIngredients).toEqual(['retinol']);
        expect(p?.preferNotIngredients).toEqual(['sulfur']);
        expect(p?.excludedIngredients).toEqual(['sulfur', 'retinol']);
        expect(p?.customIngredientLabels).toEqual({ 'custom:lanolin': 'Lanolin' });
    });

    it('unionExcluded dedupes', () => {
        expect(unionExcluded(['a', 'b'], ['b', 'c'])).toEqual(['a', 'b', 'c']);
    });
});