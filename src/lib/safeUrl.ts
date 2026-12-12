/**
 * Only http(s) links may come from imported backups or cloud documents.
 * A `javascript:` URL in an <a href> would run script when clicked.
 */
export function safeHttpUrl(value: unknown): string | undefined {
    if (typeof value !== 'string') return undefined;
    const trimmed = value.trim();
    if (!trimmed) return undefined;
    try {
        const url = new URL(trimmed);
        return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : undefined;
    } catch {
        return undefined;
    }
}