/**
 * Skin patterns: compares irritated skin days with the previous evening's scheduled routine.
 * Observation only. It never diagnoses, and it says nothing when the sample is too small.
 * Pure functions on YYYY-MM-DD local dates, like history.ts.
 */

import { format, isValid, parseISO, subDays } from 'date-fns';
import { CheckInRecord, Day, WeekPlan } from '../types';

/** Whether a retinoid was scheduled for the evening of each date (YYYY-MM-DD). */
export type EveningRetinoidMap = Record<string, boolean>;

export const MIN_IRRITATED_DAYS = 5;
export const MIN_RETINOID_AFTER = 2;
/** How much more often irritation follows a retinoid night than an ordinary night. */
export const MIN_LIFT = 0.25;

export interface SkinPatternResult {
    /** Irritated days whose previous evening is known. */
    irritatedDays: number;
    /** Of those, days where the previous evening had a retinoid scheduled. */
    afterRetinoid: number;
    /** Known non-irritated days whose previous evening had a retinoid. */
    baselineRetinoidDays: number;
    /** Known non-irritated days with a known previous evening. */
    baselineDays: number;
    /** Set only when the sample is big enough and the pattern clearly stands out. */
    message: string | null;
}

const WEEKDAY_KEYS: Day[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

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
    let irritatedDays = 0;
    let afterRetinoid = 0;
    let baselineRetinoidDays = 0;
    let baselineDays = 0;

    for (const [date, record] of Object.entries(checkIns)) {
        const prev = previousDate(date);
        if (!prev || !record.skinFeel) continue;
        const known = Object.prototype.hasOwnProperty.call(eveningRetinoid, prev);
        if (!known) continue;
        const hadRetinoid = eveningRetinoid[prev];

        if (record.skinFeel === 'irritated') {
            irritatedDays += 1;
            if (hadRetinoid) afterRetinoid += 1;
        } else {
            baselineDays += 1;
            if (hadRetinoid) baselineRetinoidDays += 1;
        }
    }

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

    result.message =
        `On ${afterRetinoid} of your ${irritatedDays} irritated days, a retinol was scheduled the evening before. ` +
        'This is only an observation from your logs, not a diagnosis, and other things can cause irritation. ' +
        'See the irritation guidance for next steps.';
    return result;
}