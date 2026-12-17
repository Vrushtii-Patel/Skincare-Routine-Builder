import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  subscribeToAuth: vi.fn(),
  hasSignedInBefore: vi.fn(),
  fetchUserDataFromRemote: vi.fn(),
  pushUserDataChanges: vi.fn(),
  subscribeToUserData: vi.fn(),
  syncUserDataToRemote: vi.fn(),
}));

vi.mock('../../services/auth', () => ({
  subscribeToAuth: mocks.subscribeToAuth,
}));

vi.mock('../../services/signedInMarker', () => ({
  hasSignedInBefore: mocks.hasSignedInBefore,
  setSignedInBefore: vi.fn(),
}));

vi.mock('../../services/db', () => ({
  fetchUserDataFromRemote: mocks.fetchUserDataFromRemote,
  pushUserDataChanges: mocks.pushUserDataChanges,
  subscribeToUserData: mocks.subscribeToUserData,
  syncUserDataToRemote: mocks.syncUserDataToRemote,
}));

import type { RemoteSnapshot } from '../../services/db';
import { useCloudSync } from '../useCloudSync';
import { useStore } from '../../store/useStore';

describe('useCloudSync account switching', () => {
  beforeEach(() => {
    useStore.getState().resetLocalState();
    const values = new Map<string, string>();
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => values.set(key, value),
        removeItem: (key: string) => values.delete(key),
      },
    });
    window.localStorage.removeItem('skincare-last-uid');
    vi.clearAllMocks();
    mocks.subscribeToAuth.mockReturnValue(() => undefined);
    mocks.hasSignedInBefore.mockReturnValue(true);
    mocks.subscribeToUserData.mockReturnValue(() => undefined);
    mocks.fetchUserDataFromRemote.mockResolvedValue(null);
    mocks.syncUserDataToRemote.mockResolvedValue(true);
    mocks.pushUserDataChanges.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('resets the previous profile and local data before uploading for a new account', async () => {
    window.localStorage.setItem('skincare-last-uid', 'user-a');
    act(() => {
      useStore.setState({
        user: { uid: 'user-b', displayName: 'User B', email: 'b@example.com' },
        profile: {
          skinType: 'oily',
          concerns: ['acne'],
          sensitive: true,
          skinReactivity: 'easily',
          excludedIngredients: ['retinol'],
          experienceLevel: 'experienced',
          pregnancyOrNursing: true,
          isOnboarded: true,
        },
        products: [
          {
            id: 'user-a-product',
            name: 'User A product',
            type: 'serum',
            ingredients: ['niacinamide'],
            productForm: 'leave-on',
            openedOn: '2026-10-01',
            monthsValid: 12,
            bottle: 'dropper',
            color: '#C496A1',
            isCombinationProduct: false,
          },
        ],
        checkIns: { '2026-12-01': { am: true, pm: true } },
      });
    });

    const { unmount } = renderHook(() => useCloudSync());

    await waitFor(() => {
      expect(mocks.syncUserDataToRemote).toHaveBeenCalledWith(
        'user-b',
        expect.objectContaining({
          profile: expect.objectContaining({
            concerns: [],
            excludedIngredients: [],
            pregnancyOrNursing: false,
            isOnboarded: false,
          }),
          products: [],
          checkIns: {},
        })
      );
    });

    expect(useStore.getState().profile.isOnboarded).toBe(false);
    expect(useStore.getState().products).toEqual([]);
    expect(useStore.getState().checkIns).toEqual({});
    expect(useStore.getState().cloudSyncStatus).toBe('synced');
    unmount();
  });

  it('does not treat account-switch cleanup as local edits over the new remote profile', async () => {
    window.localStorage.setItem('skincare-last-uid', 'user-a');
    const remoteProfile = {
      concerns: ['barrier'],
      sensitive: false,
      excludedIngredients: [],
      isOnboarded: true,
    };
    mocks.fetchUserDataFromRemote.mockResolvedValue({
      profile: remoteProfile,
      products: [],
      checkIns: {},
      productDeletions: {},
      checkInDeletions: {},
    });
    act(() => {
      useStore.setState({
        user: { uid: 'user-b', displayName: 'User B', email: 'b@example.com' },
        profile: {
          concerns: ['acne'],
          sensitive: true,
          excludedIngredients: ['retinol'],
          isOnboarded: true,
        },
      });
    });

    const { unmount } = renderHook(() => useCloudSync());
    await waitFor(() => {
      expect(useStore.getState().profile.concerns).toEqual(['barrier']);
    });
    expect(useStore.getState().profile.excludedIngredients).toEqual([]);
    unmount();
  });

  it('surfaces failed writes and retries them manually', async () => {
    act(() => {
      useStore.setState({
        user: { uid: 'user-b', displayName: 'User B', email: 'b@example.com' },
      });
    });
    const { unmount } = renderHook(() => useCloudSync());
    await waitFor(() => expect(useStore.getState().cloudSyncStatus).toBe('synced'));

    vi.useFakeTimers();
    mocks.pushUserDataChanges.mockRejectedValueOnce(new Error('Permission denied'));
    act(() => {
      useStore.getState().updateProfile({ skinType: 'dry' });
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(useStore.getState().cloudSyncStatus).toBe('error');
    expect(useStore.getState().cloudSyncError).toBe('Permission denied');

    await act(async () => {
      useStore.getState().requestCloudSync();
      await vi.runAllTimersAsync();
    });
    expect(mocks.pushUserDataChanges).toHaveBeenCalledTimes(2);
    expect(useStore.getState().cloudSyncStatus).toBe('synced');
    unmount();
  });

  it('applies live remote snapshots to the local store', async () => {
    let publishRemote: ((data: {
      profile: ReturnType<typeof useStore.getState>['profile'];
      products: ReturnType<typeof useStore.getState>['products'];
      checkIns: ReturnType<typeof useStore.getState>['checkIns'];
      productDeletions: ReturnType<typeof useStore.getState>['productDeletions'];
      checkInDeletions: ReturnType<typeof useStore.getState>['checkInDeletions'];
    }) => void) | undefined;
    mocks.subscribeToUserData.mockImplementation((_uid, onData) => {
      publishRemote = onData;
      return () => undefined;
    });
    act(() => {
      useStore.setState({
        user: { uid: 'user-b', displayName: 'User B', email: 'b@example.com' },
      });
    });
    const { unmount } = renderHook(() => useCloudSync());
    await waitFor(() => expect(mocks.subscribeToUserData).toHaveBeenCalledWith(
      'user-b',
      expect.any(Function),
      expect.any(Function)
    ));

    act(() => {
      publishRemote?.({
        profile: {
          concerns: ['barrier'],
          sensitive: false,
          excludedIngredients: [],
          isOnboarded: true,
        },
        products: [],
        checkIns: {},
        productDeletions: {},
        checkInDeletions: {},
      });
    });
    expect(useStore.getState().profile.concerns).toEqual(['barrier']);
    expect(useStore.getState().cloudSyncStatus).toBe('synced');
    unmount();
  });

  it('keeps syncing products and check-ins when the remote profile document is missing', async () => {
    let publishRemote: ((data: RemoteSnapshot) => void) | undefined;
    mocks.subscribeToUserData.mockImplementation((_uid, onData) => {
      publishRemote = onData;
      return () => undefined;
    });
    mocks.fetchUserDataFromRemote.mockResolvedValue({
      profile: {
        concerns: ['barrier'],
        sensitive: false,
        excludedIngredients: [],
        isOnboarded: true,
      },
      products: [],
      checkIns: {},
      productDeletions: {},
      checkInDeletions: {},
    });
    act(() => {
      useStore.setState({
        user: { uid: 'user-b', displayName: 'User B', email: 'b@example.com' },
      });
    });

    const { unmount } = renderHook(() => useCloudSync());
    await waitFor(() => expect(publishRemote).toBeDefined());

    // The users/{uid} document is missing, but a product and a check-in exist.
    act(() => {
      publishRemote?.({
        profile: null,
        products: [
          {
            id: 'remote-product',
            name: 'Remote product',
            type: 'moisturizer',
            ingredients: ['ceramides'],
            productForm: 'leave-on',
            openedOn: '2026-10-01',
            monthsValid: 12,
            bottle: 'jar',
            color: '#919D85',
            isCombinationProduct: false,
          },
        ],
        checkIns: { '2026-12-01': { am: true, pm: false } },
        productDeletions: {},
        checkInDeletions: {},
      });
    });

    expect(useStore.getState().products.map((p) => p.id)).toEqual(['remote-product']);
    expect(useStore.getState().checkIns).toEqual({ '2026-12-01': { am: true, pm: false } });
    expect(useStore.getState().profile.concerns).toEqual(['barrier']);
    expect(useStore.getState().cloudSyncStatus).toBe('synced');
    unmount();
  });

  it('does not load Firebase Auth for a first-time visitor, and the app is ready without it', async () => {
    mocks.hasSignedInBefore.mockReturnValue(false);
    const { unmount } = renderHook(() => useCloudSync());
    await waitFor(() => expect(useStore.getState().authReady).toBe(true));
    expect(mocks.subscribeToAuth).not.toHaveBeenCalled();
    unmount();
  });
});