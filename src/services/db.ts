/**
 * Firestore data layer.
 *
 * users/{uid}                  -> { profile, updatedAt }
 * users/{uid}/products/{id}    -> Product
 * users/{uid}/checkins/{date}  -> CheckInRecord   (date = YYYY-MM-DD)
 * users/{uid}/deletions/{id}   -> { deletedAt }  (sync tombstones)
 * users/{uid}/checkinDeletions/{date} -> { deletedAt }
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  serverTimestamp,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import { getFirebase } from './firebase';
import type { Product, Profile, CheckInRecord } from '../types';
import { validateProduct, validateCheckIn, validateRemoteProfile } from '../lib/validateImport';
import { logWarning } from '../lib/safeLog';

/**
 * Cloud documents are untrusted input (another client, an older app version or a manual
 * edit could have written anything). Malformed records are skipped instead of reaching the UI.
 */
export function parseRemoteProducts(docs: { id: string; data: () => unknown }[]): Product[] {
  const products: Product[] = [];
  for (const d of docs) {
    const data = d.data();
    const withId =
      data && typeof data === 'object' ? { id: d.id, ...(data as Record<string, unknown>) } : data;
    const valid = validateProduct(withId);
    if (valid) products.push(valid);
    else logWarning('Skipped a malformed cloud product.');
  }
  return products;
}

export function parseRemoteCheckIns(
  docs: { id: string; data: () => unknown }[]
): Record<string, CheckInRecord> {
  const checkIns: Record<string, CheckInRecord> = {};
  for (const d of docs) {
    const valid = /^\d{4}-\d{2}-\d{2}$/.test(d.id) ? validateCheckIn(d.data()) : null;
    if (valid) checkIns[d.id] = valid;
    else logWarning('Skipped a malformed cloud check-in.');
  }
  return checkIns;
}

/** Product deletions: `users/{uid}/deletions/{productId}` -> { deletedAt }. */
export function parseRemoteDeletions(
  docs: { id: string; data: () => unknown }[]
): Record<string, string> {
  const deletions: Record<string, string> = {};
  for (const d of docs) {
    const data = d.data();
    const deletedAt =
      data && typeof data === 'object' ? (data as Record<string, unknown>).deletedAt : undefined;
    if (typeof deletedAt === 'string') deletions[d.id] = deletedAt;
    else logWarning('Skipped a malformed cloud deletion record.');
  }
  return deletions;
}

export interface UserDataPayload {
  profile: Profile;
  products: Product[];
  checkIns: Record<string, CheckInRecord>;
  productDeletions: Record<string, string>;
  checkInDeletions: Record<string, string>;
}

/**
 * A live snapshot. `profile` is null when the users/{uid} document is missing or
 * malformed, which must not stop products and check-ins from reaching the app.
 * The caller keeps its current profile in that case.
 */
export interface RemoteSnapshot {
  profile: Profile | null;
  products: Product[];
  checkIns: Record<string, CheckInRecord>;
  productDeletions: Record<string, string>;
  checkInDeletions: Record<string, string>;
}

export function subscribeToUserData(
  uid: string,
  onData: (data: RemoteSnapshot) => void,
  onError: (error: Error) => void
): () => void {
  const fb = getFirebase();
  if (!fb || !uid) return () => undefined;

  let profile: Profile | null | undefined;
  let products: Product[] | undefined;
  let checkIns: Record<string, CheckInRecord> | undefined;
  let hasProfileSnapshot = false;
  let hasProductsSnapshot = false;
  let hasCheckInsSnapshot = false;
  let productDeletions: Record<string, string> | undefined;
  let hasDeletionsSnapshot = false;
  let checkInDeletions: Record<string, string> | undefined;
  let hasCheckInDeletionsSnapshot = false;

  const publish = () => {
    if (
      !hasProfileSnapshot ||
      !hasProductsSnapshot ||
      !hasCheckInsSnapshot ||
      !hasDeletionsSnapshot ||
      !hasCheckInDeletionsSnapshot ||
      profile === undefined ||
      !products ||
      !checkIns ||
      !productDeletions ||
      !checkInDeletions
    ) {
      return;
    }
    onData({ profile, products, checkIns, productDeletions, checkInDeletions });
  };

  const unsubscribers = [
    onSnapshot(
      doc(fb.db, 'users', uid),
      (snapshot) => {
        profile = validateRemoteProfile(snapshot.data()?.profile) ?? null;
        hasProfileSnapshot = true;
        publish();
      },
      onError
    ),
    onSnapshot(
      collection(fb.db, 'users', uid, 'products'),
      (snapshot) => {
        products = parseRemoteProducts(snapshot.docs);
        hasProductsSnapshot = true;
        publish();
      },
      onError
    ),
    onSnapshot(
      collection(fb.db, 'users', uid, 'checkins'),
      (snapshot) => {
        checkIns = parseRemoteCheckIns(snapshot.docs);
        hasCheckInsSnapshot = true;
        publish();
      },
      onError
    ),
    onSnapshot(
      collection(fb.db, 'users', uid, 'deletions'),
      (snapshot) => {
        productDeletions = parseRemoteDeletions(snapshot.docs);
        hasDeletionsSnapshot = true;
        publish();
      },
      onError
    ),
    onSnapshot(
      collection(fb.db, 'users', uid, 'checkinDeletions'),
      (snapshot) => {
        checkInDeletions = parseRemoteDeletions(snapshot.docs);
        hasCheckInDeletionsSnapshot = true;
        publish();
      },
      onError
    ),
  ];

  return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
}

// Firestore allows 500 writes per batch; stay well under
const BATCH_SIZE = 400;

type WriteOp = (batch: ReturnType<typeof writeBatch>) => void;

async function commitInChunks(db: Firestore, ops: WriteOp[]): Promise<void> {
  for (let i = 0; i < ops.length; i += BATCH_SIZE) {
    const batch = writeBatch(db);
    ops.slice(i, i + BATCH_SIZE).forEach((op) => op(batch));
    await batch.commit();
  }
}

export async function fetchUserDataFromRemote(uid: string): Promise<UserDataPayload | null> {
  const fb = getFirebase();
  if (!fb || !uid) return null;

  const [userSnap, productsSnap, checkInsSnap, deletionsSnap, checkInDeletionsSnap] = await Promise.all([
    getDoc(doc(fb.db, 'users', uid)),
    getDocs(collection(fb.db, 'users', uid, 'products')),
    getDocs(collection(fb.db, 'users', uid, 'checkins')),
    getDocs(collection(fb.db, 'users', uid, 'deletions')),
    getDocs(collection(fb.db, 'users', uid, 'checkinDeletions')),
  ]);

  const profile = validateRemoteProfile(userSnap.data()?.profile);
  if (!profile) return null; // brand-new account, nothing saved yet

  return {
    profile,
    products: parseRemoteProducts(productsSnap.docs),
    checkIns: parseRemoteCheckIns(checkInsSnap.docs),
    productDeletions: parseRemoteDeletions(deletionsSnap.docs),
    checkInDeletions: parseRemoteDeletions(checkInDeletionsSnap.docs),
  };
}

/** Full upload. Used once, when a new account first signs in with local data. */
export async function syncUserDataToRemote(uid: string, data: UserDataPayload): Promise<boolean> {
  const fb = getFirebase();
  if (!fb || !uid) return false;

  const ops: WriteOp[] = [
    (b) => b.set(doc(fb.db, 'users', uid), { profile: data.profile, updatedAt: serverTimestamp() }),
    ...data.products.map<WriteOp>((p) => (b) => b.set(doc(fb.db, 'users', uid, 'products', p.id), p)),
    ...Object.entries(data.checkIns).map<WriteOp>(([date, c]) => (b) =>
      b.set(doc(fb.db, 'users', uid, 'checkins', date), c)
    ),
    ...Object.entries(data.productDeletions).map<WriteOp>(([id, deletedAt]) => (b) =>
      b.set(doc(fb.db, 'users', uid, 'deletions', id), { deletedAt })
    ),
    ...Object.entries(data.checkInDeletions).map<WriteOp>(([date, deletedAt]) => (b) =>
      b.set(doc(fb.db, 'users', uid, 'checkinDeletions', date), { deletedAt })
    ),
  ];
  await commitInChunks(fb.db, ops);
  return true;
}

export interface UserDataChanges {
  profile?: Profile;
  upsertProducts: Product[];
  deleteProductIds: string[];
  upsertDeletions: Record<string, string>;
  removeDeletionIds: string[];
  upsertCheckInDeletions: Record<string, string>;
  removeCheckInDeletionIds: string[];
  upsertCheckIns: Record<string, CheckInRecord>;
  deleteCheckInDates: string[];
}

/** Incremental push of only what changed. */
export async function pushUserDataChanges(uid: string, changes: UserDataChanges): Promise<void> {
  const fb = getFirebase();
  if (!fb || !uid) return;

  const ops: WriteOp[] = [];
  if (changes.profile) {
    const profile = changes.profile;
    // mergeFields replaces the whole `profile` map. A plain `{ merge: true }` deep-merges nested
    // maps, so an answer the person removed (age, gender, a treatment) would silently survive
    // in the cloud copy and come back on their next device.
    ops.push((b) =>
      b.set(
        doc(fb.db, 'users', uid),
        { profile, updatedAt: serverTimestamp() },
        { mergeFields: ['profile', 'updatedAt'] }
      )
    );
  }
  changes.upsertProducts.forEach((p) =>
    ops.push((b) => b.set(doc(fb.db, 'users', uid, 'products', p.id), p))
  );
  changes.deleteProductIds.forEach((id) =>
    ops.push((b) => b.delete(doc(fb.db, 'users', uid, 'products', id)))
  );
  Object.entries(changes.upsertCheckIns).forEach(([date, c]) =>
    ops.push((b) => b.set(doc(fb.db, 'users', uid, 'checkins', date), c))
  );
  changes.deleteCheckInDates.forEach((date) =>
    ops.push((b) => b.delete(doc(fb.db, 'users', uid, 'checkins', date)))
  );

  Object.entries(changes.upsertDeletions).forEach(([id, deletedAt]) =>
    ops.push((b) => b.set(doc(fb.db, 'users', uid, 'deletions', id), { deletedAt }))
  );
  changes.removeDeletionIds.forEach((id) =>
    ops.push((b) => b.delete(doc(fb.db, 'users', uid, 'deletions', id)))
  );

  Object.entries(changes.upsertCheckInDeletions).forEach(([date, deletedAt]) =>
    ops.push((b) => b.set(doc(fb.db, 'users', uid, 'checkinDeletions', date), { deletedAt }))
  );
  changes.removeCheckInDeletionIds.forEach((date) =>
    ops.push((b) => b.delete(doc(fb.db, 'users', uid, 'checkinDeletions', date)))
  );

  await commitInChunks(fb.db, ops);
}

/** Every subcollection under users/{uid}. Keep in step with the layout at the top of this file. */
const USER_SUBCOLLECTIONS = ['products', 'checkins', 'deletions', 'checkinDeletions'] as const;

/**
 * Permanently deletes everything stored for this account in Firestore: the profile document,
 * all products and check-ins, and the sync tombstones. Unlike the sync engine, which records
 * deletions so other devices learn of them, this leaves nothing behind.
 *
 * Needs a connection: Firestore queues writes made offline, which would leave the data in the
 * cloud until the device next goes online, so the caller must check first.
 */
export async function deleteRemoteUserData(uid: string): Promise<boolean> {
  const fb = getFirebase();
  if (!fb || !uid) return false;

  const snapshots = await Promise.all(
    USER_SUBCOLLECTIONS.map((name) => getDocs(collection(fb.db, 'users', uid, name)))
  );
  const ops: WriteOp[] = [
    ...snapshots.flatMap((snap) =>
      snap.docs.map<WriteOp>((d) => (b) => b.delete(d.ref))
    ),
    (b) => b.delete(doc(fb.db, 'users', uid)),
  ];
  await commitInChunks(fb.db, ops);
  return true;
}