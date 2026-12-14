/**
 * Every privacy statement the app makes lives here, so the quiz, Settings and the Privacy page
 * cannot drift apart, and so a reviewer can check each line against what the code really does.
 *
 * RULE: only state something here that the code does today. If you add analytics, ads, a
 * new place where answers are sent, or an automatic expiry, update this file in the same
 * change. In particular, do not add a blanket promise about not sharing or selling data: it
 * is only true if every service that touches the data (see `WHERE_IT_LIVES`) is covered by it,
 * and src/lib/__tests__/privacyGuards.test.ts fails if that kind of wording appears in the app.
 */

export interface FieldNote {
    id: 'age' | 'gender' | 'reproductive' | 'treatments' | 'irritation' | 'skin' | 'ingredients' | 'checkins';
    label: string;
    /** Marks answers that are personal or health-related, which Settings can remove together. */
    sensitive: boolean;
    optional: boolean;
    why: string;
}

export const FIELD_NOTES: FieldNote[] = [
    {
        id: 'age',
        label: 'Age',
        sensitive: true,
        optional: true,
        why:
            'Used for one thing: showing a caution if you are under 18, because some strong ingredients such as retinoids are not recommended then. It does not change your routine.',
    },
    {
        id: 'gender',
        label: 'Gender',
        sensitive: true,
        optional: true,
        why:
            'Not used to change your routine or product suggestions, and never used to guess hormone levels, pregnancy or any other health information. Leave it blank if you prefer.',
    },
    {
        id: 'reproductive',
        label: 'Pregnancy and breastfeeding',
        sensitive: true,
        optional: true,
        why:
            'Used only to make your routine more cautious, for example by holding back ingredients to check with a clinician. Answering is optional, and "prefer not to say" is always available.',
    },
    {
        id: 'treatments',
        label: 'Current treatments and irritation',
        sensitive: true,
        optional: true,
        why:
            'Used to avoid stacking strong actives on top of a prescription or irritated skin.',
    },
    {
        id: 'skin',
        label: 'Skin type, concerns and sensitivity',
        sensitive: false,
        optional: false,
        why: 'Used to build and schedule your routine. You can skip the skin type and set it later.',
    },
    {
        id: 'ingredients',
        label: 'Ingredients you avoid',
        sensitive: false,
        optional: true,
        why: 'Used to keep products containing them out of your routine and suggestions.',
    },
    {
        id: 'checkins',
        label: 'Shelf and daily check-ins',
        sensitive: false,
        optional: true,
        why:
            'Your products, whether you did your AM and PM routine, how your skin felt, and any notes you type. Used for your streak and history.',
    },
];

/** One line for the quiz: the facts a person needs before they type anything. */
export const QUIZ_PRIVACY_SUMMARY =
    'Your answers are saved in this browser. If you sign in with Google, they are also saved to your account so they sync across your devices. They stay until you delete them, and you can edit or delete them any time in Settings.';

export const WHERE_IT_LIVES = {
    device:
        'On this device, in your browser\'s storage. It stays there until you clear it in Settings or clear your browser data. Signing out removes this copy.',
    account:
        'If you sign in with Google, a copy is also saved to your account in Google Firebase (Cloud Firestore) so it can sync between your devices. The database rules allow only your signed-in account to read it, and Google hosts it. Whoever runs this app\'s Firebase project can technically open the database.',
    offline:
        'Without signing in, or in the demo, nothing is sent to a server.',
} as const;

export const RETENTION =
    'There is no automatic expiry. Data stays on your device until you clear it, and in your account until you delete it. Signing out removes the copy on that device but leaves your account copy in place.';

export const WHAT_THE_APP_DOES_NOT_DO =
    'The app contains no analytics, advertising or tracking tools, and it does not write your answers to logs. Page fonts load from Google Fonts, which can see your IP address but none of your answers.';

export const YOUR_CONTROLS = [
    'Edit or remove any answer, including age and gender, in Settings.',
    'Remove all personal and health answers at once and keep the rest of your profile.',
    'Export everything as a JSON file.',
    'Reset your products, check-ins and answers on this device and in your account.',
    'Delete your account and every copy in the cloud.',
] as const;