import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { Welcome } from '../Welcome';
import { useStore } from '../../store/useStore';

const mocks = vi.hoisted(() => ({
    signInWithGoogleService: vi.fn(),
    fetchUserDataFromRemote: vi.fn(),
}));

vi.mock('../../services/auth', () => ({
    signInWithGoogleService: mocks.signInWithGoogleService,
}));
vi.mock('../../services/db', () => ({
    fetchUserDataFromRemote: mocks.fetchUserDataFromRemote,
}));

const session = { uid: 'user-1', displayName: 'Test', email: 't@example.com' };

function renderWelcome() {
    return render(
        <MemoryRouter initialEntries={['/welcome']}>
            <Routes>
                <Route path="/welcome" element={<Welcome />} />
                <Route path="/today" element={<div>today page</div>} />
                <Route path="/quiz" element={<div>quiz page</div>} />
            </Routes>
        </MemoryRouter>
    );
}

describe('Welcome page Log in button', () => {
    beforeEach(() => {
        mocks.signInWithGoogleService.mockReset();
        mocks.fetchUserDataFromRemote.mockReset();
        useStore.setState({ user: null, isGuest: false, isLocalOnly: false, products: [], checkIns: {} });
    });

    it('takes a returning account straight to Today with its saved routine', async () => {
        mocks.signInWithGoogleService.mockResolvedValue(session);
        mocks.fetchUserDataFromRemote.mockResolvedValue({
            profile: { concerns: ['acne'], sensitive: false, excludedIngredients: [], isOnboarded: true },
            products: [],
            checkIns: {},
            productDeletions: {},
            checkInDeletions: {},
        });

        renderWelcome();
        fireEvent.click(screen.getByRole('button', { name: /log in with google/i }));

        expect(await screen.findByText('today page')).toBeInTheDocument();
        expect(useStore.getState().profile.concerns).toEqual(['acne']);
        expect(useStore.getState().user?.uid).toBe('user-1');
    });

    it('sends a new account to the quiz and clears demo data first', async () => {
        mocks.signInWithGoogleService.mockResolvedValue(session);
        mocks.fetchUserDataFromRemote.mockResolvedValue(null);
        useStore.setState({ isGuest: true, products: [{ id: 'demo' } as never] });

        renderWelcome();
        fireEvent.click(screen.getByRole('button', { name: /log in with google/i }));

        expect(await screen.findByText('quiz page')).toBeInTheDocument();
        expect(useStore.getState().products).toEqual([]);
        expect(useStore.getState().user?.uid).toBe('user-1');
    });

    it('shows an error when sign-in fails, but not when the popup is closed', async () => {
        mocks.signInWithGoogleService.mockRejectedValueOnce(new Error('network down'));
        renderWelcome();
        fireEvent.click(screen.getByRole('button', { name: /log in with google/i }));
        const alert = await screen.findByRole('alert');
        expect(alert).toHaveTextContent("Sign-in didn't work. Please try again in a moment.");
        expect(alert).not.toHaveTextContent('network down');
    });

    it('stays quiet when the user closes the popup', async () => {
        mocks.signInWithGoogleService.mockRejectedValueOnce(new Error('auth/popup-closed-by-user'));
        renderWelcome();
        fireEvent.click(screen.getByRole('button', { name: /log in with google/i }));
        await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    });
});