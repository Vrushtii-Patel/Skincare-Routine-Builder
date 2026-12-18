import React from 'react';
import { CareFields } from '../../../components/safety/CareFields';
import type { QuizState } from '../useQuizState';

export const QuizStep5: React.FC<{ quiz: QuizState }> = ({ quiz }) => {
    const { care, setCare } = quiz;
    return (
        <div className="space-y-5 animate-fade-in">
            <div>
                <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-cocoa-900">
                    What is your skin dealing with now?
                </h2>
                <p className="text-xs sm:text-sm text-cocoa-600 mt-1 leading-relaxed">
                    All optional. The first two answers matter most for safety. After setup, add products you
                    already own to your Shelf so we don't suggest duplicates.
                </p>
            </div>
            <CareFields value={care} onChange={setCare} />
        </div>
    );
};