import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { PrivacyDetails, PrivacyHeading } from '../components/privacy/PrivacyDetails';

/** Public page (no sign-in needed) so people can read it before answering anything. */
export const Privacy: React.FC = () => (
    <main className="max-w-2xl mx-auto px-4 py-8 sm:py-12 space-y-6">
        <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-cocoa-700 hover:text-cocoa-900">
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Back
        </Link>
        <div className="card-editorial p-6 sm:p-8 space-y-5">
            <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-cocoa-900">
                <PrivacyHeading>Privacy and your data</PrivacyHeading>
            </h1>
            <p className="text-xs text-cocoa-600 leading-relaxed">
                This app asks about your skin and, optionally, some personal details. Here is what it does with your answers.
                You can change or delete them at any time in Settings.
            </p>
            <PrivacyDetails />
        </div>
    </main>
);
