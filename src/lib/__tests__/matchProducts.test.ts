import { describe, expect, it } from 'vitest';
import { buildDailyRoutineSlots } from '../matchProducts';
import { buildWeeklyPlan } from '../buildWeeklyPlan';
import { loadReferenceData } from '../loadData';
import { Product, Profile } from '../../types';

describe('buildDailyRoutineSlots', () => {
  it('does not use products rejected by the weekly plan for daily routine slots', () => {
    const products: Product[] = [
      {
        id: 'excluded-cleanser',
        name: 'Excluded Cleanser',
        type: 'cleanser',
        ingredients: ['niacinamide'],
        productForm: 'rinse-off',
        openedOn: '2026-10-01',
        monthsValid: 12,
        bottle: 'pump',
        color: '#919D85',
        isCombinationProduct: false,
      },
      {
        id: 'eligible-cleanser',
        name: 'Eligible Cleanser',
        type: 'cleanser',
        ingredients: ['glycerin'],
        productForm: 'rinse-off',
        openedOn: '2026-10-01',
        monthsValid: 12,
        bottle: 'pump',
        color: '#919D85',
        isCombinationProduct: false,
      },
      {
        id: 'excluded-moisturizer',
        name: 'Excluded Moisturizer',
        type: 'moisturizer',
        ingredients: ['niacinamide'],
        productForm: 'leave-on',
        openedOn: '2026-10-01',
        monthsValid: 12,
        bottle: 'jar',
        color: '#C496A1',
        isCombinationProduct: false,
      },
      {
        id: 'excluded-sunscreen',
        name: 'Excluded Sunscreen',
        type: 'sunscreen',
        ingredients: ['niacinamide', 'sunscreen-filters'],
        productForm: 'leave-on',
        openedOn: '2026-10-01',
        monthsValid: 12,
        bottle: 'tube',
        color: '#EBE1C6',
        isCombinationProduct: false,
      },
    ];
    const profile: Profile = {
      concerns: [],
      sensitive: false,
      excludedIngredients: ['niacinamide'],
      isOnboarded: true,
    };

    const plan = buildWeeklyPlan(products, profile, loadReferenceData());
    const slots = buildDailyRoutineSlots(products, plan, 'mon');

    expect(slots.AM.find((slot) => slot.slot === 'cleanser')?.product?.id).toBe('eligible-cleanser');
    expect(slots.PM.find((slot) => slot.slot === 'cleanser')?.product?.id).toBe('eligible-cleanser');
    expect(slots.AM.find((slot) => slot.slot === 'moisturizer')?.isGap).toBe(true);
    expect(slots.PM.find((slot) => slot.slot === 'moisturizer')?.isGap).toBe(true);
    expect(slots.AM.find((slot) => slot.slot === 'sunscreen')?.isGap).toBe(true);
  });
});
