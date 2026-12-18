import { describe, expect, it } from 'vitest';
import { buildHistory, describeHistoryDay } from '../history';
import { CheckInRecord } from '../../types';

const TODAY = '2026-12-18';

describe('buildHistory', () => {
    it('returns a window of the requested length, oldest first, ending today', () => {
        const { days } = buildHistory({}, TODAY, 30);
        expect(days).toHaveLength(30);
        expect(days[0].date).toBe('2026-11-19');
        expect(days[29].date).toBe(TODAY);
    });

    it('counts logged, full and irritated days', () => {
        const checkIns: Record<string, CheckInRecord> = {
            '2026-12-18': { am: true, pm: true, skinFeel: 'great' },
            '2026-12-17': { am: true, pm: false },
            '2026-12-16': { am: false, pm: false, skinFeel: 'irritated', notes: 'stinging' },
            '2026-12-15': { am: false, pm: false },
        };
        const summary = buildHistory(checkIns, TODAY, 7);
        expect(summary.loggedDays).toBe(3);
        expect(summary.fullDays).toBe(1);
        expect(summary.irritatedDays).toBe(1);
        expect(summary.feelCounts.great).toBe(1);
        expect(summary.days.find((d) => d.date === '2026-12-16')?.hasNotes).toBe(true);
    });

    it('ignores check-ins that fall outside the window', () => {
        const summary = buildHistory({ '2025-01-01': { am: true, pm: true } }, TODAY, 7);
        expect(summary.loggedDays).toBe(0);
    });

    it('returns an empty summary for an invalid date or span', () => {
        expect(buildHistory({}, 'not-a-date').days).toEqual([]);
        expect(buildHistory({}, TODAY, 0).days).toEqual([]);
    });
});

describe('describeHistoryDay', () => {
    it('writes a full sentence', () => {
        const text = describeHistoryDay({
            date: TODAY,
            am: true,
            pm: false,
            skinFeel: 'tight',
            hasNotes: true,
        });
        expect(text).toBe(
            'Friday, December 18: morning routine done, skin felt dry / tight, with a note'
        );
    });

    it('says so when nothing was logged', () => {
        expect(describeHistoryDay({ date: TODAY, am: false, pm: false, hasNotes: false })).toBe(
            'Friday, December 18: no routine logged'
        );
    });
});