import React from 'react';
import { Link } from 'react-router-dom';
import { logError } from '../../lib/safeLog';

interface Props {
    children: React.ReactNode;
    /** Render inside the app layout (navbar stays visible) instead of full screen. */
    compact?: boolean;
}

interface State {
    error: Error | null;
}

/**
 * Last line of defence: a render error in one page (for example from a malformed record)
 * shows a recoverable message instead of a blank screen.
 */
export class ErrorBoundary extends React.Component<Props, State> {
    state: State = { error: null };

    static getDerivedStateFromError(error: Error): State {
        return { error };
    }

    componentDidCatch(error: Error): void {
        // Type and code only: a render error's message can echo profile or check-in values.
        logError('Unhandled UI error', error);
    }

    render(): React.ReactNode {
        if (!this.state.error) return this.props.children;

        return (
            <div
                role="alert"
                className={`${this.props.compact ? 'py-12' : 'min-h-screen'} flex items-center justify-center px-4`}
            >
                <div className="max-w-md text-center space-y-3">
                    <h2 className="font-editorial text-xl text-cocoa-900">Something went wrong on this page</h2>
                    <p className="text-sm text-cocoa-600">
                        Your data hasn&apos;t been deleted. You can reload, or open Settings to export a backup or
                        review your data.
                    </p>
                    <div className="flex items-center justify-center gap-3 text-sm">
                        <button type="button" className="btn-outline text-xs" onClick={() => window.location.reload()}>
                            Reload
                        </button>
                        <Link to="/settings" className="underline font-semibold text-cocoa-800" onClick={() => this.setState({ error: null })}>
                            Open Settings
                        </Link>
                    </div>
                </div>
            </div>
        );
    }
}