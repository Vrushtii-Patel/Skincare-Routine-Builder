/**
 * Personalized Product Recommendation Engine
 * Matches real-world catalog products against user skin profile, reactivity,
 * ingredient exclusions, pregnancy safety, and existing shelf compatibility.
 */

import {
  CatalogProduct,
  Product,
  ProductRecommendation,
  ProductType,
  Profile,
  ReferenceData,
  RoutineSlotItem,
  SkinConcern,
  SkinType,
  ConflictSeverity,
} from '../types';
import { loadProductCatalog } from './loadData';
import { findExclusionMatches } from './ingredientExclusions';
import { evaluateIngredients, getActiveStatuses } from './reproductivePolicy';
import { isUnsafeToSuggest } from './carePolicy';
import { findRuleForIngredientPair } from './matchRules';
import { format } from 'date-fns';

export const CONCERN_LABELS: Record<SkinConcern, string> = {
  acne: 'Breakouts & clogged pores',
  barrier: 'Skin barrier support',
  hyperpigmentation: 'Dark spots & uneven tone',
  aging: 'Fine lines & firmness',
  texture: 'Rough or uneven texture',
  redness: 'Redness & sensitivity',
  dullness: 'Dullness & radiance',
  dryness: 'Dehydrated skin',
};

export const SKIN_TYPE_LABELS: Record<SkinType, string> = {
  normal: 'Balanced / Normal',
  dry: 'Dry',
  oily: 'Oily',
  combination: 'Combination',
};

/**
 * Converts a curated CatalogProduct into a new Shelf Product payload.
 */
export function catalogProductToNewProduct(
  catalogProduct: CatalogProduct,
  openedOn: string = format(new Date(), 'yyyy-MM-dd')
): Omit<Product, 'id'> {
  return {
    name: catalogProduct.name,
    type: catalogProduct.type,
    ingredients: [...catalogProduct.ingredients],
    productForm: catalogProduct.productForm,
    openedOn,
    monthsValid: catalogProduct.monthsValid,
    bottle: catalogProduct.bottle,
    color: catalogProduct.color,
    isCombinationProduct: catalogProduct.isCombinationProduct,
    fragranceFree: catalogProduct.fragranceFree,
    directions: catalogProduct.directions,
    notes: catalogProduct.summary,
    imageUrl: catalogProduct.imageUrl,
    productUrl: catalogProduct.productUrl,
    retailer: catalogProduct.retailer,
  };
}

export interface RecommendOptions {
  category?: ProductType | 'all';
  limit?: number;
  excludeOnShelf?: boolean;
  catalog?: CatalogProduct[];
}

/**
 * Computes personalized product recommendations sorted by profile fit and shelf compatibility.
 */
export function recommendProducts(
  profile: Profile,
  currentShelf: Product[],
  data: ReferenceData,
  options: RecommendOptions = {}
): ProductRecommendation[] {
  const {
    category = 'all',
    limit,
    excludeOnShelf = false,
    catalog = loadProductCatalog(),
  } = options;

  const ingredientMap = new Map(data.ingredients.map((i) => [i.id, i]));
  const excludedSet = new Set(profile.excludedIngredients || []);
  const reproductiveStatuses = getActiveStatuses(profile);
  const activeShelf = currentShelf.filter((p) => !p.isArchived);
  const ownedNames = new Set(activeShelf.map((p) => p.name.trim().toLowerCase()));
  const ownedTypes = new Set(activeShelf.map((p) => p.type));
  const ownedIngredientIds = new Set(activeShelf.flatMap((p) => p.ingredients));

  const isEasilyReactive = profile.skinReactivity === 'easily';
  const isSensitive =
    isEasilyReactive || profile.skinReactivity === 'sometimes' || profile.sensitive;
  const isBeginner = !profile.experienceLevel || profile.experienceLevel === 'beginner';

  const results: ProductRecommendation[] = [];

  for (const item of catalog) {
    if (category !== 'all' && item.type !== category) continue;

    // 1. Hard exclusion gate: never recommend products with excluded ingredients
    if (item.ingredients.some((ingId) => excludedSet.has(ingId))) {
      continue;
    }
    // Allergies, preferences, fragrance and free-text entries (see ingredientExclusions.ts)
    if (
      findExclusionMatches(
        {
          ingredients: item.ingredients,
          name: item.name,
          text: item.summary,
          fragranceFree: item.fragranceFree,
        },
        profile,
        profile.customIngredientLabels
      ).length > 0
    ) {
      continue;
    }

    // 2. Pregnancy / nursing safety gate: filter out retinoids & flagged pregnancy advisories
    // Held AND review-flagged products are not proactively suggested. This is a cautious
    // policy, not a claim that anything left in is safe (see reproductivePolicy.ts).
    if (evaluateIngredients(item.ingredients, reproductiveStatuses, ingredientMap).length > 0) {
      continue;
    }

    // Existing treatments or irritated skin: no extra actives, and only gentle formulas
    // while irritated
    if (isUnsafeToSuggest(item.ingredients, profile, data)) continue;
    if (profile.skinIrritated && !item.gentleSuitable) continue;

    // 3. Strict skin-type compatibility gate: never suggest dry-only products for oily skin or vice versa
    if (profile.skinType && !item.skinTypes.includes(profile.skinType)) {
      continue;
    }

    const isOnShelf = ownedNames.has(item.name.trim().toLowerCase());
    if (excludeOnShelf && isOnShelf) continue;

    // 3. Check ingredient compatibility with existing active shelf products,
    // keeping the highest-severity conflict per shelf product so lower notices don't mask cautions.
    const CONFLICT_SEVERITY_RANK: Record<ConflictSeverity, number> = {
      info: 0,
      notice: 1,
      caution: 2,
    };
    const shelfConflicts: { productName: string; severity: ConflictSeverity; tip: string }[] = [];
    if (!isOnShelf) {
      for (const shelfProd of activeShelf) {
        let bestConflict: { productName: string; severity: ConflictSeverity; tip: string } | null = null;
        for (const candIng of item.ingredients) {
          for (const shelfIng of shelfProd.ingredients) {
            if (candIng === shelfIng) continue;
            const rule = findRuleForIngredientPair(candIng, shelfIng, data);
            if (
              rule &&
              (!bestConflict ||
                CONFLICT_SEVERITY_RANK[rule.severity] > CONFLICT_SEVERITY_RANK[bestConflict.severity])
            ) {
              bestConflict = {
                productName: shelfProd.name,
                severity: rule.severity,
                tip: rule.tip,
              };
            }
          }
        }
        if (bestConflict) {
          const existingIdx = shelfConflicts.findIndex((c) => c.productName === shelfProd.name);
          if (existingIdx === -1) {
            shelfConflicts.push(bestConflict);
          } else if (
            CONFLICT_SEVERITY_RANK[bestConflict.severity] >
            CONFLICT_SEVERITY_RANK[shelfConflicts[existingIdx].severity]
          ) {
            shelfConflicts[existingIdx] = bestConflict;
          }
        }
      }
    }

    // 4. Score profile fit
    let score = 0;
    const matchReasons: string[] = [];

    // Skin Type Match
    if (profile.skinType) {
      score += 25;
      matchReasons.push(`Suited for ${SKIN_TYPE_LABELS[profile.skinType]} skin`);
    } else {
      score += 10;
    }

    // Concerns Match
    const matchedConcerns = (profile.concerns || []).filter((c) =>
      item.targetConcerns.includes(c)
    );
    if (matchedConcerns.length > 0) {
      score += matchedConcerns.length * 18;
      matchReasons.push(`Targets ${CONCERN_LABELS[matchedConcerns[0]]}`);
    }

    // Irritated or reactive skin: barrier-support products come first
    if ((isEasilyReactive || profile.sensitive) && item.targetConcerns.includes('barrier')) {
      score += 20;
      matchReasons.push('Supports a stressed skin barrier');
    }

    // Reactivity / Sensitivity Match
    if (isEasilyReactive) {
      if (item.ultraGentleSuitable) {
        score += 28;
        matchReasons.push('Ultra-gentle formula');
      } else if (item.gentleSuitable) {
        score += 4;
      } else {
        score -= 40;
      }
    } else if (isSensitive) {
      if (item.gentleSuitable) {
        score += 20;
        matchReasons.push('Gentle formulation');
      } else {
        score -= 22;
      }
    } else if (matchedConcerns.length > 0) {
      score += 6;
    }

    // Experience Level Match
    if (isBeginner) {
      if (item.beginnerFriendly) {
        score += 8;
      } else {
        score -= 18;
      }
    }

    // Missing essential step boost (when building out routine)
    if (
      (item.type === 'cleanser' || item.type === 'moisturizer' || item.type === 'sunscreen') &&
      !ownedTypes.has(item.type)
    ) {
      score += 12;
      if (matchReasons.length < 2) {
        matchReasons.push(`Fills missing ${item.type} step`);
      }
    }

    // Budget is a strong preference rather than a filter, so no routine step is left empty
    if (profile.budgetPreference === 'budget' && item.priceTier !== 'budget') {
      score -= 30;
    }

    // Fragrance-free bonus
    if (item.fragranceFree && matchReasons.length < 3) {
      score += 3;
      matchReasons.push('Fragrance-free');
    }

    // Conflict & duplicate active penalties so conflict-free additions rank higher
    const hasCautionConflict = shelfConflicts.some((c) => c.severity === 'caution');
    const hasNoticeConflict = shelfConflicts.some((c) => c.severity === 'notice');
    if (hasCautionConflict) score -= 18;
    else if (hasNoticeConflict) score -= 8;

    const scheduledActiveOverlap = item.ingredients.some(
      (ingId) =>
        ownedIngredientIds.has(ingId) &&
        ingredientMap.get(ingId)?.schedulingMode === 'scheduled'
    );
    if (scheduledActiveOverlap && !isOnShelf) {
      score -= 22;
    }

    results.push({
      catalogProduct: item,
      score,
      matchReasons: matchReasons.slice(0, 3),
      isOnShelf,
      shelfConflicts,
    });
  }

  // Deterministic sort: score desc, then name asc
  results.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.catalogProduct.name.localeCompare(b.catalogProduct.name);
  });

  return typeof limit === 'number' ? results.slice(0, limit) : results;
}

/**
 * Returns top suggested products for a specific missing routine slot.
 */
export function getSlotRecommendations(
  slot: RoutineSlotItem['slot'],
  profile: Profile,
  currentShelf: Product[],
  data: ReferenceData,
  limit = 2
): ProductRecommendation[] {
  const allRecs = recommendProducts(profile, currentShelf, data, {
    excludeOnShelf: true,
  });

  const matchesSlot = (type: ProductType): boolean => {
    if (slot === 'treatment') {
      return type === 'treatment' || type === 'exfoliant';
    }
    return type === slot;
  };

  return allRecs.filter((r) => matchesSlot(r.catalogProduct.type)).slice(0, limit);
}

/**
 * Builds a balanced starter kit (Cleanser, Moisturizer, Sunscreen, and 1 targeted treatment/serum)
 * for missing essentials without introducing conflicting actives.
 */
export function getStarterKitRecommendations(
  profile: Profile,
  currentShelf: Product[],
  data: ReferenceData
): ProductRecommendation[] {
  const activeShelf = currentShelf.filter((p) => !p.isArchived);
  const ownedTypes = new Set(activeShelf.map((p) => p.type));
  const picks: ProductRecommendation[] = [];
  const simulatedShelf = [...activeShelf];

  const coreSlots: ProductType[] = ['cleanser', 'moisturizer', 'sunscreen'];
  for (const type of coreSlots) {
    if (ownedTypes.has(type)) continue;
    const [top] = recommendProducts(profile, simulatedShelf, data, {
      category: type,
      excludeOnShelf: true,
      limit: 1,
    });
    if (top) {
      picks.push(top);
      simulatedShelf.push({
        ...catalogProductToNewProduct(top.catalogProduct),
        id: top.catalogProduct.id,
      });
    }
  }

  const hasTargetedActive = activeShelf.some(
    (p) => p.type === 'serum' || p.type === 'treatment' || p.type === 'exfoliant'
  );
  const wantsExtraStep = profile.routineLength !== 'minimal' && !profile.skinIrritated;
  if (!hasTargetedActive && wantsExtraStep) {
    const targetedCandidates = recommendProducts(profile, simulatedShelf, data, {
      excludeOnShelf: true,
    }).filter(
      (r) =>
        (r.catalogProduct.type === 'serum' ||
          r.catalogProduct.type === 'treatment' ||
          r.catalogProduct.type === 'exfoliant') &&
        r.shelfConflicts.every((c) => c.severity !== 'caution')
    );

    if (targetedCandidates.length > 0) {
      picks.push(targetedCandidates[0]);
    }
  }

  return picks;
}