import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../../store/useStore';
import { SkinType, SkinConcern, SkinReactivity } from '../../types';
import { ReproductiveSelection } from '../../types';
import { getActiveStatuses, hasActiveStatus, normalizeSelection } from '../../lib/reproductivePolicy';
import { Gender } from '../../types';
import { pickCareAnswers, CareAnswers } from '../../components/safety/CareFields';
import { TREATMENT_OPTIONS } from '../../lib/carePolicy';
import { loadReferenceData } from '../../lib/loadData';
import { logError } from '../../lib/safeLog';
import { friendlySignInError, isCancelledSignIn } from '../../lib/signInErrors';
import { readLastUid, writeLastUid } from '../../lib/lastUid';
import { type ExclusionKind, MAX_EXCLUSIONS, getAvoidIds, getPreferNotIds, isCustomId, resolveIngredientInput, unionExcluded } from '../../lib/ingredientExclusions';

export function useQuizState() {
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
    const [reproductiveStatus, setReproductiveStatus] = useState<ReproductiveSelection[]>(
        profile.isOnboarded ? normalizeSelection(profile.reproductiveStatus ?? getActiveStatuses(profile)) : []
    );
    const pregnancyOrNursing = hasActiveStatus(reproductiveStatus);

    const [age, setAge] = useState<string>(
        profile.isOnboarded && profile.age ? String(profile.age) : ''
    );
    const [gender, setGender] = useState<Gender | null>(
        profile.isOnboarded && profile.gender ? profile.gender : null
    );
    const ageNumber = Number(age);
    const isAgeValid = age !== '' && Number.isInteger(ageNumber) && ageNumber >= 13 && ageNumber <= 120;
    // Age and gender are optional. A blank age is fine; a half-typed or out-of-range one blocks
    // Continue so the person never saves something they did not mean to.
    const isAgeInvalid = age !== '' && !isAgeValid;
    const aboutAnswers = {
        age: isAgeValid ? ageNumber : undefined,
        gender: gender ?? undefined,
    };

    const [care, setCare] = useState<CareAnswers>(() => pickCareAnswers(profile.isOnboarded ? profile : {}));
    const treatmentLabels = (care.currentTreatments ?? [])
        .map((t) => TREATMENT_OPTIONS.find((o) => o.id === t)?.label)
        .join(', ');

    const [authLoading, setAuthLoading] = useState(false);
    const [authError, setAuthError] = useState<string | null>(null);
    const [isSkinGuideOpen, setIsSkinGuideOpen] = useState(false);
    const [expandedIngredients, setExpandedIngredients] = useState<string[]>([]);

    const toggleExpandedIngredient = (id: string) => {
        setExpandedIngredients((prev) =>
            prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
        );
    };

    // Total 8 steps:
    // 0: About You (age, gender), 1: Skin Type, 2: Concerns, 3: Sensitivity & Experience,
    // 4: Exclusions, 5: Current care, 6: Review & Advisories, 7: Ritual Ready (Google Sign-In)
    const totalSteps = 8;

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

    React.useEffect(() => {
        // jsdom has no scrolling, hence the optional call
        document.documentElement.scrollTo?.({ top: 0 });
    }, [currentStep]);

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
            // Firebase is loaded only when the visitor actually signs in.
            const { signInWithGoogleService } = await import('../../services/auth');
            const userSession = await signInWithGoogleService();
            const store = useStore.getState();
            const lastUid = readLastUid();
            // Drop any leftover guest sample data or previous user's shelf before applying new quiz answers.
            if (store.isGuest || (lastUid && lastUid !== userSession.uid)) {
                store.resetLocalState();
            }
            writeLastUid(userSession.uid);
            setUser(userSession);
            updateProfile({
                skinType: skinType ?? undefined,
                concerns: selectedConcerns,
                sensitive,
                skinReactivity: reactivityUnsure ? 'sometimes' : skinReactivity,
                experienceLevel: experienceUnsure ? 'beginner' : experience,
                ...exclusionFields,
                ...care,
                reproductiveStatus,
                pregnancyOrNursing,
                ...aboutAnswers,
                isOnboarded: true,
            });
            navigate('/today');
        } catch (err: unknown) {
            if (isCancelledSignIn(err)) {
                setAuthError(null);
            } else {
                logError('Quiz sign-in', err);
                setAuthError(friendlySignInError(err));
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
            ...care,
            reproductiveStatus,
            pregnancyOrNursing,
            ...aboutAnswers,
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
            ...care,
            reproductiveStatus,
            pregnancyOrNursing,
            ...aboutAnswers,
            isOnboarded: true,
        });
        // Without this the route guard (user || guest || local-only) sends the visitor straight back
        useStore.getState().enterLocalMode();
        navigate('/today');
    };


    return {
        navigate,
        profile,
        updateProfile,
        user,
        setUser,
        currentStep,
        setCurrentStep,
        skinType,
        setSkinType,
        skinUnsure,
        setSkinUnsure,
        hasSkinAnswer,
        selectedConcerns,
        setSelectedConcerns,
        sensitive,
        setSensitive,
        skinReactivity,
        setSkinReactivity,
        reactivityUnsure,
        setReactivityUnsure,
        experienceUnsure,
        setExperienceUnsure,
        experience,
        setExperience,
        avoidIds,
        setAvoidIds,
        preferNotIds,
        setPreferNotIds,
        customLabels,
        setCustomLabels,
        customText,
        setCustomText,
        customKind,
        setCustomKind,
        customMessage,
        setCustomMessage,
        knownIngredients,
        reproductiveStatus,
        setReproductiveStatus,
        pregnancyOrNursing,
        age,
        setAge,
        gender,
        setGender,
        ageNumber,
        isAgeValid,
        isAgeInvalid,
        aboutAnswers,
        care,
        setCare,
        treatmentLabels,
        authLoading,
        setAuthLoading,
        authError,
        setAuthError,
        isSkinGuideOpen,
        setIsSkinGuideOpen,
        expandedIngredients,
        setExpandedIngredients,
        toggleExpandedIngredient,
        totalSteps,
        GENDER_OPTIONS,
        toggleConcern,
        setIngredientKind,
        removeIngredient,
        addCustomIngredient,
        exclusionFields,
        handleNext,
        handleBack,
        handleGoogleSignIn,
        handleCompleteSignedIn,
        handleDevBypass,
    };
}

export type QuizState = ReturnType<typeof useQuizState>;