import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ErrorBoundary } from '../ui/ErrorBoundary';

const Boom = (): JSX.Element => {
  throw new Error('bad record');
};

describe('ErrorBoundary', () => {
  it('shows a recoverable message instead of a blank screen', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <ErrorBoundary compact>
          <Boom />
        </ErrorBoundary>
      </MemoryRouter>
    );
    expect(screen.getByRole('alert')).toHaveTextContent(/something went wrong/i);
    expect(screen.getByRole('link', { name: /open settings/i })).toBeInTheDocument();
  });

  it('renders children normally', () => {
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <ErrorBoundary>
          <p>fine</p>
        </ErrorBoundary>
      </MemoryRouter>
    );
    expect(screen.getByText('fine')).toBeInTheDocument();
  });
});