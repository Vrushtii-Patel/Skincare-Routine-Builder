import { describe, it, expect, vi, beforeEach } from 'vitest';

const h = vi.hoisted(() => {
    const batch = { set: vi.fn(), delete: vi.fn(), commit: vi.fn(async () => undefined) };
    const stored: Record<string, string[]> = {
        products: ['p1', 'p2'],
        checkins: ['2026-12-01'],
        deletions: ['old-product'],
        checkinDeletions: ['2026-11-01'],
    };
    return { batch, stored };
});

vi.mock('../firebase', () => ({ getFirebase: () => ({ db: {} }) }));
vi.mock('firebase/firestore', () => ({
    collection: (_db: unknown, ...path: string[]) => ({ path: path.join('/'), name: path[path.length - 1] }),
    doc: (_db: unknown, ...path: string[]) => ({ path: path.join('/') }),
    getDoc: vi.fn(),
    getDocs: async (col: { path: string; name: string }) => ({
        docs: (h.stored[col.name] ?? []).map((id) => ({ id, ref: { path: `${col.path}/${id}` } })),
    }),
    onSnapshot: vi.fn(),
    serverTimestamp: () => 'SERVER_TIME',
    writeBatch: () => h.batch,
}));

import { deleteRemoteUserData, pushUserDataChanges } from '../db';

beforeEach(() => {
    h.batch.set.mockClear();
    h.batch.delete.mockClear();
    h.batch.commit.mockClear();
});

describe('profile changes replace the cloud profile', () => {
    it('writes the profile with mergeFields, so a removed answer cannot survive in the cloud', async () => {
        await pushUserDataChanges('u1', {
            profile: { concerns: [], sensitive: false, excludedIngredients: [], isOnboarded: true },
            upsertProducts: [],
            upsertDeletions: {},
            deleteProductIds: [],
            removeDeletionIds: [],
            upsertCheckIns: {},
            upsertCheckInDeletions: {},
            deleteCheckInDates: [],
            removeCheckInDeletionIds: [],
        });
        expect(h.batch.set).toHaveBeenCalledTimes(1);
        const [ref, , options] = h.batch.set.mock.calls[0] as unknown as [{ path: string }, unknown, Record<string, unknown>];
        expect(ref.path).toBe('users/u1');
        // A plain { merge: true } would deep-merge the nested profile map and keep old fields.
        expect(options).toEqual({ mergeFields: ['profile', 'updatedAt'] });
        expect(options).not.toHaveProperty('merge');
    });
});

describe('deleteRemoteUserData', () => {
    it('deletes every subcollection document and the user document itself', async () => {
        const ok = await deleteRemoteUserData('u1');
        expect(ok).toBe(true);
        const deleted = h.batch.delete.mock.calls.map(([ref]) => (ref as { path: string }).path).sort();
        expect(deleted).toEqual(
            [
                'users/u1/products/p1',
                'users/u1/products/p2',
                'users/u1/checkins/2026-12-01',
                'users/u1/deletions/old-product',
                'users/u1/checkinDeletions/2026-11-01',
                'users/u1',
            ].sort()
        );
        expect(h.batch.set).not.toHaveBeenCalled();
        expect(h.batch.commit).toHaveBeenCalled();
    });

    it('does nothing without a uid', async () => {
        expect(await deleteRemoteUserData('')).toBe(false);
        expect(h.batch.delete).not.toHaveBeenCalled();
    });
});