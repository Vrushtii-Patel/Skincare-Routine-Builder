/**
 * Zustand Application State Store
 * Implements versioned local-first persistence with migration support.
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { format, subDays } from 'date-fns';
import { Product, Profile, CheckInRecord } from '../types';
import { validateImport, validateProduct, validateCheckIn, validateProfile, isValidFirestoreDocId } from '../lib/validateImport';
import { normalizeSelection, hasActiveStatus } from '../lib/reproductivePolicy';

export const CURRENT_SCHEMA_VERSION = 1;

export type CloudSyncStatus = 'idle' | 'syncing' | 'synced' | 'offline' | 'error';

interface AuthUser {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
}

interface AppState {
  version: number;
  user: AuthUser | null;
  /** True while exploring the demo with sample data and no account. */
  isGuest: boolean;
  /** True when the visitor chose to keep their own data on this device only (no Firebase keys). */
  isLocalOnly: boolean;
  /**
   * False until Firebase has reported the restored session (or confirmed there is none).
   * Route guards must wait for this, otherwise a signed-in user is bounced on every reload.
   */
  authReady: boolean;
  profile: Profile;
  products: Product[];
  checkIns: Record<string, CheckInRecord>;
  /** Deleted product ids mapped to the ISO time of deletion (tombstones, synced to the cloud). */
  productDeletions: Record<string, string>;
  /** Deleted check-in dates mapped to the ISO time of deletion (tombstones). */
  checkInDeletions: Record<string, string>;
  cloudSyncStatus: CloudSyncStatus;
  cloudSyncError: string | null;
  lastCloudSyncAt: number | null;
  cloudSyncRequest: number;
  /**
   * True while the account is being deleted. The sync engine stands still, so it cannot
   * write the data back to the cloud as it is removed. Never persisted.
   */
  cloudSyncPaused: boolean;

  // Actions
  setUser: (user: AuthUser | null) => void;
  setAuthReady: () => void;
  /** Keep working on this device without an account (used when Firebase isn't configured). */
  enterLocalMode: () => void;
  requestCloudSync: () => void;
  setCloudSyncPaused: (paused: boolean) => void;
  updateProfile: (profile: Partial<Profile>) => void;
  /**
   * Remove the answers that are personal or health-related (age, gender, pregnancy and
   * breastfeeding, current treatments, irritation) and keep the rest of the profile. Synced
   * to the cloud copy like any other profile edit.
   */
  removeSensitiveAnswers: () => void;
  resetOnboarding: () => void;
  /** Start the no-sign-in demo: sample profile, shelf and check-ins. */
  enterGuestMode: () => void;
  /** Wipe all local user data and leave guest mode (used on sign-out / account switch). */
  resetLocalState: () => void;

  addProduct: (product: Omit<Product, 'id'>) => string;
  updateProduct: (id: string, updates: Partial<Product>) => void;
  deleteProduct: (id: string) => void;
  toggleArchiveProduct: (id: string) => void;

  recordRoutineCheckIn: (date: string, routine: 'am' | 'pm', completed?: boolean) => void;
  recordSkinReaction: (date: string, feel: CheckInRecord['skinFeel'], notes?: string) => void;

  exportData: () => string;
  importData: (jsonString: string) => { success: boolean; message: string };
  clearAllData: () => void;
  loadSampleData: () => void;
}

const DEFAULT_PROFILE: Profile = {
  concerns: [],
  sensitive: false,
  skinReactivity: 'rarely',
  excludedIngredients: [],
  experienceLevel: 'beginner',
  reproductiveStatus: [],
  pregnancyOrNursing: false,
  isOnboarded: false,
};

/** Tombstones for ids removed from local data, all stamped with the same time. */
function tombstonesFor(ids: string[], now: string): Record<string, string> {
  return Object.fromEntries(ids.map((id) => [id, now]));
}

function withoutKeys(record: Record<string, string>, keys: Set<string>): Record<string, string> {
  return Object.fromEntries(Object.entries(record).filter(([key]) => !keys.has(key)));
}

const daysAgo = (n: number): string => format(subDays(new Date(), n), 'yyyy-MM-dd');

/** Sample dates are relative to today so the demo never goes stale. */
export const SAMPLE_PRODUCTS: Product[] = [
  {
    id: 'prod-cleanser-1',
    name: 'CeraVe Hydrating Facial Cleanser',
    type: 'cleanser',
    ingredients: ['ceramides', 'hyaluronic-acid', 'glycerin'],
    productForm: 'rinse-off',
    openedOn: daysAgo(70),
    monthsValid: 12,
    bottle: 'pump',
    color: '#919D85',
    isCombinationProduct: false,
    retailer: 'Flipkart',
    productUrl:
      'https://www.flipkart.com/cerave-hydrating-cleanser-dry-skin-ceramides-dermatologist-recommended-face-wash/p/itmdcdf7234d1ad5',
    imageUrl:
      'https://rukminim2.flixcart.com/image/480/640/xif0q/face-wash/x/9/l/-original-imahgnkfztqn5je4.jpeg',
  },
  {
    id: 'prod-toner-1',
    name: 'Minimalist Glycolic Acid 8% Exfoliating Liquid',
    type: 'toner',
    ingredients: ['glycolic-acid', 'glycerin'],
    productForm: 'leave-on',
    openedOn: daysAgo(55),
    monthsValid: 12,
    bottle: 'tube',
    color: '#C496A1',
    isCombinationProduct: false,
    retailer: 'Minimalist',
    productUrl: 'https://beminimalist.co/products/glycolic-acid-08-exfoliating-liquid-toner',
    imageUrl: 'https://cdn.shopify.com/s/files/1/0410/9608/5665/files/GlycolicNew.png',
  },
  {
    id: 'prod-serum-retinol',
    name: 'Minimalist Retinol 0.3% Face Serum',
    type: 'serum',
    ingredients: ['retinol', 'squalane'],
    productForm: 'leave-on',
    openedOn: daysAgo(40),
    monthsValid: 6,
    bottle: 'dropper',
    color: '#8E88A3',
    isCombinationProduct: false,
    directions: {
      source: 'default',
      nightsPerWeek: 3,
      time: 'PM',
    },
    retailer: 'Minimalist',
    productUrl: 'https://beminimalist.co/products/retinol-0-3-q10',
    imageUrl: 'https://cdn.shopify.com/s/files/1/0410/9608/5665/files/Reti3New.png',
  },
  {
    id: 'prod-serum-niacinamide',
    name: 'Minimalist Niacinamide 5% Face Serum',
    type: 'serum',
    ingredients: ['niacinamide', 'hyaluronic-acid'],
    productForm: 'leave-on',
    openedOn: daysAgo(340), // ~25 days left of its 12M PAO: shows the expiry warning,
    monthsValid: 12,
    bottle: 'dropper',
    color: '#DDD6EB',
    isCombinationProduct: false,
    retailer: 'Minimalist',
    productUrl: 'https://beminimalist.co/products/niacinamide-5-hyaluronic-acid-1',
    imageUrl:
      'https://cdn.shopify.com/s/files/1/0410/9608/5665/products/Niacinamide5_1200-1-min.png',
  },
  {
    id: 'prod-cream-1',
    name: 'CeraVe Moisturising Cream',
    type: 'moisturizer',
    ingredients: ['ceramides', 'hyaluronic-acid', 'glycerin'],
    productForm: 'leave-on',
    openedOn: daysAgo(95),
    monthsValid: 12,
    bottle: 'jar',
    color: '#919D85',
    isCombinationProduct: false,
    retailer: 'Nykaa',
    productUrl:
      'https://www.nykaa.com/cerave-moisturizing-cream-for-dry-to-very-dry-skin-with-ceramides-hyaluronic-acid/p/13169472',
    imageUrl:
      'https://images-static.nykaa.com/media/catalog/product/tr:h-800,w-800,cm-pad_resize/4/8/480b2a7CERAV00000001_1.jpg',
  },
  {
    id: 'prod-spf-1',
    name: 'Beauty of Joseon Relief Sun: Rice + Niacinamide SPF 50+',
    type: 'sunscreen',
    ingredients: ['sunscreen-filters', 'niacinamide', 'glycerin'],
    productForm: 'leave-on',
    openedOn: daysAgo(60),
    monthsValid: 12,
    bottle: 'tube',
    color: '#EBE1C6',
    isCombinationProduct: false,
    retailer: 'Beauty of Joseon',
    productUrl: 'https://beautyofjoseon.com/products/relief-sun-rice-probiotics',
    imageUrl: 'https://cdn.shopify.com/s/files/1/0558/4135/7989/files/03_0805__-_ROW.jpg',
  },
];

function buildSampleState(): Pick<AppState, 'profile' | 'products' | 'checkIns'> {
  return {
    profile: {
      skinType: 'combination',
      concerns: ['acne', 'barrier', 'dullness'],
      sensitive: false,
      excludedIngredients: [],
      experienceLevel: 'intermediate',
      pregnancyOrNursing: false,
      isOnboarded: true,
    },
    products: SAMPLE_PRODUCTS.map((p) => ({ ...p })),
    // A 3-day streak ending yesterday, so the streak flame has something to show
    checkIns: {
      [daysAgo(3)]: { am: true, pm: true, skinFeel: 'great' },
      [daysAgo(2)]: { am: true, pm: true, skinFeel: 'good' },
      [daysAgo(1)]: { am: true, pm: false, skinFeel: 'neutral' },
    },
  };
}

/**
 * Browser storage can be hand-edited or corrupted: never let a malformed record
 * reach the pages, which assume every Product has an `ingredients` array.
 */
export function mergePersistedState(persistedState: unknown, currentState: AppState): AppState {
  const persisted = (persistedState ?? {}) as Partial<AppState>;
  const products = Array.isArray(persisted.products)
    ? persisted.products.flatMap((raw) => {
      const valid = validateProduct(raw);
      return valid ? [valid] : [];
    })
    : currentState.products;
  const checkIns: Record<string, CheckInRecord> = {};
  if (persisted.checkIns && typeof persisted.checkIns === 'object') {
    for (const [date, raw] of Object.entries(persisted.checkIns)) {
      const valid = validateCheckIn(raw);
      if (valid) checkIns[date] = valid;
    }
  }
  const productDeletions: Record<string, string> = {};
  if (persisted.productDeletions && typeof persisted.productDeletions === 'object') {
    for (const [id, deletedAt] of Object.entries(persisted.productDeletions)) {
      if (isValidFirestoreDocId(id) && typeof deletedAt === 'string') productDeletions[id] = deletedAt;
    }
  }
  const checkInDeletions: Record<string, string> = {};
  if (persisted.checkInDeletions && typeof persisted.checkInDeletions === 'object') {
    for (const [date, deletedAt] of Object.entries(persisted.checkInDeletions)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(date) && typeof deletedAt === 'string') {
        checkInDeletions[date] = deletedAt;
      }
    }
  }
  const profile: Profile = {
    ...currentState.profile,
    ...(validateProfile(persisted.profile) ?? {}),
  };
  return {
    ...currentState,
    isGuest: persisted.isGuest === true,
    isLocalOnly: persisted.isLocalOnly === true,
    profile,
    products,
    checkIns,
    productDeletions,
    checkInDeletions,
  };
}

export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
      version: CURRENT_SCHEMA_VERSION,
      user: null,
      isGuest: false,
      isLocalOnly: false,
      authReady: false,
      profile: DEFAULT_PROFILE,
      products: [],
      checkIns: {},
      productDeletions: {},
      checkInDeletions: {},
      cloudSyncStatus: 'idle',
      cloudSyncError: null,
      lastCloudSyncAt: null,
      cloudSyncRequest: 0,
      cloudSyncPaused: false,

      // Signing in supersedes local-only mode: the account becomes the owner of the data.
      setUser: (user) => set(user ? { user, isLocalOnly: false } : { user }),
      setAuthReady: () => set({ authReady: true }),
      enterLocalMode: () => set({ isLocalOnly: true, isGuest: false }),
      requestCloudSync: () =>
        set((state) => ({ cloudSyncRequest: state.cloudSyncRequest + 1 })),

      setCloudSyncPaused: (paused) => set({ cloudSyncPaused: paused }),

      removeSensitiveAnswers: () =>
        set((state) => ({
          profile: {
            ...state.profile,
            age: undefined,
            gender: undefined,
            reproductiveStatus: [],
            pregnancyOrNursing: false,
            currentTreatments: [],
            skinIrritated: undefined,
          },
        })),

      updateProfile: (updates) =>
        set((state) => {
          const next = { ...updates };
          // Keep the derived flag and list in step with the pregnancy / breastfeeding answer
          if (updates.reproductiveStatus !== undefined) {
            next.reproductiveStatus = normalizeSelection(updates.reproductiveStatus);
            next.pregnancyOrNursing = hasActiveStatus(next.reproductiveStatus);
          } else if (updates.pregnancyOrNursing !== undefined) {
            if (updates.pregnancyOrNursing) {
              if (!hasActiveStatus(state.profile.reproductiveStatus)) {
                next.reproductiveStatus = ['pregnant'];
              }
            } else {
              next.reproductiveStatus = [];
            }
          }
          return { profile: { ...state.profile, ...next } };
        }),

      resetOnboarding: () =>
        set(() => ({
          profile: { ...DEFAULT_PROFILE },
        })),

      addProduct: (productData) => {
        const id = `prod_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        const candidate: Product = { ...productData, id, updatedAt: new Date().toISOString() };
        const valid = validateProduct(candidate);
        if (!valid) return '';
        set((state) => ({
          products: [...state.products, valid],
        }));
        return valid.id;
      },

      updateProduct: (id, updates) =>
        set((state) => ({
          products: state.products.map((p) => {
            if (p.id !== id) return p;
            const candidate: Product = {
              ...p,
              ...updates,
              id: p.id,
              updatedAt: new Date().toISOString(),
            };
            return validateProduct(candidate) ?? p;
          }),
        })),

      deleteProduct: (id) =>
        set((state) => ({
          products: state.products.filter((p) => p.id !== id),
          productDeletions: { ...state.productDeletions, [id]: new Date().toISOString() },
        })),

      toggleArchiveProduct: (id) =>
        set((state) => ({
          products: state.products.map((p) =>
            p.id === id
              ? { ...p, isArchived: !p.isArchived, updatedAt: new Date().toISOString() }
              : p
          ),
        })),

      recordRoutineCheckIn: (date, routine, completed) =>
        set((state) => {
          const current = state.checkIns[date] || { am: false, pm: false };
          const nextVal = completed !== undefined ? completed : !current[routine];
          return {
            checkIns: {
              ...state.checkIns,
              [date]: {
                ...current,
                [routine]: nextVal,
                updatedAt: new Date().toISOString(),
              },
            },
          };
        }),

      recordSkinReaction: (date, feel, notes) =>
        set((state) => {
          const current = state.checkIns[date] || { am: false, pm: false };
          return {
            checkIns: {
              ...state.checkIns,
              [date]: {
                ...current,
                ...(feel !== undefined ? { skinFeel: feel } : {}),
                notes: notes ?? current.notes,
                updatedAt: new Date().toISOString(),
              },
            },
          };
        }),

      exportData: () => {
        const { version, profile, products, checkIns } = get();
        const exportPayload = {
          app: 'Skincare Routine Builder',
          version,
          exportedAt: new Date().toISOString(),
          data: {
            profile,
            products,
            checkIns,
          },
        };
        return JSON.stringify(exportPayload, null, 2);
      },

      importData: (jsonString: string) => {
        let parsed: unknown;
        try {
          parsed = JSON.parse(jsonString);
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err);
          return { success: false, message: `Failed to import data: ${message}` };
        }

        const root = parsed as Record<string, unknown> | null;
        const candidate =
          root && typeof root === 'object' && 'data' in root && root.data ? root.data : parsed;
        const valid = validateImport(candidate);
        if (!valid) {
          return {
            success: false,
            message: 'This file has no valid profile, products or check-ins to import.',
          };
        }

        // Everything merges: imported records win on a matching id/date, nothing already
        // on the shelf is deleted (a deletion would also sync to the cloud account).
        set((state) => {
          const now = new Date().toISOString();
          let products = state.products;
          let productDeletions = state.productDeletions;
          if (valid.products) {
            const byId = new Map(state.products.map((p) => [p.id, p]));
            const importedIds = new Set<string>();
            valid.products.forEach((p) => {
              importedIds.add(p.id);
              const deletedAt = state.productDeletions[p.id];
              const updatedAt =
                p.updatedAt && (!deletedAt || p.updatedAt > deletedAt) ? p.updatedAt : now;
              byId.set(p.id, { ...p, updatedAt });
            });
            products = Array.from(byId.values());
            productDeletions = withoutKeys(state.productDeletions, importedIds);
          }

          let checkIns = state.checkIns;
          let checkInDeletions = state.checkInDeletions;
          if (valid.checkIns) {
            const importedDates = new Set<string>();
            const nextCheckIns: Record<string, CheckInRecord> = { ...state.checkIns };
            for (const [date, c] of Object.entries(valid.checkIns)) {
              importedDates.add(date);
              const deletedAt = state.checkInDeletions[date];
              const updatedAt =
                c.updatedAt && (!deletedAt || c.updatedAt > deletedAt) ? c.updatedAt : now;
              nextCheckIns[date] = { ...c, updatedAt };
            }
            checkIns = nextCheckIns;
            checkInDeletions = withoutKeys(state.checkInDeletions, importedDates);
          }

          let profile = state.profile;
          if (valid.profile) {
            const nextProfile: Partial<Profile> = { ...valid.profile };
            if (valid.profile.reproductiveStatus !== undefined) {
              nextProfile.reproductiveStatus = normalizeSelection(valid.profile.reproductiveStatus);
              nextProfile.pregnancyOrNursing = hasActiveStatus(nextProfile.reproductiveStatus);
            } else if (valid.profile.pregnancyOrNursing !== undefined) {
              if (valid.profile.pregnancyOrNursing) {
                if (!hasActiveStatus(state.profile.reproductiveStatus)) {
                  nextProfile.reproductiveStatus = ['pregnant'];
                }
              } else {
                nextProfile.reproductiveStatus = [];
              }
            }
            profile = { ...state.profile, ...nextProfile };
            if (
              valid.profile.avoidIngredients !== undefined ||
              valid.profile.preferNotIngredients !== undefined ||
              valid.profile.excludedIngredients !== undefined
            ) {
              profile.excludedIngredients = Array.from(
                new Set([
                  ...(profile.excludedIngredients ?? []),
                  ...(profile.avoidIngredients ?? []),
                  ...(profile.preferNotIngredients ?? []),
                ])
              );
            }
          }

          return {
            profile,
            products,
            checkIns,
            productDeletions,
            checkInDeletions,
          };
        });

        const skipped = valid.skippedProducts + valid.skippedCheckIns;
        return {
          success: true,
          message:
            skipped > 0
              ? `Data imported. ${skipped} invalid item(s) were skipped.`
              : 'Data imported successfully.',
        };
      },

      clearAllData: () =>
        set((state) => {
          const now = new Date().toISOString();
          return {
            profile: DEFAULT_PROFILE,
            products: [],
            checkIns: {},
            productDeletions: {
              ...state.productDeletions,
              ...tombstonesFor(state.products.map((p) => p.id), now),
            },
            checkInDeletions: {
              ...state.checkInDeletions,
              ...tombstonesFor(Object.keys(state.checkIns), now),
            },
          };
        }),

      loadSampleData: () =>
        set((state) => {
          // Sample records are stamped now, so they win over any older cloud copy. Anything
          // the sample replaces is tombstoned, so other devices learn about the removal.
          const now = new Date().toISOString();
          const next = buildSampleState();
          const products = next.products.map((p) => ({ ...p, updatedAt: now }));
          const checkIns = Object.fromEntries(
            Object.entries(next.checkIns).map(([date, c]) => [date, { ...c, updatedAt: now }])
          );
          const keptIds = new Set(products.map((p) => p.id));
          const keptDates = new Set(Object.keys(checkIns));
          return {
            profile: next.profile,
            products,
            checkIns,
            productDeletions: {
              ...withoutKeys(state.productDeletions, keptIds),
              ...tombstonesFor(state.products.filter((p) => !keptIds.has(p.id)).map((p) => p.id), now),
            },
            checkInDeletions: {
              ...withoutKeys(state.checkInDeletions, keptDates),
              ...tombstonesFor(Object.keys(state.checkIns).filter((d) => !keptDates.has(d)), now),
            },
          };
        }),

      enterGuestMode: () => set({ ...buildSampleState(), isGuest: true }),

      resetLocalState: () =>
        set({
          isGuest: false,
          isLocalOnly: false,
          profile: { ...DEFAULT_PROFILE },
          products: [],
          checkIns: {},
          productDeletions: {},
          checkInDeletions: {},
          cloudSyncStatus: 'idle',
          cloudSyncError: null,
          lastCloudSyncAt: null,
          cloudSyncPaused: false,
        }),
    }),
    {
      name: 'skincare-routine-builder-storage',
      version: CURRENT_SCHEMA_VERSION,
      storage: createJSONStorage(() =>
        typeof window !== 'undefined' &&
          window.localStorage &&
          typeof window.localStorage.setItem === 'function'
          ? window.localStorage
          : {
            getItem: () => null,
            setItem: () => { },
            removeItem: () => { },
          }
      ),
      // Don't persist `user`: it is set from Firebase auth on every load
      partialize: (state) => ({
        version: state.version,
        isGuest: state.isGuest,
        isLocalOnly: state.isLocalOnly,
        profile: state.profile,
        products: state.products,
        checkIns: state.checkIns,
        productDeletions: state.productDeletions,
        checkInDeletions: state.checkInDeletions,
      }),
      merge: (persistedState, currentState) => mergePersistedState(persistedState, currentState),
      migrate: (persistedState: unknown, version: number) => {
        if (version === 0) {
          // Schema 0 -> 1 migration if needed
          return {
            ...(persistedState as Record<string, unknown>),
            version: CURRENT_SCHEMA_VERSION,
          } as unknown as AppState;
        }
        return persistedState as AppState;
      },
    }
  )
);