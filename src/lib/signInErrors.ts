/**
 * Plain-language sign-in messages. Firebase error text is for developers; the person sees
 * only the wording below. Matching is by Firebase code, which appears in the error message.
 */

const MESSAGES: ReadonlyArray<readonly [code: string, message: string]> = [
    ['auth/network-request-failed', "We couldn't reach Google. Check your internet connection and try again."],
    ['auth/popup-blocked', 'Your browser blocked the sign-in window. Allow pop-ups for this site, then try again.'],
    ['auth/too-many-requests', 'Too many sign-in attempts. Wait a few minutes, then try again.'],
    ['auth/user-disabled', 'This account has been turned off.'],
    ['auth/unauthorized-domain', "Sign-in isn't available on this website yet. You can still try the demo."],
];

const FALLBACK = "Sign-in didn't work. Please try again in a moment.";

function messageText(error: unknown): string {
    return error instanceof Error ? error.message : String(error ?? '');
}

/** Closing the Google window on purpose is not an error, so nothing should be shown. */
export function isCancelledSignIn(error: unknown): boolean {
    const text = messageText(error);
    return text.includes('auth/popup-closed-by-user') || text.includes('auth/cancelled-popup-request');
}

/** The message to show for a failed sign-in. Never the raw error text. */
export function friendlySignInError(error: unknown): string {
    const text = messageText(error);
    const match = MESSAGES.find(([code]) => text.includes(code));
    return match ? match[1] : FALLBACK;
}