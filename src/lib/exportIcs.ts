/**
 * Exports the weekly plan as an iCalendar (.ics) file with repeating weekly routine events and
 * one-time all-day "check or replace" reminders on each product's expiry date. Built entirely in
 * the browser: nothing about the routine is sent anywhere. Times are "floating" (no time zone),
 * so reminders fire at the same wall-clock time wherever the person is.
 */

import { addDays, format, parseISO } from 'date-fns';
import { calculateProductExpiry } from './expiry';
import { Day, Product, WeekPlan } from '../types';

const DAY_ORDER: Day[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const ICAL_DAY: Record<Day, string> = {
    mon: 'MO',
    tue: 'TU',
    wed: 'WE',
    thu: 'TH',
    fri: 'FR',
    sat: 'SA',
    sun: 'SU',
};
const JS_WEEKDAY: Record<Day, number> = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };

export const DEFAULT_AM_TIME = '08:00';
export const DEFAULT_PM_TIME = '21:00';
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export interface IcsOptions {
    /** Today's date as YYYY-MM-DD. Events start on the next matching weekday. */
    today: string;
    amTime?: string;
    pmTime?: string;
    durationMinutes?: number;
    /** Include a "check or replace" all-day reminder on each active product's expiry date. Defaults to true. */
    includeExpiryReminders?: boolean;
    /** Stamp for DTSTAMP. Injected so tests are deterministic. */
    now?: Date;
}

export function escapeIcsText(text: string): string {
    return text
        .replace(/\\/g, '\\\\')
        .replace(/;/g, '\\;')
        .replace(/,/g, '\\,')
        .replace(/\r?\n/g, '\\n');
}

/** Lines may be at most 75 octets; longer ones continue on the next line after a single space. */
export function foldLine(line: string): string {
    const encoder = new TextEncoder();
    if (encoder.encode(line).length <= 75) return line;
    const parts: string[] = [];
    let current = '';
    let bytes = 0;
    let limit = 75;
    for (const char of line) {
        const size = encoder.encode(char).length;
        if (bytes + size > limit) {
            parts.push(current);
            current = '';
            bytes = 0;
            limit = 74; // the leading space of a continuation line uses one octet
        }
        current += char;
        bytes += size;
    }
    parts.push(current);
    return parts.join('\r\n ');
}

function validTime(value: string | undefined, fallback: string): string {
    return value && TIME_PATTERN.test(value) ? value : fallback;
}

function stampLocal(dateString: string, time: string): string {
    return `${dateString.replace(/-/g, '')}T${time.replace(':', '')}00`;
}

function addMinutes(time: string, minutes: number): { time: string; dayOffset: number } {
    const [h, m] = time.split(':').map(Number);
    const total = h * 60 + m + minutes;
    const wrapped = ((total % 1440) + 1440) % 1440;
    const hh = String(Math.floor(wrapped / 60)).padStart(2, '0');
    const mm = String(wrapped % 60).padStart(2, '0');
    return { time: `${hh}:${mm}`, dayOffset: Math.floor(total / 1440) };
}

function nextOccurrence(todayString: string, day: Day): Date {
    const today = parseISO(todayString);
    const ahead = (JS_WEEKDAY[day] - today.getDay() + 7) % 7;
    return addDays(today, ahead);
}

/** Product names for one day and time of day: the daily steps first, then that day's actives. */
function stepNames(plan: WeekPlan, products: Product[], slot: 'AM' | 'PM', day: Day): string[] {
    const names = new Map(products.map((product) => [product.id, product.name]));
    const ids = [...plan.everyRoutine[slot], ...plan.grid[slot][day]];
    const seen = new Set<string>();
    const result: string[] = [];
    for (const id of ids) {
        const name = names.get(id);
        if (name && !seen.has(id)) {
            seen.add(id);
            result.push(name);
        }
    }
    return result;
}

/** Returns the .ics text, or an empty string when there are no routine steps or expiry dates to export. */
export function buildRoutineIcs(plan: WeekPlan, products: Product[], options: IcsOptions): string {
    const times = {
        AM: validTime(options.amTime, DEFAULT_AM_TIME),
        PM: validTime(options.pmTime, DEFAULT_PM_TIME),
    };
    const duration = options.durationMinutes ?? 10;
    const includeExpiry = options.includeExpiryReminders ?? true;
    const stamp = (options.now ?? new Date()).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

    const events: string[] = [];
    for (const day of DAY_ORDER) {
        for (const slot of ['AM', 'PM'] as const) {
            const steps = stepNames(plan, products, slot, day);
            if (steps.length === 0) continue;

            const startDate = nextOccurrence(options.today, day);
            const startDay = format(startDate, 'yyyy-MM-dd');
            const end = addMinutes(times[slot], duration);
            const endDay = format(addDays(startDate, end.dayOffset), 'yyyy-MM-dd');
            const description = [
                ...steps.map((name, index) => `${index + 1}. ${name}`),
                '',
                'From Skincare Ritual. General information, not medical advice.',
            ].join('\n');

            events.push(
                'BEGIN:VEVENT',
                `UID:${day}-${slot.toLowerCase()}@skincare-ritual`,
                `DTSTAMP:${stamp}`,
                `DTSTART:${stampLocal(startDay, times[slot])}`,
                `DTEND:${stampLocal(endDay, end.time)}`,
                `RRULE:FREQ=WEEKLY;BYDAY=${ICAL_DAY[day]}`,
                `SUMMARY:${escapeIcsText(slot === 'AM' ? 'Morning skincare' : 'Evening skincare')}`,
                `DESCRIPTION:${escapeIcsText(description)}`,
                'END:VEVENT'
            );
        }
    }

    if (includeExpiry) {
        for (const product of products) {
            if (product.isArchived) continue;
            const expiry = calculateProductExpiry(product, options.today);
            if (!expiry.calculatedExpiryDate) continue;

            const startDateCompact = expiry.calculatedExpiryDate.replace(/-/g, '');
            const endDateCompact = format(addDays(parseISO(expiry.calculatedExpiryDate), 1), 'yyyyMMdd');
            const months =
                Number.isFinite(product.monthsValid) && product.monthsValid > 0 ? product.monthsValid : 12;
            const safeId = product.id.replace(/[^a-zA-Z0-9._-]/g, '-');
            const description = [
                `${product.name} reaches its ${months}-month Period After Opening (PAO) on ${expiry.calculatedExpiryDate} (opened ${product.openedOn}).`,
                'Check texture, scent, and colour, or replace the product if needed.',
                '',
                'From Skincare Ritual. General information, not medical advice.',
            ].join('\n');

            events.push(
                'BEGIN:VEVENT',
                `UID:expiry-${safeId}@skincare-ritual`,
                `DTSTAMP:${stamp}`,
                `DTSTART;VALUE=DATE:${startDateCompact}`,
                `DTEND;VALUE=DATE:${endDateCompact}`,
                `SUMMARY:${escapeIcsText(`Check or replace: ${product.name}`)}`,
                `DESCRIPTION:${escapeIcsText(description)}`,
                'END:VEVENT'
            );
        }
    }

    if (events.length === 0) return '';

    const lines = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Skincare Ritual//Weekly routine//EN',
        'CALSCALE:GREGORIAN',
        ...events,
        'END:VCALENDAR',
    ];
    return lines.map(foldLine).join('\r\n') + '\r\n';
}