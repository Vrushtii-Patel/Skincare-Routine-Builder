import { describe, it, expect } from 'vitest';
import { friendlySignInError, isCancelledSignIn } from '../signInErrors';

const fb = (code: string) => new Error(`Firebase: Error (${code}).`);

describe('friendlySignInError', () => {
    it('maps known Firebase codes to plain wording', () => {
        expect(friendlySignInError(fb('auth/network-request-failed'))).toMatch(/couldn't reach Google/);
        expect(friendlySignInError(fb('auth/popup-blocked'))).toMatch(/Allow pop-ups/);
        expect(friendlySignInError(fb('auth/too-many-requests'))).toMatch(/Wait a few minutes/);
    });

    it('never shows raw Firebase text, even for unknown codes', () => {
        const msg = friendlySignInError(fb('auth/internal-error'));
        expect(msg).toBe("Sign-in didn't work. Please try again in a moment.");
        expect(msg).not.toMatch(/Firebase|auth\//);
    });

    it('handles non-Error values without throwing', () => {
        expect(friendlySignInError(undefined)).toMatch(/didn't work/);
        expect(friendlySignInError('plain string')).toMatch(/didn't work/);
    });
});

describe('isCancelledSignIn', () => {
    it('treats a closed or cancelled popup as not an error', () => {
        expect(isCancelledSignIn(fb('auth/popup-closed-by-user'))).toBe(true);
        expect(isCancelledSignIn(fb('auth/cancelled-popup-request'))).toBe(true);
    });

    it('treats real failures as errors', () => {
        expect(isCancelledSignIn(fb('auth/network-request-failed'))).toBe(false);
    });
});