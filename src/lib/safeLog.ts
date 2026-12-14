/**
 * Logging that cannot leak what the person typed.
 *
 * Skin profiles hold health-adjacent answers (treatments, pregnancy status, free-text
 * check-in notes). Error messages and thrown objects can echo document paths or field
 * values, so nothing here ever logs a message, a document id, a date or a record. Only
 * a short context label and the error's type and code (e.g. "FirebaseError permission-denied")
 * are written.
 */

/** "FirebaseError permission-denied": the error's type and code, never its message or payload. */
export function describeError(error: unknown): string {
    if (error && typeof error === 'object') {
        const { name, code } = error as { name?: unknown; code?: unknown };
        const parts = [typeof name === 'string' && name ? name : 'Error'];
        if (typeof code === 'string' && code) parts.push(code);
        return parts.join(' ');
    }
    return 'Unknown error';
}

export function logError(context: string, error: unknown): void {
    console.error(`${context} (${describeError(error)})`);
}

/** A warning with a fixed label only. Pass no record ids, dates or values. */
export function logWarning(context: string): void {
    console.warn(context);
}