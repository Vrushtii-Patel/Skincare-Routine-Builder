import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { format } from 'date-fns';
import { Today } from '../Today';
import { Settings } from '../Settings';
import { ProductFormModal } from '../../components/shelf/ProductFormModal';
import { useStore } from '../../store/useStore';
import type { Product } from '../../types';

const resetStore = () =>
  useStore.setState({
    user: null,
    isGuest: false,
    isLocalOnly: true,
    profile: {
      concerns: ['acne'],
      sensitive: false,
      skinReactivity: 'rarely',
      excludedIngredients: [],
      isOnboarded: true,
    },
    products: [],
    checkIns: {},
    productDeletions: {},
    checkInDeletions: {},
  });

describe('Today journal state sync and notes saving (Issue #3)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 20, 23, 59, 0));
    resetStore();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('saves skin notes on blur even when no skin feel mood is selected', () => {
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    render(
      <MemoryRouter>
        <Today />
      </MemoryRouter>
    );

    const textarea = screen.getByLabelText(/skin notes for today/i);
    fireEvent.change(textarea, { target: { value: 'Dryness near jawline' } });
    fireEvent.blur(textarea);

    expect(useStore.getState().checkIns[todayStr]?.notes).toBe('Dryness near jawline');
    expect(useStore.getState().checkIns[todayStr]?.skinFeel).toBeUndefined();
  });

  it('resyncs selected feel and notes when checkIns update externally or date rolls over at midnight', () => {
    const day1 = '2026-12-20';
    const day2 = '2026-12-21';
    useStore.setState({
      checkIns: {
        [day1]: { am: false, pm: false, skinFeel: 'tight', notes: 'Day 1 note' },
        [day2]: { am: true, pm: false, skinFeel: 'great', notes: 'Day 2 note' },
      },
    });

    render(
      <MemoryRouter>
        <Today />
      </MemoryRouter>
    );

    const textarea = screen.getByLabelText(/skin notes for today/i) as HTMLTextAreaElement;
    expect(textarea.value).toBe('Day 1 note');
    expect(screen.getByRole('button', { name: /tight/i })).toHaveAttribute('aria-pressed', 'true');

    // External update (e.g., cloud sync or importData) on same day
    act(() => {
      useStore.setState({
        checkIns: {
          ...useStore.getState().checkIns,
          [day1]: { am: true, pm: false, skinFeel: 'good', notes: 'Synced note' },
        },
      });
    });
    expect(textarea.value).toBe('Synced note');
    expect(screen.getByRole('button', { name: /balanced/i })).toHaveAttribute('aria-pressed', 'true');

    // Midnight rollover advances todayDate from Dec 20 to Dec 21
    act(() => {
      vi.advanceTimersByTime(65_000);
    });
    expect(textarea.value).toBe('Day 2 note');
    expect(screen.getByRole('button', { name: /radiant/i })).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('ProductFormModal resets stale directions between products (Issue #3)', () => {
  const clinicianProduct: Product = {
    id: 'p-clinician',
    name: 'Clinician Retinoid',
    type: 'treatment',
    ingredients: ['tretinoin'],
    productForm: 'leave-on',
    openedOn: '2026-11-01',
    monthsValid: 6,
    bottle: 'tube',
    color: '#8E88A3',
    isCombinationProduct: false,
    directions: {
      source: 'clinician',
      nightsPerWeek: 2,
      fixedDays: ['mon', 'thu'],
      time: 'AM',
      directedTogetherWith: ['other-id'],
    },
  };

  const labelProductWithoutTimeOrDays: Product = {
    id: 'p-label',
    name: 'Label Exfoliant',
    type: 'serum',
    ingredients: ['glycolic-acid'],
    productForm: 'leave-on',
    openedOn: '2026-11-01',
    monthsValid: 12,
    bottle: 'dropper',
    color: '#C496A1',
    isCombinationProduct: false,
    directions: {
      source: 'label',
      nightsPerWeek: 4,
    },
  };

  it('does not leak clinician fixedDays, AM time, or directedTogetherWith into the next edited product', () => {
    const onSave = vi.fn();
    const { rerender } = render(
      <ProductFormModal
        isOpen={true}
        onClose={vi.fn()}
        onSave={onSave}
        initialProduct={clinicianProduct}
      />
    );

    rerender(
      <ProductFormModal
        isOpen={true}
        onClose={vi.fn()}
        onSave={onSave}
        initialProduct={labelProductWithoutTimeOrDays}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0][0].directions).toEqual({
      source: 'label',
      nightsPerWeek: 4,
      fixedDays: undefined,
      time: 'PM',
      directedTogetherWith: undefined,
    });
  });

  it('ignores stale fixedDays length when switching direction source from clinician to label', () => {
    const onSave = vi.fn();
    render(
      <ProductFormModal
        isOpen={true}
        onClose={vi.fn()}
        onSave={onSave}
        initialProduct={clinicianProduct}
      />
    );

    fireEvent.click(screen.getByRole('radio', { name: /product label/i }));
    const freqInput = screen.getByDisplayValue('2');
    fireEvent.change(freqInput, { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0][0].directions).toMatchObject({
      source: 'label',
      nightsPerWeek: 5,
      fixedDays: undefined,
    });
  });
});

describe('Settings skinType preservation and profile resync (Issue #3)', () => {
  beforeEach(() => {
    resetStore();
  });

  it('preserves undefined skinType ("Not sure yet") instead of coercing to combination on save', () => {
    render(
      <MemoryRouter>
        <Settings />
      </MemoryRouter>
    );

    const select = screen.getByLabelText('Skin type') as HTMLSelectElement;
    expect(select.value).toBe('');

    fireEvent.change(screen.getByLabelText('Age'), { target: { value: '29' } });
    fireEvent.click(screen.getByRole('button', { name: /save profile changes/i }));

    expect(useStore.getState().profile.skinType).toBeUndefined();
    expect(useStore.getState().profile.age).toBe(29);
  });

  it('resyncs form inputs when store profile changes via importData or external sync', () => {
    render(
      <MemoryRouter>
        <Settings />
      </MemoryRouter>
    );

    expect((screen.getByLabelText('Skin type') as HTMLSelectElement).value).toBe('');

    act(() => {
      useStore.getState().importData(
        JSON.stringify({
          profile: {
            skinType: 'dry',
            skinReactivity: 'easily',
            sensitive: true,
            age: 41,
            gender: 'non-binary',
            isOnboarded: true,
          },
        })
      );
    });

    expect((screen.getByLabelText('Skin type') as HTMLSelectElement).value).toBe('dry');
    expect((screen.getByLabelText('Skin reactivity') as HTMLSelectElement).value).toBe('easily');
    expect(screen.getByLabelText('Age')).toHaveValue(41);
    expect((screen.getByLabelText('Gender') as HTMLSelectElement).value).toBe('non-binary');
  });
});
