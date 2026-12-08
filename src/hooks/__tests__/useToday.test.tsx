import { describe, it, expect, vi, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useToday, getDayOfWeek } from '../useToday';

afterEach(() => vi.useRealTimers());

describe('getDayOfWeek', () => {
    it('maps a local date string to a weekday', () => {
        expect(getDayOfWeek('2026-12-08')).toBe('tue');
        expect(getDayOfWeek('2026-12-13')).toBe('sun');
    });
});

describe('useToday', () => {
    it('rolls over to the next day at midnight without a reload', () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date(2026, 11, 8, 23, 59, 30)); // local time
        const { result } = renderHook(() => useToday());
        expect(result.current).toBe('2026-12-08');
        act(() => {
            vi.advanceTimersByTime(60_000);
        });
        expect(result.current).toBe('2026-12-09');
    });
});