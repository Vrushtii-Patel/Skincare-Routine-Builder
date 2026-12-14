/**
 * Pregnancy / planning / breastfeeding policy.
 *
 * This is a deliberately cautious product policy, NOT a safety certification:
 *  - 'hold'   : the app will not suggest or schedule the product.
 *  - 'review' : the product is flagged for review with a healthcare professional.
 * The app never labels an ingredient or product as "safe" in pregnancy or breastfeeding.
 * An ingredient with no flag simply has no rule here; that does not mean it is confirmed safe.
 *
 * Each status is handled on its own:
 *  - pregnant:      retinoids held; salicylic acid and benzoyl peroxide flagged for review.
 *  - planning:      retinoids held as a precaution while trying to conceive.
 *  - breastfeeding: retinoids flagged for review (not held, and not treated like pregnancy).
 * Several statuses can apply together; the stricter action wins.
 *
 * Sources used for the wording (educational only):
 *  - AAD, pregnancy skin care: avoid retinoids (tretinoin, tazarotene, adapalene, retinol);
 *    discuss salicylic acid above 2% and benzoyl peroxide with a healthcare professional.
 *  - MotherToBaby, topical acne treatments in pregnancy and breastfeeding.
 */
import type {
    Ingredient,
    Profile,
    ReproductiveSelection,
    ReproductiveStatus,
} from '../types';

export type PolicyAction = 'hold' | 'review';

export interface PolicyFlag {
    ingredientId: string;
    action: PolicyAction;
    /** Statuses that triggered this flag. */
    statuses: ReproductiveStatus[];
    /** Plain-language reason, shown to the user. */
    reason: string;
}

export const ACTIVE_STATUSES: ReproductiveStatus[] = ['pregnant', 'planning', 'breastfeeding'];

/** Ingredients flagged for review (not held) during pregnancy. */
const PREGNANCY_REVIEW_IDS = new Set(['salicylic-acid', 'benzoyl-peroxide']);

export const SOURCE_LINKS = [
    {
        label: 'AAD: pregnancy skin care',
        url: 'https://www.aad.org/public/everyday-care/skin-care-secrets/routine/pregnancy-skin-care',
    },
    {
        label: 'MotherToBaby: topical acne treatments',
        url: 'https://mothertobaby.org/fact-sheets/topical-acne-treatments-pregnancy/',
    },
] as const;

const isActiveStatus = (s: unknown): s is ReproductiveStatus =>
    s === 'pregnant' || s === 'planning' || s === 'breastfeeding';

/**
 * Keeps a selection valid: no duplicates, unknown values dropped, and the two opt-outs
 * only ever stand alone (a real status wins over them).
 */
export function normalizeSelection(input: unknown): ReproductiveSelection[] {
    if (!Array.isArray(input)) return [];
    const active = ACTIVE_STATUSES.filter((s) => input.includes(s));
    if (active.length > 0) return active;
    if (input.includes('prefer-not-to-say')) return ['prefer-not-to-say'];
    if (input.includes('none')) return ['none'];
    return [];
}

/** The real statuses for a profile. */
export function getActiveStatuses(
    profile: Pick<Profile, 'reproductiveStatus' | 'pregnancyOrNursing'>
): ReproductiveStatus[] {
    // Any explicit answer ('none' and 'prefer-not-to-say' included) is used as given. With no
    // answer at all, the older flag decides, and reads as 'pregnant' (the most cautious reading).
    if (profile.reproductiveStatus && profile.reproductiveStatus.length > 0) {
        return profile.reproductiveStatus.filter(isActiveStatus);
    }
    return profile.pregnancyOrNursing ? ['pregnant'] : [];
}

/** True when any status applies, used for the derived `pregnancyOrNursing` flag. */
export function hasActiveStatus(selection: ReproductiveSelection[] | undefined): boolean {
    return (selection ?? []).some(isActiveStatus);
}

const STATUS_PRIORITY: ReproductiveStatus[] = ['pregnant', 'planning', 'breastfeeding'];

function retinoidReason(ing: Ingredient, status: ReproductiveStatus): string {
    const what =
        ing.availability === 'rx'
            ? `${ing.name} is a prescription retinoid.`
            : ing.availability === 'both'
                ? `${ing.name} is a retinoid that can be bought over the counter or prescribed.`
                : `${ing.name} is an over-the-counter retinoid (vitamin A).`;
    const rxNote =
        ing.availability === 'otc'
            ? ''
            : " If it was prescribed, don't stop or change it on your own: contact your prescriber promptly.";
    if (status === 'pregnant') {
        return `${what} Dermatology guidance is to avoid retinoids during pregnancy, so we keep it out of your routine.${rxNote}`;
    }
    if (status === 'planning') {
        return `${what} While you are trying to conceive we keep retinoids out of your routine as a precaution, until you have spoken with a clinician.${rxNote}`;
    }
    return `${what} While breastfeeding, ask your clinician whether this specific product is appropriate. Guidance for breastfeeding is not the same as for pregnancy.${rxNote}`;
}

function reviewReason(ing: Ingredient): string {
    if (ing.id === 'salicylic-acid') {
        return 'Salicylic acid: the AAD advises discussing it with a healthcare professional during pregnancy, particularly above 2%. We cannot tell the strength of your product, so check the label with your clinician.';
    }
    return `${ing.name}: the AAD advises discussing it with a healthcare professional during pregnancy. Check the strength and your clinician's view before using it.`;
}

function policyFor(
    ing: Ingredient,
    status: ReproductiveStatus
): { action: PolicyAction; reason: string } | null {
    const isRetinoid = ing.category === 'retinoid' || ing.tags.includes('retinoid');
    if (isRetinoid) {
        if (status === 'breastfeeding') return { action: 'review', reason: retinoidReason(ing, status) };
        return { action: 'hold', reason: retinoidReason(ing, status) };
    }
    if (status === 'pregnant' && PREGNANCY_REVIEW_IDS.has(ing.id)) {
        return { action: 'review', reason: reviewReason(ing) };
    }
    return null;
}

/** Flags for a set of ingredient ids under the given statuses. Empty when nothing applies. */
export function evaluateIngredients(
    ingredientIds: string[],
    statuses: ReproductiveStatus[],
    ingredientMap: Map<string, Ingredient>
): PolicyFlag[] {
    if (statuses.length === 0) return [];
    const flags: PolicyFlag[] = [];
    for (const id of new Set(ingredientIds)) {
        const ing = ingredientMap.get(id);
        if (!ing) continue;
        const hits = STATUS_PRIORITY.filter((s) => statuses.includes(s))
            .map((s) => ({ status: s, p: policyFor(ing, s) }))
            .filter((h): h is { status: ReproductiveStatus; p: { action: PolicyAction; reason: string } } => h.p !== null);
        if (hits.length === 0) continue;
        const hold = hits.find((h) => h.p.action === 'hold');
        const chosen = hold ?? hits[0];
        flags.push({
            ingredientId: id,
            action: chosen.p.action,
            statuses: hits.map((h) => h.status),
            reason: chosen.p.reason,
        });
    }
    return flags;
}

/** Short labels for badges and summaries. */
export const STATUS_LABELS: Record<ReproductiveSelection, string> = {
    pregnant: 'Currently pregnant',
    planning: 'Planning to become pregnant',
    breastfeeding: 'Breastfeeding',
    none: 'None of these',
    'prefer-not-to-say': 'Prefer not to say',
};