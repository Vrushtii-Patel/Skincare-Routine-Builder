import { useEffect, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { Day } from '../types';

const DAY_BY_INDEX: Day[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

const todayString = (): string => format(new Date(), 'yyyy-MM-dd');

/** 'mon' | 'tue' | ... for a YYYY-MM-DD string (local calendar day). */
export function getDayOfWeek(dateString: string): Day {
    return DAY_BY_INDEX[parseISO(dateString).getDay()];
}

/**
 * Today's local date as YYYY-MM-DD. Unlike a memoized `new Date()`, it rolls
 * over at midnight and when a backgrounded tab becomes visible again, so a tab
 * left open overnight never logs check-ins to yesterday.
 */
export function useToday(): string {
    const [today, setToday] = useState<string>(todayString);

    useEffect(() => {
        let timer: ReturnType<typeof setTimeout> | undefined;

        const refresh = () => setToday((prev) => {
            const next = todayString();
            return next === prev ? prev : next;
        });

        const scheduleMidnight = () => {
            const now = new Date();
            const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
            timer = setTimeout(() => {
                refresh();
                scheduleMidnight();
            }, nextMidnight.getTime() - now.getTime());
        };

        const onVisible = () => {
            if (document.visibilityState === 'visible') refresh();
        };

        scheduleMidnight();
        document.addEventListener('visibilitychange', onVisible);
        return () => {
            if (timer) clearTimeout(timer);
            document.removeEventListener('visibilitychange', onVisible);
        };
    }, []);

    return today;
}