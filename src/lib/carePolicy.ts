/**
 * Current treatments and irritated skin. Like the reproductive policy, this only ever makes
 * things more cautious. It is not a safety certification.
 */
import type { Profile, ReferenceData, Treatment } from '../types';

export const TREATMENT_OPTIONS: { id: Treatment; label: string }[] = [
    { id: 'rx-retinoid', label: 'Prescription retinoid (tretinoin, tazarotene)' },
    { id: 'adapalene', label: 'Adapalene' },
    { id: 'benzoyl-peroxide', label: 'Benzoyl peroxide' },
    { id: 'antibiotic', label: 'Antibiotic for acne (gel or tablets)' },
    { id: 'isotretinoin', label: 'Isotretinoin tablets (now or recently)' },
    { id: 'other', label: 'Another skin prescription, or not sure' },
    { id: 'none', label: 'None of these' },
];

export const TREATMENT_IDS = TREATMENT_OPTIONS.map((o) => o.id);

/** Ingredients that are themselves the declared treatment, so the schedule may include them. */
const OWN_INGREDIENTS: Partial<Record<Treatment, string[]>> = {
    'rx-retinoid': ['tretinoin', 'tazarotene'],
    adapalene: ['adapalene'],
    'benzoyl-peroxide': ['benzoyl-peroxide'],
};

export const hasTreatment = (profile: Profile): boolean =>
    (profile.currentTreatments ?? []).some((t) => t !== 'none');

/** 'none' never sits beside a real treatment. */
export function toggleTreatment(current: Treatment[], id: Treatment): Treatment[] {
    if (current.includes(id)) return current.filter((t) => t !== id);
    if (id === 'none') return ['none'];
    return [...current.filter((t) => t !== 'none'), id];
}

/** Retinoids, exfoliating acids and other actives that the scheduler rotates. */
export function isStrongActive(ingredientId: string, data: ReferenceData): boolean {
    const mode = data.ingredients.find((i) => i.id === ingredientId)?.schedulingMode;
    return mode === 'scheduled' || mode === 'user-directed';
}

/** True when the app should not propose this product on its own. */
export function isUnsafeToSuggest(ingredients: string[], profile: Profile, data: ReferenceData): boolean {
    if (!hasTreatment(profile) && !profile.skinIrritated) return false;
    if (ingredients.some((id) => isStrongActive(id, data))) return true;
    return Boolean(profile.skinIrritated) && ingredients.includes('vitamin-c');
}

/** Strong actives in a shelf product that the declared treatments do not account for. */
export function unaccountedActives(ingredients: string[], profile: Profile, data: ReferenceData): string[] {
    const own = new Set((profile.currentTreatments ?? []).flatMap((t) => OWN_INGREDIENTS[t] ?? []));
    return ingredients.filter((id) => isStrongActive(id, data) && !own.has(id));
}