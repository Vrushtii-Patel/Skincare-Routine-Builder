import { describe, expect, it } from 'vitest';
import {
    buildSkinPatterns,
    buildSkinPatternsFromPlan,
    eveningRetinoidMapFromPlan,
} from '../skinPatterns';
import { CheckInRecord, Product, WeekPlan } from '../../types';

// Evenings: a retinoid on the 1st, 3rd, 5th, 7th, 9th, 11th of the month before the irritated day.
const retinoidNight = (n: number) => `2026-12-${String(n).padStart(2, '0')}`;

describe('buildSkinPatterns', () => {
    it('stays silent when there are too few irritated or tight days', () => {
        const checkIns: Record<string, CheckInRecord> = {
            '2026-12-02': { am: true, pm: true, skinFeel: 'irritated' },
        };
        const evenings = { '2026-12-01': true };
        const result = buildSkinPatterns(checkIns, evenings);
        expect(result.irritatedDays).toBe(1);
        expect(result.message).toBeNull();
    });

    it('reports the pattern once the sample is big enough and clearly stands out', () => {
        const checkIns: Record<string, CheckInRecord> = {};
        const evenings: Record<string, boolean> = {};
        // 5 irritated mornings: 4 follow a retinol night.
        [2, 4, 6, 8, 10].forEach((d, i) => {
            checkIns[`2026-12-${String(d).padStart(2, '0')}`] = { am: true, pm: true, skinFeel: 'irritated' };
            evenings[retinoidNight(d - 1)] = i < 4;
        });
        // Ordinary days, mostly without retinol.
        [3, 5, 7, 9, 11].forEach((d) => {
            checkIns[`2026-12-${String(d).padStart(2, '0')}`] = { am: true, pm: true, skinFeel: 'good' };
            evenings[retinoidNight(d - 1)] = false;
        });
        const result = buildSkinPatterns(checkIns, evenings);
        expect(result.irritatedDays).toBe(5);
        expect(result.afterRetinoid).toBe(4);
        expect(result.message).toContain('4 of your 5');
        expect(result.message).toContain('not a diagnosis');
    });

    it('includes tight days alongside irritated days (e.g. 3 of 4)', () => {
        const checkIns: Record<string, CheckInRecord> = {
            '2026-12-02': { am: true, pm: true, skinFeel: 'irritated' },
            '2026-12-04': { am: true, pm: true, skinFeel: 'tight' },
            '2026-12-06': { am: true, pm: true, skinFeel: 'irritated' },
            '2026-12-08': { am: true, pm: true, skinFeel: 'tight' },
            '2026-12-03': { am: true, pm: true, skinFeel: 'good' },
            '2026-12-05': { am: true, pm: true, skinFeel: 'good' },
        };
        const evenings = {
            '2026-12-01': true,
            '2026-12-03': true,
            '2026-12-05': true,
            '2026-12-07': false,
            '2026-12-02': false,
            '2026-12-04': false,
        };
        const result = buildSkinPatterns(checkIns, evenings);
        expect(result.irritatedDays).toBe(4);
        expect(result.afterRetinoid).toBe(3);
        expect(result.message).toContain('3 of your 4 irritated or tight days came the morning after a scheduled retinol night.');
        expect(result.message).toContain('not a diagnosis');
        expect(result.message).toContain('irritation guidance');
    });

    it('stays silent when retinol nights are common on ordinary days too', () => {
        const checkIns: Record<string, CheckInRecord> = {};
        const evenings: Record<string, boolean> = {};
        for (let d = 2; d <= 12; d += 1) {
            const date = `2026-12-${String(d).padStart(2, '0')}`;
            checkIns[date] = { am: true, pm: true, skinFeel: d <= 7 ? 'irritated' : 'good' };
            evenings[retinoidNight(d - 1)] = true;
        }
        const result = buildSkinPatterns(checkIns, evenings);
        expect(result.irritatedDays).toBe(6);
        expect(result.message).toBeNull();
    });

    it('ignores days whose previous evening is unknown', () => {
        const checkIns: Record<string, CheckInRecord> = {
            '2026-12-02': { am: true, pm: true, skinFeel: 'irritated' },
        };
        expect(buildSkinPatterns(checkIns, {}).irritatedDays).toBe(0);
    });
});

describe('eveningRetinoidMapFromPlan', () => {
    it('maps each date to whether its evening had a retinoid', () => {
        const map = eveningRetinoidMapFromPlan(
            { grid: { AM: {} as never, PM: {} as never } },
            (day) => day === 'tue',
            ['2026-12-15', '2026-12-16'] // 2026-12-15 is a Tuesday
        );
        expect(map).toEqual({ '2026-12-15': true, '2026-12-16': false });
    });

    it('returns an empty map when there is no plan', () => {
        expect(eveningRetinoidMapFromPlan(null, () => true, ['2026-12-15'])).toEqual({});
    });
});

describe('buildSkinPatternsFromPlan', () => {
    it('matches check-ins against retinoids scheduled on the previous evening in the weekly plan', () => {
        const retinol: Product = {
            id: 'p-ret',
            name: 'Night Retinol',
            type: 'serum',
            ingredients: ['retinol'],
            productForm: 'leave-on',
            openedOn: '2026-12-01',
            monthsValid: 6,
            bottle: 'dropper',
            color: '#000',
            isCombinationProduct: false,
        };
        const plan: Pick<WeekPlan, 'grid' | 'everyRoutine'> = {
            everyRoutine: { AM: [], PM: [] },
            grid: {
                AM: { mon: [], tue: [], wed: [], thu: [], fri: [], sat: [], sun: [] },
                // Retinol scheduled Monday & Thursday evenings -> Tuesday & Friday mornings follow retinol.
                PM: {
                    mon: ['p-ret'],
                    tue: [],
                    wed: [],
                    thu: ['p-ret'],
                    fri: [],
                    sat: [],
                    sun: [],
                },
            },
        };
        const checkIns: Record<string, CheckInRecord> = {
            '2026-12-08': { am: true, pm: true, skinFeel: 'irritated' }, // Tue after Mon retinol
            '2026-12-11': { am: true, pm: true, skinFeel: 'irritated' }, // Fri after Thu retinol
            '2026-12-15': { am: true, pm: true, skinFeel: 'irritated' }, // Tue after Mon retinol
            '2026-12-16': { am: true, pm: true, skinFeel: 'irritated' }, // Wed after Tue off
            '2026-12-09': { am: true, pm: true, skinFeel: 'good' }, // Wed after Tue off
            '2026-12-13': { am: true, pm: true, skinFeel: 'great' }, // Sun after Sat off
        };

        const result = buildSkinPatternsFromPlan(checkIns, plan, [retinol], new Set(['retinol']));
        expect(result.irritatedDays).toBe(4);
        expect(result.afterRetinoid).toBe(3);
        expect(result.message).toContain('3 of your 4 irritated days came the morning after a scheduled retinol night.');
    });
});


describe('buildSkinPatternsFromPlan', () => {
    it('matches check-ins against retinoids scheduled on the previous evening in the weekly plan', () => {
        const retinol: Product = {
            id: 'p-ret',
            name: 'Night Retinol',
            type: 'serum',
            ingredients: ['retinol'],
            productForm: 'leave-on',
            openedOn: '2026-12-01',
            monthsValid: 6,
            bottle: 'dropper',
            color: '#000',
            isCombinationProduct: false,
        };
        const plan: Pick<WeekPlan, 'grid' | 'everyRoutine'> = {
            everyRoutine: { AM: [], PM: [] },
            grid: {
                AM: { mon: [], tue: [], wed: [], thu: [], fri: [], sat: [], sun: [] },
                // Retinol scheduled Monday & Thursday evenings -> Tuesday & Friday mornings follow retinol.
                PM: {
                    mon: ['p-ret'],
                    tue: [],
                    wed: [],
                    thu: ['p-ret'],
                    fri: [],
                    sat: [],
                    sun: [],
                },
            },
        };
        const checkIns: Record<string, CheckInRecord> = {
            '2026-12-08': { am: true, pm: true, skinFeel: 'irritated' }, // Tue after Mon retinol
            '2026-12-11': { am: true, pm: true, skinFeel: 'irritated' }, // Fri after Thu retinol
            '2026-12-15': { am: true, pm: true, skinFeel: 'irritated' }, // Tue after Mon retinol
            '2026-12-16': { am: true, pm: true, skinFeel: 'irritated' }, // Wed after Tue off
            '2026-12-09': { am: true, pm: true, skinFeel: 'good' }, // Wed after Tue off
            '2026-12-13': { am: true, pm: true, skinFeel: 'great' }, // Sun after Sat off
        };

        const result = buildSkinPatternsFromPlan(checkIns, plan, [retinol], new Set(['retinol']));
        expect(result.irritatedDays).toBe(4);
        expect(result.afterRetinoid).toBe(3);
        expect(result.message).toContain('3 of your 4 irritated days came the morning after a scheduled retinol night.');
    });
});