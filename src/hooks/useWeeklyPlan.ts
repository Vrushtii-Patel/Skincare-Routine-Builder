import { useMemo } from 'react';
import { useStore } from '../store/useStore';
import { loadReferenceData } from '../lib/loadData';
import { buildWeeklyPlan } from '../lib/buildWeeklyPlan';
import { WeekPlan } from '../types';
import { useToday } from './useToday';

export function useWeeklyPlan(): { plan: WeekPlan; data: ReturnType<typeof loadReferenceData> } {
  const products = useStore((state) => state.products);
  const profile = useStore((state) => state.profile);

  const data = useMemo(() => loadReferenceData(), []);
  const today = useToday();

  const plan = useMemo(() => {
    return buildWeeklyPlan(products, profile, data, { today });
  }, [products, profile, data, today]);

  return { plan, data };
}