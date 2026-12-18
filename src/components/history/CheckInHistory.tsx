import React, { useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { Sparkles } from 'lucide-react';
import { buildHistory, describeHistoryDay, FEEL_OPTIONS } from '../../lib/history';
import type { SkinPatternResult } from '../../lib/skinPatterns';
import { IrritationGuidanceNotice } from '../safety/SafetyNotices';
import { CheckInRecord } from '../../types';

interface CheckInHistoryProps {
    checkIns: Record<string, CheckInRecord>;
    todayDate: string;
    span?: number;
    pattern?: SkinPatternResult | null;
}

/**
 * The last 30 days at a glance. Every cell carries its meaning three ways (the filled dots for
 * morning and evening, the skin feel emoji, and a full sentence for screen readers), so nothing
 * depends on colour alone.
 */
export const CheckInHistory: React.FC<CheckInHistoryProps> = ({
    checkIns,
    todayDate,
    span = 30,
    pattern,
}) => {
    const summary = useMemo(() => buildHistory(checkIns, todayDate, span), [checkIns, todayDate, span]);
    const [showGuidance, setShowGuidance] = useState(false);

    return (
        <section aria-labelledby="history-heading" className="card-editorial p-6 sm:p-7 space-y-4">
            <div>
                <h2 id="history-heading" className="font-editorial text-xl font-semibold text-cocoa-900">
                    Your last {span} days
                </h2>
                {summary.loggedDays === 0 ? (
                    <p className="text-xs text-cocoa-600">
                        Tick off a routine or log how your skin feels, and your history will build up here.
                    </p>
                ) : (
                    <p className="text-xs text-cocoa-600">
                        You checked in on {summary.loggedDays} of {span} days, and finished both routines on{' '}
                        {summary.fullDays}.
                        {summary.irritatedDays > 0 &&
                            ` Your skin felt irritated on ${summary.irritatedDays} ${summary.irritatedDays === 1 ? 'day' : 'days'}.`}
                    </p>
                )}
            </div>

            <ul className="grid grid-cols-6 sm:grid-cols-10 gap-1.5" aria-label={`Check-ins for the last ${span} days`}>
                {summary.days.map((day, index) => {
                    // Name the month on the first cell and on the 1st, so the calendar is easy to read
                    const dayLabel = format(parseISO(day.date), index === 0 || day.date.endsWith('-01') ? 'MMM d' : 'd');
                    const feel = FEEL_OPTIONS.find((option) => option.id === day.skinFeel);
                    const isToday = day.date === todayDate;
                    return (
                        <li
                            key={day.date}
                            title={describeHistoryDay(day)}
                            className={`rounded-xl border px-1 py-1.5 text-center ${isToday ? 'border-rose-400 bg-white' : 'border-cream-200 bg-white/70'
                                }`}
                        >
                            <span className="sr-only">{describeHistoryDay(day)}</span>
                            <span aria-hidden="true" className="block text-[10px] leading-none text-cocoa-600">
                                {dayLabel}
                            </span>
                            <span aria-hidden="true" className="block h-5 text-sm leading-5">
                                {feel?.emoji ?? ''}
                            </span>
                            <span aria-hidden="true" className="flex justify-center gap-1">
                                <span
                                    className={`h-1.5 w-1.5 rounded-full ${day.am ? 'bg-sage-600' : 'border border-cocoa-300'}`}
                                />
                                <span
                                    className={`h-1.5 w-1.5 rounded-full ${day.pm ? 'bg-lavender-600' : 'border border-cocoa-300'}`}
                                />
                            </span>
                        </li>
                    );
                })}
            </ul>

            <p aria-hidden="true" className="text-[11px] text-cocoa-600 flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="inline-flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-sage-600" /> Morning done
                </span>
                <span className="inline-flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-lavender-600" /> Evening done
                </span>
                <span>Emoji shows how your skin felt</span>
            </p>

            {pattern?.message && (
                <div
                    role="note"
                    aria-label="Skin pattern observation"
                    className="rounded-2xl border border-lavender-200 bg-lavender-50/60 p-4 space-y-2.5"
                >
                    <div className="flex items-start gap-2.5">
                        <Sparkles className="w-4 h-4 text-lavender-700 shrink-0 mt-0.5" aria-hidden="true" />
                        <div className="space-y-1.5 text-xs text-cocoa-800 leading-relaxed">
                            <p className="font-semibold text-cocoa-900">Pattern from your logs</p>
                            <p>{pattern.message}</p>
                            <button
                                type="button"
                                onClick={() => setShowGuidance((prev) => !prev)}
                                aria-expanded={showGuidance}
                                className="inline-flex items-center font-semibold text-lavender-800 hover:text-lavender-950 underline underline-offset-2 cursor-pointer"
                            >
                                {showGuidance ? 'Hide irritation guidance' : 'View irritation guidance'}
                            </button>
                        </div>
                    </div>
                    {showGuidance && <IrritationGuidanceNotice />}
                </div>
            )}
        </section>
    );
};