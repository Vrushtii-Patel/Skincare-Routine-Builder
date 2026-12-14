import { describe, it, expect } from 'vitest';
import { validateRemoteProfile } from '../validateImport';

describe('age and gender survive loading from the cloud', () => {
    it('keeps a valid age and gender', () => {
        const profile = validateRemoteProfile({ age: 32, gender: 'woman', isOnboarded: true });
        expect(profile?.age).toBe(32);
        expect(profile?.gender).toBe('woman');
    });

    it('drops an age outside 13 to 120, and an age that is not a whole number', () => {
        expect(validateRemoteProfile({ age: 9, isOnboarded: true })?.age).toBeUndefined();
        expect(validateRemoteProfile({ age: 130, isOnboarded: true })?.age).toBeUndefined();
        expect(validateRemoteProfile({ age: 30.5, isOnboarded: true })?.age).toBeUndefined();
    });

    it('drops an unknown gender value', () => {
        expect(validateRemoteProfile({ gender: 'robot', isOnboarded: true })?.gender).toBeUndefined();
    });
});