/**
 * Skin patterns: compares irritated or tight skin days with the previous evening's scheduled routine.
 * Observation only. It never diagnoses, and it says nothing when the sample is too small.
 * Pure functions on YYYY-MM-DD local dates, like history.ts.
 */

import { format, isValid, parseISO, subDays } from 'date-fns';
import { CheckInRecord, Day, Product, WeekPlan } from '../types';

/** Whether a retinoid was scheduled for the evening of each date (YYYY-MM-DD). */
export type EveningRetinoidMap = Record<string, boolean>;

export const MIN_IRRITATED_DAYS = 4;
export const MIN_RETINOID_AFTER = 2;
/** How much more often discomfort follows a retinoid night than an ordinary night. */
export const MIN_LIFT = 0.25;

export interface SkinPatternResult {
    /** Irritated or tight days whose previous evening is known. */
    irritatedDays: number;
    /** Of those, days where the previous evening had a retinoid scheduled. */
    afterRetinoid: number;
    /** Known comfortable days whose previous evening had a retinoid. */
    baselineRetinoidDays: number;
    /** Known comfortable days with a known previous evening. */
    baselineDays: number;
    /** Set only when the sample is big enough and the pattern clearly stands out. */
    message: string | null;
}

const WEEKDAY_KEYS: Day[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

function isDiscomfortFeel(feel: CheckInRecord['skinFeel']): feel is 'irritated' | 'tight' {
    return feel === 'irritated' || feel === 'tight';
}

function formatDayLabel(irritatedCount: number, tightCount: number): string {
    if (irritatedCount > 0 && tightCount > 0) return 'irritated or tight days';
    if (tightCount > 0) return 'dry or tight days';
    return 'irritated days';
}

/** Reads the scheduled PM retinoid nights from a plan for a date range. Pure: the plan is supplied. */
export function eveningRetinoidMapFromPlan(
    plan: Pick<WeekPlan, 'grid'> | null,
    hasRetinoidOnDay: (day: Day) => boolean,
    dates: string[]
): EveningRetinoidMap {
    const map: EveningRetinoidMap = {};
    if (!plan) return map;
    for (const date of dates) {
        const parsed = parseISO(date);
        if (!isValid(parsed)) continue;
        const day = WEEKDAY_KEYS[Number(format(parsed, 'i')) % 7];
        map[date] = hasRetinoidOnDay(day);
    }
    return map;
}

function previousDate(date: string): string | null {
    const parsed = parseISO(date);
    if (!isValid(parsed)) return null;
    return format(subDays(parsed, 1), 'yyyy-MM-dd');
}

export function buildSkinPatterns(
    checkIns: Record<string, CheckInRecord>,
    eveningRetinoid: EveningRetinoidMap
): SkinPatternResult {
    let irritatedOnlyCount = 0;
    let tightOnlyCount = 0;
    let afterRetinoid = 0;
    let baselineRetinoidDays = 0;
    let baselineDays = 0;

    for (const [date, record] of Object.entries(checkIns)) {
        const prev = previousDate(date);
        if (!prev || !record.skinFeel) continue;
        const known = Object.prototype.hasOwnProperty.call(eveningRetinoid, prev);
        if (!known) continue;
        const hadRetinoid = eveningRetinoid[prev];

        if (isDiscomfortFeel(record.skinFeel)) {
            if (record.skinFeel === 'irritated') irritatedOnlyCount += 1;
            else tightOnlyCount += 1;
            if (hadRetinoid) afterRetinoid += 1;
        } else {
            baselineDays += 1;
            if (hadRetinoid) baselineRetinoidDays += 1;
        }
    }

    const irritatedDays = irritatedOnlyCount + tightOnlyCount;
    const result: SkinPatternResult = {
        irritatedDays,
        afterRetinoid,
        baselineRetinoidDays,
        baselineDays,
        message: null,
    };

    if (irritatedDays < MIN_IRRITATED_DAYS || afterRetinoid < MIN_RETINOID_AFTER) return result;

    const rateAfter = afterRetinoid / irritatedDays;
    const rateBaseline = baselineDays > 0 ? baselineRetinoidDays / baselineDays : 0;
    if (rateAfter - rateBaseline < MIN_LIFT) return result;

    const dayLabel = formatDayLabel(irritatedOnlyCount, tightOnlyCount);
    result.message =
        `${afterRetinoid} of your ${irritatedDays} ${dayLabel} came the morning after a scheduled retinol night. ` +
        'This is only an observation from your check-ins, not a diagnosis, and other things can cause irritation. ' +
        'See the irritation guidance for next steps.';
    return result;
}

/** Convenience wrapper connecting saved check-ins with the current weekly plan and shelf products. */
export function buildSkinPatternsFromPlan(
    checkIns: Record<string, CheckInRecord>,
    plan: Pick<WeekPlan, 'grid' | 'everyRoutine'> | null,
    products: Product[],
    retinoidIngredientIds: Set<string>
): SkinPatternResult {
    if (!plan || retinoidIngredientIds.size === 0) {
        return buildSkinPatterns(checkIns, {});
    }

    const productMap = new Map(products.map((product) => [product.id, product]));
    const hasRetinoidProduct = (productIds: string[]) =>
        productIds.some((id) =>
            productMap.get(id)?.ingredients.some((ingredientId) => retinoidIngredientIds.has(ingredientId))
        );

    const everyNightRetinoid = hasRetinoidProduct(plan.everyRoutine.PM ?? []);
    const hasRetinoidOnDay = (day: Day) =>
        everyNightRetinoid || hasRetinoidProduct(plan.grid.PM[day] ?? []);

    const prevDates = Array.from(
        new Set(
            Object.keys(checkIns)
                .map((date) => previousDate(date))
                .filter((prev): prev is string => prev !== null)
        )
    );

    const eveningRetinoid = eveningRetinoidMapFromPlan(plan, hasRetinoidOnDay, prevDates);
    return buildSkinPatterns(checkIns, eveningRetinoid);
}