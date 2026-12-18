import React, { useEffect, useRef } from 'react';
import { ArrowRight, Sparkles, ShieldCheck, AlertCircle } from 'lucide-react';
import { Modal } from '../components/ui/Modal';
import { useQuizState } from './quiz/useQuizState';
import { STEP_LABELS } from './quiz/quizConstants';
import { QuizStep0 } from './quiz/steps/QuizStep0';
import { QuizStep1 } from './quiz/steps/QuizStep1';
import { QuizStep2 } from './quiz/steps/QuizStep2';
import { QuizStep3 } from './quiz/steps/QuizStep3';
import { QuizStep4 } from './quiz/steps/QuizStep4';
import { QuizStep5 } from './quiz/steps/QuizStep5';
import { QuizStep6 } from './quiz/steps/QuizStep6';
import { QuizStep7 } from './quiz/steps/QuizStep7';

export const Quiz: React.FC = () => {
  const quiz = useQuizState();
  // When a step changes, the button that was focused is removed from the page. Move focus to the
  // new step's container so keyboard users stay in the flow and screen readers announce it.
  const stepRef = useRef<HTMLDivElement>(null);
  const isFirstStep = useRef(true);
  useEffect(() => {
    if (isFirstStep.current) {
      isFirstStep.current = false;
      return;
    }
    stepRef.current?.focus();
  }, [quiz.currentStep]);
  const { currentStep, hasSkinAnswer, age, gender, isAgeInvalid, isSkinGuideOpen, setIsSkinGuideOpen, totalSteps, handleNext, handleBack } = quiz;

  return (
    <main className="max-w-2xl mx-auto px-4 pb-6 sm:pb-10">
      <h1 className="sr-only">Skin profile quiz</h1>
      {/* Progress header: stays in view while a long step scrolls */}
      <div className="sticky top-0 z-30 -mx-4 px-4 py-3 mb-5 space-y-2 bg-cream-50/95 backdrop-blur-md">
        <div className="flex items-center justify-between gap-3 text-xs text-cocoa-600">
          <span aria-live="polite">
            Step {currentStep + 1} of {totalSteps}
            <span className="font-semibold text-cocoa-900">: {STEP_LABELS[currentStep]}</span>
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Quiz progress"
          aria-valuemin={1}
          aria-valuemax={totalSteps}
          aria-valuenow={currentStep + 1}
          aria-valuetext={STEP_LABELS[currentStep]}
          className="w-full h-1.5 bg-cream-200 rounded-full overflow-hidden"
        >
          <div
            className="h-full bg-rose-500 rounded-full transition-all duration-300 ease-out"
            style={{ width: `${((currentStep + 1) / totalSteps) * 100}%` }}
          />
        </div>
      </div>

      {/* Step Content */}
      <div ref={stepRef} tabIndex={-1} className="card-editorial p-6 sm:p-8 space-y-6 [&_h2]:break-words focus:outline-none">
        {quiz.currentStep === 0 && <QuizStep0 quiz={quiz} />}
        {quiz.currentStep === 1 && <QuizStep1 quiz={quiz} />}
        {quiz.currentStep === 2 && <QuizStep2 quiz={quiz} />}
        {quiz.currentStep === 3 && <QuizStep3 quiz={quiz} />}
        {quiz.currentStep === 4 && <QuizStep4 quiz={quiz} />}
        {quiz.currentStep === 5 && <QuizStep5 quiz={quiz} />}
        {quiz.currentStep === 6 && <QuizStep6 quiz={quiz} />}
        {quiz.currentStep === 7 && <QuizStep7 quiz={quiz} />}

        {/* Navigation Buttons */}
        <div className="sticky bottom-0 z-20 -mx-6 sm:-mx-8 px-6 sm:px-8 py-3 flex items-center justify-between gap-3 border-t border-cream-200 bg-white/95 backdrop-blur-md pb-[max(0.75rem,env(safe-area-inset-bottom))]">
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
              disabled={(currentStep === 0 && isAgeInvalid) || (currentStep === 1 && !hasSkinAnswer)}
              className="btn-primary text-xs px-6 py-2.5 disabled:opacity-50 disabled:pointer-events-none"
            >
              <span>
                {currentStep === 0 && isAgeInvalid
                  ? 'Fix or clear age'
                  : currentStep === 0 && age === '' && gender === null
                    ? 'Skip this step'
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
    </main>
  );
};