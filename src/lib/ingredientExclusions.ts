/**
 * Ingredient exclusions.
 *
 * Two lists, deliberately kept apart:
 *  - avoid:     known allergies or ingredients that caused a reaction. A hard safety gate.
 *  - preferNot: personal preference. Still filtered out of suggestions, but reported as a preference.
 *
 * `profile.excludedIngredients` is kept as the union of both so older data and
 * every existing gate keep working. Allergy entries are always honoured, even if
 * that union is stale.
 */
import type { Profile } from '../types';
import { EXCLUSION_INGREDIENT_MAP, FRAGRANCE_ID } from '../data/exclusionIngredients';

export const CUSTOM_PREFIX = 'custom:';
export const MAX_CUSTOM_LENGTH = 60;
export const MAX_EXCLUSIONS = 50;

export type ExclusionKind = 'avoid' | 'preferNot';

export function slugify(text: string): string {
    return text
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

export function isCustomId(id: string): boolean {
    return id.startsWith(CUSTOM_PREFIX);
}

interface NamedIngredient {
    id: string;
    name: string;
}

/**
 * Turns typed text into an id. Known ingredients map to their real id so product
 * matching works; anything else becomes `custom:<slug>`. Returns null for empty input.
 */
export function resolveIngredientInput(
    raw: string,
    known: NamedIngredient[]
): { id: string; label: string } | null {
    const label = raw.trim().replace(/\s+/g, ' ').slice(0, MAX_CUSTOM_LENGTH);
    const slug = slugify(label);
    if (!slug) return null;

    if (slug === FRAGRANCE_ID || slug === 'parfum' || slug === 'perfume') {
        return { id: FRAGRANCE_ID, label: 'Fragrance' };
    }
    const byId = known.find((k) => k.id === slug);
    if (byId) return { id: byId.id, label: byId.name };
    const byName = known.find((k) => slugify(k.name) === slug);
    if (byName) return { id: byName.id, label: byName.name };
    // "Salicylic acid (BHA)" style: compare the part before any bracket
    const stripped = slugify(label.replace(/\(.*?\)/g, ''));
    const byStripped = stripped ? known.find((k) => slugify(k.name) === stripped) : undefined;
    if (byStripped) return { id: byStripped.id, label: byStripped.name };

    return { id: `${CUSTOM_PREFIX}${slug}`, label };
}

export function displayName(
    id: string,
    known: NamedIngredient[],
    customLabels: Record<string, string> = {}
): string {
    if (customLabels[id]) return customLabels[id];
    const preset = EXCLUSION_INGREDIENT_MAP.get(id);
    if (preset) return preset.label;
    const k = known.find((i) => i.id === id);
    if (k) return k.name;
    return id
        .replace(CUSTOM_PREFIX, '')
        .split('-')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
}

/** Allergy / reaction ingredients. Never overridden. */
export function getAvoidIds(profile: Pick<Profile, 'avoidIngredients'>): string[] {
    return profile.avoidIngredients ?? [];
}

/**
 * Preference ingredients. Entries in `excludedIngredients` that are not marked as
 * allergies count as preferences (this is how data saved before the split reads).
 */
export function getPreferNotIds(
    profile: Pick<Profile, 'avoidIngredients' | 'preferNotIngredients' | 'excludedIngredients'>
): string[] {
    const avoid = new Set(profile.avoidIngredients ?? []);
    const fromPrefs = profile.preferNotIngredients ?? [];
    const legacy = (profile.excludedIngredients ?? []).filter((id) => !avoid.has(id));
    return Array.from(new Set([...fromPrefs, ...legacy])).filter((id) => !avoid.has(id));
}

export function unionExcluded(avoid: string[], preferNot: string[]): string[] {
    return Array.from(new Set([...avoid, ...preferNot]));
}

interface MatchableProduct {
    ingredients: string[];
    name: string;
    /** shelf notes or catalog summary */
    text?: string;
    /** catalog only: false means the product lists fragrance */
    fragranceFree?: boolean;
}

export interface ExclusionMatch {
    id: string;
    kind: ExclusionKind;
    /** how we found it: a tracked ingredient, or only a name mention */
    via: 'ingredient' | 'text';
}

/**
 * Finds every excluded ingredient a product touches. Tracked ingredient ids are exact.
 * Fragrance uses the catalog flag. Free-text entries are matched against the product
 * name and notes, which is best effort only.
 */
export function findExclusionMatches(
    product: MatchableProduct,
    profile: Pick<Profile, 'avoidIngredients' | 'preferNotIngredients' | 'excludedIngredients'>,
    customLabels: Record<string, string> = {}
): ExclusionMatch[] {
    const matches: ExclusionMatch[] = [];
    const own = new Set(product.ingredients);
    const words = (t: string) => slugify(t).replace(/-/g, ' ');
    const haystack = ` ${words(`${product.name} ${product.text ?? ''}`)} `;

    const check = (id: string, kind: ExclusionKind) => {
        if (own.has(id)) {
            matches.push({ id, kind, via: 'ingredient' });
            return;
        }
        if (id === FRAGRANCE_ID) {
            if (product.fragranceFree === false) {
                matches.push({ id, kind, via: 'ingredient' });
            } else if (product.fragranceFree !== true) {
                const withoutNegated = haystack.replace(
                    /\b(?:fragrance free|no fragrance|without fragrance|free of fragrance)\b/g,
                    ' '
                );
                if (
                    withoutNegated.includes(' fragrance ') ||
                    withoutNegated.includes(' parfum ') ||
                    withoutNegated.includes(' perfume ')
                ) {
                    matches.push({ id, kind, via: 'text' });
                }
            }
            return;
        }
        if (isCustomId(id)) {
            const term = words(customLabels[id] ?? id.slice(CUSTOM_PREFIX.length));
            if (term && haystack.includes(` ${term} `)) matches.push({ id, kind, via: 'text' });
        }
    };

    for (const id of getAvoidIds(profile)) check(id, 'avoid');
    for (const id of getPreferNotIds(profile)) check(id, 'preferNot');
    return matches;
}