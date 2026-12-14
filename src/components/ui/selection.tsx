import React from 'react';
import { Check } from 'lucide-react';

/** One selected and unselected treatment for every choice in the quiz and Settings. */
export const choiceClass = (selected: boolean): string =>
    `border transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-lavender-500 ${selected
        ? 'bg-lavender-50 border-lavender-500 ring-1 ring-lavender-500'
        : 'bg-white/80 border-cream-200 hover:border-lavender-300 hover:bg-cream-50'
    }`;

export const Tick: React.FC<{ on: boolean }> = ({ on }) =>
    on ? <Check aria-hidden="true" className="w-4 h-4 shrink-0 text-lavender-700 stroke-[3]" /> : null;