/**
 * Ingredients offered in the quiz "Ingredient exclusions" step.
 * Ids match src/data/ingredients.json, except `fragrance`, which is handled
 * through the catalog's `fragranceFree` flag and product text.
 */
export interface ExclusionIngredient {
    id: string;
    label: string;
    /** One line: what it is. */
    desc: string;
    benefits: string;
    irritationRisks: string;
    precautions: string;
}

export const FRAGRANCE_ID = 'fragrance';

export const EXCLUSION_INGREDIENTS: ExclusionIngredient[] = [
    {
        id: 'retinol',
        label: 'Retinol',
        desc: 'An over-the-counter vitamin A ingredient used for acne and visible signs of ageing.',
        benefits: 'Helps with fine lines, uneven texture, clogged pores and some pigmentation over months of steady use.',
        irritationRisks: 'Dryness, peeling, redness and stinging are common, especially in the first weeks. True contact allergy is uncommon.',
        precautions: 'Use at night, add sunscreen by day, and start slowly. Skip it in pregnancy or while nursing unless a clinician says otherwise.',
    },
    {
        id: 'adapalene',
        label: 'Adapalene',
        desc: 'A retinoid sold over the counter and by prescription, mainly for acne.',
        benefits: 'Reduces clogged pores and inflamed breakouts, and is well studied for acne.',
        irritationRisks: 'Dryness, burning and peeling are common early on and usually settle with gradual use.',
        precautions: 'Avoid in pregnancy unless a clinician advises otherwise. Follow any prescriber directions first.',
    },
    {
        id: 'benzoyl-peroxide',
        label: 'Benzoyl Peroxide',
        desc: 'An antibacterial ingredient used to treat and prevent acne breakouts.',
        benefits: 'Reduces acne-causing bacteria and inflamed spots; works quickly compared with many actives.',
        irritationRisks: 'Dryness, peeling and stinging are common. Allergic contact dermatitis (itching, swelling, hives) can occur.',
        precautions: 'Stop use if you get swelling or severe itching. It bleaches towels, pillowcases and hair, so keep it off fabric.',
    },
    {
        id: 'salicylic-acid',
        label: 'Salicylic Acid (BHA)',
        desc: 'An oil-soluble exfoliating acid used for clogged pores and acne-prone skin.',
        benefits: 'Clears oil and dead skin inside pores, helping blackheads, whiteheads and rough texture.',
        irritationRisks: 'Dryness, tightness and peeling, mostly when combined with other exfoliants or used too often.',
        precautions: 'People allergic to aspirin or other salicylates should avoid it. Check with a clinician in pregnancy before using higher strengths.',
    },
    {
        id: 'glycolic-acid',
        label: 'Glycolic Acid (AHA)',
        desc: 'A water-soluble exfoliating acid that smooths surface texture and dullness.',
        benefits: 'Loosens dead surface cells for smoother, brighter-looking skin and more even texture.',
        irritationRisks: 'Stinging, redness and raised sun sensitivity. It is mostly irritation rather than true allergy.',
        precautions: 'Avoid on broken, sunburned or peeling skin. Use sunscreen daily and do not stack it with other strong exfoliants.',
    },
    {
        id: 'lactic-acid',
        label: 'Lactic Acid (AHA)',
        desc: 'A gentler exfoliating acid that also helps skin hold water.',
        benefits: 'Softens rough texture and dullness with generally less sting than glycolic acid.',
        irritationRisks: 'Mild stinging, redness and sun sensitivity, particularly at higher strengths.',
        precautions: 'Introduce slowly, wear sunscreen, and avoid on broken skin.',
    },
    {
        id: 'mandelic-acid',
        label: 'Mandelic Acid (AHA)',
        desc: 'A larger-molecule exfoliating acid that penetrates slowly.',
        benefits: 'Light exfoliation that is often tolerated by sensitive or darker skin tones; used for texture and mild breakouts.',
        irritationRisks: 'Can still cause dryness and stinging, though usually milder than glycolic acid.',
        precautions: 'Patch-test first, use sunscreen, and avoid combining with other exfoliants.',
    },
    {
        id: 'azelaic-acid',
        label: 'Azelaic Acid',
        desc: 'A multi-purpose acid used for acne, redness and uneven tone.',
        benefits: 'Calms redness, reduces breakouts and helps fade post-acne marks.',
        irritationRisks: 'Tingling, itching or burning for the first couple of weeks is common. Rarely causes allergic reactions.',
        precautions: 'Start with a small amount and build up. Prescription strengths follow clinician directions.',
    },
    {
        id: 'vitamin-c',
        label: 'Vitamin C',
        desc: 'An antioxidant used to brighten skin and support sun protection routines.',
        benefits: 'Helps with dullness and dark marks, and adds antioxidant protection alongside sunscreen.',
        irritationRisks: 'Stinging and redness, especially with low-pH or high-strength formulas. Irritation is more common than allergy.',
        precautions: 'Patch-test, store away from light and air, and discard if the product turns dark brown.',
    },
    {
        id: 'niacinamide',
        label: 'Niacinamide',
        desc: 'A form of vitamin B3 used for oil balance, tone and barrier support.',
        benefits: 'Can reduce visible pores and oiliness, even out tone and support the skin barrier.',
        irritationRisks: 'Usually well tolerated. Higher strengths can cause flushing, itching or breakouts in some people.',
        precautions: 'Start with a lower percentage if your skin is reactive.',
    },
    {
        id: 'colloidal-oatmeal',
        label: 'Colloidal Oatmeal',
        desc: 'Finely ground oats used to calm dry or irritated skin.',
        benefits: 'Soothes itch and dryness and supports a damaged skin barrier.',
        irritationRisks: 'Uncommon, but people with oat or grain allergy can react.',
        precautions: 'Avoid if you have a diagnosed oat or avenanthramide allergy.',
    },
    {
        id: 'sulfur',
        label: 'Sulfur',
        desc: 'A mineral ingredient used in clarifying treatments for blemishes and oily skin.',
        benefits: 'Helps absorb oil and mildly exfoliate, and is used for breakouts and some scalp or skin conditions.',
        irritationRisks: 'Dryness and a noticeable smell. Contact allergy can occur in people who are sulfur-sensitive.',
        precautions: 'Avoid if you have a known sulfur sensitivity. Sulfa-drug allergy is a different thing, but check with a clinician if unsure.',
    },
    {
        id: 'urea',
        label: 'Urea',
        desc: 'A hydrator and gentle exfoliant used on very dry or rough skin.',
        benefits: 'Draws water into the skin and softens rough, flaky patches.',
        irritationRisks: 'Can sting on cracked or inflamed skin, mostly at higher strengths.',
        precautions: 'Avoid broken skin at higher percentages.',
    },
    {
        id: 'bakuchiol',
        label: 'Bakuchiol',
        desc: 'A plant-derived ingredient marketed as a retinol alternative.',
        benefits: 'May help with fine lines and tone with less dryness than retinol, though evidence is more limited.',
        irritationRisks: 'Usually mild, but allergic contact dermatitis has been reported.',
        precautions: 'It is not a proven retinoid substitute. Patch-test before regular use.',
    },
    {
        id: 'centella',
        label: 'Centella Asiatica',
        desc: 'A botanical extract used to soothe redness and support the skin barrier.',
        benefits: 'Calms redness and supports healing and barrier repair.',
        irritationRisks: 'Plant extracts can occasionally trigger contact allergy.',
        precautions: 'Patch-test if you react to botanical ingredients.',
    },
    {
        id: 'peptides',
        label: 'Peptides',
        desc: 'Short chains of amino acids used in anti-ageing and barrier products.',
        benefits: 'May help skin look firmer and smoother with generally good tolerability.',
        irritationRisks: 'Rarely irritating; reactions are usually to other ingredients in the formula.',
        precautions: 'Check the full ingredient list if you react to a peptide product.',
    },
    {
        id: FRAGRANCE_ID,
        label: 'Fragrance',
        desc: 'Added scent, from synthetic perfumes to essential oils.',
        benefits: 'Only a cosmetic benefit: pleasant scent.',
        irritationRisks: 'One of the more common causes of cosmetic allergic contact dermatitis, including from natural essential oils.',
        precautions: 'Look for "fragrance-free" rather than "unscented", which can still contain masking scents.',
    },
];

export const EXCLUSION_INGREDIENT_MAP = new Map(EXCLUSION_INGREDIENTS.map((i) => [i.id, i]));