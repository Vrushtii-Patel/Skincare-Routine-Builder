import React from 'react';
import { Check, ShieldAlert } from 'lucide-react';
import type { ReproductiveSelection } from '../../types';
import {
    ACTIVE_STATUSES,
    SOURCE_LINKS,
    STATUS_LABELS,
    normalizeSelection,
} from '../../lib/reproductivePolicy';

interface Props {
    value: ReproductiveSelection[];
    onChange: (next: ReproductiveSelection[]) => void;
    /** Used to keep element ids unique if the picker is ever rendered twice. */
    idPrefix?: string;
}

const OPTIONS: { id: ReproductiveSelection; hint: string }[] = [
    { id: 'pregnant', hint: 'Select this if you are pregnant now.' },
    { id: 'planning', hint: 'Select this if you are trying to conceive or planning to soon.' },
    { id: 'breastfeeding', hint: 'Select this if you are breastfeeding or chestfeeding.' },
    { id: 'none', hint: 'No pregnancy or breastfeeding rules will apply.' },
    { id: 'prefer-not-to-say', hint: 'We will not ask again, and no rules will apply.' },
];

/** What changes for each status, in plain words. Mirrors src/lib/reproductivePolicy.ts. */
const STATUS_EFFECTS: Record<
    'pregnant' | 'planning' | 'breastfeeding',
    { title: string; kept?: string; review?: string }
> = {
    pregnant: {
        title: 'Currently pregnant',
        kept: 'All retinoids: retinol (over the counter), adapalene (over the counter or prescription), and tretinoin and tazarotene (prescription). We will not suggest or schedule them.',
        review:
            'Salicylic acid (the AAD notes higher strengths, above 2%) and benzoyl peroxide. We will not suggest products with them, and any already on your shelf stay in your schedule with a caution to check with your clinician.',
    },
    planning: {
        title: 'Planning to become pregnant',
        kept: 'All retinoids, as a precaution while you are trying to conceive. Ask your clinician when it is appropriate to use them again.',
    },
    breastfeeding: {
        title: 'Breastfeeding',
        review:
            'Retinoids. Guidance for breastfeeding is not the same as for pregnancy, so we do not apply the pregnancy rules to it. We will not suggest retinoid products, and any on your shelf carry a caution to ask your clinician about that specific product.',
    },
};

export const ReproductiveStatusPicker: React.FC<Props> = ({ value, onChange, idPrefix = 'repro' }) => {
    const selection = normalizeSelection(value);
    const activeSelected = ACTIVE_STATUSES.filter((s) => selection.includes(s));

    const toggle = (id: ReproductiveSelection) => {
        if (id === 'none' || id === 'prefer-not-to-say') {
            onChange(selection.includes(id) ? [] : [id]);
            return;
        }
        const current = selection.filter((s) => s !== 'none' && s !== 'prefer-not-to-say');
        const next = current.includes(id) ? current.filter((s) => s !== id) : [...current, id];
        onChange(normalizeSelection(next));
    };

    const panelId = `${idPrefix}-effects`;

    return (
        <div className="space-y-3">
            <div role="group" aria-label="Pregnancy and breastfeeding" aria-describedby={panelId} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {OPTIONS.map((opt) => {
                    const selected = selection.includes(opt.id);
                    return (
                        <button
                            key={opt.id}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => toggle(opt.id)}
                            className={`p-3.5 rounded-xl text-left border transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-lavender-400 ${selected
                                ? 'bg-lavender-50/90 border-lavender-400 ring-1 ring-lavender-400 shadow-2xs'
                                : 'bg-white/80 border-cream-200 hover:border-cream-300 hover:bg-cream-50'
                                }`}
                        >
                            <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-xs sm:text-sm text-cocoa-900">{STATUS_LABELS[opt.id]}</span>
                                {selected && <Check className="w-4 h-4 text-lavender-700 stroke-[3] shrink-0" />}
                            </div>
                            <p className="text-[11px] text-cocoa-500 mt-1 leading-relaxed">{opt.hint}</p>
                        </button>
                    );
                })}
            </div>
            <p className="text-[11px] text-cocoa-400">Select all that apply. "None of these" and "Prefer not to say" stand alone.</p>

            {/* What happens next: always visible so the person knows the effect of their answer */}
            <div
                id={panelId}
                role="region"
                aria-live="polite"
                aria-label="What this answer changes"
                className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/90 text-xs text-cocoa-800 leading-relaxed space-y-3"
            >
                <div className="flex items-center gap-1.5 font-semibold text-amber-900">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>What this changes</span>
                </div>

                {activeSelected.length === 0 && selection.length === 0 && (
                    <p>If you skip this, no pregnancy or breastfeeding rules are applied. You can answer any time in Settings.</p>
                )}
                {selection.includes('none') && (
                    <p>No pregnancy or breastfeeding rules will be applied. You can change this any time in Settings.</p>
                )}
                {selection.includes('prefer-not-to-say') && (
                    <p>
                        We will not apply pregnancy or breastfeeding rules. If any of these could apply to you, please check product
                        ingredients with a healthcare professional. You can change this any time in Settings.
                    </p>
                )}

                {activeSelected.map((status) => {
                    const effect = STATUS_EFFECTS[status];
                    return (
                        <div key={status} className="space-y-1.5 pt-2 first:pt-0 border-t first:border-t-0 border-amber-200/80">
                            <span className="font-semibold text-cocoa-900 block">{effect.title}</span>
                            {effect.kept && (
                                <p>
                                    <strong className="text-rose-800">Kept out of your routine:</strong> {effect.kept}
                                </p>
                            )}
                            {effect.review && (
                                <p>
                                    <strong className="text-amber-900">Flagged for review with a clinician:</strong> {effect.review}
                                </p>
                            )}
                        </div>
                    );
                })}

                {activeSelected.length > 0 && (
                    <ul className="list-disc pl-4 space-y-1.5 pt-2 border-t border-amber-200/80">
                        <li>
                            <strong>Prescription retinoids</strong> (tretinoin, tazarotene, some adapalene): do not stop or change a
                            prescribed medicine on your own. Contact your prescriber promptly.
                        </li>
                        <li>
                            <strong>Other vitamin A derivatives</strong> (such as retinal or retinyl esters) are not tracked here, so
                            check the ingredient list yourself and ask your clinician.
                        </li>
                        <li>
                            <strong>"Retinol alternatives"</strong> such as bakuchiol: we make no safety claim about them.
                        </li>
                        <li>
                            We do not certify any ingredient or product as safe during pregnancy or breastfeeding. An ingredient we do
                            not flag is not confirmed safe.
                        </li>
                    </ul>
                )}

                <p className="pt-2 border-t border-amber-200/80 text-cocoa-600">
                    This is general educational information, not medical advice. Please talk to your doctor, midwife or
                    pharmacist before starting any new skincare product.{' '}
                    {SOURCE_LINKS.map((s, i) => (
                        <React.Fragment key={s.url}>
                            {i > 0 && ' · '}
                            <a href={s.url} target="_blank" rel="noopener noreferrer" className="underline text-lavender-700 hover:text-lavender-900">
                                {s.label}
                            </a>
                        </React.Fragment>
                    ))}
                </p>
            </div>
        </div>
    );
};