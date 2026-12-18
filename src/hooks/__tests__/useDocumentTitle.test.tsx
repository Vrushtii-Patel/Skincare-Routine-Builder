import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { titleForPath, useDocumentTitle } from '../useDocumentTitle';

describe('titleForPath', () => {
    it('names each app screen', () => {
        expect(titleForPath('/week')).toBe('Week plan · Skincare Ritual');
        expect(titleForPath('/shelf/')).toBe('Shelf · Skincare Ritual');
    });
    it('falls back to the app name', () => {
        expect(titleForPath('/nope')).toBe('Skincare Ritual');
    });
});

describe('useDocumentTitle', () => {
    it('sets the title and restores it on unmount', () => {
        document.title = 'Before';
        const { unmount } = renderHook(() => useDocumentTitle('/today'));
        expect(document.title).toBe('Today · Skincare Ritual');
        unmount();
        expect(document.title).toBe('Before');
    });
});