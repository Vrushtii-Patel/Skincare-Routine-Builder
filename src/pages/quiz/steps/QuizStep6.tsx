import React from 'react';
import { ReproductiveStatusPicker } from '../../../components/safety/ReproductiveStatusPicker';
import { displayName } from '../../../lib/ingredientExclusions';
import { SKIN_TYPES, CONCERNS } from '../quizConstants';
import type { QuizState } from '../useQuizState';

export const QuizStep6: React.FC<{ quiz: QuizState }> = ({ quiz }) => {
    const { setCurrentStep, skinType, selectedConcerns, sensitive, skinReactivity, reactivityUnsure, experienceUnsure, experience, avoidIds, preferNotIds, customLabels, knownIngredients, reproductiveStatus, setReproductiveStatus, gender, ageNumber, isAgeValid, care, treatmentLabels, GENDER_OPTIONS } = quiz;
    return (
        <div className="space-y-6 animate-fade-in">
            <div>
                <span className="text-xs uppercase tracking-widest text-rose-700 font-semibold">
                    Profile Confirmation
                </span>
                <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-cocoa-900 mt-1">
                    Review your skin profile
                </h2>
                <p className="text-xs sm:text-sm text-cocoa-600 mt-1 leading-relaxed">
                    Review your profile before we formulate your customized morning and evening routine.
                </p>
            </div>

            {/* Profile Summary Fields */}
            <div className="space-y-2.5">
                {[
                    {
                        field: 'Age',
                        display: isAgeValid ? `${ageNumber}` : 'Not provided',
                        step: 0,
                    },
                    {
                        field: 'Gender',
                        display: gender ? (GENDER_OPTIONS.find((o) => o.id === gender)?.label ?? 'Not provided') : 'Not provided',
                        step: 0,
                    },
                    {
                        field: 'Skin Type',
                        display: skinType
                            ? SKIN_TYPES.find((st) => st.type === skinType)?.label || skinType
                            : 'Not sure yet',
                        step: 1,
                    },
                    {
                        field: 'Skincare Goals',
                        display:
                            selectedConcerns.length > 0
                                ? selectedConcerns
                                    .map((c) => CONCERNS.find((co) => co.id === c)?.label || c.replace(/-/g, ' '))
                                    .join(', ')
                                : 'General skin maintenance',
                        step: 2,
                    },
                    {
                        field: 'Skin Sensitivity',
                        display:
                            reactivityUnsure
                                ? 'Not sure (we will go cautiously)'
                                : skinReactivity === 'easily'
                                    ? 'Reacts easily'
                                    : skinReactivity === 'sometimes'
                                        ? 'Sometimes reacts'
                                        : skinReactivity === 'rarely'
                                            ? 'Rarely reacts'
                                            : sensitive
                                                ? 'Sometimes reacts'
                                                : 'Rarely reacts',
                        step: 3,
                    },
                    {
                        field: 'Ingredient Experience',
                        display:
                            experienceUnsure
                                ? 'Not sure (we will introduce actives gradually)'
                                : experience === 'beginner'
                                    ? 'Beginner'
                                    : experience === 'intermediate'
                                        ? 'Some experience'
                                        : 'Experienced',
                        step: 3,
                    },
                    {
                        field: 'Ingredients I need to avoid',
                        display:
                            avoidIds.length > 0
                                ? avoidIds.map((id) => displayName(id, knownIngredients, customLabels)).join(', ')
                                : 'None',
                        step: 4,
                    },
                    {
                        field: 'Ingredients I prefer not to use',
                        display:
                            preferNotIds.length > 0
                                ? preferNotIds.map((id) => displayName(id, knownIngredients, customLabels)).join(', ')
                                : 'None',
                        step: 4,
                    },
                    {
                        field: 'Current treatments',
                        display: treatmentLabels || 'Not answered',
                        step: 5,
                    },
                    {
                        field: 'Skin irritated right now',
                        display: care.skinIrritated === undefined ? 'Not answered' : care.skinIrritated ? 'Yes' : 'No',
                        step: 5,
                    },
                ].map((item) => (
                    <div
                        key={item.field}
                        className="p-4 rounded-2xl bg-white/85 border border-cream-200/90 hover:border-cream-300 transition-all flex items-center justify-between gap-3 shadow-2xs"
                    >
                        <div className="flex-1 min-w-0">
                            <span className="text-[11px] uppercase tracking-wider font-semibold text-rose-700 block">
                                {item.field}
                            </span>
                            <div className="font-semibold text-sm sm:text-base text-cocoa-900 mt-0.5 break-words">
                                {item.display}
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => setCurrentStep(item.step)}
                            className="shrink-0 px-3 py-1 rounded-full text-xs font-semibold text-lavender-700 hover:text-lavender-900 bg-lavender-50 hover:bg-lavender-100 border border-lavender-200/90 transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-lavender-400"
                            aria-label={`Edit ${item.field}`}
                        >
                            Edit
                        </button>
                    </div>
                ))}
            </div>

            <div className="p-4 rounded-2xl bg-lavender-50/70 border border-lavender-200 text-xs text-cocoa-700 leading-relaxed space-y-1.5">
                <h3 className="text-sm font-semibold text-cocoa-900">How your answers shape your routine</h3>
                <p>
                    <strong>Products:</strong> skin type and ingredients to avoid filter suggestions. Goals,
                    sensitivity, experience and budget change their order.
                </p>
                <p>
                    <strong>Frequency:</strong> the more easily your skin reacts, the fewer nights a week we
                    schedule strong actives, unless a label or clinician sets the schedule.
                </p>
                <p>
                    <strong>Safety:</strong> treatments, irritation, and pregnancy or breastfeeding can hold
                    products back.
                </p>
            </div>

            {/* Pregnancy and Breastfeeding Guidance (Optional) */}
            <div className="p-5 sm:p-6 rounded-2xl bg-white/90 border border-cream-200/90 shadow-2xs space-y-3">
                <div>
                    <div className="flex items-center justify-between">
                        <span className="text-xs uppercase tracking-widest text-rose-700 font-semibold">
                            Health Guidance
                        </span>
                        <span className="text-[11px] font-medium text-cocoa-600 bg-cream-100/80 px-2 py-0.5 rounded-full border border-cream-200">
                            Optional
                        </span>
                    </div>
                    <h3 className="font-editorial text-lg sm:text-xl font-semibold text-cocoa-900 mt-1">
                        Do any of these apply to you right now?
                    </h3>
                    <p className="text-xs sm:text-sm text-cocoa-600 mt-1.5 leading-relaxed">
                        Pregnancy, planning a pregnancy and breastfeeding are different situations, so we handle each one
                        separately. Your answer only makes the routine more cautious.
                    </p>
                </div>

                <ReproductiveStatusPicker value={reproductiveStatus} onChange={setReproductiveStatus} idPrefix="quiz-repro" />
            </div>
        </div>
    );
};