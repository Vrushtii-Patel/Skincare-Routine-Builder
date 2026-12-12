import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { loadReferenceData } from '../loadData';
import { buildWeeklyPlan } from '../buildWeeklyPlan';
import { buildDailyRoutineSlots } from '../matchProducts';
import { matchProductConflicts } from '../matchRules';
import { safeHttpUrl } from '../safeUrl';
import { validateProduct, validateProfile } from '../validateImport';
import { calculateProductExpiry } from '../expiry';
import { useStore, SAMPLE_PRODUCTS, mergePersistedState } from '../../store/useStore';
import type { Product, Profile } from '../../types';

const data = loadReferenceData();
const profile: Profile = { concerns: [], sensitive: false, excludedIngredients: [], isOnboarded: true };
const TODAY = '2026-12-12';

const product = (o: Partial<Product> & Pick<Product, 'id' | 'type'>): Product => ({
    name: o.id,
    ingredients: [],
    productForm: 'leave-on',
    openedOn: '2026-11-01',
    monthsValid: 12,
    bottle: 'jar',
    color: '#000',
    isCombinationProduct: false,
    ...o,
});

describe('routine slots follow the plan (issue 4)', () => {
    const gel = product({ id: 'gel', type: 'cleanser', name: 'Gel cleanser', directions: { source: 'label', time: 'AM' } });
    const oil = product({ id: 'oil', type: 'cleanser', name: 'Oil cleanser', directions: { source: 'label', time: 'PM' } });

    it('uses an AM cleanser in the morning and a PM cleanser at night', () => {
        const plan = buildWeeklyPlan([gel, oil], profile, data, { today: TODAY });
        expect(plan.everyRoutine.AM).toEqual(['gel']);
        expect(plan.everyRoutine.PM).toEqual(['oil']);
        const slots = buildDailyRoutineSlots([gel, oil], plan, 'mon');
        expect(slots.AM[0].product?.name).toBe('Gel cleanser');
        expect(slots.PM[0].product?.name).toBe('Oil cleanser');
    });

    it('prefers a real sunscreen over an SPF moisturiser, and the SPF moisturiser still serves PM', () => {
        const spfCream = product({ id: 'a-cream', type: 'moisturizer', name: 'SPF cream', ingredients: ['sunscreen-filters', 'glycerin'] });
        const spf = product({ id: 'z-spf', type: 'sunscreen', name: 'Real SPF', ingredients: ['sunscreen-filters'] });
        const plan = buildWeeklyPlan([spfCream, spf], profile, data);
        const slots = buildDailyRoutineSlots([spfCream, spf], plan, 'mon');
        expect(slots.AM.find((s) => s.slot === 'sunscreen')?.product?.name).toBe('Real SPF');
        expect(slots.PM.find((s) => s.slot === 'moisturizer')?.product?.name).toBe('SPF cream');
    });

    it('falls back to an SPF moisturiser when there is no sunscreen', () => {
        const spfCream = product({ id: 'cream', type: 'moisturizer', name: 'SPF cream', ingredients: ['sunscreen-filters'] });
        const plan = buildWeeklyPlan([spfCream], profile, data);
        const slots = buildDailyRoutineSlots([spfCream], plan, 'mon');
        expect(slots.AM.find((s) => s.slot === 'sunscreen')?.product?.name).toBe('SPF cream');
    });

    it('explains a gap when the only cleanser is an exfoliating one scheduled on set nights', () => {
        const salicylic = product({ id: 'sa', type: 'cleanser', name: 'BHA wash', ingredients: ['salicylic-acid'], productForm: 'rinse-off' });
        const plan = buildWeeklyPlan([salicylic], profile, data);
        const scheduledDays = (['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const).filter((d) => plan.grid.PM[d].includes('sa'));
        const offDay = (['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const).find((d) => !scheduledDays.includes(d))!;
        const off = buildDailyRoutineSlots([salicylic], plan, offDay).PM[0];
        expect(off.isGap).toBe(true);
        expect(off.guidance).toMatch(/BHA wash is scheduled on specific nights/);
        const on = buildDailyRoutineSlots([salicylic], plan, scheduledDays[0]).PM[0];
        expect(on.product?.name).toBe('BHA wash');
    });
});

describe('expired products (issue 5)', () => {
    const oldRetinol = product({ id: 'ret', type: 'serum', name: 'Old retinol', ingredients: ['retinol'], openedOn: '2024-01-01', monthsValid: 6 });
    const oldCream = product({ id: 'cream', type: 'moisturizer', name: 'Old cream', ingredients: ['glycerin'], openedOn: '2024-01-01', monthsValid: 6 });

    it('holds an expired active out of the schedule and asks for a decision', () => {
        const plan = buildWeeklyPlan([oldRetinol], profile, data, { today: TODAY });
        expect(plan.status).toBe('needs-decision');
        expect(plan.decisions[0]).toMatchObject({ code: 'PRODUCT_EXPIRED', productId: 'ret' });
        expect(Object.values(plan.grid.PM).flat()).not.toContain('ret');
    });

    it('keeps an expired non-active in the routine but warns', () => {
        const plan = buildWeeklyPlan([oldCream], profile, data, { today: TODAY });
        expect(plan.everyRoutine.AM).toContain('cream');
        expect(plan.warnings.some((w) => w.code === 'PRODUCT_EXPIRED' && w.productIds[0] === 'cream')).toBe(true);
        expect(plan.status).toBe('ok-with-warnings');
    });

    it('does not check expiry without a date, so the scheduler stays clock-free and deterministic', () => {
        const plan = buildWeeklyPlan([oldRetinol], profile, data);
        expect(plan.decisions).toHaveLength(0);
        expect(buildWeeklyPlan([oldRetinol], profile, data)).toEqual(plan);
    });

    it('treats a zero or non-numeric PAO as the 12 month default', () => {
        const p = product({ id: 'x', type: 'toner', openedOn: '2026-12-01', monthsValid: 0 });
        expect(calculateProductExpiry(p, TODAY).calculatedExpiryDate).toBe('2027-12-01');
        expect(calculateProductExpiry({ ...p, monthsValid: NaN }, TODAY).calculatedExpiryDate).toBe('2027-12-01');
    });
});

describe('duplicate-ingredient notices (issue 6)', () => {
    it('stays quiet about hydrators, soothers and SPF filters shared between products', () => {
        const conflicts = matchProductConflicts(SAMPLE_PRODUCTS, data);
        const dups = conflicts.filter((c) => c.kind === 'duplicate-ingredient').map((c) => c.aIngredientId);
        expect(dups).not.toContain('glycerin');
        expect(dups).not.toContain('hyaluronic-acid');
        expect(dups).not.toContain('ceramides');
    });

    it('still flags a repeated active', () => {
        const a = product({ id: 'a', type: 'serum', ingredients: ['niacinamide'] });
        const b = product({ id: 'b', type: 'serum', ingredients: ['niacinamide'] });
        const dups = matchProductConflicts([a, b], data).filter((c) => c.kind === 'duplicate-ingredient');
        expect(dups).toHaveLength(1);
        expect(dups[0].aIngredientId).toBe('niacinamide');
    });
});

describe('links and backups (issue 7)', () => {
    it('only allows http(s) URLs', () => {
        expect(safeHttpUrl('https://example.com/p?id=1')).toBe('https://example.com/p?id=1');
        expect(safeHttpUrl('javascript:alert(1)')).toBeUndefined();
        expect(safeHttpUrl('data:text/html,<script>1</script>')).toBeUndefined();
        expect(safeHttpUrl('not a url')).toBeUndefined();
        expect(safeHttpUrl(42)).toBeUndefined();
    });

    it('strips unsafe links and unknown concerns when validating', () => {
        const p = validateProduct({ id: 'a', name: 'A', type: 'toner', ingredients: [], productUrl: 'javascript:alert(1)' });
        expect(p?.productUrl).toBeUndefined();
        expect(validateProfile({ concerns: ['acne', 'nonsense', 7] })?.concerns).toEqual(['acne']);
    });

    describe('import merges instead of replacing', () => {
        beforeEach(() => useStore.getState().resetLocalState());

        it('keeps products already on the shelf and updates matches by id', () => {
            useStore.getState().addProduct({ ...product({ id: 'tmp', type: 'toner' }), name: 'Existing' });
            const existingId = useStore.getState().products[0].id;
            const res = useStore.getState().importData(
                JSON.stringify({
                    data: {
                        products: [
                            { id: existingId, name: 'Renamed', type: 'toner', ingredients: [] },
                            { id: 'new-one', name: 'Imported', type: 'serum', ingredients: [] },
                        ],
                    },
                })
            );
            expect(res.success).toBe(true);
            const names = useStore.getState().products.map((p) => p.name).sort();
            expect(names).toEqual(['Imported', 'Renamed']);

            useStore.getState().importData(JSON.stringify({ products: [{ id: 'only', name: 'Only', type: 'toner', ingredients: [] }] }));
            expect(useStore.getState().products).toHaveLength(3);
        });
    });
});

describe('persisted state is sanitised on load (issue 3)', () => {
    // Calls the merge function directly: it does not depend on the runtime's localStorage,
    // which newer Node versions define themselves and which breaks under jsdom.
    it('drops malformed products and check-ins instead of crashing the pages', () => {
        const persisted = {
            isGuest: false,
            profile: { skinType: 'dry', isOnboarded: true },
            products: [
                { id: 'bad', name: 'No ingredients', type: 'serum' },
                { id: 'ok', name: 'OK', type: 'toner', ingredients: [] },
            ],
            checkIns: { '2026-12-01': { am: true, pm: false }, junk: 1 },
        };
        const merged = mergePersistedState(persisted, useStore.getState());
        expect(merged.products.map((p) => p.id)).toEqual(['ok']);
        expect(Object.keys(merged.checkIns)).toEqual(['2026-12-01']);
        expect(merged.profile).toMatchObject({ skinType: 'dry', isOnboarded: true, concerns: [] });
        expect(() => buildWeeklyPlan(merged.products, merged.profile, data)).not.toThrow();
    });

    it('copes with missing or garbage persisted state', () => {
        const current = useStore.getState();
        expect(mergePersistedState(undefined, current).products).toEqual(current.products);
        expect(mergePersistedState('nonsense', current).checkIns).toEqual({});
    });
});

describe('reference data copies stay in sync (issue 7)', () => {
    it.each(['ingredients', 'conflicts', 'frequencies', 'sources'])('reference/%s.json matches src/data', (name) => {
        const ref = JSON.parse(readFileSync(`reference/${name}.json`, 'utf8'));
        const app = JSON.parse(readFileSync(`src/data/${name}.json`, 'utf8'));
        expect(app).toEqual(ref);
    });
});