import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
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
});