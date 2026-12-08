import { describe, it, expect, beforeEach } from 'vitest';
import { format, subDays } from 'date-fns';
import { useStore } from '../../store/useStore';
import { calculateStreakStats } from '../streak';
import { calculateProductExpiry } from '../expiry';

const today = () => format(new Date(), 'yyyy-MM-dd');

describe('guest / demo mode', () => {
    beforeEach(() => useStore.getState().resetLocalState());

    it('enterGuestMode loads an onboarded sample profile, shelf and check-ins', () => {
        useStore.getState().enterGuestMode();
        const s = useStore.getState();
        expect(s.isGuest).toBe(true);
        expect(s.profile.isOnboarded).toBe(true);
        expect(s.products.length).toBeGreaterThan(0);
    });

    it('sample data is relative to today: a live 3-day streak and one product expiring soon', () => {
        useStore.getState().enterGuestMode();
        const { checkIns, products } = useStore.getState();
        expect(calculateStreakStats(checkIns, today()).currentStreak).toBe(3);
        expect(products.some((p) => calculateProductExpiry(p, today()).status === 'expiring-soon')).toBe(true);
        expect(products.every((p) => calculateProductExpiry(p, today()).status !== 'expired')).toBe(true);
        expect(checkIns[format(subDays(new Date(), 1), 'yyyy-MM-dd')]).toBeDefined();
    });

    it('resetLocalState wipes data and leaves guest mode', () => {
        useStore.getState().enterGuestMode();
        useStore.getState().resetLocalState();
        const s = useStore.getState();
        expect(s.isGuest).toBe(false);
        expect(s.products).toEqual([]);
        expect(s.checkIns).toEqual({});
        expect(s.profile.isOnboarded).toBe(false);
    });
});