/**
 * Whether Firebase keys are present. Kept in its own module (no Firebase import) so that
 * screens can check it without loading the Firebase SDK.
 */
export function isFirebaseConfigured(): boolean {
  return Boolean(
    import.meta.env.VITE_FIREBASE_API_KEY && import.meta.env.VITE_FIREBASE_PROJECT_ID
  );
}
