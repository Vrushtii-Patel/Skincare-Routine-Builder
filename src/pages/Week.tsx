import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarPlus,
  Calendar as CalendarIcon,
  AlertCircle,
  CheckCircle,
  Info,
  Sun,
  Moon,
  Sparkles,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useWeeklyPlan } from '../hooks/useWeeklyPlan';
import { useToday, getDayOfWeek } from '../hooks/useToday';
import { useStore } from '../store/useStore';
import { DAYS_OF_WEEK } from '../lib/buildWeeklyPlan';
import { loadReferenceData } from '../lib/loadData';
import { Day } from '../types';
import { ProductVisual } from '../components/skincare/ProductVisual';
import { Modal } from '../components/ui/Modal';
import { buildRoutineIcs, DEFAULT_AM_TIME, DEFAULT_PM_TIME } from '../lib/exportIcs';
import {
  DefaultsDisclosureNotice,
  PregnancyProfilePlanAdvisory,
  RoutineRetinoidAdvisory,
} from '../components/safety/SafetyNotices';

const DAY_LABELS: Record<Day, { short: string; full: string }> = {
  mon: { short: 'Mon', full: 'Monday' },
  tue: { short: 'Tue', full: 'Tuesday' },
  wed: { short: 'Wed', full: 'Wednesday' },
  thu: { short: 'Thu', full: 'Thursday' },
  fri: { short: 'Fri', full: 'Friday' },
  sat: { short: 'Sat', full: 'Saturday' },
  sun: { short: 'Sun', full: 'Sunday' },
};

export const Week: React.FC = () => {
  const { plan } = useWeeklyPlan();
  const products = useStore((state) => state.products);
  const profile = useStore((state) => state.profile);

  const todayDate = useToday();
  // Open on today's weekday (the user can still pick any other day)
  const [selectedDay, setSelectedDay] = useState<Day>(() => getDayOfWeek(todayDate));
  const [expandedDay, setExpandedDay] = useState<Day | null>(null);
  const [inspectProductId, setInspectProductId] = useState<string | null>(null);
  const [amTime, setAmTime] = useState(DEFAULT_AM_TIME);
  const [pmTime, setPmTime] = useState(DEFAULT_PM_TIME);
  const [exportMessage, setExportMessage] = useState('');

  const ingredientMap = useMemo(() => {
    const refData = loadReferenceData();
    return new Map(refData.ingredients.map((ingredient) => [ingredient.id, ingredient]));
  }, []);

  const productMap = new Map(products.map((p) => [p.id, p]));

  const inspectedProduct = inspectProductId ? productMap.get(inspectProductId) : null;
  const handleExportCalendar = () => {
    const ics = buildRoutineIcs(plan, products, { today: todayDate, amTime, pmTime });
    if (!ics) {
      setExportMessage('Add products to your shelf first. There are no routine steps or expiry dates to export yet.');
      return;
    }
    try {
      const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'skincare-routine.ics';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setExportMessage('Downloaded skincare-routine.ics. Open it to add your weekly routine and expiry reminders to your calendar.');
    } catch {
      setExportMessage('Could not create the calendar file in this browser.');
    }
  };

  const hasBasicSteps =
    plan.everyRoutine.AM.length > 0 || plan.everyRoutine.PM.length > 0;
  const hasRetinoid = (productId: string) =>
    productMap
      .get(productId)
      ?.ingredients.some((ingredientId) =>
        ingredientMap.get(ingredientId)?.tags.includes('retinoid')
      ) ?? false;

  const toggleDayRoutine = (day: Day) => {
    setExpandedDay((current) => (current === day ? null : day));
  };

  const renderBasicSteps = (productIds: string[], period: 'AM' | 'PM') => {
    const basicProducts = productIds
      .map((id) => productMap.get(id))
      .filter((product) => product !== undefined);
    const colors =
      period === 'AM'
        ? 'bg-rose-50/80 border-rose-200/80 hover:bg-rose-100/80'
        : 'bg-lavender-50/90 border-lavender-200 hover:bg-lavender-100';

    return basicProducts.length > 0 ? (
      <div className="space-y-1" aria-label={`${period} basic routine steps`}>
        {basicProducts.map((product) => (
          <button
            key={product.id}
            type="button"
            onClick={() => setInspectProductId(product.id)}
            className={`w-full text-left p-2 rounded-xl border transition-all text-[11px] text-cocoa-900 block ${colors}`}
          >
            <span className="font-semibold block">{product.name}</span>
            <span className={`text-[10px] capitalize ${period === 'AM' ? 'text-rose-700' : 'text-lavender-700'}`}>
              {product.type}
            </span>
          </button>
        ))}
      </div>
    ) : (
      <p className="text-[11px] text-cocoa-600 italic">No basic products in your shelf.</p>
    );
  };

  return (
    <div className="space-y-8 animate-fade-in max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-cream-200">
        <div>
          <span className="text-xs uppercase tracking-widest text-rose-700 font-semibold flex items-center gap-1.5">
            <CalendarIcon className="w-3.5 h-3.5" />
            <span>Deterministic 7-Day Schedule</span>
          </span>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-cocoa-900 mt-1">
            Weekly Routine Calendar
          </h1>
        </div>

        {/* Status Pill */}
        <div className="flex items-center gap-2 self-start sm:self-center">
          <span
            className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-semibold ${plan.status === 'ok'
              ? 'bg-sage-100 text-sage-900 border border-sage-300'
              : plan.status === 'ok-with-warnings'
                ? 'bg-cream-200 text-cocoa-900 border border-cream-400'
                : 'bg-rose-100 text-rose-900 border border-rose-300'
              }`}
          >
            {plan.status === 'ok' ? (
              <CheckCircle className="w-3.5 h-3.5 text-sage-700" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5 text-rose-700" />
            )}
            <span className="capitalize">{plan.status.replace(/-/g, ' ')}</span>
          </span>
        </div>
      </div>

      {/* Calendar export: runs in the browser, so the routine never leaves the device */}
      <section aria-labelledby="calendar-export-heading" className="card-editorial p-5 space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="calendar-export-heading" className="font-editorial text-base font-semibold text-cocoa-900">
              Add your routine to a calendar
            </h2>
            <p className="text-xs text-cocoa-600 max-w-md">
              Download weekly reminders for the mornings and evenings in this plan, plus a &ldquo;check or
              replace&rdquo; reminder on each product&apos;s expiry date.
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-xs font-medium text-cocoa-700 flex flex-col gap-1">
              Morning at
              <input
                type="time"
                value={amTime}
                onChange={(event) => setAmTime(event.target.value)}
                className="rounded-xl border border-cream-300 bg-white/80 px-3 py-1.5 text-xs text-cocoa-900"
              />
            </label>
            <label className="text-xs font-medium text-cocoa-700 flex flex-col gap-1">
              Evening at
              <input
                type="time"
                value={pmTime}
                onChange={(event) => setPmTime(event.target.value)}
                className="rounded-xl border border-cream-300 bg-white/80 px-3 py-1.5 text-xs text-cocoa-900"
              />
            </label>
            <button type="button" onClick={handleExportCalendar} className="btn-primary text-xs">
              <CalendarPlus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Download calendar file</span>
            </button>
          </div>
        </div>
        <p role="status" aria-live="polite" className="text-xs text-cocoa-700 min-h-[1rem]">
          {exportMessage}
        </p>
      </section>

      {/* Defaults Planning Disclosure Banner */}
      <DefaultsDisclosureNotice />

      {profile.pregnancyOrNursing && <PregnancyProfilePlanAdvisory />}

      {/* Warnings & Decisions Notice Banner */}
      {plan.warnings.length > 0 && (
        <div className="p-4 rounded-3xl bg-cream-50 border border-cream-300 space-y-2">
          <span className="text-xs font-bold text-cocoa-800 uppercase tracking-wider flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-cocoa-600" />
            <span>Scheduling Diagnostics ({plan.warnings.length}):</span>
          </span>
          <div className="space-y-1.5">
            {plan.warnings.map((w, idx) => {
              const affectedProducts = w.productIds
                .map((id) => productMap.get(id))
                .filter((product) => product !== undefined);
              return (
                <div key={`${w.code}-${idx}`} className="text-xs text-cocoa-700 leading-relaxed pl-5 relative">
                  <span className="absolute left-1.5 top-1.5 w-1.5 h-1.5 rounded-full bg-rose-400" />
                  <p>{w.message}</p>
                  {affectedProducts.length > 0 && (
                    <p className="mt-1 text-[11px] text-cocoa-600">
                      Involved products: {affectedProducts.map((product) => product.name).join(' and ')}.
                    </p>
                  )}
                  {w.tip && <p className="mt-1 text-[11px] text-cocoa-600">Tip: {w.tip}</p>}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Decisions Banner (if user must resolve something) */}
      {plan.decisions.length > 0 && (
        <div className="p-4 rounded-3xl bg-rose-50 border border-rose-300 space-y-2">
          <span className="text-xs font-bold text-rose-900 uppercase tracking-wider flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-rose-700" />
            <span>Action Required:</span>
          </span>
          {plan.decisions.map((d, idx) => (
            <div key={`${d.code}-${d.productId}-${idx}`} className="text-xs text-rose-800 pl-5 space-y-1">
              <p className="font-semibold">
                {productMap.get(d.productId)?.name ?? 'Product'}: {d.reason}
              </p>
              <div className="flex gap-2">
                {d.resolutionOptions.map((opt, oIdx) => (
                  <span key={oIdx} className="badge-cream text-[10px]">
                    {opt}
                  </span>
                ))}
              </div>
              {productMap.has(d.productId) && (
                <Link
                  to={`/shelf?edit=${encodeURIComponent(d.productId)}`}
                  className="inline-flex items-center gap-1 mt-1 underline font-semibold text-rose-900 hover:text-rose-700"
                >
                  {d.code === 'NEEDS_CLINICIAN_DIRECTIONS'
                    ? 'Edit product directions'
                    : 'Review product on shelf'}
                </Link>
              )}
            </div>
          ))}
        </div>
      )}

      {/* 7-Day Grid View (Desktop & Tablet) */}
      <div className="hidden md:block overflow-x-auto pb-4">
        <div className="min-w-[900px] border border-cream-200 rounded-3xl bg-card overflow-hidden shadow-soft">
          {/* Header row: Day Names */}
          <div className="grid grid-cols-7 border-b border-cream-200 bg-cream-50/70 text-center">
            {DAYS_OF_WEEK.map((d) => (
              <div
                key={d}
                className="p-3.5 flex flex-col items-center gap-1 font-editorial text-sm font-semibold text-cocoa-900 border-r border-cream-100 last:border-r-0"
              >
                <span>{DAY_LABELS[d].full}</span>
                {hasBasicSteps && (
                  <button
                    type="button"
                    onClick={() => toggleDayRoutine(d)}
                    aria-expanded={expandedDay === d}
                    aria-label={`${expandedDay === d ? 'Hide' : 'Show'} steps for ${DAY_LABELS[d].full}`}
                    className="inline-flex items-center gap-1 text-[10px] font-medium text-cocoa-600 hover:text-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-400 rounded"
                  >
                    {expandedDay === d ? (
                      <>
                        <ChevronUp className="w-3 h-3" />
                        <span>Hide steps</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-3 h-3" />
                        <span>Show steps</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* AM Row */}
          <div className="grid grid-cols-7 border-b border-cream-200/80">
            {DAYS_OF_WEEK.map((d) => {
              const actives = plan.grid.AM[d] || [];
              const every = plan.everyRoutine.AM || [];
              const isExpanded = expandedDay === d;
              return (
                <div key={d} className="p-3 border-r border-cream-100 last:border-r-0 min-h-[140px] flex flex-col justify-between bg-white/40">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1 text-[11px] font-semibold text-rose-700 mb-1">
                      <Sun className="w-3 h-3 text-rose-500" />
                      <span>Morning (AM)</span>
                    </div>

                    {actives.length === 0 ? (
                      <span className="text-[11px] text-cocoa-600 italic block py-2">
                        Gentle basic routine
                      </span>
                    ) : (
                      actives.map((pId) => {
                        const prod = productMap.get(pId);
                        if (!prod) return null;
                        return (
                          <div key={pId} className="space-y-1">
                            <button
                              type="button"
                              onClick={() => setInspectProductId(pId)}
                              className="w-full text-left p-2 rounded-xl bg-rose-50/80 border border-rose-200/80 hover:bg-rose-100/80 transition-all text-[11px] text-cocoa-900 block"
                            >
                              <span className="font-semibold block truncate">{prod.name}</span>
                              <span className="text-[10px] text-rose-700 capitalize">{prod.type}</span>
                            </button>
                            {profile.pregnancyOrNursing && hasRetinoid(pId) && (
                              <RoutineRetinoidAdvisory productName={prod.name} />
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                  {isExpanded ? (
                    <div className="pt-2 space-y-1">
                      <span className="text-[10px] font-semibold text-cocoa-600 block">Basic steps</span>
                      {renderBasicSteps(every, 'AM')}
                    </div>
                  ) : (
                    <span className="text-[10px] text-cocoa-600 block pt-1">
                      +{every.length} basic step(s)
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* PM Row */}
          <div className="grid grid-cols-7">
            {DAYS_OF_WEEK.map((d) => {
              const actives = plan.grid.PM[d] || [];
              const every = plan.everyRoutine.PM || [];
              const isRestNight = actives.length === 0;
              const isExpanded = expandedDay === d;

              return (
                <div
                  key={d}
                  className={`p-3 border-r border-cream-100 last:border-r-0 min-h-[150px] flex flex-col justify-between transition-colors ${isRestNight ? 'bg-sage-50/40' : 'bg-white/40'
                    }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-lavender-700 mb-1">
                      <div className="flex items-center gap-1">
                        <Moon className="w-3 h-3 text-lavender-700" />
                        <span>Evening (PM)</span>
                      </div>
                      {isRestNight && (
                        <span className="badge-sage text-[9px] py-0">Rest Night</span>
                      )}
                    </div>

                    {isRestNight ? (
                      <div className="py-4 text-center">
                        <span className="text-xs font-editorial text-sage-800 block">
                          Skin Recovery
                        </span>
                        <span className="text-[10px] text-sage-700">
                          Barrier hydration only
                        </span>
                      </div>
                    ) : (
                      actives.map((pId) => {
                        const prod = productMap.get(pId);
                        if (!prod) return null;
                        return (
                          <div key={pId} className="space-y-1">
                            <button
                              type="button"
                              onClick={() => setInspectProductId(pId)}
                              className="w-full text-left p-2 rounded-xl bg-lavender-50/90 border border-lavender-200 hover:bg-lavender-100 transition-all text-[11px] text-cocoa-900 block"
                            >
                              <span className="font-semibold block truncate">{prod.name}</span>
                              <span className="text-[10px] text-lavender-700 capitalize">{prod.type}</span>
                            </button>
                            {profile.pregnancyOrNursing && hasRetinoid(pId) && (
                              <RoutineRetinoidAdvisory productName={prod.name} />
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                  {isExpanded ? (
                    <div className="pt-2 space-y-1">
                      <span className="text-[10px] font-semibold text-cocoa-600 block">Basic steps</span>
                      {renderBasicSteps(every, 'PM')}
                    </div>
                  ) : (
                    <span className="text-[10px] text-cocoa-600 block pt-1">
                      +{every.length} basic step(s)
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Mobile Day Selector & Single Day Inspector */}
      <div className="md:hidden space-y-4">
        {/* Day Pills */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 no-scrollbar">
          {DAYS_OF_WEEK.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setSelectedDay(d)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${selectedDay === d
                ? 'bg-rose-600 text-white shadow-2xs'
                : 'bg-cream-100 text-cocoa-600'
                }`}
            >
              {DAY_LABELS[d].short}
            </button>
          ))}
        </div>

        {/* Selected Day View Card */}
        <div className="card-editorial p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-cream-200">
            <h2 className="font-editorial text-xl font-semibold text-cocoa-900">
              {DAY_LABELS[selectedDay].full}
            </h2>
            {plan.grid.PM[selectedDay].length === 0 && (
              <span className="badge-sage">Rest Night</span>
            )}
            {hasBasicSteps && (
              <button
                type="button"
                onClick={() => toggleDayRoutine(selectedDay)}
                aria-expanded={expandedDay === selectedDay}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-cocoa-600 hover:text-rose-700"
              >
                {expandedDay === selectedDay ? (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" />
                    <span>Hide full routine</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" />
                    <span>Show full routine</span>
                  </>
                )}
              </button>
            )}
          </div>

          {/* Mobile AM */}
          <div className="p-3.5 rounded-2xl bg-cream-50/70 border border-cream-200 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-700">
              <Sun className="w-3.5 h-3.5" />
              <span>Morning Actives:</span>
            </div>
            {plan.grid.AM[selectedDay].length === 0 ? (
              <p className="text-xs text-cocoa-600 italic">No scheduled active. Standard cleansing & SPF.</p>
            ) : (
              plan.grid.AM[selectedDay].map((pId) => {
                const prod = productMap.get(pId);
                return (
                  <div key={pId} className="space-y-1.5">
                    <div className="p-2.5 rounded-xl bg-white border border-rose-200 text-xs">
                      <span className="font-semibold block text-cocoa-900">{prod?.name}</span>
                      <span className="text-[10px] text-cocoa-600 capitalize">{prod?.type}</span>
                    </div>
                    {profile.pregnancyOrNursing && hasRetinoid(pId) && prod && (
                      <RoutineRetinoidAdvisory productName={prod.name} />
                    )}
                  </div>
                );
              })
            )}
            {expandedDay === selectedDay && (
              <div className="pt-2 border-t border-cream-200 space-y-1.5">
                <span className="text-[11px] font-semibold text-cocoa-600">Basic steps</span>
                {renderBasicSteps(plan.everyRoutine.AM, 'AM')}
              </div>
            )}
          </div>

          {/* Mobile PM */}
          <div className="p-3.5 rounded-2xl bg-cream-50/70 border border-cream-200 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-lavender-700">
              <Moon className="w-3.5 h-3.5" />
              <span>Evening Actives:</span>
            </div>
            {plan.grid.PM[selectedDay].length === 0 ? (
              <p className="text-xs text-sage-800 font-medium">
                Rest Night — allow your moisture barrier to recover.
              </p>
            ) : (
              plan.grid.PM[selectedDay].map((pId) => {
                const prod = productMap.get(pId);
                return (
                  <div key={pId} className="space-y-1.5">
                    <div className="p-2.5 rounded-xl bg-white border border-lavender-200 text-xs">
                      <span className="font-semibold block text-cocoa-900">{prod?.name}</span>
                      <span className="text-[10px] text-cocoa-600 capitalize">{prod?.type}</span>
                    </div>
                    {profile.pregnancyOrNursing && hasRetinoid(pId) && prod && (
                      <RoutineRetinoidAdvisory productName={prod.name} />
                    )}
                  </div>
                );
              })
            )}
            {expandedDay === selectedDay && (
              <div className="pt-2 border-t border-cream-200 space-y-1.5">
                <span className="text-[11px] font-semibold text-cocoa-600">Basic steps</span>
                {renderBasicSteps(plan.everyRoutine.PM, 'PM')}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Explanations & Algorithmic Rationale Drawer */}
      <div className="card-editorial p-6 sm:p-7 space-y-4">
        <div>
          <h2 className="font-editorial text-xl font-semibold text-cocoa-900">
            Scheduling Explanations
          </h2>
          <p className="text-xs text-cocoa-600">
            Why items were placed, separated by time of day, or alternated:
          </p>
        </div>

        {plan.explanations.length === 0 ? (
          <p className="text-xs text-cocoa-600 italic">
            Standard schedule without complex active separations.
          </p>
        ) : (
          <div className="space-y-2">
            {plan.explanations.map((exp, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2.5 p-3 rounded-2xl bg-cream-50 border border-cream-200 text-xs text-cocoa-800"
              >
                <Sparkles className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                <span>{exp}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Inspect Product Modal */}
      {inspectedProduct && (
        <Modal
          isOpen={Boolean(inspectedProduct)}
          onClose={() => setInspectProductId(null)}
          title={inspectedProduct.name}
          maxWidth="md"
        >
          <div className="space-y-4">
            <div className="flex items-center gap-3 p-3 rounded-2xl bg-cream-50 border border-cream-200">
              <ProductVisual
                imageUrl={inspectedProduct.imageUrl}
                name={inspectedProduct.name}
                bottle={inspectedProduct.bottle}
                color={inspectedProduct.color}
                size="md"
              />
              <div>
                <span className="badge-sage capitalize text-xs">{inspectedProduct.type}</span>
                <p className="text-xs text-cocoa-600 mt-1">
                  Form: {inspectedProduct.productForm} • PAO: {inspectedProduct.monthsValid}M
                </p>
              </div>
            </div>

            <div>
              <span className="text-xs font-semibold text-cocoa-700 block mb-1">
                Ingredients:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {inspectedProduct.ingredients.map((ing) => (
                  <span key={ing} className="badge-cream text-xs">
                    {ingredientMap.get(ing)?.name || ing}
                  </span>
                ))}
              </div>
            </div>

            {inspectedProduct.directions && (
              <div className="p-3 rounded-2xl bg-cream-100 text-xs text-cocoa-800">
                <span className="font-semibold block mb-0.5">Directions:</span>
                <span>
                  Source: {inspectedProduct.directions.source} • Frequency: {inspectedProduct.directions.nightsPerWeek || 'Default'} nights/week
                </span>
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
};