import { useEffect } from 'react';

const APP_NAME = 'Skincare Ritual';

const PAGE_TITLES: Record<string, string> = {
    '/today': 'Today',
    '/routine': 'Routine',
    '/week': 'Week plan',
    '/shelf': 'Shelf',
    '/compatibility': 'Ingredient checker',
    '/settings': 'Profile and settings',
};

export function titleForPath(pathname: string): string {
    const page = PAGE_TITLES[pathname.replace(/\/+$/, '') || '/'];
    return page ? `${page} · ${APP_NAME}` : APP_NAME;
}

/** Keeps the browser tab and screen reader page title in step with the current screen. */
export function useDocumentTitle(pathname: string): void {
    useEffect(() => {
        const previous = document.title;
        document.title = titleForPath(pathname);
        return () => {
            document.title = previous;
        };
    }, [pathname]);
}