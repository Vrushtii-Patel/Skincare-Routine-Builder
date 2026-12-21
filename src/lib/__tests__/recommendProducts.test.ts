import { describe, it, expect } from 'vitest';
import { loadProductCatalog, loadReferenceData } from '../loadData';
import {
  recommendProducts,
  getStarterKitRecommendations,
  getSlotRecommendations,
  catalogProductToNewProduct,
} from '../recommendProducts';
import { Profile, Product } from '../../types';

describe('Product Catalog & Recommendation Engine', () => {
  const data = loadReferenceData();
  const catalog = loadProductCatalog();

  it('validates that every catalog product ingredient exists in ingredients.json', () => {
    const validIds = new Set(data.ingredients.map((i) => i.id));
    expect(catalog.length).toBeGreaterThanOrEqual(25);

    for (const item of catalog) {
      expect(item.brand.trim().length).toBeGreaterThan(0);
      expect(item.name.trim().length).toBeGreaterThan(0);
      expect(item.ingredients.length).toBeGreaterThan(0);
      expect(item.imageUrl.startsWith('https://')).toBe(true);
      expect(item.productUrl.startsWith('https://')).toBe(true);
      expect(item.retailer.trim().length).toBeGreaterThan(0);
      for (const ingId of item.ingredients) {
        expect(validIds.has(ingId)).toBe(true);
      }
    }
  });

  it('strictly excludes products containing user-excluded ingredients', () => {
    const profile: Profile = {
      skinType: 'dry',
      concerns: ['redness', 'barrier'],
      sensitive: true,
      skinReactivity: 'sometimes',
      excludedIngredients: ['colloidal-oatmeal', 'salicylic-acid'],
      experienceLevel: 'beginner',
      pregnancyOrNursing: false,
      isOnboarded: true,
    };

    const recs = recommendProducts(profile, [], data);
    expect(recs.length).toBeGreaterThan(0);
    for (const r of recs) {
      expect(r.catalogProduct.ingredients).not.toContain('colloidal-oatmeal');
      expect(r.catalogProduct.ingredients).not.toContain('salicylic-acid');
    }
  });

  it('filters out retinoids when pregnancyOrNursing is true', () => {
    const profile: Profile = {
      skinType: 'combination',
      concerns: ['acne', 'aging'],
      sensitive: false,
      skinReactivity: 'rarely',
      excludedIngredients: [],
      experienceLevel: 'experienced',
      pregnancyOrNursing: true,
      isOnboarded: true,
    };

    const recs = recommendProducts(profile, [], data);
    const retinoidIds = new Set(['retinol', 'adapalene', 'tretinoin', 'tazarotene']);
    for (const r of recs) {
      const hasRetinoid = r.catalogProduct.ingredients.some((id) => retinoidIds.has(id));
      expect(hasRetinoid).toBe(false);
    }
  });

  it('ranks ultra-gentle products higher for easily reactive skin', () => {
    const profile: Profile = {
      skinType: 'dry',
      concerns: ['barrier', 'redness'],
      sensitive: true,
      skinReactivity: 'easily',
      excludedIngredients: [],
      experienceLevel: 'beginner',
      pregnancyOrNursing: false,
      isOnboarded: true,
    };

    const recs = recommendProducts(profile, [], data, { limit: 6 });
    expect(recs[0].catalogProduct.ultraGentleSuitable).toBe(true);
    expect(recs.every((r) => r.catalogProduct.gentleSuitable)).toBe(true);
  });

  it('marks products already on the shelf and generates starter kit without core gaps', () => {
    const profile: Profile = {
      skinType: 'oily',
      concerns: ['acne'],
      sensitive: false,
      skinReactivity: 'rarely',
      excludedIngredients: [],
      experienceLevel: 'intermediate',
      pregnancyOrNursing: false,
      isOnboarded: true,
    };

    const kit = getStarterKitRecommendations(profile, [], data);
    const types = kit.map((k) => k.catalogProduct.type);
    expect(types).toContain('cleanser');
    expect(types).toContain('moisturizer');
    expect(types).toContain('sunscreen');
    expect(kit.length).toBe(4);

    // Adding the starter cleanser marks it as on shelf
    const cleanserProduct: Product = {
      ...catalogProductToNewProduct(kit[0].catalogProduct, '2026-12-07'),
      id: 'test-1',
    };
    const nextRecs = recommendProducts(profile, [cleanserProduct], data, {
      category: 'cleanser',
    });
    const matched = nextRecs.find((r) => r.catalogProduct.id === kit[0].catalogProduct.id);
    expect(matched?.isOnShelf).toBe(true);

    // Slot recommendations skip owned cleanser
    const slotRecs = getSlotRecommendations('cleanser', profile, [cleanserProduct], data, 2);
    expect(slotRecs.some((r) => r.catalogProduct.id === kit[0].catalogProduct.id)).toBe(false);
  });

  it('strictly filters recommendations to matching skinTypes across all 4 skin types', () => {
    const skinTypes = ['dry', 'normal', 'oily', 'combination'] as const;

    for (const st of skinTypes) {
      const profile: Profile = {
        skinType: st,
        concerns: [],
        sensitive: false,
        skinReactivity: 'rarely',
        excludedIngredients: [],
        experienceLevel: 'beginner',
        pregnancyOrNursing: false,
        isOnboarded: true,
      };

      const allRecs = recommendProducts(profile, [], data);
      expect(allRecs.length).toBeGreaterThan(0);

      // Every single returned recommendation must explicitly support the profile's skinType
      for (const rec of allRecs) {
        expect(rec.catalogProduct.skinTypes).toContain(st);
      }

      // Every skin type must have at least one cleanser, moisturizer, and sunscreen
      for (const requiredType of ['cleanser', 'moisturizer', 'sunscreen'] as const) {
        const typedRecs = recommendProducts(profile, [], data, { category: requiredType });
        expect(typedRecs.length).toBeGreaterThan(0);
      }
    }

    // Specifically ensure dry-to-normal Cetaphil Gentle Skin Cleanser & CeraVe Moisturising Cream never appear for oily skin
    const oilyCleansers = recommendProducts(
      {
        skinType: 'oily',
        concerns: [],
        sensitive: false,
        excludedIngredients: [],
        isOnboarded: true,
      },
      [],
      data,
      { category: 'cleanser' }
    );
    expect(oilyCleansers.some((r) => r.catalogProduct.id === 'cat-cetaphil-gentle-cleanser')).toBe(false);
    expect(oilyCleansers.some((r) => r.catalogProduct.id === 'cat-cetaphil-oily-cleanser')).toBe(true);
    expect(oilyCleansers.some((r) => r.catalogProduct.id === 'cat-cerave-hydrating-cleanser')).toBe(false);

    const oilyMoisturizers = recommendProducts(
      {
        skinType: 'oily',
        concerns: [],
        sensitive: false,
        excludedIngredients: [],
        isOnboarded: true,
      },
      [],
      data,
      { category: 'moisturizer' }
    );
    expect(oilyMoisturizers.some((r) => r.catalogProduct.id === 'cat-cerave-moisturizing-cream')).toBe(false);
    expect(oilyMoisturizers.some((r) => r.catalogProduct.id === 'cat-cetaphil-moisturising-cream')).toBe(false);
    expect(oilyMoisturizers.some((r) => r.catalogProduct.id === 'cat-minimalist-ceramides-madecassoside')).toBe(true);
  });

  it('keeps the highest-severity conflict per shelf product so notice rules never shadow caution rules', () => {
    const shelfCombo: Product = {
      id: 'shelf-multi',
      name: 'Multi Active Wash',
      type: 'treatment',
      // glycolic-acid vs retinol => notice (c04); benzoyl-peroxide vs retinol => caution (c01)
      ingredients: ['glycolic-acid', 'benzoyl-peroxide'],
      productForm: 'leave-on',
      openedOn: '2026-10-01',
      monthsValid: 12,
      bottle: 'tube',
      color: '#C496A1',
      isCombinationProduct: false,
    };

    const customCatalog = [
      {
        ...catalog[0],
        id: 'cat-custom-retinol',
        name: 'Pure Retinol 0.3%',
        type: 'serum' as const,
        ingredients: ['retinol'],
        skinTypes: ['normal' as const],
        targetConcerns: ['aging' as const],
        gentleSuitable: true,
        ultraGentleSuitable: true,
        beginnerFriendly: true,
        fragranceFree: true,
      },
    ];

    const recs = recommendProducts(
      {
        skinType: 'normal',
        concerns: ['aging'],
        sensitive: false,
        excludedIngredients: [],
        isOnboarded: true,
      },
      [shelfCombo],
      data,
      { catalog: customCatalog }
    );

    expect(recs).toHaveLength(1);
    expect(recs[0].shelfConflicts).toHaveLength(1);
    expect(recs[0].shelfConflicts[0].severity).toBe('caution');
  });

  it('preserves fragranceFree when converting a catalog product for the shelf', () => {
    const fragranced = catalog.find((item) => item.fragranceFree === false);
    const fragranceFree = catalog.find((item) => item.fragranceFree === true);
    expect(fragranced).toBeDefined();
    expect(fragranceFree).toBeDefined();

    expect(catalogProductToNewProduct(fragranced!, '2026-12-01').fragranceFree).toBe(false);
    expect(catalogProductToNewProduct(fragranceFree!, '2026-12-01').fragranceFree).toBe(true);
  });
});
