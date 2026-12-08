/**
 * Zustand Application State Store
 * Implements versioned local-first persistence with migration support.
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { Product, Profile, CheckInRecord } from '../types';

export const CURRENT_SCHEMA_VERSION = 1;

interface AuthUser {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
}

interface AppState {
  version: number;
  user: AuthUser | null;
  profile: Profile;
  products: Product[];
  checkIns: Record<string, CheckInRecord>;

  // Actions
  setUser: (user: AuthUser | null) => void;
  updateProfile: (profile: Partial<Profile>) => void;
  resetOnboarding: () => void;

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
  pregnancyOrNursing: false,
  isOnboarded: false,
};

export const SAMPLE_PRODUCTS: Product[] = [
  {
    id: 'prod-cleanser-1',
    name: 'CeraVe Hydrating Facial Cleanser',
    type: 'cleanser',
    ingredients: ['ceramides', 'hyaluronic-acid', 'glycerin'],
    productForm: 'rinse-off',
    openedOn: '2026-09-01',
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
    openedOn: '2026-09-15',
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
    openedOn: '2026-10-01',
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
    openedOn: '2026-08-20',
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
    openedOn: '2026-08-10',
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
    openedOn: '2026-09-10',
    monthsValid: 12,
    bottle: 'tube',
    color: '#EBE1C6',
    isCombinationProduct: false,
    retailer: 'Beauty of Joseon',
    productUrl: 'https://beautyofjoseon.com/products/relief-sun-rice-probiotics',
    imageUrl: 'https://cdn.shopify.com/s/files/1/0558/4135/7989/files/03_0805__-_ROW.jpg',
  },
];

export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
      version: CURRENT_SCHEMA_VERSION,
      user: null,
      profile: DEFAULT_PROFILE,
      products: [],
      checkIns: {},

      setUser: (user) => set({ user }),

      updateProfile: (updates) =>
        set((state) => ({
          profile: { ...state.profile, ...updates },
        })),

      resetOnboarding: () =>
        set(() => ({
          profile: { ...DEFAULT_PROFILE },
        })),

      addProduct: (productData) => {
        const id = `prod_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        const newProduct: Product = { ...productData, id };
        set((state) => ({
          products: [...state.products, newProduct],
        }));
        return id;
      },

      updateProduct: (id, updates) =>
        set((state) => ({
          products: state.products.map((p) => (p.id === id ? { ...p, ...updates } : p)),
        })),

      deleteProduct: (id) =>
        set((state) => ({
          products: state.products.filter((p) => p.id !== id),
        })),

      toggleArchiveProduct: (id) =>
        set((state) => ({
          products: state.products.map((p) =>
            p.id === id ? { ...p, isArchived: !p.isArchived } : p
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
                skinFeel: feel,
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
        try {
          const parsed = JSON.parse(jsonString);
          if (!parsed || typeof parsed !== 'object') {
            return { success: false, message: 'Invalid JSON file.' };
          }
          const imported = parsed.data || parsed;
          if (!imported.profile && !imported.products) {
            return {
              success: false,
              message: 'JSON missing required profile or products structure.',
            };
          }

          set((state) => ({
            profile: imported.profile ? { ...state.profile, ...imported.profile } : state.profile,
            products: Array.isArray(imported.products) ? imported.products : state.products,
            checkIns: imported.checkIns && typeof imported.checkIns === 'object'
              ? { ...state.checkIns, ...imported.checkIns }
              : state.checkIns,
          }));

          return { success: true, message: 'Data imported successfully.' };
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err);
          return { success: false, message: `Failed to import data: ${message}` };
        }
      },

      clearAllData: () =>
        set({
          profile: DEFAULT_PROFILE,
          products: [],
          checkIns: {},
        }),

      loadSampleData: () =>
        set({
          profile: {
            skinType: 'combination',
            concerns: ['acne', 'barrier', 'dullness'],
            sensitive: false,
            excludedIngredients: [],
            experienceLevel: 'intermediate',
            pregnancyOrNursing: false,
            isOnboarded: true,
          },
          products: SAMPLE_PRODUCTS,
          checkIns: {
            '2026-10-27': { am: true, pm: true, skinFeel: 'great' },
            '2026-10-28': { am: true, pm: true, skinFeel: 'good' },
            '2026-10-29': { am: true, pm: false, skinFeel: 'neutral' },
          },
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
              setItem: () => {},
              removeItem: () => {},
            }
      ),
      // Don't persist `user`: it is set from Firebase auth on every load
      partialize: (state) => ({
        version: state.version,
        profile: state.profile,
        products: state.products,
        checkIns: state.checkIns,
      }),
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