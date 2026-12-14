import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { Quiz } from '../Quiz';
import { Settings } from '../Settings';
import { Privacy } from '../Privacy';
import { useStore } from '../../store/useStore';

const mocks = vi.hoisted(() => ({ deleteAccountAndData: vi.fn() }));
vi.mock('../../services/accountDeletion', () => ({ deleteAccountAndData: mocks.deleteAccountAndData }));

const blankProfile = { concerns: [], sensitive: false, excludedIngredients: [], isOnboarded: false };

const resetStore = (profile: Record<string, unknown> = blankProfile, user: unknown = null) =>
    useStore.setState({
        user: user as never,
        isGuest: false,
        isLocalOnly: false,
        profile: profile as never,
        products: [],
        checkIns: {},
        productDeletions: {},
        checkInDeletions: {},
    });

const renderAt = (path: string) =>
    render(
        <MemoryRouter initialEntries={[path]}>
            <Routes>
                <Route path="/quiz" element={<Quiz />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="/privacy" element={<Privacy />} />
                <Route path="/welcome" element={<div>welcome page</div>} />
            </Routes>
        </MemoryRouter>
    );

describe('quiz: age and gender are optional', () => {
    beforeEach(() => resetStore());

    it('lets a person skip the About you step without answering anything', () => {
        renderAt('/quiz');
        expect(screen.getByText(/Step 1 of 8/)).toBeInTheDocument();
        const skip = screen.getByRole('button', { name: /skip this step/i });
        expect(skip).toBeEnabled();
        fireEvent.click(skip);
        expect(screen.getByText(/Step 2 of 8/)).toBeInTheDocument();
    });

    it('explains why each is asked, says they are optional and keeps no blanket promise', () => {
        renderAt('/quiz');
        expect(screen.getAllByText(/optional/i).length).toBeGreaterThan(1);
        expect(screen.getByText(/only to show a caution if you are under 18/i)).toBeInTheDocument();
        expect(screen.getByText(/never use it to\s+guess hormone levels/i)).toBeInTheDocument();
        expect(screen.getByText(/saved in this browser/i)).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /read the details/i })).toHaveAttribute('href', '/privacy');
        expect(document.body.textContent).not.toMatch(/we don'?t share/i);
    });

    it('blocks Continue only for an age that is entered but invalid, and unblocks when cleared', () => {
        renderAt('/quiz');
        const age = screen.getByLabelText(/how old are you/i);
        fireEvent.change(age, { target: { value: '7' } });
        expect(screen.getByRole('button', { name: /fix or clear age/i })).toBeDisabled();
        fireEvent.change(age, { target: { value: '' } });
        expect(screen.getByRole('button', { name: /skip this step/i })).toBeEnabled();
        fireEvent.change(age, { target: { value: '34' } });
        expect(screen.getByRole('button', { name: /^continue/i })).toBeEnabled();
    });

    it('lets a chosen gender be cleared again', () => {
        renderAt('/quiz');
        const woman = screen.getByRole('button', { name: /^woman/i });
        fireEvent.click(woman);
        expect(woman).toHaveAttribute('aria-pressed', 'true');
        fireEvent.click(woman);
        expect(woman).toHaveAttribute('aria-pressed', 'false');
    });
});

describe('settings: edit, remove and delete', () => {
    const user = { uid: 'u1', displayName: 'Test', email: 't@example.com' };

    beforeEach(() => {
        mocks.deleteAccountAndData.mockReset();
        resetStore({ ...blankProfile, isOnboarded: true, age: 30, gender: 'woman', skinType: 'oily' }, user);
    });

    it('shows the saved age and gender and removes them when saved blank', () => {
        renderAt('/settings');
        expect(screen.getByLabelText('Age')).toHaveValue(30);
        expect(screen.getByLabelText('Gender')).toHaveValue('woman');

        fireEvent.change(screen.getByLabelText('Age'), { target: { value: '' } });
        fireEvent.change(screen.getByLabelText('Gender'), { target: { value: '' } });
        fireEvent.click(screen.getByRole('button', { name: /save profile changes/i }));

        const p = useStore.getState().profile;
        expect(p.age).toBeUndefined();
        expect(p.gender).toBeUndefined();
        expect(p.skinType).toBe('oily');
    });

    it('will not save an out-of-range age', () => {
        renderAt('/settings');
        fireEvent.change(screen.getByLabelText('Age'), { target: { value: '200' } });
        expect(screen.getByRole('button', { name: /save profile changes/i })).toBeDisabled();
        expect(useStore.getState().profile.age).toBe(30);
    });

    it('removes personal and health answers after confirmation and keeps the rest', async () => {
        useStore.setState({
            profile: { ...useStore.getState().profile, reproductiveStatus: ['pregnant'], pregnancyOrNursing: true } as never,
        });
        renderAt('/settings');
        fireEvent.click(screen.getByRole('button', { name: /remove personal & health answers/i }));
        const dialog = await screen.findByRole('dialog');
        fireEvent.click(within(dialog).getByRole('button', { name: /remove answers/i }));

        const p = useStore.getState().profile;
        expect(p.age).toBeUndefined();
        expect(p.gender).toBeUndefined();
        expect(p.reproductiveStatus).toEqual([]);
        expect(p.pregnancyOrNursing).toBe(false);
        expect(p.skinType).toBe('oily');
        expect(screen.getByLabelText('Age')).toHaveValue(null);
    });

    it('deletes the account and cloud data on confirmation, then returns to welcome', async () => {
        mocks.deleteAccountAndData.mockResolvedValue({ ok: true, accountRemoved: true });
        renderAt('/settings');
        fireEvent.click(screen.getByRole('button', { name: /delete account & cloud data/i }));
        const dialog = await screen.findByRole('dialog');
        fireEvent.click(within(dialog).getByRole('button', { name: /yes, delete everything/i }));

        await waitFor(() => expect(mocks.deleteAccountAndData).toHaveBeenCalledWith('u1'));
        expect(await screen.findByText('welcome page')).toBeInTheDocument();
    });

    it('stays put and explains when the deletion could not happen', async () => {
        mocks.deleteAccountAndData.mockResolvedValue({ ok: false, reason: 'offline' });
        renderAt('/settings');
        fireEvent.click(screen.getByRole('button', { name: /delete account & cloud data/i }));
        const dialog = await screen.findByRole('dialog');
        fireEvent.click(within(dialog).getByRole('button', { name: /yes, delete everything/i }));

        expect(await within(dialog).findByRole('alert')).toHaveTextContent(/offline/i);
        expect(screen.queryByText('welcome page')).not.toBeInTheDocument();
    });

    it('offers no account deletion when there is no signed-in account', () => {
        resetStore({ ...blankProfile, isOnboarded: true });
        useStore.setState({ isLocalOnly: true });
        renderAt('/settings');
        expect(screen.queryByRole('button', { name: /delete account & cloud data/i })).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: /clear all data/i })).toBeInTheDocument();
    });
});

describe('privacy page', () => {
    it('is public and says where data lives, how long it stays and who can reach it', () => {
        resetStore();
        renderAt('/privacy');
        expect(screen.getByRole('heading', { name: /privacy and your data/i })).toBeInTheDocument();
        expect(screen.getByText(/no automatic expiry/i)).toBeInTheDocument();
        expect(screen.getByText(/Google Firebase \(Cloud Firestore\)/)).toBeInTheDocument();
        expect(screen.getByText(/technically open the database/i)).toBeInTheDocument();
        expect(screen.getByText(/never used to guess hormone levels/i)).toBeInTheDocument();
    });
});