/**
 * Routine Steps and Product Matching Engine
 * Pure TypeScript functions matching products to ordered daily routine slots.
 */

import { Product, RoutineSlotItem, WeekPlan, Day } from '../types';

export interface RoutineSteps {
  AM: RoutineSlotItem[];
  PM: RoutineSlotItem[];
}

/**
 * Builds ordered routine slots for morning and evening, mapping user products and identifying gaps.
 */
export function buildDailyRoutineSlots(
  products: Product[],
  weekPlan: WeekPlan,
  currentDay: Day
): RoutineSteps {
  const unavailableProductIds = new Set(weekPlan.decisions.map((decision) => decision.productId));
  const activeProducts = products.filter(
    (p) => !p.isArchived && !unavailableProductIds.has(p.id)
  );

  // Active product IDs scheduled for this day
  const amActiveIds = new Set([
    ...(weekPlan.grid.AM[currentDay] || []),
    ...(weekPlan.everyRoutine.AM || []),
  ]);

  const pmActiveIds = new Set([
    ...(weekPlan.grid.PM[currentDay] || []),
    ...(weekPlan.everyRoutine.PM || []),
  ]);

  const buildSlotsForRoutine = (
    timeOfDay: 'AM' | 'PM',
    scheduledIds: Set<string>
  ): RoutineSlotItem[] => {
    const slots: RoutineSlotItem[] = [];

    // Essentials come from the plan's routine lists, so a product set to PM only never
    // shows in the morning and a second cleanser/moisturiser can fill the other routine.
    const pickEssential = (type: Product['type']): Product | undefined => {
      const candidates = activeProducts.filter((p) => p.type === type && scheduledIds.has(p.id));
      return candidates.find((p) => p.directions?.time === timeOfDay) ?? candidates[0];
    };
    // Owned but not usable today (e.g. an exfoliating cleanser scheduled on set nights)
    const unavailableNote = (type: Product['type']): string | undefined => {
      const owned = activeProducts.find((p) => p.type === type);
      return owned
        ? `${owned.name} is scheduled on specific nights only. Use a gentle ${type} on the other days.`
        : undefined;
    };

    // 1. Cleanser (Essential)
    const cleanser = pickEssential('cleanser');
    slots.push({
      slot: 'cleanser',
      product: cleanser,
      isOptional: false,
      isGap: !cleanser,
      guidance: !cleanser && unavailableNote('cleanser')
        ? unavailableNote('cleanser')
        : timeOfDay === 'AM'
          ? 'Gently remove overnight oils and prepare skin.'
          : 'Remove makeup, sunscreen, and daily buildup with a gentle cleanser.',
    });

    // 2. Toner (Optional)
    const toners = activeProducts.filter(
      (p) => p.type === 'toner' && scheduledIds.has(p.id)
    );
    if (toners.length > 0) {
      for (const t of toners) {
        slots.push({
          slot: 'toner',
          product: t,
          isOptional: true,
          isGap: false,
          guidance: 'Pat gently onto damp skin to balance and hydrate.',
        });
      }
    }

    // 3. Serums & Treatments (Actives & Hydrators)
    const treatments = activeProducts.filter(
      (p) => (p.type === 'serum' || p.type === 'treatment' || p.type === 'exfoliant') && scheduledIds.has(p.id)
    );

    if (treatments.length > 0) {
      for (const t of treatments) {
        slots.push({
          slot: t.type === 'exfoliant' ? 'treatment' : 'serum',
          product: t,
          isOptional: true,
          isGap: false,
          guidance: t.productForm === 'rinse-off'
            ? 'Apply, leave on for recommended minutes, then rinse thoroughly.'
            : 'Apply 3-4 drops to face and neck. Allow 30 seconds to absorb.',
        });
      }
    }

    // 4. Moisturizer (Essential)
    const moisturizer = pickEssential('moisturizer');
    slots.push({
      slot: 'moisturizer',
      product: moisturizer,
      isOptional: false,
      isGap: !moisturizer,
      guidance: !moisturizer && unavailableNote('moisturizer')
        ? unavailableNote('moisturizer')
        : timeOfDay === 'AM'
          ? 'Lightweight hydration to support your moisture barrier throughout the day.'
          : 'Nourishing cream to seal in actives and repair skin overnight.',
    });

    // 5. Sunscreen (Essential in AM, omitted in PM)
    if (timeOfDay === 'AM') {
      // A dedicated sunscreen wins; an SPF moisturiser/serum only fills the slot when there isn't one.
      const inRoutine = activeProducts.filter((p) => scheduledIds.has(p.id));
      const sunscreen =
        inRoutine.find((p) => p.type === 'sunscreen') ??
        inRoutine.find((p) => p.ingredients.includes('sunscreen-filters'));
      slots.push({
        slot: 'sunscreen',
        product: sunscreen,
        isOptional: false,
        isGap: !sunscreen,
        guidance: 'Use broad-spectrum SPF 30+ and water-resistant sunscreen, and reapply about every 2 hours when outdoors. Follow the label.',
      });
    }

    return slots;
  };

  return {
    AM: buildSlotsForRoutine('AM', amActiveIds),
    PM: buildSlotsForRoutine('PM', pmActiveIds),
  };
}