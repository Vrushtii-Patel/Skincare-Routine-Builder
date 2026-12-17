import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const auth = vi.hoisted(() => ({ emit: null as null | ((user: unknown) => void) }));

vi.mock('../services/signedInMarker', () => ({
    hasSignedInBefore: () => true,
    setSignedInBefore: () => undefined,
}));
vi.mock('../services/auth', () => ({
    subscribeToAuth: (cb: (user: unknown) => void) => {
        auth.emit = cb;
        return () => undefined;
    },
    signInWithGoogleService: vi.fn(),
    signOutService: vi.fn(),
}));
vi.mock('../services/db', () => ({
    fetchUserDataFromRemote: vi.fn(async () => null),
    syncUserDataToRemote: vi.fn(async () => true),
    pushUserDataChanges: vi.fn(async () => undefined),
    subscribeToUserData: vi.fn(() => () => undefined),
}));

import { App } from '../App';
import { useStore } from '../store/useStore';

const onboardedProfile = {
    skinType: 'dry' as const,
    concerns: [],
    sensitive: false,
    excludedIngredients: [],
    isOnboarded: true,
};
const onLanding = () => screen.queryAllByText(/try demo/i).length > 0;
// The auth listener is attached after the Firebase Auth chunk loads, so wait for it.
const waitForAuthListener = () => waitFor(() => expect(auth.emit).not.toBeNull());

function renderAt(path: string) {
    return render(
        <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }} initialEntries={[path]}>
            <App />
        </MemoryRouter>
    );
}

describe('route guard while the session is being restored', () => {
    beforeEach(() => {
        auth.emit = null;
        useStore.setState({
            user: null,
            isGuest: false,
            isLocalOnly: false,
            authReady: false,
            profile: onboardedProfile,
            products: [],
            checkIns: {},
        });
    });

    it('does not bounce a returning signed-in user to the landing page on refresh', async () => {
        renderAt('/shelf');
        expect(screen.getByText(/restoring your session/i)).toBeInTheDocument();
        expect(onLanding()).toBe(false);

        await waitForAuthListener();
        await act(async () => {
            auth.emit?.({ uid: 'u1', displayName: 'Ana', email: 'a@example.com' });
        });
        await waitFor(() => expect(screen.queryByText(/restoring your session/i)).toBeNull());
        expect(onLanding()).toBe(false);
        expect(useStore.getState().authReady).toBe(true);
    });

    it('still sends a visitor with no saved session to the landing page once Firebase answers', async () => {
        renderAt('/shelf');
        await waitForAuthListener();
        await act(async () => {
            auth.emit?.(null);
        });
        await waitFor(() => expect(onLanding()).toBe(true));
    });

    it('lets a local-only visitor (no Firebase keys) into the app', async () => {
        useStore.getState().enterLocalMode();
        renderAt('/shelf');
        await waitForAuthListener();
        await act(async () => {
            auth.emit?.(null);
        });
        await waitFor(() => expect(screen.queryByText(/restoring your session/i)).toBeNull());
        expect(onLanding()).toBe(false);
    });
});

describe('local-only mode', () => {
    it('is replaced by the account once the visitor signs in, and cleared on reset', () => {
        useStore.setState({ isLocalOnly: true, user: null });
        useStore.getState().setUser({ uid: 'u1', displayName: 'A', email: 'a@b.c' });
        expect(useStore.getState().isLocalOnly).toBe(false);

        useStore.getState().enterLocalMode();
        expect(useStore.getState().isLocalOnly).toBe(true);
        useStore.getState().resetLocalState();
        expect(useStore.getState().isLocalOnly).toBe(false);
    });
});