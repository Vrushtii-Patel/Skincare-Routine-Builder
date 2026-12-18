# Skincare Routine Builder

An evidence-informed web application and daily skincare journal designed to help users organize their skincare shelf, understand ingredient interactions, build morning and evening routines, and generate a deterministic 7-day schedule for strong active ingredients.

[![TypeScript](https://img.shields.io/badge/TypeScript-Strict_Mode_(0_any)-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React_18-Vite-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Firebase](https://img.shields.io/badge/Firebase-Google_Auth_%26_Firestore_Sync-FFCA28?logo=firebase&logoColor=black)](https://firebase.google.com/)
[![Tests](https://img.shields.io/badge/Tests-Vitest-6E9F18?logo=vitest&logoColor=white)](https://vitest.dev/)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

---

## Live Application & Demo

- **Live Application:** [https://skincare-routine-builder-jet.vercel.app](https://skincare-routine-builder-jet.vercel.app)
- **Instant Demo:** [https://skincare-routine-builder-jet.vercel.app/welcome?demo=1](https://skincare-routine-builder-jet.vercel.app/welcome?demo=1)
- **Source Repository:** [https://github.com/Vrushtii-Patel/Skincare-Routine-Builder](https://github.com/Vrushtii-Patel/Skincare-Routine-Builder)
---

## Architecture & Technology Stack

| Layer | Technology |
|---|---|
| **Framework** | React 18 + Vite |
| **Language** | TypeScript (Strict mode enabled, **100% strictly typed — zero `any`**) |
| **3D Rendering** | Three.js (WebGLRenderer, PBR Physical Materials, ACES Filmic Tone Mapping, RoomEnvironment) |
| **Styling** | Tailwind CSS + bespoke CSS modules (`melli.css`) with custom design tokens |
| **State Management** | Zustand with versioned `localStorage` persistence |
| **Authentication** | Firebase Authentication (One-click Google Sign-in popup) |
| **Cloud Synchronization** | Cloud Firestore snapshot listeners and debounced bidirectional sync |
| **Date Arithmetic** | `date-fns` |
| **Icons** | Lucide Icons |
| **Celebration Motion**| `canvas-confetti` |
| **Testing** | Vitest + React Testing Library + JSDOM (run `npm test`) |
| **Hosting & Deployment** | Vercel (Continuous deployment with SPA rewrites via `vercel.json`) |

---

## Google Sign-In & Cloud Firestore Synchronization

The application is built on a **Local-First, Cloud-Synced** architecture designed for resilience and privacy:

### 1. One-Click Google Authentication
- Users can sign in instantly using their Google account via `signInWithPopup` (`src/services/auth.ts`).
- User profile data (name, email, avatar) is automatically surfaced in the navigation and settings pane.
- Signing out detaches the cloud listener and clears this browser's copy of the data (`useAuth.logout` calls `resetLocalState`). The account's data stays in the cloud and returns on the next sign-in.

### 2. Bidirectional Cloud Firestore Sync
- Handled automatically via the `useCloudSync` hook (`src/hooks/useCloudSync.ts`) and Firestore services (`src/services/db.ts`):
  - **Auto-Sync on Change:** Any edit made to the user's profile, product shelf, or daily routine check-ins is automatically debounced and written to Firestore.
  - **Remote Pull on Login:** When signing in on a new device or browser, remote cloud routines and shelf products are automatically pulled and merged into local state.
  - **Subcollection Organization:**
    - `users/{uid}`: The whole profile (skin type, concerns, experience, ingredient exclusions and the optional age, gender, pregnancy/breastfeeding and treatment answers) plus an `updatedAt` server timestamp. The profile is written with `mergeFields`, so an answer the person removes is removed from the cloud copy too.
    - `users/{uid}/products/{productId}`: Individual skincare products with ingredient IDs, expiration dates, and custom directions.
    - `users/{uid}/checkins/{YYYY-MM-DD}`: Daily AM/PM routine check-off history and skin feel records.
  - **Live Updates:** Firestore snapshot listeners apply remote product and check-in changes while signed in. If the profile document is missing, the device keeps its current profile rather than stopping updates.
  - **Manual Trigger & Status:** Settings shows syncing, synced, offline, and failed states, the last successful sync time, and a manual retry action.

### Privacy and data handling

The app collects health-adjacent answers, so privacy behaviour is part of the feature set. The user-facing wording lives in one file, `src/lib/privacyCopy.ts`, and is shown in the quiz, in Settings and on the public `/privacy` page.

- **Optional personal questions:** age and gender are optional (the quiz can be skipped past them, and either can be cleared later in Settings). Pregnancy/breastfeeding and current-treatment answers were already optional.
- **Each question says why it is asked.** Age is only used to show a caution under 18. Gender does not change any routine and is never used to infer hormone or health information; `privacyGuards.test.ts` fails if a decision module (planner, care policy, reproductive policy, matching) starts reading `gender` or `age`.
- **Storage and retention:** answers live in browser storage on the device, and in Cloud Firestore under the signed-in account. There is no automatic expiry: data stays until the person removes it. Signing out removes the device copy but keeps the account copy.
- **Edit and delete:** Settings can edit every answer, remove all personal and health answers at once, export a JSON backup, reset data (device and account), and delete the account. *Delete Account & Cloud Data* (`src/services/accountDeletion.ts`) pauses sync, deletes the profile document, every product, check-in and sync tombstone in Firestore (`deleteRemoteUserData`), deletes the Firebase Auth user (asking Google to re-confirm if the session is old), then clears the browser. It refuses to run offline because Firestore would only queue the deletes.
- **Logs and analytics:** the app ships no analytics or tracking SDK (a test checks `package.json` and the source). Console output goes through `src/lib/safeLog.ts`, which records only a label plus an error's type and code, never messages, document ids, dates or field values.
- **Claims must match behaviour.** Do not add wording such as "we don't share your data" unless every service that touches the data is covered. Google (Firebase Auth and Firestore) hosts the cloud copy, the Google Fonts stylesheet is requested from Google, and whoever administers the Firebase project can open the database. A test fails if that kind of blanket promise appears in the app.

### Known privacy limits

- Firestore's offline cache (IndexedDB) is not cleared on sign-out, so on a shared computer a previous account's cached documents can remain in that browser until its site data is cleared.
- Check-in notes are free text and are only removed by *Clear All Data*, account deletion, or deleting the day's check-in; "Remove personal & health answers" does not touch them.
- Firestore security rules (`firestore.rules`) restrict each user to their own `users/{uid}` tree, but they are deployed separately from this app: confirm they are live in the Firebase console.

### Session restore, validation and safety nets
- **No bounce on reload:** Firebase restores sessions asynchronously, so the route guard waits for `authReady` (a splash is shown) before deciding whether to redirect to `/welcome`.
- **Auth loads on demand:** a browser that has never signed in (a `skincare-signed-in-before` marker in localStorage is absent) does not load Firebase Auth at all, which keeps its third-party script off the landing page. The marker is set on sign-in and cleared on sign-out. Returning visitors load Auth as usual to restore their session.
- **Untrusted data is validated:** backups, cloud documents and `localStorage` all pass through `validateImport.ts`; malformed records are skipped, and only `http(s)` product links are kept.
- **Error boundary:** a render error in one page shows a recoverable message with the navbar still usable.
- **Plan awareness:** the weekly plan receives today's date from the caller (keeping the scheduler itself clock-free). Expired actives are held out with an "action required" notice; other expired products get a warning. Cleansers and moisturisers honour an AM/PM direction.
- **Data copies:** `reference/*.json` must match `src/data/*.json` (enforced by a test).

### 3. Graceful Offline Fallback & Data Portability
- **Local-First Offline Use:** Without Firebase configuration, the quiz's "continue without signing in" option keeps your data in browser storage on this device (`isLocalOnly`). While offline, changes remain local and sync is retried when connectivity returns; failures are surfaced in Settings.
- **JSON Import / Export:** Users can export their complete skincare shelf, routines, and check-in history to a single human-readable `.json` file at any time, or restore it on any machine. Importing merges with the current shelf (matching ids are updated, nothing is deleted).

---

## Repository Structure & Separation of Concerns

```
reference/       Foundational audit documentation, master context, and reference tools
                 - MASTER_CONTEXT.md: Complete skincare science domain specification and rules
                 - ANTIGRAVITY_PROMPTS.md: Detailed prompt requirements and design goals
                 - AUDIT_REPORT.md: Pre-implementation audit and contradiction analysis
                 - validate.py: Python reference data consistency validator
                 - reference_scheduler_prototype.py: Illustrative Python scheduling prototype
                 - ingredients.json, conflicts.json, frequencies.json, sources.json: Original research files
public/          Static public assets
src/
  data/          Static bundled JSON files (primary source of truth for the web app)
                 - ingredients.json, conflicts.json, frequencies.json, sources.json
  types/         Strict TypeScript domain interfaces and discriminated unions (zero any)
  lib/           Pure TypeScript business logic (no React, no clock access, 100% deterministic)
                 - validateData.ts: Strict validator ensuring integrity of ingredients, rules, and frequencies
                 - loadData.ts: Strongly-typed reference data loader and cache
                 - matchRules.ts: Specificity-based ingredient conflict matcher
                 - buildWeeklyPlan.ts: Deterministic weekly routine scheduling engine
                 - expiry.ts: Period After Opening (PAO) & batch expiry calculator
                 - streak.ts: Daily completion and streak calculation engine
                 - matchProducts.ts: Ordered routine slot builder & gap identifier
  store/         Zustand store with schema migration, local persistence, and cloud sync hooks
  services/      External services layer
                 - firebase.ts: Safe Firebase app initialization and environment check
                 - auth.ts: Google Sign-in and session management
                 - db.ts: Firestore batch read and write operations
  hooks/         React hooks deriving reactive state from lib/ and managing cloud synchronization
  components/    Presentation components
                 - layout/: Navbar, AppLayout
                 - skincare/: Skincare visualization components
                 - safety/: Contextual medical disclaimers & caution banners
                 - shelf/: IngredientPicker, ProductFormModal
                 - ui/: Modal, ErrorBoundary
  pages/         Welcome, Quiz, Today, Routine, Shelf, Week, Compatibility, Settings
```

---

## Scheduling Engine Mechanics

The TypeScript scheduling engine (`src/lib/buildWeeklyPlan.ts`) is deterministic, reproducible, and explainable:

1. **Units:** Evaluates products owning at least one `scheduled` active. Frequencies follow `frequencies.json` defaults (`sensitiveNights` for sensitive profiles) unless clinician-directed or label directions are entered.
2. **Hard Constraints:**
   - Clinician `fixedDays` are anchored exactly on specified days and never moved.
   - Products containing any ingredient in `profile.excludedIngredients` are never auto-scheduled and surface in `decisions`.
   - Prescription retinoids (e.g., tretinoin, tazarotene) without entered directions produce `NEEDS_CLINICIAN_DIRECTIONS` instead of an invented schedule.
   - Essential steps (cleanser, moisturizer, AM sunscreen) are never dropped.
3. **Time-of-Day Resolution:** Soft rules with `time-of-day` tactic separate compatible pairs between morning and evening (e.g., benzoyl peroxide moved to AM while retinol stays in PM).
4. **Greedy Placement with Lookahead Scoring:**
   - Candidate units are sorted by soft conflict degree descending, nights descending, maximum irritation potential descending, and product ID ascending.
   - Day selection minimizes `score = (penalty, activesAlreadyInSlot, dayIndex)`:
     - Conflict weight penalty from `frequencies.json`
     - Cross-product consecutive retinoid penalty (weight 3) across all products with a `retinoid` tag
     - Slot capacity penalty if slot already contains $\ge 2$ scheduled actives
5. **Rest Nights Preservation:** Counts PM nights without scheduled actives. If fewer than `restNightsMin` (2 nights), emits a `REST_NIGHTS_SHORT` warning.
6. **No Silent Drops:** Products and ingredients are never silently omitted. Explanations describe every time-of-day move, alternating schedule, and soft warning.

---

## Scientific Evidence & Compatibility Decisions

- **Niacinamide + Vitamin C:** Deliberately left without a conflict warning in `conflicts.json` (`reviewedNoRule`). Quoted dermatological consensus describes the old "cannot mix" claim as a laboratory artifact of high temperatures and unformulated raw chemicals.
- **Vitamin C + Retinoid:** Separated by default via `preferredTime` (Vitamin C in AM, Retinoid in PM) rather than claiming a chemical incompatibility.
- **Retinol + Benzoyl Peroxide:** Rule `c01` is classified as `efficacy-timing` with `partial` evidence. Resolved by time-of-day separation (BPO in AM, Retinol in PM).
- **Adapalene + Benzoyl Peroxide:** Rule `c03` is classified as `info` with `enforcement: none` because the pair is an established prescription combination (e.g., Epiduo).
- **Conservative Planning Notes:** All rules lacking formal clinical citations (`evidence: insufficient`) are explicitly labelled in the UI with the prefix `"Conservative planning note:"` to prevent misleading medical claims.

---

## Safety Disclaimers

This application is an educational and organizational tool. It does not provide medical diagnoses, treatment plans, or drug dosage recommendations.

- Every page displays: *"General skincare organiser, not medical advice. It cannot diagnose skin conditions or replace a dermatologist."*
- Retinoid advisory: *"If you are pregnant or planning a pregnancy, do not use topical retinoids without medical advice. If breastfeeding, ask your clinician whether your specific product is appropriate."*
- Patch-testing advice reflects American Academy of Dermatology (AAD) recommendations (testing on inner forearm twice daily for 7–10 days).

---

## Deployment

The application is deployed and hosted on **Vercel** with continuous deployment automatically triggered upon each push to the `main` branch.

### Environment Variables
Configure the following six environment variables in your Vercel Project Settings (**Project Settings > Environment Variables**) to connect Cloud Firebase services:

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`

*(The application remains fully functional in local-first offline mode if these variables are omitted).*

### Firebase Authorized Domains
To allow Google Sign-In to authenticate users on your Vercel deployment:
1. Open the [Firebase Console](https://console.firebase.google.com/).
2. Navigate to **Authentication > Settings > Authorized domains**.
3. Add your Vercel production domain (e.g. `skincare-routine-builder-jet.vercel.app` or your custom domain).

---

## Running the Application

### Prerequisites

- Node.js (v18+)
- npm (v9+)

### Installation & Development

```bash
# Clone the repository
git clone https://github.com/Vrushtii-Patel/Skincare-Routine-Builder.git
cd "Skincare Routine Builder"

# Install dependencies
npm install

# (Optional) Add your Firebase configuration keys to .env
cp .env.example .env

# Start local development server
npm run dev
```

### Running Automated Tests & Validation

```bash
# Run Vitest test suite (141 tests covering scheduler, rules, expiry, streak, sync, and UI)
npm test

# Run Python reference data consistency validator
python3 reference/validate.py
```

### Production Build & Preview

```bash
# Type check with strict TypeScript and bundle for production
npm run build

# Preview production bundle locally
npm run preview
```

---

## License

This project is licensed under the [MIT License](LICENSE).

---

## Accessibility & journaling additions

- **Skip link and page titles:** keyboard users get a "Skip to main content" link as the first Tab stop, and the browser tab title follows the current screen (`useDocumentTitle`).
- **Keyboard focus:** every control shows a visible focus ring (2px, 5.4:1 contrast on the page background).
- **Screen reader announcements:** ticking off a routine is announced, the skin-feel picker reports which option is selected, and confetti respects reduced-motion settings.
- **30-day history (Today page):** `lib/history.ts` turns saved check-ins into a window of days. Each day is shown with dots, an emoji and a full sentence for screen readers, so nothing relies on colour alone.
- **Calendar export (Week page):** `lib/exportIcs.ts` builds a weekly repeating `.ics` file for the mornings and evenings in the plan, with the day's steps in each event. It is built in the browser and nothing is uploaded.