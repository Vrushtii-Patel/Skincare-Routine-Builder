import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useStore } from '../../store/useStore';

const m = vi.hoisted(() => ({
    deleteRemoteUserData: vi.fn(),
    deleteAuthAccountService: vi.fn(),
    signOutService: vi.fn(),
    pausedDuringRemoteDelete: [] as boolean[],
}));

vi.mock('../db', () => ({ deleteRemoteUserData: m.deleteRemoteUserData }));
vi.mock('../auth', () => ({
    deleteAuthAccountService: m.deleteAuthAccountService,
    signOutService: m.signOutService,
}));

import { deleteAccountAndData } from '../accountDeletion';

/** Some Node versions leave jsdom without a usable localStorage, so install a small one. */
const installMemoryStorage = () => {
    const values = new Map<string, string>();
    Object.defineProperty(window, 'localStorage', {
        configurable: true,
        value: {
            getItem: (key: string) => values.get(key) ?? null,
            setItem: (key: string, value: string) => void values.set(key, value),
            removeItem: (key: string) => void values.delete(key),
        },
    });
};

const seed = () =>
    useStore.setState({
        user: { uid: 'u1', displayName: 'T', email: 't@example.com' },
        profile: { age: 30, gender: 'woman', concerns: [], sensitive: false, excludedIngredients: [], isOnboarded: true },
        products: [],
        checkIns: { '2026-12-01': { am: true, pm: false, notes: 'private note' } },
        cloudSyncPaused: false,
    });

describe('deleteAccountAndData', () => {
    beforeEach(() => {
        m.deleteRemoteUserData.mockReset();
        m.deleteAuthAccountService.mockReset();
        m.signOutService.mockReset();
        m.pausedDuringRemoteDelete.length = 0;
        m.deleteRemoteUserData.mockImplementation(async () => {
            m.pausedDuringRemoteDelete.push(useStore.getState().cloudSyncPaused);
            return true;
        });
        m.deleteAuthAccountService.mockResolvedValue(undefined);
        installMemoryStorage();
        window.localStorage.setItem('skincare-last-uid', 'u1');
        seed();
        Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
    });
    afterEach(() => vi.restoreAllMocks());

    it('pauses sync, deletes the cloud data, removes the account and clears this device', async () => {
        const clearStorage = vi.spyOn(useStore.persist, 'clearStorage');
        const outcome = await deleteAccountAndData('u1');

        expect(outcome).toEqual({ ok: true, accountRemoved: true });
        // Sync was standing still while the cloud copy was removed
        expect(m.pausedDuringRemoteDelete).toEqual([true]);
        expect(m.deleteAuthAccountService).toHaveBeenCalledTimes(1);

        const s = useStore.getState();
        expect(s.user).toBeNull();
        expect(s.profile.age).toBeUndefined();
        expect(s.profile.isOnboarded).toBe(false);
        expect(s.checkIns).toEqual({});
        expect(s.productDeletions).toEqual({});
        expect(window.localStorage.getItem('skincare-last-uid')).toBeNull();
        expect(clearStorage).toHaveBeenCalled();
    });

    it('keeps everything and resumes sync when the cloud deletion fails', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
        m.deleteRemoteUserData.mockRejectedValue(Object.assign(new Error('boom'), { code: 'unavailable' }));

        const outcome = await deleteAccountAndData('u1');

        expect(outcome).toEqual({ ok: false, reason: 'failed' });
        expect(m.deleteAuthAccountService).not.toHaveBeenCalled();
        const s = useStore.getState();
        expect(s.user?.uid).toBe('u1');
        expect(s.profile.age).toBe(30);
        expect(s.cloudSyncPaused).toBe(false);
    });

    it('refuses while offline, because the delete would only be queued', async () => {
        Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
        const outcome = await deleteAccountAndData('u1');
        expect(outcome).toEqual({ ok: false, reason: 'offline' });
        expect(m.deleteRemoteUserData).not.toHaveBeenCalled();
        expect(useStore.getState().profile.age).toBe(30);
    });

    it('still clears the device and signs out when only the sign-in removal fails', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
        m.deleteAuthAccountService.mockRejectedValue(Object.assign(new Error('x'), { code: 'auth/popup-closed-by-user' }));

        const outcome = await deleteAccountAndData('u1');

        expect(outcome).toEqual({ ok: true, accountRemoved: false });
        expect(m.signOutService).toHaveBeenCalled();
        expect(useStore.getState().user).toBeNull();
        expect(useStore.getState().checkIns).toEqual({});
    });
});