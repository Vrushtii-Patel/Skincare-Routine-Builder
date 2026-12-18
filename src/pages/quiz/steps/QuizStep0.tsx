import React from 'react';
import { choiceClass, Tick } from '../../../components/ui/selection';
import { QUIZ_PRIVACY_SUMMARY } from '../../../lib/privacyCopy';
import type { QuizState } from '../useQuizState';

export const QuizStep0: React.FC<{ quiz: QuizState }> = ({ quiz }) => {
    const { age, setAge, gender, setGender, ageNumber, isAgeValid, isAgeInvalid, GENDER_OPTIONS } = quiz;
    return (
        <div className="space-y-6 animate-fade-in">
            <div>
                <span className="text-xs uppercase tracking-widest text-rose-700 font-semibold">About you · Optional</span>
                <h2 className="font-editorial text-2xl text-cocoa-900 mt-1">Age and gender</h2>
                <p className="text-sm text-cocoa-600 mt-2">
                    Both questions are optional. You can skip this step and still get a full routine.
                </p>
                <p className="text-xs text-cocoa-600 mt-2 leading-relaxed">
                    {QUIZ_PRIVACY_SUMMARY}{' '}
                    <a
                        href="/privacy"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline font-semibold text-cocoa-800"
                    >
                        Read the details
                    </a>
                    .
                </p>
            </div>

            <div>
                <label htmlFor="quiz-age" className="block text-sm font-semibold text-cocoa-800 mb-1">
                    How old are you? <span className="font-normal text-cocoa-600">(optional)</span>
                </label>
                <p className="text-xs text-cocoa-600 mb-2">
                    Why we ask: only to show a caution if you are under 18. It does not change your routine.
                </p>
                <input
                    id="quiz-age"
                    type="number"
                    inputMode="numeric"
                    min={13}
                    max={120}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder="Years"
                    aria-describedby={isAgeInvalid ? 'quiz-age-error' : undefined}
                    className="w-32 rounded-lg border border-lavender-200 bg-white px-3 py-2 text-sm text-cocoa-900"
                />
                {isAgeInvalid && (
                    <p id="quiz-age-error" className="text-xs text-rose-700 mt-2">
                        Enter an age between 13 and 120, or clear the box to skip this question.
                    </p>
                )}
                {isAgeValid && ageNumber < 18 && (
                    <p className="text-xs text-cocoa-700 mt-2 leading-relaxed">
                        Some strong treatments, such as retinoids, are not recommended under 18. Please check with a parent or doctor before using active treatments.
                    </p>
                )}
            </div>

            <fieldset>
                <legend className="block text-sm font-semibold text-cocoa-800 mb-1">
                    How would you describe your gender? <span className="font-normal text-cocoa-600">(optional)</span>
                </legend>
                <p className="text-xs text-cocoa-600 mb-3 leading-relaxed">
                    Why we ask: it does not change your routine or product suggestions. We never use it to
                    guess hormone levels, pregnancy or any other health information. If you want us to know
                    about cycle-linked breakouts or pregnancy, there are direct questions for that later.
                </p>
                <div className="grid grid-cols-2 gap-2">
                    {GENDER_OPTIONS.map((option) => (
                        <button
                            key={option.id}
                            type="button"
                            aria-pressed={gender === option.id}
                            onClick={() => setGender(gender === option.id ? null : option.id)}
                            className={`p-3 rounded-xl text-left text-sm flex items-center justify-between gap-2 ${choiceClass(gender === option.id)}`}
                        >
                            {option.label}
                            <Tick on={gender === option.id} />
                        </button>
                    ))}
                </div>
                <p className="text-xs text-cocoa-600 mt-2">Tap a selected option again to clear it.</p>
            </fieldset>
        </div>
    );
};