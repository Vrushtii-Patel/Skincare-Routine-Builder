import React from 'react';
import { ShieldCheck } from 'lucide-react';
import {
    FIELD_NOTES,
    RETENTION,
    WHAT_THE_APP_DOES_NOT_DO,
    WHERE_IT_LIVES,
    YOUR_CONTROLS,
} from '../../lib/privacyCopy';

const Block: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
    <section className="space-y-1.5">
        <h4 className="text-sm font-semibold text-cocoa-900">{title}</h4>
        <div className="text-xs text-cocoa-700 leading-relaxed space-y-1.5">{children}</div>
    </section>
);

/**
 * The full privacy explanation, used in Settings and on the public /privacy page.
 * All wording comes from lib/privacyCopy.ts.
 */
export const PrivacyDetails: React.FC = () => (
    <div className="space-y-5">
        <Block title="What we ask, and why">
            <ul className="space-y-2">
                {FIELD_NOTES.map((field) => (
                    <li key={field.id}>
                        <span className="font-semibold text-cocoa-900">{field.label}</span>
                        <span className="ml-1.5 text-[11px] uppercase tracking-wide text-cocoa-500">
                            {field.optional ? 'Optional' : 'Needed for your routine'}
                        </span>
                        <p>{field.why}</p>
                    </li>
                ))}
            </ul>
        </Block>

        <Block title="Where your answers are stored">
            <p>{WHERE_IT_LIVES.device}</p>
            <p>{WHERE_IT_LIVES.account}</p>
            <p>{WHERE_IT_LIVES.offline}</p>
        </Block>

        <Block title="How long we keep them">
            <p>{RETENTION}</p>
        </Block>

        <Block title="What the app does not do">
            <p>{WHAT_THE_APP_DOES_NOT_DO}</p>
        </Block>

        <Block title="Your controls">
            <ul className="list-disc pl-4 space-y-0.5">
                {YOUR_CONTROLS.map((item) => (
                    <li key={item}>{item}</li>
                ))}
            </ul>
        </Block>
    </div>
);

/** Small heading badge shared by the places that show the details. */
export const PrivacyHeading: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <span className="inline-flex items-center gap-1.5">
        <ShieldCheck className="w-4 h-4 text-sage-600" aria-hidden="true" />
        <span>{children}</span>
    </span>
);