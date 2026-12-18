import { describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import { CheckInHistory } from '../history/CheckInHistory';
import { AppLayout } from '../layout/AppLayout';

describe('CheckInHistory', () => {
    it('shows an invitation when nothing has been logged', () => {
        render(<CheckInHistory checkIns={{}} todayDate="2026-12-18" />);
        expect(screen.getByRole('heading', { name: 'Your last 30 days' })).toBeInTheDocument();
        expect(screen.getByText(/your history will build up here/i)).toBeInTheDocument();
    });

    it('summarises the window and describes each day in words', () => {
        render(
            <CheckInHistory
                todayDate="2026-12-18"
                checkIns={{
                    '2026-12-18': { am: true, pm: true, skinFeel: 'great' },
                    '2026-12-17': { am: false, pm: false, skinFeel: 'irritated' },
                }}
            />
        );
        expect(screen.getByText(/checked in on 2 of 30 days/i)).toBeInTheDocument();
        expect(screen.getByText(/irritated on 1 day\./i)).toBeInTheDocument();
        expect(screen.getAllByRole('listitem')).toHaveLength(30);
        expect(
            screen.getAllByText('Friday, December 18: morning and evening routines done, skin felt radiant')
                .length
        ).toBeGreaterThan(0);
    });

    it('shows the skin pattern observation and reveals irritation guidance on click', async () => {
        render(
            <CheckInHistory
                checkIns={{}}
                todayDate="2026-12-18"
                pattern={{
                    irritatedDays: 4,
                    afterRetinoid: 3,
                    baselineRetinoidDays: 0,
                    baselineDays: 4,
                    message:
                        '3 of your 4 irritated days came the morning after a scheduled retinol night. This is only an observation from your check-ins, not a diagnosis, and other things can cause irritation. See the irritation guidance for next steps.',
                }}
            />
        );

        expect(screen.getByRole('note', { name: 'Skin pattern observation' })).toBeInTheDocument();
        expect(screen.getByText(/3 of your 4 irritated days/i)).toBeInTheDocument();
        expect(screen.queryByText(/Reaction or Irritation Notice/i)).not.toBeInTheDocument();

        const toggle = screen.getByRole('button', { name: 'View irritation guidance' });
        await userEvent.click(toggle);

        expect(screen.getByText(/Reaction or Irritation Notice/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Hide irritation guidance' })).toBeInTheDocument();
    });
});

describe('AppLayout skip link', () => {
    it('moves focus to the main content and sets the page title', async () => {
        render(
            <MemoryRouter initialEntries={['/week']}>
                <AppLayout />
            </MemoryRouter>
        );
        expect(document.title).toBe('Week plan · Skincare Ritual');
        const skip = screen.getByRole('link', { name: 'Skip to main content' });
        await userEvent.click(skip);
        expect(screen.getByRole('main')).toHaveFocus();
    });

    it('shows an offline notice when the browser goes offline and hides it when back online', () => {
        render(
            <MemoryRouter initialEntries={['/today']}>
                <AppLayout />
            </MemoryRouter>
        );
        expect(screen.queryByRole('complementary', { name: 'Offline notice' })).not.toBeInTheDocument();

        act(() => {
            window.dispatchEvent(new Event('offline'));
        });
        expect(screen.getByRole('complementary', { name: 'Offline notice' })).toBeInTheDocument();

        act(() => {
            window.dispatchEvent(new Event('online'));
        });
        expect(screen.queryByRole('complementary', { name: 'Offline notice' })).not.toBeInTheDocument();
    });
});