import { describe, it, expect, vi, afterEach } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describeError, logError } from '../safeLog';

const SRC = join(__dirname, '..', '..');

function sourceFiles(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
        const full = join(dir, name);
        if (statSync(full).isDirectory()) return name === '__tests__' || name === 'test' ? [] : sourceFiles(full);
        return /\.(ts|tsx)$/.test(name) ? [full] : [];
    });
}

describe('gender is never a stand-in for health or hormone information', () => {
    // Every module that decides what goes in a routine or how cautious it is.
    const DECISION_MODULES = [
        'buildWeeklyPlan',
        'carePolicy',
        'reproductivePolicy',
        'recommendProducts',
        'matchRules',
        'matchProducts',
        'ingredientExclusions',
        'expiry',
    ];

    it.each(DECISION_MODULES)('%s does not read gender or age', (name) => {
        const code = readFileSync(join(SRC, 'lib', `${name}.ts`), 'utf8');
        expect(code).not.toMatch(/\bgender\b/i);
        expect(code).not.toMatch(/\.age\b|\bage\s*[<>=]/);
    });
});

describe('privacy wording stays honest', () => {
    it('never shows a blanket "we don\'t share it" promise', () => {
        const banned = /we (do not|don'?t|never) (share|sell)|never (shared|sold)|not shared with anyone|zero spam/i;
        const offenders = sourceFiles(SRC).filter((file) => banned.test(readFileSync(file, 'utf8')));
        expect(offenders).toEqual([]);
    });

    it('has no analytics or tracking tooling, which the privacy page says', () => {
        const pkg = JSON.parse(readFileSync(join(SRC, '..', 'package.json'), 'utf8'));
        const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
        expect(deps.filter((d) => /analytics|sentry|mixpanel|posthog|segment|amplitude|gtag|hotjar|datadog/i.test(d))).toEqual([]);
        const offenders = sourceFiles(SRC).filter((file) =>
            /firebase\/analytics|getAnalytics|gtag\(|logEvent\(/.test(readFileSync(file, 'utf8'))
        );
        expect(offenders).toEqual([]);
    });
});

describe('logging never carries what the person typed', () => {
    afterEach(() => vi.restoreAllMocks());

    it('describes an error by type and code only', () => {
        const err = Object.assign(new Error('profile.notes = "taking isotretinoin"'), {
            name: 'FirebaseError',
            code: 'permission-denied',
        });
        expect(describeError(err)).toBe('FirebaseError permission-denied');
        expect(describeError('free text the person typed')).toBe('Unknown error');
        expect(describeError(null)).toBe('Unknown error');
    });

    it('logs no message, document id or value', () => {
        const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const err = Object.assign(new Error('users/abc123/checkins/2026-12-01 notes: pregnant'), { code: 'unavailable' });
        logError('Cloud sync failed', err);
        const logged = spy.mock.calls.flat().join(' ');
        expect(logged).toContain('Cloud sync failed');
        expect(logged).toContain('unavailable');
        expect(logged).not.toMatch(/abc123|2026-12-01|pregnant|notes/);
    });

    it('no source file passes an error or record object straight to the console', () => {
        const offenders = sourceFiles(SRC).filter((file) => {
            if (file.endsWith('safeLog.ts')) return false;
            // The WebGL fallback in the hero logs a graphics error, never user data.
            if (file.endsWith(join('pages', 'Welcome.tsx'))) return false;
            return /console\.(log|info|debug|warn|error)\(/.test(readFileSync(file, 'utf8'));
        });
        expect(offenders).toEqual([]);
    });
});