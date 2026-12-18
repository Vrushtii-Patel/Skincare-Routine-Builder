import React from 'react';
import { AlertCircle, ChevronDown, ChevronUp, Plus, X } from 'lucide-react';
import { choiceClass, Tick } from '../../../components/ui/selection';
import { EXCLUSION_INGREDIENTS } from '../../../data/exclusionIngredients';
import { type ExclusionKind, MAX_CUSTOM_LENGTH, displayName } from '../../../lib/ingredientExclusions';
import type { QuizState } from '../useQuizState';

export const QuizStep4: React.FC<{ quiz: QuizState }> = ({ quiz }) => {
    const { avoidIds, preferNotIds, customLabels, customText, setCustomText, customKind, setCustomKind, customMessage, setCustomMessage, knownIngredients, expandedIngredients, toggleExpandedIngredient, setIngredientKind, removeIngredient, addCustomIngredient } = quiz;
    return (
        <div className="space-y-4 animate-fade-in">
            <div>
                <span className="text-xs uppercase tracking-widest text-rose-700 font-semibold">
                    Exclusions
                </span>
                <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-cocoa-900 mt-1">
                    Which ingredients should we keep out of your routine?
                </h2>
                <p className="text-xs sm:text-sm text-cocoa-600 mt-1 leading-relaxed">
                    For each ingredient, tell us whether you need to avoid it or just prefer not to use it. Skip anything that doesn't apply.
                </p>
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-200 text-xs text-cocoa-700 leading-relaxed">
                        <span className="font-semibold text-rose-800 block mb-0.5">Need to avoid</span>
                        A known allergy, or an ingredient that has caused a reaction. We will never suggest or schedule a product containing it.
                    </div>
                    <div className="p-3 rounded-xl bg-lavender-50/70 border border-lavender-200 text-xs text-cocoa-700 leading-relaxed">
                        <span className="font-semibold text-lavender-800 block mb-0.5">Prefer not to use</span>
                        A personal preference, or something you simply don't want in your routine. We'll leave it out of suggestions.
                    </div>
                </div>
                <div className="mt-2 text-xs text-cocoa-600 flex items-start gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 text-cocoa-600 shrink-0 mt-0.5" />
                    <span>We can't diagnose allergies. If you've had a serious reaction, check with a clinician.</span>
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                {EXCLUSION_INGREDIENTS.map((item) => {
                    const isAvoid = avoidIds.includes(item.id);
                    const isPrefer = preferNotIds.includes(item.id);
                    const isExpanded = expandedIngredients.includes(item.id);
                    return (
                        <div
                            key={item.id}
                            className={`p-4 rounded-2xl text-left flex flex-col justify-between ${choiceClass(isAvoid || isPrefer)}`}
                        >
                            <div>
                                <span className="flex items-center justify-between gap-2">
                                    <span className="font-semibold text-sm text-cocoa-900">{item.label}</span>
                                    <Tick on={isAvoid || isPrefer} />
                                </span>
                                <p className="text-xs text-cocoa-600 mt-1.5 leading-relaxed">{item.desc}</p>
                            </div>

                            <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={`${item.label} exclusion type`}>
                                <button
                                    type="button"
                                    aria-pressed={isAvoid}
                                    onClick={() => setIngredientKind(item.id, 'avoid')}
                                    className={`inline-flex items-center gap-1 px-3 py-2 rounded-full text-xs font-medium text-cocoa-800 ${choiceClass(isAvoid)}`}
                                >
                                    <Tick on={isAvoid} />
                                    Need to avoid
                                </button>
                                <button
                                    type="button"
                                    aria-pressed={isPrefer}
                                    onClick={() => setIngredientKind(item.id, 'preferNot')}
                                    className={`inline-flex items-center gap-1 px-3 py-2 rounded-full text-xs font-medium text-cocoa-800 ${choiceClass(isPrefer)}`}
                                >
                                    <Tick on={isPrefer} />
                                    Prefer not to use
                                </button>
                            </div>

                            <div className="mt-3 pt-2.5 border-t border-cream-100/90">
                                <button
                                    type="button"
                                    onClick={() => toggleExpandedIngredient(item.id)}
                                    className="inline-flex items-center gap-1 text-xs font-medium text-lavender-700 hover:text-lavender-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-lavender-500 rounded transition-colors cursor-pointer"
                                    aria-expanded={isExpanded}
                                    // Only link to the panel while it is on screen; an id that doesn't exist is an error
                                    aria-controls={isExpanded ? `ingredient-details-${item.id}` : undefined}
                                >
                                    <span>{isExpanded ? 'Hide details' : 'Learn more'}</span>
                                    {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                                </button>

                                {isExpanded && (
                                    <div id={`ingredient-details-${item.id}`} className="mt-2.5 p-3 rounded-xl bg-white/95 border border-cream-200/90 text-xs space-y-2 animate-fade-in shadow-2xs">
                                        <div>
                                            <span className="font-semibold text-cocoa-900 block text-[11px] uppercase tracking-wider mb-0.5">
                                                Benefits
                                            </span>
                                            <p className="text-cocoa-600 leading-relaxed text-[11.5px]">{item.benefits}</p>
                                        </div>
                                        <div className="pt-2 border-t border-cream-100">
                                            <span className="font-semibold text-cocoa-900 block text-[11px] uppercase tracking-wider mb-0.5">
                                                Common irritation risks
                                            </span>
                                            <p className="text-cocoa-600 leading-relaxed text-[11.5px]">{item.irritationRisks}</p>
                                        </div>
                                        <div className="pt-2 border-t border-cream-100">
                                            <span className="font-semibold text-amber-900 block text-[11px] uppercase tracking-wider mb-0.5">
                                                Precautions
                                            </span>
                                            <p className="text-amber-800 leading-relaxed text-[11.5px]">{item.precautions}</p>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Add another ingredient */}
            <div className="p-4 rounded-2xl border border-cream-200 bg-white/80 space-y-3">
                <div>
                    <h3 className="font-semibold text-sm text-cocoa-900">Don't see yours? Add another ingredient</h3>
                    <p className="text-xs text-cocoa-600 mt-1 leading-relaxed">
                        Type any ingredient and choose which list it belongs in.
                    </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                    <label className="sr-only" htmlFor="custom-ingredient">Ingredient name</label>
                    <input
                        id="custom-ingredient"
                        type="text"
                        value={customText}
                        maxLength={MAX_CUSTOM_LENGTH}
                        onChange={(e) => {
                            setCustomText(e.target.value);
                            setCustomMessage(null);
                        }}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                e.preventDefault();
                                addCustomIngredient();
                            }
                        }}
                        placeholder="e.g. Lanolin, Tea tree oil"
                        className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-cream-300 bg-white text-sm text-cocoa-900 placeholder:text-cocoa-300 focus:outline-none focus:ring-2 focus:ring-lavender-400"
                    />
                    <button
                        type="button"
                        onClick={addCustomIngredient}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-cocoa-900 text-white text-sm font-medium hover:bg-cocoa-800 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-lavender-400"
                    >
                        <Plus className="w-4 h-4" />
                        Add
                    </button>
                </div>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Add to which list">
                    {([
                        ['avoid', 'Need to avoid'],
                        ['preferNot', 'Prefer not to use'],
                    ] as [ExclusionKind, string][]).map(([kind, label]) => (
                        <button
                            key={kind}
                            type="button"
                            role="radio"
                            aria-checked={customKind === kind}
                            onClick={() => setCustomKind(kind)}
                            className={`px-3 py-1.5 rounded-full text-xs font-medium border cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-lavender-400 ${customKind === kind
                                ? 'bg-cocoa-900 border-cocoa-900 text-white'
                                : 'bg-white border-cream-300 text-cocoa-700 hover:border-cocoa-300'
                                }`}
                        >
                            {label}
                        </button>
                    ))}
                </div>
                {customMessage && (
                    <p className="text-xs text-amber-800" role="status">{customMessage}</p>
                )}
                <p className="text-[11px] text-cocoa-600 leading-relaxed">
                    Ingredients we don't track in detail are matched by product name and notes only, so always check the label before using a product.
                </p>
            </div>

            {/* Current choices */}
            {(avoidIds.length > 0 || preferNotIds.length > 0) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {([
                        ['avoid', 'Ingredients I need to avoid', avoidIds, 'bg-rose-50 border-rose-200 text-rose-900'],
                        ['preferNot', 'Ingredients I prefer not to use', preferNotIds, 'bg-lavender-50 border-lavender-200 text-lavender-900'],
                    ] as [ExclusionKind, string, string[], string][]).map(([kind, title, ids, chip]) => (
                        <div key={kind} className="p-3 rounded-2xl border border-cream-200 bg-white/80">
                            <span className="text-[11px] uppercase tracking-wider font-semibold text-cocoa-700 block mb-2">
                                {title} ({ids.length})
                            </span>
                            {ids.length === 0 ? (
                                <p className="text-xs text-cocoa-600">None</p>
                            ) : (
                                <ul className="flex flex-wrap gap-1.5">
                                    {ids.map((id) => {
                                        const name = displayName(id, knownIngredients, customLabels);
                                        return (
                                            <li key={id} className={`inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-full border text-xs ${chip}`}>
                                                {name}
                                                <button
                                                    type="button"
                                                    onClick={() => removeIngredient(id)}
                                                    aria-label={`Remove ${name}`}
                                                    className="p-0.5 rounded-full hover:bg-black/10 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-lavender-400"
                                                >
                                                    <X className="w-3 h-3" />
                                                </button>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};