import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Sparkles,
  ShieldCheck,
  Sun,
  Moon,
  Calendar,
  Lock,
  AlertCircle,
  Loader2,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  Plus,
  X,
} from 'lucide-react';
import { useStore } from '../store/useStore';
import { SkinType, SkinConcern, SkinReactivity } from '../types';
import { Modal } from '../components/ui/Modal';
import { signInWithGoogleService } from '../services/auth';
import type { Gender } from '../types';
import { isFirebaseConfigured } from '../services/firebase';
import { EXCLUSION_INGREDIENTS } from '../data/exclusionIngredients';
import { loadReferenceData } from '../lib/loadData';
import {
  type ExclusionKind,
  MAX_CUSTOM_LENGTH,
  MAX_EXCLUSIONS,
  displayName,
  getAvoidIds,
  getPreferNotIds,
  isCustomId,
  resolveIngredientInput,
  unionExcluded,
} from '../lib/ingredientExclusions';

const SKIN_TYPES: { type: SkinType; label: string; desc: string }[] = [
  {
    type: 'normal',
    label: 'Balanced / Normal',
    desc: 'My skin generally feels comfortable, without excessive oiliness or dryness.',
  },
  {
    type: 'dry',
    label: 'Dry',
    desc: 'My skin often feels tight, rough, or flaky.',
  },
  {
    type: 'oily',
    label: 'Oily',
    desc: 'My face tends to look shiny or feel greasy throughout the day.',
  },
  {
    type: 'combination',
    label: 'Combination',
    desc: 'My forehead and nose get oily, while my cheeks stay normal or dry.',
  },
];

const CONCERNS: { id: SkinConcern; label: string; desc: string }[] = [
  { id: 'acne', label: 'Breakouts & clogged pores', desc: 'Occasional pimples, blackheads, or clogged pores. Persistent or painful acne needs a dermatologist.' },
  { id: 'barrier', label: 'Skin barrier support', desc: 'Skin that feels irritated, tight, or easily uncomfortable.' },
  { id: 'hyperpigmentation', label: 'Dark spots & uneven tone', desc: 'Post-breakout marks or uneven pigmentation.' },
  { id: 'aging', label: 'Fine lines & skin firmness', desc: 'Early visible lines or changes in skin firmness.' },
  { id: 'texture', label: 'Rough or uneven texture', desc: 'Skin that feels bumpy or uneven.' },
  { id: 'redness', label: 'Redness & sensitivity', desc: 'Skin that frequently looks flushed or feels irritated.' },
  { id: 'dullness', label: 'Dullness & radiance', desc: 'Skin that looks tired or lacks radiance.' },
  { id: 'dryness', label: 'Dehydrated skin', desc: 'Skin that feels tight or lacks moisture, even if oily.' },
];

const GoogleIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
    />
  </svg>
);

export const Quiz: React.FC = () => {
  const navigate = useNavigate();
  const profile = useStore((state) => state.profile);
  const updateProfile = useStore((state) => state.updateProfile);
  const user = useStore((state) => state.user);
  const setUser = useStore((state) => state.setUser);

  const [currentStep, setCurrentStep] = useState(0);
  const [skinType, setSkinType] = useState<SkinType | null>(
    profile.isOnboarded ? profile.skinType ?? null : null
  );
  const [skinUnsure, setSkinUnsure] = useState<boolean>(false);
  const hasSkinAnswer = skinType !== null || skinUnsure;
  const [selectedConcerns, setSelectedConcerns] = useState<SkinConcern[]>(
    profile.isOnboarded ? profile.concerns : []
  );
  const [sensitive, setSensitive] = useState<boolean>(profile.isOnboarded ? profile.sensitive : false);
  const [skinReactivity, setSkinReactivity] = useState<SkinReactivity>(
    profile.isOnboarded && profile.skinReactivity
      ? profile.skinReactivity
      : profile.sensitive
        ? 'sometimes'
        : 'rarely'
  );
  const [reactivityUnsure, setReactivityUnsure] = useState<boolean>(false);
  const [experienceUnsure, setExperienceUnsure] = useState<boolean>(false);
  const [experience, setExperience] = useState<'beginner' | 'intermediate' | 'experienced'>(
    profile.isOnboarded && profile.experienceLevel ? profile.experienceLevel : 'beginner'
  );
  const [avoidIds, setAvoidIds] = useState<string[]>(
    profile.isOnboarded ? getAvoidIds(profile) : []
  );
  const [preferNotIds, setPreferNotIds] = useState<string[]>(
    profile.isOnboarded ? getPreferNotIds(profile) : []
  );
  const [customLabels, setCustomLabels] = useState<Record<string, string>>(
    profile.isOnboarded ? profile.customIngredientLabels ?? {} : {}
  );
  const [customText, setCustomText] = useState('');
  const [customKind, setCustomKind] = useState<ExclusionKind>('avoid');
  const [customMessage, setCustomMessage] = useState<string | null>(null);
  const knownIngredients = React.useMemo(() => loadReferenceData().ingredients, []);
  const [pregnancyOrNursing, setPregnancyOrNursing] = useState<boolean>(
    profile.isOnboarded && profile.pregnancyOrNursing ? profile.pregnancyOrNursing : false
  );

  const [age, setAge] = useState<string>(
    profile.isOnboarded && profile.age ? String(profile.age) : ''
  );
  const [gender, setGender] = useState<Gender | null>(
    profile.isOnboarded && profile.gender ? profile.gender : null
  );
  const ageNumber = Number(age);
  const isAgeValid = age !== '' && Number.isInteger(ageNumber) && ageNumber >= 13 && ageNumber <= 120;
  const isAboutComplete = isAgeValid && gender !== null;

  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSkinGuideOpen, setIsSkinGuideOpen] = useState(false);
  const [expandedIngredients, setExpandedIngredients] = useState<string[]>([]);

  const toggleExpandedIngredient = (id: string) => {
    setExpandedIngredients((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  // Total 7 steps:
  // 0: About You (age, gender), 1: Skin Type, 2: Concerns, 3: Sensitivity & Experience,
  // 4: Exclusions, 5: Review & Advisories, 6: Ritual Ready (Google Sign-In)
  const totalSteps = 7;

  const GENDER_OPTIONS: { id: Gender; label: string }[] = [
    { id: 'woman', label: 'Woman' },
    { id: 'man', label: 'Man' },
    { id: 'non-binary', label: 'Non-binary' },
    { id: 'another', label: 'Something else' },
  ];

  const toggleConcern = (concern: SkinConcern) => {
    if (selectedConcerns.includes(concern)) {
      setSelectedConcerns(selectedConcerns.filter((c) => c !== concern));
    } else {
      if (selectedConcerns.length < 3) {
        setSelectedConcerns([...selectedConcerns, concern]);
      }
    }
  };

  /** Puts an ingredient in one list, or takes it out if it is already there. Never in both. */
  const setIngredientKind = (id: string, kind: ExclusionKind) => {
    const inList = kind === 'avoid' ? avoidIds : preferNotIds;
    if (inList.includes(id)) {
      if (kind === 'avoid') setAvoidIds(avoidIds.filter((i) => i !== id));
      else setPreferNotIds(preferNotIds.filter((i) => i !== id));
      return;
    }
    if (avoidIds.length + preferNotIds.length >= MAX_EXCLUSIONS && !avoidIds.includes(id) && !preferNotIds.includes(id)) {
      setCustomMessage(`You can add up to ${MAX_EXCLUSIONS} ingredients.`);
      return;
    }
    if (kind === 'avoid') {
      setAvoidIds([...avoidIds, id]);
      setPreferNotIds(preferNotIds.filter((i) => i !== id));
    } else {
      setPreferNotIds([...preferNotIds, id]);
      setAvoidIds(avoidIds.filter((i) => i !== id));
    }
  };

  const removeIngredient = (id: string) => {
    setAvoidIds(avoidIds.filter((i) => i !== id));
    setPreferNotIds(preferNotIds.filter((i) => i !== id));
  };

  const addCustomIngredient = () => {
    const resolved = resolveIngredientInput(customText, knownIngredients);
    if (!resolved) {
      setCustomMessage('Type an ingredient name first.');
      return;
    }
    if (avoidIds.length + preferNotIds.length >= MAX_EXCLUSIONS && !avoidIds.includes(resolved.id) && !preferNotIds.includes(resolved.id)) {
      setCustomMessage(`You can add up to ${MAX_EXCLUSIONS} ingredients.`);
      return;
    }
    // If it is already in the other list, an allergy always wins over a preference.
    if (customKind === 'preferNot' && avoidIds.includes(resolved.id)) {
      setCustomMessage(`${resolved.label} is already in your "need to avoid" list, which takes priority.`);
      setCustomText('');
      return;
    }
    if (isCustomId(resolved.id)) {
      setCustomLabels((prev) => ({ ...prev, [resolved.id]: resolved.label }));
    }
    if (customKind === 'avoid') {
      setAvoidIds((prev) => (prev.includes(resolved.id) ? prev : [...prev, resolved.id]));
      setPreferNotIds((prev) => prev.filter((i) => i !== resolved.id));
    } else {
      setPreferNotIds((prev) => (prev.includes(resolved.id) ? prev : [...prev, resolved.id]));
    }
    setCustomMessage(null);
    setCustomText('');
  };

  /** Profile fields for the exclusion step. `excludedIngredients` stays the union of both lists. */
  const exclusionFields = {
    excludedIngredients: unionExcluded(avoidIds, preferNotIds),
    avoidIngredients: avoidIds,
    preferNotIngredients: preferNotIds,
    customIngredientLabels: Object.fromEntries(
      Object.entries(customLabels).filter(([id]) => avoidIds.includes(id) || preferNotIds.includes(id))
    ),
  };

  const handleNext = () => {
    if (currentStep < totalSteps - 1) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    } else {
      navigate('/welcome');
    }
  };

  // Google Sign-In & Completion Handler
  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const userSession = await signInWithGoogleService();
      setUser(userSession);
      updateProfile({
        skinType: skinType ?? undefined,
        concerns: selectedConcerns,
        sensitive,
        skinReactivity: reactivityUnsure ? 'sometimes' : skinReactivity,
        experienceLevel: experienceUnsure ? 'beginner' : experience,
        ...exclusionFields,
        pregnancyOrNursing,
        age: ageNumber,
        gender: gender ?? undefined,
        isOnboarded: true,
      });
      navigate('/today');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed';
      if (
        msg.includes('auth/popup-closed-by-user') ||
        msg.includes('auth/cancelled-popup-request')
      ) {
        setAuthError(null);
      } else {
        setAuthError(msg);
      }
    } finally {
      setAuthLoading(false);
    }
  };

  // For users who are already authenticated
  const handleCompleteSignedIn = () => {
    updateProfile({
      skinType: skinType ?? undefined,
      concerns: selectedConcerns,
      sensitive,
      skinReactivity: reactivityUnsure ? 'sometimes' : skinReactivity,
      experienceLevel: experienceUnsure ? 'beginner' : experience,
      ...exclusionFields,
      pregnancyOrNursing,
      age: ageNumber,
      gender: gender ?? undefined,
      isOnboarded: true,
    });
    navigate('/today');
  };

  // Safe fallback for dev/test environments without Firebase keys
  const handleDevBypass = () => {
    updateProfile({
      skinType: skinType ?? undefined,
      concerns: selectedConcerns,
      sensitive,
      skinReactivity: reactivityUnsure ? 'sometimes' : skinReactivity,
      experienceLevel: experienceUnsure ? 'beginner' : experience,
      ...exclusionFields,
      pregnancyOrNursing,
      age: ageNumber,
      gender: gender ?? undefined,
      isOnboarded: true,
    });
    // Without this the route guard (user || guest || local-only) sends the visitor straight back
    useStore.getState().enterLocalMode();
    navigate('/today');
  };

  return (
    <div className="max-w-2xl mx-auto py-6 sm:py-10">
      {/* Progress Bar & Header */}
      <div className="space-y-4 mb-8">
        <div className="flex items-center justify-between text-xs text-cocoa-500 font-medium">
          <button
            onClick={handleBack}
            className="flex items-center gap-1.5 text-cocoa-600 hover:text-cocoa-900 transition-colors focus:outline-none"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
          <span>
            {currentStep === 6
              ? 'Final Step • Sign In'
              : `Step ${currentStep + 1} of ${totalSteps}`}
          </span>
        </div>

        <div className="w-full h-1.5 bg-cream-200 rounded-full overflow-hidden">
          <div
            className="h-full bg-rose-500 rounded-full transition-all duration-300 ease-out"
            style={{ width: `${((currentStep + 1) / totalSteps) * 100}%` }}
          />
        </div>
      </div>

      {/* Step Content */}
      <div className="card-editorial p-6 sm:p-8 space-y-6">
        {/* Step 0: Skin Type */}
        {currentStep === 0 && (
          <div className="space-y-6 animate-fade-in">
            <div>
              <span className="text-xs uppercase tracking-widest text-rose-600 font-semibold">About you</span>
              <h2 className="font-editorial text-2xl text-cocoa-900 mt-1">Age and gender</h2>
              <p className="text-sm text-cocoa-600 mt-2">
                We use these to tailor advice. Both are needed to build your routine.
              </p>
            </div>

            <div>
              <label htmlFor="quiz-age" className="block text-sm font-semibold text-cocoa-800 mb-1">
                How old are you?
              </label>
              <p className="text-xs text-cocoa-600 mb-2">Purpose: to choose which active ingredients suit you.</p>
              <input
                id="quiz-age"
                type="number"
                inputMode="numeric"
                min={13}
                max={120}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="Years"
                className="w-32 rounded-lg border border-lavender-200 bg-white px-3 py-2 text-sm text-cocoa-900"
              />
              {age !== '' && !isAgeValid && (
                <p className="text-xs text-rose-700 mt-2">Enter an age between 13 and 120.</p>
              )}
              {isAgeValid && ageNumber < 18 && (
                <p className="text-xs text-cocoa-700 mt-2 leading-relaxed">
                  Some strong treatments, such as retinoids, are not recommended under 18. Please check with a parent or doctor before using active treatments.
                </p>
              )}
              <div className="mt-3">
                <details className="rounded-lg border border-lavender-200 bg-white/70 px-3 py-2 text-xs text-cocoa-700">
                  <summary className="cursor-pointer font-semibold text-cocoa-800">Why we ask</summary>
                  <p className="mt-2 leading-relaxed">Some strong ingredients, such as retinoids, are not recommended for everyone. Age is one factor in whether an ingredient is suitable, so we use it to tailor your advice.</p>
                </details>
              </div>
            </div>

            <fieldset>
              <legend className="block text-sm font-semibold text-cocoa-800 mb-1">
                How would you describe your gender?
              </legend>
              <p className="text-xs text-cocoa-600 mb-1">Purpose: to tailor your advice on how your skin behaves.</p>
              <p className="text-xs text-cocoa-600 mb-3">Your answer is not used to assume your hormone levels.</p>
              <div className="mb-3">
                <details className="rounded-lg border border-lavender-200 bg-white/70 px-3 py-2 text-xs text-cocoa-700">
                  <summary className="cursor-pointer font-semibold text-cocoa-800">Why we ask</summary>
                  <p className="mt-2 leading-relaxed">Gender does not tell us anyone's hormone levels, so we don't assume them from it. Skin behaviour is what we tailor advice to, and you can tell us directly about any cycle-linked breakouts elsewhere in the quiz. We don't share this answer.</p>
                </details>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {GENDER_OPTIONS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={gender === option.id}
                    onClick={() => setGender(option.id)}
                    className={`p-3 rounded-xl text-left border text-sm transition-all ${gender === option.id
                      ? 'border-lavender-700 bg-lavender-100'
                      : 'border-lavender-200 bg-white hover:border-lavender-400'
                      }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
        )}

        {currentStep === 1 && (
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
                    className={`p-4 rounded-2xl text-left border transition-all ${isSelected
                      ? 'bg-lavender-50/90 border-lavender-400 ring-1 ring-lavender-400 shadow-2xs'
                      : 'bg-white/80 border-cream-200 hover:border-cream-300 hover:bg-cream-50'
                      }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm text-cocoa-900">{st.label}</span>
                      {isSelected && <Check className="w-4 h-4 text-lavender-700 stroke-[3]" />}
                    </div>
                    <p className="text-xs text-cocoa-500 mt-1.5 leading-relaxed">{st.desc}</p>
                  </button>
                );
              })}
              <button
                type="button"
                aria-pressed={skinUnsure}
                onClick={() => {
                  setSkinType(null);
                  setSkinUnsure(true);
                }}
                className={`p-4 rounded-2xl text-left border transition-all sm:col-span-2 ${skinUnsure
                  ? 'bg-lavender-50/90 border-lavender-400 ring-1 ring-lavender-400 shadow-2xs'
                  : 'bg-white/80 border-cream-200 hover:border-cream-300 hover:bg-cream-50'
                  }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm text-cocoa-900">Not sure yet</span>
                  {skinUnsure && <Check className="w-4 h-4 text-lavender-700 stroke-[3]" />}
                </div>
                <p className="text-xs text-cocoa-500 mt-1.5 leading-relaxed">
                  Skip for now. Products won't be filtered by skin type until you choose one in Settings.
                </p>
              </button>
            </div>
          </div>
        )}

        {/* Step 1: Main Concerns */}
        {currentStep === 2 && (
          <div className="space-y-4 animate-fade-in">
            <div>
              <div className="flex items-center justify-between">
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
              <p className="text-xs sm:text-sm text-cocoa-500 mt-1 leading-relaxed whitespace-nowrap">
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
                    className={`p-4 rounded-2xl text-left border transition-all ${isSelected
                      ? 'bg-lavender-50/90 border-lavender-400 ring-1 ring-lavender-400 shadow-2xs'
                      : isMaxReached
                        ? 'bg-white/60 border-cream-200/70 opacity-75 hover:opacity-100 hover:border-cream-300 hover:bg-cream-50 cursor-pointer'
                        : 'bg-white/80 border-cream-200 hover:border-cream-300 hover:bg-cream-50'
                      }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm text-cocoa-900">{c.label}</span>
                      {isSelected && <Check className="w-4 h-4 text-lavender-700 stroke-[3]" />}
                    </div>
                    <p className="text-xs text-cocoa-500 mt-1.5 leading-relaxed">{c.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 2: Skin Reactivity & Ingredient Experience */}
        {currentStep === 3 && (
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
                  aria-pressed={reactivityUnsure}
                  onClick={() => setReactivityUnsure(true)}
                  className={`p-4 rounded-2xl text-left border transition-all sm:col-span-3 ${reactivityUnsure
                    ? 'bg-lavender-50/90 border-lavender-400 ring-1 ring-lavender-400 shadow-2xs'
                    : 'bg-white/80 border-cream-200 hover:border-cream-300 hover:bg-cream-50'
                    }`}
                >
                  <span className="font-semibold text-sm text-cocoa-900">Not sure</span>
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
                  className={`p-4 rounded-2xl text-left border transition-all ${skinReactivity === 'rarely'
                    ? 'bg-lavender-50/90 border-lavender-400 ring-1 ring-lavender-400 shadow-2xs'
                    : 'bg-white/80 border-cream-200 hover:border-cream-300 hover:bg-cream-50'
                    }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm text-cocoa-900">Rarely reacts</span>
                    {skinReactivity === 'rarely' && !reactivityUnsure && <Check className="w-4 h-4 text-lavender-700 stroke-[3]" />}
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
                  className={`p-4 rounded-2xl text-left border transition-all ${skinReactivity === 'sometimes'
                    ? 'bg-lavender-50/90 border-lavender-400 ring-1 ring-lavender-400 shadow-2xs'
                    : 'bg-white/80 border-cream-200 hover:border-cream-300 hover:bg-cream-50'
                    }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm text-cocoa-900">Sometimes reacts</span>
                    {skinReactivity === 'sometimes' && !reactivityUnsure && <Check className="w-4 h-4 text-lavender-700 stroke-[3]" />}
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
                  className={`p-4 rounded-2xl text-left border transition-all ${skinReactivity === 'easily'
                    ? 'bg-lavender-50/90 border-lavender-400 ring-1 ring-lavender-400 shadow-2xs'
                    : 'bg-white/80 border-cream-200 hover:border-cream-300 hover:bg-cream-50'
                    }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm text-cocoa-900">Reacts easily</span>
                    {skinReactivity === 'easily' && !reactivityUnsure && <Check className="w-4 h-4 text-lavender-700 stroke-[3]" />}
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
                  aria-pressed={experienceUnsure}
                  onClick={() => setExperienceUnsure(true)}
                  className={`p-4 rounded-2xl text-left border transition-all sm:col-span-3 ${experienceUnsure
                    ? 'bg-lavender-50/90 border-lavender-400 ring-1 ring-lavender-400 shadow-2xs'
                    : 'bg-white/80 border-cream-200 hover:border-cream-300 hover:bg-cream-50'
                    }`}
                >
                  <span className="font-semibold text-sm text-cocoa-900">Not sure</span>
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
                    className={`p-4 rounded-2xl text-left border transition-all ${experience === exp.id
                      ? 'bg-lavender-50/90 border-lavender-400 ring-1 ring-lavender-400 shadow-2xs'
                      : 'bg-white/80 border-cream-200 hover:border-cream-300 hover:bg-cream-50'
                      }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm text-cocoa-900">{exp.label}</span>
                      {experience === exp.id && <Check className="w-4 h-4 text-lavender-700 stroke-[3]" />}
                    </div>
                    <p className="text-xs text-cocoa-500 mt-1.5 leading-relaxed">{exp.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Step 5: Ingredient exclusions */}
        {currentStep === 4 && (
          <div className="space-y-4 animate-fade-in">
            <div>
              <span className="text-xs uppercase tracking-widest text-rose-600 font-semibold">
                Exclusions
              </span>
              <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-cocoa-900 mt-1">
                Which ingredients should we keep out of your routine?
              </h2>
              <p className="text-xs sm:text-sm text-cocoa-500 mt-1 leading-relaxed">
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
              <div className="mt-2 text-xs text-cocoa-400 flex items-start gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 text-cocoa-400 shrink-0 mt-0.5" />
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
                    className={`p-4 rounded-2xl border transition-all text-left flex flex-col justify-between ${isAvoid
                      ? 'bg-rose-50/80 border-rose-300 ring-1 ring-rose-300 shadow-2xs'
                      : isPrefer
                        ? 'bg-lavender-50/90 border-lavender-400 ring-1 ring-lavender-400 shadow-2xs'
                        : 'bg-white/80 border-cream-200 hover:border-cream-300 hover:bg-cream-50'
                      }`}
                  >
                    <div>
                      <span className="font-semibold text-sm text-cocoa-900">{item.label}</span>
                      <p className="text-xs text-cocoa-500 mt-1.5 leading-relaxed">{item.desc}</p>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={`${item.label} exclusion type`}>
                      <button
                        type="button"
                        aria-pressed={isAvoid}
                        onClick={() => setIngredientKind(item.id, 'avoid')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-medium border cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 ${isAvoid
                          ? 'bg-rose-600 border-rose-600 text-white'
                          : 'bg-white border-cream-300 text-cocoa-700 hover:border-rose-300'
                          }`}
                      >
                        {isAvoid && <Check className="w-3 h-3 stroke-[3]" />}
                        Need to avoid
                      </button>
                      <button
                        type="button"
                        aria-pressed={isPrefer}
                        onClick={() => setIngredientKind(item.id, 'preferNot')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-medium border cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-lavender-400 ${isPrefer
                          ? 'bg-lavender-700 border-lavender-700 text-white'
                          : 'bg-white border-cream-300 text-cocoa-700 hover:border-lavender-400'
                          }`}
                      >
                        {isPrefer && <Check className="w-3 h-3 stroke-[3]" />}
                        Prefer not to use
                      </button>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-cream-100/90">
                      <button
                        type="button"
                        onClick={() => toggleExpandedIngredient(item.id)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-lavender-700 hover:text-lavender-900 focus:outline-none transition-colors cursor-pointer"
                        aria-expanded={isExpanded}
                      >
                        <span>{isExpanded ? 'Hide details' : 'Learn more'}</span>
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>

                      {isExpanded && (
                        <div className="mt-2.5 p-3 rounded-xl bg-white/95 border border-cream-200/90 text-xs space-y-2 animate-fade-in shadow-2xs">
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
                <p className="text-xs text-cocoa-500 mt-1 leading-relaxed">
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
              <p className="text-[11px] text-cocoa-400 leading-relaxed">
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
                      <p className="text-xs text-cocoa-400">None</p>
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
        )}

        {/* Step 4: Profile Review & Health Advisories */}
        {currentStep === 5 && (
          <div className="space-y-6 animate-fade-in">
            <div>
              <span className="text-xs uppercase tracking-widest text-rose-600 font-semibold">
                Profile Confirmation
              </span>
              <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-cocoa-900 mt-1">
                Review your skin profile
              </h2>
              <p className="text-xs sm:text-sm text-cocoa-500 mt-1 leading-relaxed">
                Review your profile before we formulate your customized morning and evening routine.
              </p>
            </div>

            {/* Profile Summary Fields */}
            <div className="space-y-2.5">
              {[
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
              ].map((item) => (
                <div
                  key={item.field}
                  className="p-4 rounded-2xl bg-white/85 border border-cream-200/90 hover:border-cream-300 transition-all flex items-center justify-between gap-3 shadow-2xs"
                >
                  <div className="flex-1 min-w-0">
                    <span className="text-[11px] uppercase tracking-wider font-semibold text-rose-600 block">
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

            {/* Pregnancy and Breastfeeding Guidance (Optional) */}
            <div className="p-5 sm:p-6 rounded-2xl bg-white/90 border border-cream-200/90 shadow-2xs space-y-3">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase tracking-widest text-rose-600 font-semibold">
                    Health Guidance
                  </span>
                  <span className="text-[11px] font-medium text-cocoa-500 bg-cream-100/80 px-2 py-0.5 rounded-full border border-cream-200">
                    Optional
                  </span>
                </div>
                <h3 className="font-editorial text-lg sm:text-xl font-semibold text-cocoa-900 mt-1">
                  Are you currently pregnant, planning pregnancy, or breastfeeding?
                </h3>
                <p className="text-xs sm:text-sm text-cocoa-600 mt-1.5 leading-relaxed">
                  If yes, we will flag or leave out ingredients such as retinoids from your routine. Our products are not tested on pregnant or breastfeeding people, so please talk to your doctor or healthcare practitioner before starting any new skincare product or ingredient.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setPregnancyOrNursing(true)}
                  className={`p-4 rounded-xl text-left border transition-all cursor-pointer ${pregnancyOrNursing
                    ? 'bg-lavender-50/90 border-lavender-400 ring-1 ring-lavender-400 shadow-2xs'
                    : 'bg-white/80 border-cream-200 hover:border-cream-300 hover:bg-cream-50'
                    }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-xs sm:text-sm text-cocoa-900">
                      Yes, apply safety guidance
                    </span>
                    {pregnancyOrNursing && <Check className="w-4 h-4 text-lavender-700 stroke-[3]" />}
                  </div>
                  <p className="text-[11px] text-cocoa-500 mt-1 leading-relaxed">
                    Applies retinoid advisories and prioritizes pregnancy-safe active alternatives.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setPregnancyOrNursing(false)}
                  className={`p-4 rounded-xl text-left border transition-all cursor-pointer ${!pregnancyOrNursing
                    ? 'bg-lavender-50/90 border-lavender-400 ring-1 ring-lavender-400 shadow-2xs'
                    : 'bg-white/80 border-cream-200 hover:border-cream-300 hover:bg-cream-50'
                    }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-xs sm:text-sm text-cocoa-900">
                      No / Not applicable
                    </span>
                    {!pregnancyOrNursing && <Check className="w-4 h-4 text-lavender-700 stroke-[3]" />}
                  </div>
                  <p className="text-[11px] text-cocoa-500 mt-1 leading-relaxed">
                    Standard active formulations without pregnancy-specific exclusions.
                  </p>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Step 5: Ritual Ready Celebration & Google Sign-In */}
        {currentStep === 6 && (
          <div className="space-y-6 animate-fade-in text-center">
            {/* Header / Celebration */}
            <div className="space-y-2">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-rose-100 text-rose-600 mb-1 shadow-2xs">
                <Sparkles className="w-6 h-6" />
              </div>
              <div>
                <span className="text-xs uppercase tracking-widest text-rose-600 font-semibold">
                  Personal Ritual Ready
                </span>
                <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-cocoa-900 mt-1">
                  Your Personal Skin Ritual is Ready
                </h2>
                <p className="text-xs sm:text-sm text-cocoa-500 max-w-md mx-auto mt-1 leading-relaxed">
                  We’ve analyzed your profile and built a science-backed morning and evening routine tailored to your skin barrier.
                </p>
              </div>
            </div>

            {/* Ritual Calibration Summary */}
            <div className="p-5 rounded-3xl bg-cream-50/80 border border-cream-200/80 space-y-4 text-left">
              <div className="flex items-center justify-between pb-3 border-b border-cream-200/60">
                <span className="text-xs font-semibold text-cocoa-800 uppercase tracking-wider">
                  Calibrated For You
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-lavender-700 bg-lavender-50 px-2.5 py-0.5 rounded-full border border-lavender-200">
                  <ShieldCheck className="w-3.5 h-3.5 text-lavender-600" />
                  Verified Conflict-Free
                </span>
              </div>

              {/* Badges */}
              <div className="flex flex-wrap gap-2">
                <span className="px-3 py-1 rounded-full text-xs font-medium bg-rose-100/70 text-rose-900 border border-rose-200/70 capitalize">
                  🌸 {skinType} Skin
                </span>
                {selectedConcerns.map((c) => (
                  <span
                    key={c}
                    className="px-3 py-1 rounded-full text-xs font-medium bg-lavender-100/70 text-lavender-900 border border-lavender-200/70 capitalize"
                  >
                    🎯 {c.replace('-', ' ')}
                  </span>
                ))}
                <span className="px-3 py-1 rounded-full text-xs font-medium bg-lavender-100/70 text-lavender-900 border border-lavender-200/70">
                  {skinReactivity === 'easily'
                    ? '🌿 Ultra-Gentle Barrier Pace'
                    : skinReactivity === 'sometimes'
                      ? '🌿 Sensitive Planning Mode'
                      : '⚡ Standard Active Cadence'}
                </span>
                <span className="px-3 py-1 rounded-full text-xs font-medium bg-cream-200/70 text-cocoa-800 border border-cream-300/70 capitalize">
                  {experience === 'intermediate' ? 'Some' : experience} Experience
                </span>
                {pregnancyOrNursing && (
                  <span className="px-3 py-1 rounded-full text-xs font-medium bg-amber-100/80 text-amber-900 border border-amber-200/80">
                    🤰 Retinoid-Safe Filter Active
                  </span>
                )}
              </div>

              {/* Ritual Features */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-left">
                <div className="p-4 rounded-2xl bg-white/80 border border-cream-200 hover:border-cream-300 hover:bg-cream-50 text-xs transition-all">
                  <div className="flex items-center gap-1.5 font-semibold text-cocoa-900 mb-1">
                    <Sun className="w-4 h-4 text-amber-500" />
                    <span>AM Defense</span>
                  </div>
                  <p className="text-xs text-cocoa-500 leading-relaxed">
                    Hydration, antioxidant protection & UV barrier
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-white/80 border border-cream-200 hover:border-cream-300 hover:bg-cream-50 text-xs transition-all">
                  <div className="flex items-center gap-1.5 font-semibold text-cocoa-900 mb-1">
                    <Moon className="w-4 h-4 text-lavender-600" />
                    <span>PM Recovery</span>
                  </div>
                  <p className="text-xs text-cocoa-500 leading-relaxed">
                    Targeted active treatment & lipid barrier renewal
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-white/80 border border-cream-200 hover:border-cream-300 hover:bg-cream-50 text-xs transition-all">
                  <div className="flex items-center gap-1.5 font-semibold text-cocoa-900 mb-1">
                    <Calendar className="w-4 h-4 text-rose-500" />
                    <span>Weekly Cadence</span>
                  </div>
                  <p className="text-xs text-cocoa-500 leading-relaxed">
                    Rest nights & alternating active cycling
                  </p>
                </div>
              </div>
            </div>

            {/* Google Sign-In Card */}
            <div className="p-6 rounded-3xl bg-white/80 border border-cream-200/90 shadow-2xs space-y-4 text-center">
              {user ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-center gap-2 text-xs text-cocoa-700">
                    {user.photoURL ? (
                      <img src={user.photoURL} alt="" className="w-6 h-6 rounded-full" />
                    ) : (
                      <div className="w-6 h-6 rounded-full bg-rose-200 text-rose-800 text-[11px] font-bold flex items-center justify-center">
                        {(user.displayName || user.email || 'U')[0].toUpperCase()}
                      </div>
                    )}
                    <span>
                      Signed in as <strong className="text-cocoa-900">{user.displayName || user.email}</strong>
                    </span>
                  </div>
                  <p className="text-xs text-cocoa-500">
                    Your personalized skin ritual will be securely saved to your account.
                  </p>
                  <button
                    type="button"
                    onClick={handleCompleteSignedIn}
                    className="w-full btn-primary text-sm py-3 justify-center shadow-xs cursor-pointer"
                  >
                    <span>Unlock & View My Routine</span>
                    <ArrowRight className="w-4 h-4 ml-1" />
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-cocoa-800">
                    <Lock className="w-3.5 h-3.5 text-rose-500" />
                    <span>Sign in with Google to unlock your routine</span>
                  </div>
                  <p className="text-xs text-cocoa-500 max-w-sm mx-auto leading-relaxed">
                    Connecting your Google account securely saves your custom schedule, shelf products, and skin progress across all your devices.
                  </p>

                  {authError && (
                    <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs text-left flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                      <span>{authError}</span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={authLoading}
                    className="w-full flex items-center justify-center gap-3 px-5 py-3 rounded-2xl bg-white border border-cream-300 text-cocoa-900 font-medium shadow-2xs hover:bg-cream-50 hover:border-cream-400 hover:shadow-xs transition-all disabled:opacity-60 cursor-pointer text-sm"
                  >
                    {authLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-rose-500" />
                        <span>Connecting with Google...</span>
                      </>
                    ) : (
                      <>
                        <GoogleIcon />
                        <span>Sign in with Google</span>
                      </>
                    )}
                  </button>

                  {!isFirebaseConfigured() && (
                    <button
                      type="button"
                      onClick={handleDevBypass}
                      className="text-xs text-cocoa-500 underline hover:text-cocoa-800 pt-1 block mx-auto cursor-pointer"
                    >
                      Firebase keys not configured — Continue in local mode
                    </button>
                  )}

                  <p className="text-[11px] text-cocoa-400">
                    Secure authentication via Google Firebase • Zero spam
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Navigation Buttons */}
        <div className="flex items-center justify-between pt-4 border-t border-cream-100">
          <button
            type="button"
            onClick={handleBack}
            className="btn-ghost text-xs"
          >
            Back
          </button>
          {currentStep < totalSteps - 1 && (
            <button
              type="button"
              onClick={handleNext}
              disabled={(currentStep === 0 && !isAboutComplete) || (currentStep === 1 && !hasSkinAnswer)}
              className="btn-primary text-xs px-6 py-2.5 disabled:opacity-50 disabled:pointer-events-none"
            >
              <span>
                {currentStep === 0 && !isAboutComplete
                  ? 'Add Age and Gender'
                  : currentStep === 1 && !hasSkinAnswer
                    ? 'Select Skin Type'
                    : currentStep === totalSteps - 2
                      ? 'Generate My Ritual'
                      : 'Continue'}
              </span>
              {currentStep === totalSteps - 2 ? (
                <Sparkles className="w-4 h-4 text-rose-200" />
              ) : (
                <ArrowRight className="w-4 h-4" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Skin Type Identification Modal */}
      <Modal
        isOpen={isSkinGuideOpen}
        onClose={() => setIsSkinGuideOpen(false)}
        title="Identifying Your Skin Type"
        maxWidth="xl"
      >
        <div className="space-y-3 text-cocoa-800 text-xs sm:text-[13px] leading-relaxed">
          {/* Bare-Face Test */}
          <div className="p-3 sm:p-3.5 rounded-2xl bg-slate-50/80 border border-slate-200/90 space-y-1.5">
            <h4 className="font-semibold text-sm text-cocoa-900 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-lavender-700 shrink-0" />
              Bare-Face Observation (a starting point)
            </h4>
            <p className="text-cocoa-600 text-xs">
              Wash your face with a gentle, non-stripping cleanser and gently pat dry. Leave your skin completely bare without any serums, toners, or moisturisers for 30–60 minutes, then check how it feels. This is a rough guide, not a diagnosis. Weather, sleep, and recent products can change how skin feels, so you can repeat it on another day:
            </p>
            <ul className="space-y-1 pt-0.5 text-xs text-cocoa-700">
              <li className="flex items-start gap-1.5">
                <span className="font-semibold text-cocoa-900 shrink-0">Balanced / Normal:</span>
                <span>Feels comfortable, supple, and smooth with no taut tightness or greasy shine.</span>
              </li>
              <li className="flex items-start gap-1.5">
                <span className="font-semibold text-cocoa-900 shrink-0">Dry:</span>
                <span>Feels tight, parched, or rough, especially when smiling; may show flakiness.</span>
              </li>
              <li className="flex items-start gap-1.5">
                <span className="font-semibold text-cocoa-900 shrink-0">Oily:</span>
                <span>Looks visibly shiny and feels slick with excess sebum all across the face.</span>
              </li>
              <li className="flex items-start gap-1.5">
                <span className="font-semibold text-cocoa-900 shrink-0">Combination:</span>
                <span>Produces shine along the T-zone (forehead, nose, chin), while cheeks remain normal or dry.</span>
              </li>
            </ul>
          </div>

          {/* Skin Type vs Temporary Skin Condition */}
          <div className="p-3 sm:p-3.5 rounded-2xl bg-lavender-50/80 border border-lavender-200/90 space-y-1.5">
            <h4 className="font-semibold text-sm text-cocoa-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-lavender-700 shrink-0" />
              Skin Type vs. Temporary Skin Conditions
            </h4>
            <p className="text-cocoa-700 text-xs">
              It is easy to confuse your baseline <strong>skin type</strong> with temporary <strong>skin conditions</strong>:
            </p>
            <ul className="space-y-1.5 text-xs text-cocoa-700">
              <li className="flex items-start gap-1.5">
                <span className="font-bold text-lavender-800 shrink-0">•</span>
                <span>
                  <strong>Skin Type:</strong> Your genetic baseline for natural sebum (oil) production.
                </span>
              </li>
              <li className="flex items-start gap-1.5">
                <span className="font-bold text-lavender-800 shrink-0">•</span>
                <span>
                  <strong>Dehydration is a condition, not a type:</strong> Dehydrated skin lacks <em>water</em>, while dry skin lacks <em>oil</em>. For instance, oily skin can still experience dehydration if the skin barrier is stressed, feeling tight or flaky while simultaneously producing excess sebum to protect itself.
                </span>
              </li>
            </ul>
          </div>

          {/* Not a Diagnosis Notice */}
          <div className="p-3 sm:p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200/90 flex items-start gap-2.5 text-xs text-amber-950">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold block mb-0.5">Skin type is not a medical diagnosis</span>
              <p className="text-amber-800 leading-relaxed text-xs">
                Your skin is dynamic, not permanent. It naturally adapts and changes over time with shifting seasons, weather, humidity, hormonal cycles, age, and lifestyle. You can always update your skin profile in Settings as your skin evolves.
              </p>
            </div>
          </div>

          {/* Back to Quiz Action */}
          <div className="pt-1 flex justify-end">
            <button
              type="button"
              onClick={() => setIsSkinGuideOpen(false)}
              className="px-5 py-2 rounded-full text-xs font-semibold bg-cocoa-900 text-white hover:bg-cocoa-800 transition-colors shadow-2xs"
            >
              Back to Quiz
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};