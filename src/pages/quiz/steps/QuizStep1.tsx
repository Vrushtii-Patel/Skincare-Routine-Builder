import React from 'react';
import { HelpCircle } from 'lucide-react';
import { choiceClass, Tick } from '../../../components/ui/selection';
import { SKIN_TYPES } from '../quizConstants';
import type { QuizState } from '../useQuizState';

export const QuizStep1: React.FC<{ quiz: QuizState }> = ({ quiz }) => {
    const { skinType, setSkinType, skinUnsure, setSkinUnsure, setIsSkinGuideOpen } = quiz;
    return (
        <div className="space-y-4 animate-fade-in">
            <div>
                <span className="text-xs uppercase tracking-widest text-rose-600 font-semibold">
                    Foundation
                </span>
                <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-cocoa-900 mt-1">
                    How does your skin usually feel throughout the day?
                </h2>
                <p className="text-xs sm:text-sm text-cocoa-500 mt-1 leading-relaxed">
                    Think about how your skin feels a few hours after washing it, before applying skincare. Skin type can shift with seasons, climate, and skincare habits, so treat this as a starting point.
                </p>
                <div className="mt-2.5">
                    <button
                        type="button"
                        onClick={() => setIsSkinGuideOpen(true)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-lavender-700 hover:text-lavender-900 underline underline-offset-2 transition-colors focus:outline-none focus:ring-2 focus:ring-lavender-400 focus:ring-offset-1 rounded-sm"
                        aria-label="Not sure? Learn how to identify your skin type"
                    >
                        <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Not sure? Learn how to identify your skin type.</span>
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                {SKIN_TYPES.map((st) => {
                    const isSelected = skinType === st.type;
                    return (
                        <button
                            key={st.type}
                            type="button"
                            onClick={() => {
                                setSkinType(st.type);
                                setSkinUnsure(false);
                            }}
                            aria-pressed={isSelected}
                            className={`p-4 rounded-2xl text-left ${choiceClass(isSelected)}`}
                        >
                            <div className="flex items-center justify-between">
                                <span className="font-semibold text-sm text-cocoa-900">{st.label}</span>
                                <Tick on={isSelected} />
                            </div>
                            <p className="text-xs text-cocoa-500 mt-1.5 leading-relaxed">{st.desc}</p>
                        </button>
                    );
                })}
                <button
                    type="button"
                    onClick={() => {
                        setSkinType(null);
                        setSkinUnsure(true);
                    }}
                    aria-pressed={skinUnsure}
                    className={`p-4 rounded-2xl text-left sm:col-span-2 ${choiceClass(skinUnsure)}`}
                >
                    <div className="flex items-center justify-between">
                        <span className="font-semibold text-sm text-cocoa-900">Not sure yet</span>
                        <Tick on={skinUnsure} />
                    </div>
                    <p className="text-xs text-cocoa-500 mt-1.5 leading-relaxed">
                        Skip for now. Products won't be filtered by skin type until you choose one in Settings.
                    </p>
                </button>
            </div>
        </div>
    );
};