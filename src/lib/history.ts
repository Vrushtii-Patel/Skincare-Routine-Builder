/**
 * Check-in history: turns the saved daily check-ins into a fixed window of days (oldest first)
 * plus a few counts. Pure functions on YYYY-MM-DD local dates, like streak.ts.
 */

import { format, isValid, parseISO, subDays } from 'date-fns';
import { CheckInRecord } from '../types';

export type SkinFeel = NonNullable<CheckInRecord['skinFeel']>;

/** One list for the feel picker and the history, so the labels never drift apart. */
export const FEEL_OPTIONS: ReadonlyArray<{ id: SkinFeel; label: string; emoji: string }> = [
    { id: 'great', label: 'Radiant', emoji: '✨' },
    { id: 'good', label: 'Balanced', emoji: '🌿' },
    { id: 'neutral', label: 'Normal', emoji: '☁️' },
    { id: 'tight', label: 'Dry / Tight', emoji: '💧' },
    { id: 'irritated', label: 'Irritated', emoji: '⚠️' },
];

export interface HistoryDay {
    date: string;
    am: boolean;
    pm: boolean;
    skinFeel?: SkinFeel;
    hasNotes: boolean;
}

export interface HistorySummary {
    days: HistoryDay[];
    /** Days with a routine ticked or a skin feel logged. */
    loggedDays: number;
    /** Days with both the morning and the evening routine done. */
    fullDays: number;
    irritatedDays: number;
    feelCounts: Record<SkinFeel, number>;
}

const emptyFeelCounts = (): Record<SkinFeel, number> => ({
    great: 0,
    good: 0,
    neutral: 0,
    tight: 0,
    irritated: 0,
});

export function buildHistory(
    checkIns: Record<string, CheckInRecord>,
    todayString: string,
    span = 30
): HistorySummary {
    const today = parseISO(todayString);
    const summary: HistorySummary = {
        days: [],
        loggedDays: 0,
        fullDays: 0,
        irritatedDays: 0,
        feelCounts: emptyFeelCounts(),
    };
    if (!isValid(today) || span < 1) return summary;

    for (let offset = span - 1; offset >= 0; offset -= 1) {
        const date = format(subDays(today, offset), 'yyyy-MM-dd');
        const record = checkIns[date];
        const day: HistoryDay = {
            date,
            am: !!record?.am,
            pm: !!record?.pm,
            skinFeel: record?.skinFeel,
            hasNotes: !!record?.notes?.trim(),
        };
        summary.days.push(day);
        if (day.am || day.pm || day.skinFeel) summary.loggedDays += 1;
        if (day.am && day.pm) summary.fullDays += 1;
        if (day.skinFeel) {
            summary.feelCounts[day.skinFeel] += 1;
            if (day.skinFeel === 'irritated') summary.irritatedDays += 1;
        }
    }
    return summary;
}

/** A full sentence for one day, used as the screen reader text of its cell. */
export function describeHistoryDay(day: HistoryDay): string {
    const label = format(parseISO(day.date), 'EEEE, MMMM d');
    const routines =
        day.am && day.pm
            ? 'morning and evening routines done'
            : day.am
                ? 'morning routine done'
                : day.pm
                    ? 'evening routine done'
                    : 'no routine logged';
    const feel = day.skinFeel
        ? `, skin felt ${FEEL_OPTIONS.find((option) => option.id === day.skinFeel)?.label.toLowerCase()}`
        : '';
    const notes = day.hasNotes ? ', with a note' : '';
    return `${label}: ${routines}${feel}${notes}`;
}