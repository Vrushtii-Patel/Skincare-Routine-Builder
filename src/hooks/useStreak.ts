import { useMemo } from 'react';
import { useStore } from '../store/useStore';
import { calculateStreakStats, StreakStats } from '../lib/streak';
import { useToday } from './useToday';

export function useStreak(todayDate?: string): StreakStats {
  const checkIns = useStore((state) => state.checkIns);
  const currentToday = useToday();
  const today = todayDate || currentToday;

  return useMemo(() => {
    return calculateStreakStats(checkIns, today);
  }, [checkIns, today]);
}