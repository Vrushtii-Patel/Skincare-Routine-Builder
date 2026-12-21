/**
 * Validation for backup files imported in Settings.
 *
 * A backup is untrusted input: a hand-edited or corrupted file must never put
 * malformed records in the store, because every page assumes a Product always
 * has an `ingredients` array, a valid `type`, and so on. Bad records are
 * skipped and counted; usable ones are normalised.
 */

import type {
    BottleShape,
    CheckInRecord,
    Day,
    DirectionSource,
    Product,
    ProductDirections,
    ProductForm,
    ProductType,
    Profile,
    SkinConcern,
    SkinReactivity,
    SkinType,
} from '../types';
import { safeHttpUrl } from './safeUrl';
import { normalizeSelection, hasActiveStatus } from './reproductivePolicy';
import { TREATMENT_IDS } from './carePolicy';

export interface ValidatedImport {
    profile?: Partial<Profile>;
    products?: Product[];
    checkIns?: Record<string, CheckInRecord>;
    skippedProducts: number;
    skippedCheckIns: number;
}

const PRODUCT_TYPES: ProductType[] = [
    'cleanser',
    'toner',
    'serum',
    'treatment',
    'moisturizer',
    'sunscreen',
    'exfoliant',
];
const PRODUCT_FORMS: ProductForm[] = ['leave-on', 'rinse-off'];
const BOTTLES: BottleShape[] = ['dropper', 'tube', 'jar', 'pump'];
const SKIN_TYPES: SkinType[] = ['normal', 'dry', 'oily', 'combination'];
const CONCERNS: SkinConcern[] = [
    'acne',
    'aging',
    'hyperpigmentation',
    'texture',
    'redness',
    'barrier',
    'dullness',
    'dryness',
];
const REACTIVITY: SkinReactivity[] = ['rarely', 'sometimes', 'easily'];
const EXPERIENCE = ['beginner', 'intermediate', 'experienced'] as const;
const SKIN_FEELS = ['great', 'good', 'neutral', 'tight', 'irritated'] as const;
const DIRECTION_SOURCES: DirectionSource[] = ['default', 'label', 'clinician'];
const DAYS: Day[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const isRecord = (v: unknown): v is Record<string, unknown> =>
    typeof v === 'object' && v !== null && !Array.isArray(v);

const isOneOf = <T extends string>(list: readonly T[], v: unknown): v is T =>
    typeof v === 'string' && (list as readonly string[]).includes(v);

const isStringArray = (v: unknown): v is string[] =>
    Array.isArray(v) && v.every((x) => typeof x === 'string');

function validateProductDirections(raw: unknown): ProductDirections | null {
    if (!isRecord(raw) || !isOneOf(DIRECTION_SOURCES, raw.source)) return null;

    const directions: ProductDirections = { source: raw.source };

    if (raw.nightsPerWeek !== undefined) {
        if (
            typeof raw.nightsPerWeek !== 'number' ||
            !Number.isInteger(raw.nightsPerWeek) ||
            raw.nightsPerWeek < 1 ||
            raw.nightsPerWeek > 7
        ) {
            return null;
        }
        directions.nightsPerWeek = raw.nightsPerWeek;
    }

    if (raw.fixedDays !== undefined) {
        if (
            !Array.isArray(raw.fixedDays) ||
            !raw.fixedDays.every((day) => isOneOf(DAYS, day)) ||
            new Set(raw.fixedDays).size !== raw.fixedDays.length ||
            (raw.fixedDays.length > 0 && raw.source !== 'clinician')
        ) {
            return null;
        }
        directions.fixedDays = raw.fixedDays;
    }

    if (raw.time !== undefined) {
        if (raw.time !== 'AM' && raw.time !== 'PM') return null;
        directions.time = raw.time;
    }

    if (raw.directedTogetherWith !== undefined) {
        if (
            !isStringArray(raw.directedTogetherWith) ||
            raw.directedTogetherWith.some((id) => !id.trim()) ||
            new Set(raw.directedTogetherWith).size !== raw.directedTogetherWith.length
        ) {
            return null;
        }
        directions.directedTogetherWith = raw.directedTogetherWith;
    }

    return directions;
}

export function isValidFirestoreDocId(id: string): boolean {
    return id.trim().length > 0 && !id.includes('/') && id !== '.' && id !== '..';
}

export function validateProduct(raw: unknown): Product | null {
    if (!isRecord(raw)) return null;
    const { id, name, type, ingredients } = raw;
    if (typeof id !== 'string' || !isValidFirestoreDocId(id)) return null;
    if (typeof name !== 'string' || !name.trim()) return null;
    if (!isOneOf(PRODUCT_TYPES, type)) return null;
    if (!isStringArray(ingredients)) return null;

    const openedOn = typeof raw.openedOn === 'string' && (raw.openedOn === '' || DATE_RE.test(raw.openedOn))
        ? raw.openedOn
        : '';
    const months = typeof raw.monthsValid === 'number' && Number.isFinite(raw.monthsValid) && raw.monthsValid > 0
        ? Math.min(raw.monthsValid, 120)
        : 12;

    const product: Product = {
        id,
        name,
        type,
        ingredients,
        productForm: isOneOf(PRODUCT_FORMS, raw.productForm) ? raw.productForm : 'leave-on',
        openedOn,
        monthsValid: months,
        bottle: isOneOf(BOTTLES, raw.bottle) ? raw.bottle : 'jar',
        color: typeof raw.color === 'string' ? raw.color : '#C496A1',
        isCombinationProduct: raw.isCombinationProduct === true,
    };

    if (typeof raw.updatedAt === 'string') product.updatedAt = raw.updatedAt;

    if (raw.directions !== undefined) {
        const directions = validateProductDirections(raw.directions);
        if (!directions) return null;
        product.directions = directions;
    }
    if (typeof raw.notes === 'string') product.notes = raw.notes;
    if (typeof raw.isArchived === 'boolean') product.isArchived = raw.isArchived;
    if (typeof raw.fragranceFree === 'boolean') product.fragranceFree = raw.fragranceFree;
    const imageUrl = safeHttpUrl(raw.imageUrl);
    if (imageUrl) product.imageUrl = imageUrl;
    const productUrl = safeHttpUrl(raw.productUrl);
    if (productUrl) product.productUrl = productUrl;
    if (typeof raw.retailer === 'string') product.retailer = raw.retailer;
    return product;
}

export function validateCheckIn(raw: unknown): CheckInRecord | null {
    if (!isRecord(raw)) return null;
    const record: CheckInRecord = { am: raw.am === true, pm: raw.pm === true };
    if (isOneOf(SKIN_FEELS, raw.skinFeel)) record.skinFeel = raw.skinFeel;
    if (typeof raw.notes === 'string') record.notes = raw.notes;
    if (typeof raw.updatedAt === 'string') record.updatedAt = raw.updatedAt;
    return record;
}

export function validateProfile(raw: unknown): Partial<Profile> | undefined {
    if (!isRecord(raw)) return undefined;
    const p: Partial<Profile> = {};
    if (isOneOf(SKIN_TYPES, raw.skinType)) p.skinType = raw.skinType;
    if (Array.isArray(raw.concerns)) p.concerns = raw.concerns.filter((c): c is SkinConcern => isOneOf(CONCERNS, c));
    if (typeof raw.sensitive === 'boolean') p.sensitive = raw.sensitive;
    if (isOneOf(REACTIVITY, raw.skinReactivity)) p.skinReactivity = raw.skinReactivity;
    if (isStringArray(raw.excludedIngredients)) p.excludedIngredients = raw.excludedIngredients;
    if (isStringArray(raw.avoidIngredients)) p.avoidIngredients = raw.avoidIngredients;
    if (isStringArray(raw.preferNotIngredients)) p.preferNotIngredients = raw.preferNotIngredients;
    if (isRecord(raw.customIngredientLabels)) {
        const labels: Record<string, string> = {};
        for (const [k, v] of Object.entries(raw.customIngredientLabels)) {
            if (k.startsWith('custom:') && typeof v === 'string') labels[k] = v.slice(0, 60);
        }
        p.customIngredientLabels = labels;
    }
    // Allergies and preference exclusions must always be part of the excluded union, even in hand-edited files
    if (p.avoidIngredients?.length || p.preferNotIngredients?.length) {
        p.excludedIngredients = Array.from(
            new Set([
                ...(p.excludedIngredients ?? []),
                ...(p.avoidIngredients ?? []),
                ...(p.preferNotIngredients ?? []),
            ])
        );
    }
    if (isOneOf(EXPERIENCE, raw.experienceLevel)) p.experienceLevel = raw.experienceLevel;
    if (typeof raw.pregnancyOrNursing === 'boolean') p.pregnancyOrNursing = raw.pregnancyOrNursing;
    if (Array.isArray(raw.reproductiveStatus)) {
        p.reproductiveStatus = normalizeSelection(raw.reproductiveStatus);
        // The flag always follows the list, so a hand-edited file cannot disagree with itself
        p.pregnancyOrNursing = hasActiveStatus(p.reproductiveStatus);
    }
    if (typeof raw.age === 'number' && Number.isInteger(raw.age) && raw.age >= 13 && raw.age <= 120) p.age = raw.age;
    if (isOneOf(['woman', 'man', 'non-binary', 'another'] as const, raw.gender)) p.gender = raw.gender;
    if (Array.isArray(raw.currentTreatments)) {
        const list = raw.currentTreatments.filter((t) => isOneOf(TREATMENT_IDS, t));
        // A real treatment always wins over 'none'
        p.currentTreatments = list.some((t) => t !== 'none') ? list.filter((t) => t !== 'none') : list;
    }
    if (typeof raw.skinIrritated === 'boolean') p.skinIrritated = raw.skinIrritated;
    if (isOneOf(['indoors', 'some', 'lots'] as const, raw.sunExposure)) p.sunExposure = raw.sunExposure;
    if (isOneOf(['budget', 'any'] as const, raw.budgetPreference)) p.budgetPreference = raw.budgetPreference;
    if (isOneOf(['minimal', 'standard'] as const, raw.routineLength)) p.routineLength = raw.routineLength;
    if (typeof raw.isOnboarded === 'boolean') p.isOnboarded = raw.isOnboarded;
    return Object.keys(p).length > 0 ? p : undefined;
}

/** Returns null when the file has nothing importable at all. */
export function validateImport(imported: unknown): ValidatedImport | null {
    if (!isRecord(imported)) return null;

    const result: ValidatedImport = { skippedProducts: 0, skippedCheckIns: 0 };

    result.profile = validateProfile(imported.profile);

    if (Array.isArray(imported.products)) {
        const seen = new Set<string>();
        const products: Product[] = [];
        for (const raw of imported.products) {
            const p = validateProduct(raw);
            if (!p || seen.has(p.id)) {
                result.skippedProducts += 1;
                continue;
            }
            seen.add(p.id);
            products.push(p);
        }
        // If every record was bad, keep the user's current shelf rather than wiping it.
        if (products.length > 0 || result.skippedProducts === 0) result.products = products;
    }

    if (isRecord(imported.checkIns)) {
        const checkIns: Record<string, CheckInRecord> = {};
        for (const [date, raw] of Object.entries(imported.checkIns)) {
            const rec = DATE_RE.test(date) ? validateCheckIn(raw) : null;
            if (!rec) {
                result.skippedCheckIns += 1;
                continue;
            }
            checkIns[date] = rec;
        }
        result.checkIns = checkIns;
    }

    const hasAnything =
        result.profile !== undefined ||
        result.products !== undefined ||
        (result.checkIns !== undefined && Object.keys(result.checkIns).length > 0);
    return hasAnything ? result : null;
}

/**
 * A profile read from the cloud: validated, with defaults for anything missing.
 * Returns undefined when there is nothing usable (treated as "no profile saved yet").
 */
export function validateRemoteProfile(raw: unknown): Profile | undefined {
    const partial = validateProfile(raw);
    if (!partial) return undefined;
    return {
        concerns: [],
        sensitive: false,
        excludedIngredients: [],
        isOnboarded: false,
        ...partial,
    };
}