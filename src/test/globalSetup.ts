/**
 * Run the whole suite in an IST (UTC+5:30) timezone. Date bugs that only show
 * up when the local date differs from the UTC date (e.g. toISOString()) pass
 * silently on CI machines running in UTC.
 */
export function setup(): void {
    process.env.TZ = 'Asia/Kolkata';
}