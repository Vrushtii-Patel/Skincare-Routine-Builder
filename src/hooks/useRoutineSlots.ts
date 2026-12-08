import { useMemo } from 'react';
import { useStore } from '../store/useStore';
import { useWeeklyPlan } from './useWeeklyPlan';
import { useToday, getDayOfWeek } from './useToday';
import { buildDailyRoutineSlots, RoutineSteps } from '../lib/matchProducts';
import { Day } from '../types';

export function useRoutineSlots(selectedDay?: Day): {
  slots: RoutineSteps;
  currentDay: Day;
  todayDate: string;
} {
  const products = useStore((state) => state.products);
  const { plan } = useWeeklyPlan();

  const todayDate = useToday();

  // Current day of week ('mon' | 'tue' | ... ), kept in step with todayDate
  const defaultDay = useMemo((): Day => getDayOfWeek(todayDate), [todayDate]);

  const currentDay = selectedDay || defaultDay;

  const slots = useMemo(() => {
    return buildDailyRoutineSlots(products, plan, currentDay);
  }, [products, plan, currentDay]);

  return { slots, currentDay, todayDate };
}