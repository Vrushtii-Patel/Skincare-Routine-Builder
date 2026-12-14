import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import type { Profile } from '../../types';
import { TREATMENT_OPTIONS, hasTreatment, toggleTreatment } from '../../lib/carePolicy';
import { useStore } from '../../store/useStore';

export type CareAnswers = Pick<
    Profile,
    'currentTreatments' | 'skinIrritated' | 'sunExposure' | 'budgetPreference' | 'routineLength'
>;

export const pickCareAnswers = (p: Partial<Profile>): CareAnswers => ({
    currentTreatments: p.currentTreatments ?? [],
    skinIrritated: p.skinIrritated,
    sunExposure: p.sunExposure,
    budgetPreference: p.budgetPreference,
    routineLength: p.routineLength,
});

const chip = (on: boolean) =>
    `px-3 py-1.5 rounded-full text-xs font-medium border cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-lavender-400 ${on ? 'bg-cocoa-900 border-cocoa-900 text-white' : 'bg-white border-cream-300 text-cocoa-700 hover:border-cocoa-300'
    }`;

const Group: React.FC<{ title: string; hint?: string; children: React.ReactNode }> = ({ title, hint, children }) => (
    <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-cocoa-900">{title}</legend>
        {hint && <p className="text-xs text-cocoa-500 leading-relaxed">{hint}</p>}
        <div className="flex flex-wrap gap-2">{children}</div>
    </fieldset>
);

export const CareFields: React.FC<{ value: CareAnswers; onChange: (next: CareAnswers) => void }> = ({
    value,
    onChange,
}) => {
    const set = (patch: CareAnswers) => onChange({ ...value, ...patch });
    const option = (label: string, on: boolean, patch: CareAnswers) => (
        <button key={label} type="button" aria-pressed={on} className={chip(on)} onClick={() => set(patch)}>
            {label}
        </button>
    );
    const treatments = value.currentTreatments ?? [];

    return (
        <div className="space-y-5">
            <Group
                title="Are you using any of these?"
                hint="Choose all that apply. If you do, we won't suggest extra exfoliants, retinoids or other strong actives."
            >
                {TREATMENT_OPTIONS.map((t) =>
                    option(t.label, treatments.includes(t.id), { currentTreatments: toggleTreatment(treatments, t.id) })
                )}
            </Group>
            <Group title="Is your skin stinging, peeling or burning right now?" hint="We'll pause strong actives and keep things gentle.">
                {option('Yes', value.skinIrritated === true, { skinIrritated: true })}
                {option('No', value.skinIrritated === false, { skinIrritated: false })}
            </Group>
            <Group title="Time in the sun on a typical day">
                {option('Mostly indoors', value.sunExposure === 'indoors', { sunExposure: 'indoors' })}
                {option('Some time outside', value.sunExposure === 'some', { sunExposure: 'some' })}
                {option('Several hours outside', value.sunExposure === 'lots', { sunExposure: 'lots' })}
            </Group>
            <Group title="Budget for suggestions">
                {option('Keep it affordable', value.budgetPreference === 'budget', { budgetPreference: 'budget' })}
                {option("I'm flexible", value.budgetPreference === 'any', { budgetPreference: 'any' })}
            </Group>
            <Group title="Routine length">
                {option('Just the essentials', value.routineLength === 'minimal', { routineLength: 'minimal' })}
                {option('Room for a treatment step', value.routineLength === 'standard', { routineLength: 'standard' })}
            </Group>
        </div>
    );
};

const NOTICE_PATHS = ['/today', '/routine', '/week', '/shelf'];

export const CareNotice: React.FC = () => {
    const profile = useStore((s) => s.profile);
    const { pathname } = useLocation();
    if (!NOTICE_PATHS.includes(pathname)) return null;

    const lines: string[] = [];
    if (profile.skinIrritated)
        lines.push('Strong actives are paused while your skin is irritated. See a clinician if it is severe or not settling.');
    if (hasTreatment(profile))
        lines.push("You use a skin treatment, so we aren't suggesting extra actives. Check new products with your prescriber.");
    if (profile.sunExposure === 'lots')
        lines.push('You spend hours outside: reapply sunscreen about every two hours, and after sweating or swimming.');
    if (lines.length === 0) return null;

    return (
        <div role="note" className="mb-4 p-4 rounded-2xl border border-amber-200 bg-amber-50 text-xs text-amber-900 space-y-1.5">
            {lines.map((l) => (
                <p key={l}>{l}</p>
            ))}
            <Link to="/settings" className="inline-block font-semibold underline">
                Update in Settings
            </Link>
        </div>
    );
};