import { describe, expect, it } from 'vitest';
import { buildRoutineIcs, escapeIcsText, foldLine } from '../exportIcs';
import { Product, WeekPlan } from '../../types';

const emptyDays = () => ({ mon: [], tue: [], wed: [], thu: [], fri: [], sat: [], sun: [] });

const product = (id: string, name: string): Product => ({
    id,
    name,
    type: 'serum',
    ingredients: [],
    productForm: 'leave-on',
    openedOn: '2026-01-01',
    monthsValid: 12,
    bottle: 'dropper',
    color: '#fff',
    isCombinationProduct: false,
});

const plan = (): WeekPlan => ({
    status: 'ok',
    grid: {
        AM: emptyDays(),
        PM: { ...emptyDays(), mon: ['ret'], thu: ['ret'] },
    },
    everyRoutine: { AM: ['cleanser', 'spf'], PM: ['cleanser'] },
    warnings: [],
    decisions: [],
    explanations: [],
});

const products = [
    product('cleanser', 'Gentle, foaming cleanser'),
    product('spf', 'Daily SPF 50'),
    product('ret', 'Retinol 0.3%'),
];

// 2026-12-18 is a Friday
const options = { today: '2026-12-18', now: new Date('2026-12-18T10:00:00Z') };

describe('escapeIcsText', () => {
    it('escapes commas, semicolons, backslashes and newlines', () => {
        expect(escapeIcsText('a,b;c\\d\ne')).toBe('a\\,b\\;c\\\\d\\ne');
    });
});

describe('foldLine', () => {
    it('leaves short lines alone and folds long ones within 75 octets', () => {
        expect(foldLine('SUMMARY:short')).toBe('SUMMARY:short');
        const folded = foldLine('DESCRIPTION:' + 'é'.repeat(100));
        const encoder = new TextEncoder();
        for (const line of folded.split('\r\n')) {
            expect(encoder.encode(line).length).toBeLessThanOrEqual(75);
        }
        expect(folded.replace(/\r\n /g, '')).toBe('DESCRIPTION:' + 'é'.repeat(100));
    });
});

describe('buildRoutineIcs', () => {
    it('creates a weekly event for every day with steps, mornings and evenings', () => {
        const ics = buildRoutineIcs(plan(), products, options);
        expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
        expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
        // 7 mornings + 7 evenings (the daily cleanser is in every evening)
        expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(14);
        expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO');
    });

    it('starts each event on the next matching weekday at the chosen time', () => {
        const ics = buildRoutineIcs(plan(), products, { ...options, amTime: '07:30' });
        // Friday's morning starts today, Monday's on 2026-12-21
        expect(ics).toContain('DTSTART:20261218T073000');
        expect(ics).toContain('DTSTART:20261221T073000');
        expect(ics).toContain('DTEND:20261218T074000');
    });

    it('lists the steps in order, with the day’s active after the daily steps', () => {
        const ics = buildRoutineIcs(plan(), products, options).replace(/\r\n /g, '');
        expect(ics).toContain(
            'DESCRIPTION:1. Gentle\\, foaming cleanser\\n2. Retinol 0.3%'
        );
    });

    it('falls back to default times when given an invalid one', () => {
        const ics = buildRoutineIcs(plan(), products, { ...options, pmTime: '25:99' });
        expect(ics).toContain('T210000');
    });

    it('returns an empty string when there is nothing to export', () => {
        const none: WeekPlan = {
            ...plan(),
            grid: { AM: emptyDays(), PM: emptyDays() },
            everyRoutine: { AM: [], PM: [] },
        };
        expect(buildRoutineIcs(none, products, options)).toBe('');
    });

    it('skips steps whose product is no longer on the shelf', () => {
        const ics = buildRoutineIcs(plan(), products.filter((p) => p.id !== 'ret'), options);
        expect(ics).not.toContain('Retinol');
    });
});