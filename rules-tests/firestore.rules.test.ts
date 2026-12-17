import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
    assertFails,
    assertSucceeds,
    initializeTestEnvironment,
    type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc } from 'firebase/firestore';

// These tests prove that firestore.rules keeps each account's data private.
// They run against the local Firestore emulator, never the live project.

let env: RulesTestEnvironment;

const RULES = readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8');

beforeAll(async () => {
    env = await initializeTestEnvironment({
        projectId: 'demo-skincare-rules',
        firestore: { rules: RULES },
    });
});

afterAll(async () => {
    await env.cleanup();
});

beforeEach(async () => {
    await env.clearFirestore();
});

const asUser = (uid: string) => env.authenticatedContext(uid).firestore();
const anonymous = () => env.unauthenticatedContext().firestore();

describe('users/{uid} tree', () => {
    it('lets the owner write and read their own profile', async () => {
        const db = asUser('alice');
        await assertSucceeds(setDoc(doc(db, 'users/alice'), { profile: { isOnboarded: true } }));
        await assertSucceeds(getDoc(doc(db, 'users/alice')));
    });

    it('lets the owner write and read their own products', async () => {
        const db = asUser('alice');
        await assertSucceeds(setDoc(doc(db, 'users/alice/products/p1'), { name: 'Serum' }));
        await assertSucceeds(getDoc(doc(db, 'users/alice/products/p1')));
    });

    it('lets the owner write and read their own check-ins', async () => {
        const db = asUser('alice');
        await assertSucceeds(setDoc(doc(db, 'users/alice/checkins/2026-12-17'), { am: true }));
        await assertSucceeds(getDoc(doc(db, 'users/alice/checkins/2026-12-17')));
    });

    it('blocks one user from reading another user’s profile', async () => {
        await env.withSecurityRulesDisabled(async (ctx) => {
            await setDoc(doc(ctx.firestore(), 'users/bob'), { profile: { name: 'Bob' } });
        });
        await assertFails(getDoc(doc(asUser('alice'), 'users/bob')));
    });

    it('blocks one user from reading another user’s products', async () => {
        await env.withSecurityRulesDisabled(async (ctx) => {
            await setDoc(doc(ctx.firestore(), 'users/bob/products/p1'), { name: 'Bob serum' });
        });
        await assertFails(getDoc(doc(asUser('alice'), 'users/bob/products/p1')));
    });

    it('blocks one user from writing into another user’s check-ins', async () => {
        await assertFails(setDoc(doc(asUser('alice'), 'users/bob/checkins/2026-12-17'), { am: true }));
    });

    it('blocks one user from creating a profile under another uid', async () => {
        await assertFails(setDoc(doc(asUser('alice'), 'users/bob'), { profile: { name: 'Mallory' } }));
    });
});

describe('signed-out visitors', () => {
    it('cannot read or write any user data', async () => {
        await env.withSecurityRulesDisabled(async (ctx) => {
            await setDoc(doc(ctx.firestore(), 'users/alice'), { profile: { name: 'Alice' } });
        });
        await assertFails(getDoc(doc(anonymous(), 'users/alice')));
        await assertFails(setDoc(doc(anonymous(), 'users/alice'), { profile: { name: 'X' } }));
        await assertFails(setDoc(doc(anonymous(), 'users/alice/products/p1'), { name: 'X' }));
    });
});

describe('everything outside users/{uid}', () => {
    it('is denied to signed-in users', async () => {
        const db = asUser('alice');
        await assertFails(setDoc(doc(db, 'public/announcements'), { text: 'hi' }));
        await assertFails(getDoc(doc(db, 'public/announcements')));
        await assertFails(setDoc(doc(db, 'settings/global'), { flag: true }));
    });

    it('is denied to signed-out visitors', async () => {
        await assertFails(setDoc(doc(anonymous(), 'public/announcements'), { text: 'hi' }));
    });
});