import { describe, it, expect, beforeEach } from 'vitest';
import { useStore } from '../useStore';

describe('removing personal and health answers', () => {
    beforeEach(() => {
        useStore.setState({
            profile: {
                age: 29,
                gender: 'woman',
                skinType: 'oily',
                concerns: ['acne'],
                sensitive: true,
                excludedIngredients: ['fragrance'],
                avoidIngredients: ['fragrance'],
                reproductiveStatus: ['pregnant'],
                pregnancyOrNursing: true,
                currentTreatments: ['isotretinoin'],
                skinIrritated: true,
                sunExposure: 'lots',
                isOnboarded: true,
            },
            products: [],
            checkIns: {},
        });
    });

    it('clears age, gender, reproductive status, treatments and irritation', () => {
        useStore.getState().removeSensitiveAnswers();
        const p = useStore.getState().profile;
        expect(p.age).toBeUndefined();
        expect(p.gender).toBeUndefined();
        expect(p.reproductiveStatus).toEqual([]);
        expect(p.pregnancyOrNursing).toBe(false);
        expect(p.currentTreatments).toEqual([]);
        expect(p.skinIrritated).toBeUndefined();
    });

    it('keeps the rest of the profile', () => {
        useStore.getState().removeSensitiveAnswers();
        const p = useStore.getState().profile;
        expect(p.skinType).toBe('oily');
        expect(p.concerns).toEqual(['acne']);
        expect(p.avoidIngredients).toEqual(['fragrance']);
        expect(p.sunExposure).toBe('lots');
        expect(p.isOnboarded).toBe(true);
    });

    it('lets age and gender be removed one at a time by saving them blank', () => {
        useStore.getState().updateProfile({ age: undefined, gender: undefined });
        const p = useStore.getState().profile;
        expect(p.age).toBeUndefined();
        expect(p.gender).toBeUndefined();
        expect(p.reproductiveStatus).toEqual(['pregnant']);
    });

    it('does not persist the sync pause flag', () => {
        useStore.getState().setCloudSyncPaused(true);
        // What is written to browser storage is decided by partialize, so check that directly
        const partialize = useStore.persist.getOptions().partialize!;
        expect(partialize(useStore.getState())).not.toHaveProperty('cloudSyncPaused');
        useStore.getState().setCloudSyncPaused(false);
    });
});