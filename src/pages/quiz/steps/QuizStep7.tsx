import React from 'react';
import { ArrowRight, Sparkles, ShieldCheck, Sun, Moon, Calendar, Lock, AlertCircle, Loader2 } from 'lucide-react';
import { isFirebaseConfigured } from '../../../services/firebaseConfig';
import { hasTreatment } from '../../../lib/carePolicy';
import { GoogleIcon } from '../quizConstants';
import type { QuizState } from '../useQuizState';

export const QuizStep7: React.FC<{ quiz: QuizState }> = ({ quiz }) => {
    const { profile, user, skinType, selectedConcerns, skinReactivity, experience, pregnancyOrNursing, care, authLoading, authError, handleGoogleSignIn, handleCompleteSignedIn, handleDevBypass } = quiz;
    return (
        <div className="space-y-6 animate-fade-in text-center">
            {/* Header / Celebration */}
            <div className="space-y-2">
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-rose-100 text-rose-700 mb-1 shadow-2xs">
                    <Sparkles className="w-6 h-6" />
                </div>
                <div>
                    <span className="text-xs uppercase tracking-widest text-rose-700 font-semibold">
                        Personal Ritual Ready
                    </span>
                    <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-cocoa-900 mt-1">
                        Your Personal Skin Ritual is Ready
                    </h2>
                    <p className="text-xs sm:text-sm text-cocoa-600 max-w-md mx-auto mt-1 leading-relaxed">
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
                        <ShieldCheck className="w-3.5 h-3.5 text-lavender-700" />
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
                            ⚠️ Pregnancy &amp; breastfeeding precautions on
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
                        <p className="text-xs text-cocoa-600 leading-relaxed">
                            Hydration, antioxidant protection & UV barrier
                        </p>
                    </div>
                    <div className="p-4 rounded-2xl bg-white/80 border border-cream-200 hover:border-cream-300 hover:bg-cream-50 text-xs transition-all">
                        <div className="flex items-center gap-1.5 font-semibold text-cocoa-900 mb-1">
                            <Moon className="w-4 h-4 text-lavender-700" />
                            <span>PM Recovery</span>
                        </div>
                        <p className="text-xs text-cocoa-600 leading-relaxed">
                            {care.skinIrritated || hasTreatment({ ...profile, ...care })
                                ? 'Gentle care alongside your skin barrier'
                                : 'Targeted active treatment & lipid barrier renewal'}
                        </p>
                    </div>
                    <div className="p-4 rounded-2xl bg-white/80 border border-cream-200 hover:border-cream-300 hover:bg-cream-50 text-xs transition-all">
                        <div className="flex items-center gap-1.5 font-semibold text-cocoa-900 mb-1">
                            <Calendar className="w-4 h-4 text-rose-500" />
                            <span>Weekly Cadence</span>
                        </div>
                        <p className="text-xs text-cocoa-600 leading-relaxed">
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
                        <p className="text-xs text-cocoa-600">
                            Your answers will be saved to your account in Google Firebase so they sync across your devices. You can edit or delete them any time in Settings.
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
                        <p className="text-xs text-cocoa-600 max-w-sm mx-auto leading-relaxed">
                            Signing in saves your answers, shelf products and check-ins to your account in Google Firebase so they sync across your devices. You can edit or delete them any time in Settings.
                        </p>

                        {authError && (
                            <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs text-left flex items-start gap-2">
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
                                className="text-xs text-cocoa-600 underline hover:text-cocoa-800 pt-1 block mx-auto cursor-pointer"
                            >
                                Firebase keys not configured — Continue in local mode
                            </button>
                        )}

                        <p className="text-[11px] text-cocoa-600">
                            Sign-in and storage are provided by Google Firebase.
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
};