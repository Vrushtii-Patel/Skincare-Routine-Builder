import React from 'react';
import { choiceClass, Tick } from '../../../components/ui/selection';
import { CONCERNS } from '../quizConstants';
import type { QuizState } from '../useQuizState';

export const QuizStep2: React.FC<{ quiz: QuizState }> = ({ quiz }) => {
    const { selectedConcerns, toggleConcern } = quiz;
    return (
        <div className="space-y-4 animate-fade-in">
            <div>
                <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="text-xs uppercase tracking-widest text-rose-600 font-semibold">
                        Goals
                    </span>
                    <span
                        className={`text-[11px] sm:text-xs font-medium whitespace-nowrap transition-colors ${selectedConcerns.length === 3 ? 'text-rose-700 font-semibold' : 'text-cocoa-600'
                            }`}
                        aria-live="polite"
                    >
                        Choose up to 3 concerns · {selectedConcerns.length}/3 selected
                    </span>
                </div>
                <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-cocoa-900 mt-1">
                    What would you like your skincare routine to help with?
                </h2>
                <p className="text-xs sm:text-sm text-cocoa-500 mt-1 leading-relaxed">
                    Choose up to 3 concerns. Pick the ones that matter most to you. We'll focus on these first. A single routine can't treat everything at once, so start with your top priorities.
                </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                {CONCERNS.map((c) => {
                    const isSelected = selectedConcerns.includes(c.id);
                    const isMaxReached = selectedConcerns.length >= 3 && !isSelected;
                    return (
                        <button
                            key={c.id}
                            type="button"
                            onClick={() => toggleConcern(c.id)}
                            aria-pressed={isSelected}
                            className={`p-4 rounded-2xl text-left ${choiceClass(isSelected)} ${isMaxReached ? 'opacity-75' : ''}`}
                        >
                            <div className="flex items-center justify-between">
                                <span className="font-semibold text-sm text-cocoa-900">{c.label}</span>
                                <Tick on={isSelected} />
                            </div>
                            <p className="text-xs text-cocoa-500 mt-1.5 leading-relaxed">{c.desc}</p>
                        </button>
                    );
                })}
            </div>
        </div>
    );
};
