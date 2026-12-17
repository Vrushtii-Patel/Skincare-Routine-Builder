import React from 'react';
import { choiceClass, Tick } from '../../../components/ui/selection';
import type { QuizState } from '../useQuizState';

export const QuizStep3: React.FC<{ quiz: QuizState }> = ({ quiz }) => {
    const { setSensitive, skinReactivity, setSkinReactivity, reactivityUnsure, setReactivityUnsure, experienceUnsure, setExperienceUnsure, experience, setExperience } = quiz;
    return (
        <div className="space-y-6 animate-fade-in">
            {/* Question A: How easily does your skin react? */}
            <div className="space-y-3">
                <div>
                    <span className="text-xs uppercase tracking-widest text-rose-600 font-semibold">
                        Skin Reactivity
                    </span>
                    <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-cocoa-900 mt-1">
                        How does your skin usually react to skincare products?
                    </h2>
                    <p className="text-xs sm:text-sm text-cocoa-500 mt-1 leading-relaxed">
                        This is about how your skin reacts, such as stinging or redness. It is not about how familiar you are with ingredients, which the next question covers. Choose the option that feels closest. This isn't a diagnosis.
                    </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    <button
                        type="button"
                        onClick={() => setReactivityUnsure(true)}
                        aria-pressed={reactivityUnsure}
                        className={`p-4 rounded-2xl text-left sm:col-span-3 ${choiceClass(reactivityUnsure)}`}
                    >
                        <span className="flex items-center justify-between"><span className="font-semibold text-sm text-cocoa-900">Not sure</span><Tick on={reactivityUnsure} /></span>
                        <p className="text-xs text-cocoa-500 mt-1.5 leading-relaxed">
                            We'll start cautiously until you know how your skin reacts.
                        </p>
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setSkinReactivity('rarely');
                            setReactivityUnsure(false);
                            setSensitive(false);
                        }}
                        aria-pressed={skinReactivity === 'rarely' && !reactivityUnsure}
                        className={`p-4 rounded-2xl text-left ${choiceClass(skinReactivity === 'rarely' && !reactivityUnsure)}`}
                    >
                        <div className="flex items-center justify-between">
                            <span className="font-semibold text-sm text-cocoa-900">Rarely reacts</span>
                            <Tick on={skinReactivity === 'rarely' && !reactivityUnsure} />
                        </div>
                        <p className="text-xs text-cocoa-500 mt-1.5 leading-relaxed">
                            Most products feel comfortable on my skin.
                        </p>
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setSkinReactivity('sometimes');
                            setReactivityUnsure(false);
                            setSensitive(true);
                        }}
                        aria-pressed={skinReactivity === 'sometimes' && !reactivityUnsure}
                        className={`p-4 rounded-2xl text-left ${choiceClass(skinReactivity === 'sometimes' && !reactivityUnsure)}`}
                    >
                        <div className="flex items-center justify-between">
                            <span className="font-semibold text-sm text-cocoa-900">Sometimes reacts</span>
                            <Tick on={skinReactivity === 'sometimes' && !reactivityUnsure} />
                        </div>
                        <p className="text-xs text-cocoa-500 mt-1.5 leading-relaxed">
                            Certain products cause irritation or redness.
                        </p>
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setSkinReactivity('easily');
                            setReactivityUnsure(false);
                            setSensitive(true);
                        }}
                        aria-pressed={skinReactivity === 'easily' && !reactivityUnsure}
                        className={`p-4 rounded-2xl text-left ${choiceClass(skinReactivity === 'easily' && !reactivityUnsure)}`}
                    >
                        <div className="flex items-center justify-between">
                            <span className="font-semibold text-sm text-cocoa-900">Reacts easily</span>
                            <Tick on={skinReactivity === 'easily' && !reactivityUnsure} />
                        </div>
                        <p className="text-xs text-cocoa-500 mt-1.5 leading-relaxed">
                            My skin frequently feels irritated or uncomfortable.
                        </p>
                    </button>
                </div>
            </div>

            {/* Question B: Active Ingredient Familiarity */}
            <div className="pt-2 border-t border-cream-100 space-y-3">
                <div>
                    <span className="text-xs uppercase tracking-widest text-rose-600 font-semibold">
                        Ingredient Experience
                    </span>
                    <h3 className="font-editorial text-xl sm:text-2xl font-semibold text-cocoa-900 mt-1">
                        How familiar are you with skincare ingredients like retinol and exfoliating acids?
                    </h3>
                    <p className="text-xs sm:text-sm text-cocoa-500 mt-1 leading-relaxed">
                        Helps pace your active introduction and weekly routine cadence.
                    </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    <button
                        type="button"
                        onClick={() => setExperienceUnsure(true)}
                        aria-pressed={experienceUnsure}
                        className={`p-4 rounded-2xl text-left sm:col-span-3 ${choiceClass(experienceUnsure)}`}
                    >
                        <span className="flex items-center justify-between"><span className="font-semibold text-sm text-cocoa-900">Not sure</span><Tick on={experienceUnsure} /></span>
                        <p className="text-xs text-cocoa-500 mt-1.5 leading-relaxed">
                            We'll introduce active ingredients gradually.
                        </p>
                    </button>
                    {([
                        {
                            id: 'beginner',
                            label: 'Beginner',
                            desc: "I'm new to these, so we'll introduce them gradually.",
                        },
                        {
                            id: 'intermediate',
                            label: 'Some experience',
                            desc: "I've used them a few times or now and then.",
                        },
                        {
                            id: 'experienced',
                            label: 'Experienced',
                            desc: 'I use them regularly.',
                        },
                    ] as const).map((exp) => (
                        <button
                            key={exp.id}
                            type="button"
                            onClick={() => {
                                setExperience(exp.id);
                                setExperienceUnsure(false);
                            }}
                            aria-pressed={experience === exp.id && !experienceUnsure}
                            className={`p-4 rounded-2xl text-left ${choiceClass(experience === exp.id && !experienceUnsure)}`}
                        >
                            <div className="flex items-center justify-between">
                                <span className="font-semibold text-sm text-cocoa-900">{exp.label}</span>
                                <Tick on={experience === exp.id} />
                            </div>
                            <p className="text-xs text-cocoa-500 mt-1.5 leading-relaxed">{exp.desc}</p>
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
};