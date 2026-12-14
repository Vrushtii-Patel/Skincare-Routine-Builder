import { describe, it, expect } from 'vitest';
import { act, render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import { BottleIllustration } from '../skincare/SkincareIllustrations';
import { Modal } from '../ui/Modal';
import {
  AppDisclaimerFooter,
  RetinoidPregnancyAdvisory,
  SunscreenGuidanceNotice,
} from '../safety/SafetyNotices';
import { Welcome } from '../../pages/Welcome';
import { Quiz } from '../../pages/Quiz';
import { Today } from '../../pages/Today';
import { Week } from '../../pages/Week';
import { Shelf } from '../../pages/Shelf';
import { Settings } from '../../pages/Settings';
import { Routine } from '../../pages/Routine';
import { Navbar } from '../layout/Navbar';
import { useStore } from '../../store/useStore';
import { Product } from '../../types';

/** The quiz starts on the About You step; complete it so the tests below reach the skin questions. */
function completeAboutStep() {
  fireEvent.change(screen.getByLabelText(/how old are you/i), { target: { value: '32' } });
  fireEvent.click(screen.getByRole('button', { name: 'Woman' }));
  fireEvent.click(screen.getByRole('button', { name: /continue/i }));
}

describe('UI Components & Accessibility', () => {
  it('renders custom SVG bottle illustrations in each shape', () => {
    const { container: dropper } = render(<BottleIllustration shape="dropper" color="#C496A1" />);
    expect(dropper.querySelector('svg')).toBeInTheDocument();

    const { container: tube } = render(<BottleIllustration shape="tube" color="#919D85" />);
    expect(tube.querySelector('svg')).toBeInTheDocument();

    const { container: jar } = render(<BottleIllustration shape="jar" color="#8E88A3" />);
    expect(jar.querySelector('svg')).toBeInTheDocument();

    const { container: pump } = render(<BottleIllustration shape="pump" color="#EBE1C6" />);
    expect(pump.querySelector('svg')).toBeInTheDocument();
  });

  it('renders modal dialog with accessible attributes and close trigger', () => {
    let closed = false;
    const { rerender } = render(
      <Modal isOpen={true} onClose={() => { closed = true; }} title="Test Modal">
        <p>Modal content</p>
      </Modal>
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Test Modal')).toBeInTheDocument();
    expect(screen.getByText('Modal content')).toBeInTheDocument();

    const closeBtn = screen.getByLabelText('Close dialog');
    fireEvent.click(closeBtn);
    expect(closed).toBe(true);

    rerender(
      <Modal isOpen={false} onClose={() => { }} title="Test Modal">
        <p>Modal content</p>
      </Modal>
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('only lets demo users replace their Settings data with the sample shelf after confirmation', () => {
    act(() => {
      useStore.setState({
        user: { uid: 'signed-in-user', displayName: 'User', email: 'user@example.com' },
        isGuest: false,
      });
    });
    const signedInView = render(
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Settings />
      </BrowserRouter>
    );
    expect(screen.queryByRole('button', { name: 'Reset with Sample Shelf' })).not.toBeInTheDocument();
    signedInView.unmount();

    act(() => {
      useStore.getState().setUser(null);
      useStore.getState().enterGuestMode();
      useStore.getState().updateProfile({ concerns: ['dryness'] });
    });
    const guestView = render(
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Settings />
      </BrowserRouter>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Reset with Sample Shelf' }));
    expect(screen.getByText(/replace your current profile, product shelf, and check-in history/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(useStore.getState().profile.concerns).toEqual(['dryness']);

    fireEvent.click(screen.getByRole('button', { name: 'Reset with Sample Shelf' }));
    fireEvent.click(screen.getByRole('button', { name: 'Replace with Sample Shelf' }));
    expect(useStore.getState().profile.concerns).toEqual(['acne', 'barrier', 'dullness']);
    expect(useStore.getState().products.length).toBeGreaterThan(0);
    guestView.unmount();
    act(() => {
      useStore.getState().resetLocalState();
      useStore.getState().setUser(null);
    });
  });

  it('only exposes the Shelf sample loader in demo mode and confirms replacement', () => {
    act(() => {
      useStore.setState({
        user: { uid: 'signed-in-user', displayName: 'User', email: 'user@example.com' },
        isGuest: false,
        products: [],
      });
    });
    const signedInView = render(
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Shelf />
      </BrowserRouter>
    );
    expect(screen.queryByRole('button', { name: 'Load Sample Shelf' })).not.toBeInTheDocument();
    signedInView.unmount();

    act(() => {
      useStore.getState().setUser(null);
      useStore.getState().enterGuestMode();
      useStore.setState({ products: [] });
    });
    const guestView = render(
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Shelf />
      </BrowserRouter>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Load Sample Shelf' }));
    expect(screen.getByText(/replace your current profile, product shelf, and check-in history/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Replace with Sample Shelf' }));
    expect(useStore.getState().products.length).toBeGreaterThan(0);
    guestView.unmount();
    act(() => {
      useStore.getState().resetLocalState();
      useStore.getState().setUser(null);
    });
  });

  it('renders exact safety notice copy verbatim', () => {
    render(<AppDisclaimerFooter />);
    expect(
      screen.getByText(
        'General skincare organiser, not medical advice. It cannot diagnose skin conditions or replace a dermatologist.'
      )
    ).toBeInTheDocument();

    render(<RetinoidPregnancyAdvisory />);
    expect(
      screen.getByText(
        'If you are pregnant or planning a pregnancy, do not use topical retinoids without medical advice. If breastfeeding, ask your clinician whether your specific product is appropriate.'
      )
    ).toBeInTheDocument();

    render(<SunscreenGuidanceNotice />);
    expect(
      screen.getByText(
        'Use broad-spectrum SPF 30+ and water-resistant sunscreen, and reapply about every 2 hours when outdoors. Follow the label.'
      )
    ).toBeInTheDocument();
  });

  it('shows pregnancy and breastfeeding schedule guidance on Today and Week only when selected', () => {
    const originalPregnancySetting = useStore.getState().profile.pregnancyOrNursing;
    useStore.getState().updateProfile({ pregnancyOrNursing: true });

    const { unmount } = render(
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Today />
      </BrowserRouter>
    );

    // Older data with only the flag is read as pregnant, the most cautious reading
    expect(screen.getByRole('note', { name: 'Pregnancy and breastfeeding precautions' })).toBeInTheDocument();
    expect(screen.getByText('Pregnant:', { exact: false })).toBeInTheDocument();
    expect(screen.queryByText('Breastfeeding:', { exact: false })).not.toBeInTheDocument();
    expect(
      screen.getByText(/We do not certify any product or ingredient as safe during pregnancy or breastfeeding/i)
    ).toBeInTheDocument();

    unmount();
    render(
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Week />
      </BrowserRouter>
    );
    expect(screen.getByRole('note', { name: 'Pregnancy and breastfeeding precautions' })).toBeInTheDocument();

    act(() => {
      useStore.getState().updateProfile({ pregnancyOrNursing: false });
    });
    expect(screen.queryByRole('note', { name: 'Pregnancy and breastfeeding precautions' })).not.toBeInTheDocument();
    act(() => {
      useStore.getState().updateProfile({ pregnancyOrNursing: originalPregnancySetting });
    });
  });

  it('holds retinoids out of the Week plan while pregnant and explains why', () => {
    const originalState = useStore.getState();
    const retinol: Product = {
      id: 'held-retinol',
      name: 'Held Night Retinol',
      type: 'serum',
      ingredients: ['retinol'],
      productForm: 'leave-on',
      openedOn: '2026-10-01',
      monthsValid: 6,
      bottle: 'dropper',
      color: '#C496A1',
      isCombinationProduct: false,
    };
    act(() => {
      useStore.setState({
        profile: { ...originalState.profile, isOnboarded: true, reproductiveStatus: ['pregnant'], pregnancyOrNursing: true },
        products: [retinol],
        checkIns: {},
      });
    });
    const view = render(
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Week />
      </BrowserRouter>
    );
    expect(screen.getByText(/Dermatology guidance is to avoid retinoids during pregnancy/i)).toBeInTheDocument();
    expect(screen.getByText(/Ask your prescriber or clinician before using it/i)).toBeInTheDocument();
    view.unmount();
    act(() => {
      useStore.setState({
        profile: originalState.profile,
        products: originalState.products,
        checkIns: originalState.checkIns,
      });
    });
  });

  it('connects plan decisions and retinoid advisories to routine products and editing actions', () => {
    const originalState = useStore.getState();
    const retinoidProduct: Product = {
      id: 'routine-retinoid',
      name: 'Routine Retinol',
      type: 'serum' as const,
      ingredients: ['retinol'],
      productForm: 'leave-on' as const,
      openedOn: '2026-10-01',
      monthsValid: 6,
      bottle: 'dropper' as const,
      color: '#C496A1',
      isCombinationProduct: false,
      directions: {
        source: 'clinician' as const,
        time: 'PM' as const,
        nightsPerWeek: 7,
      },
    };
    const conflictingProduct: Product = {
      id: 'routine-glycolic',
      name: 'Glycolic Exfoliant',
      type: 'exfoliant',
      ingredients: ['glycolic-acid'],
      productForm: 'leave-on',
      openedOn: '2026-10-01',
      monthsValid: 6,
      bottle: 'tube',
      color: '#919D85',
      isCombinationProduct: false,
      directions: {
        source: 'clinician',
        time: 'PM',
        nightsPerWeek: 7,
      },
    };
    const excludedProduct = {
      id: 'excluded-product',
      name: 'Excluded BHA',
      type: 'treatment' as const,
      ingredients: ['salicylic-acid'],
      productForm: 'leave-on' as const,
      openedOn: '2026-10-01',
      monthsValid: 6,
      bottle: 'tube' as const,
      color: '#919D85',
      isCombinationProduct: false,
    };
    const prescriptionProduct = {
      id: 'prescription-product',
      name: 'Prescription Tretinoin',
      type: 'treatment' as const,
      ingredients: ['tretinoin'],
      productForm: 'leave-on' as const,
      openedOn: '2026-10-01',
      monthsValid: 6,
      bottle: 'tube' as const,
      color: '#C496A1',
      isCombinationProduct: false,
    };

    act(() => {
      useStore.setState({
        profile: {
          ...originalState.profile,
          isOnboarded: true,
          // Breastfeeding flags retinoids for review but does not hold them (pregnancy does)
          reproductiveStatus: ['breastfeeding'],
          pregnancyOrNursing: true,
          excludedIngredients: ['salicylic-acid'],
        },
        products: [retinoidProduct, conflictingProduct, excludedProduct, prescriptionProduct],
        checkIns: {},
      });
    });

    const weekView = render(
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Week />
      </BrowserRouter>
    );
    expect(screen.getByText(/Excluded BHA: Contains excluded ingredient/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Edit product directions' })).toHaveAttribute(
      'href',
      '/shelf?edit=prescription-product'
    );
    expect(screen.getByRole('link', { name: 'Review product on shelf' })).toHaveAttribute(
      'href',
      '/shelf?edit=excluded-product'
    );
    expect(
      screen.getAllByText((content) =>
        content.includes('Involved products:') &&
        content.includes('Routine Retinol') &&
        content.includes('Glycolic Exfoliant')
      ).length
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByRole('note').some((note) =>
        note.textContent?.includes('Routine Retinol') &&
        note.textContent.includes('contains a topical retinoid')
      )
    ).toBe(true);
    weekView.unmount();

    render(
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Today />
      </BrowserRouter>
    );
    expect(screen.getByRole('link', { name: 'Edit product directions' })).toHaveAttribute(
      'href',
      '/shelf?edit=prescription-product'
    );
    expect(
      screen.getAllByRole('note').some((note) =>
        note.textContent?.includes('Routine Retinol') &&
        note.textContent.includes('contains a topical retinoid')
      )
    ).toBe(true);
    act(() => {
      useStore.setState({
        profile: originalState.profile,
        products: originalState.products,
        checkIns: originalState.checkIns,
        isGuest: originalState.isGuest,
        user: originalState.user,
      });
    });
  });

  it('opens the requested product editor from a shelf edit link', async () => {
    act(() => {
      useStore.getState().loadSampleData();
    });

    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }} initialEntries={['/shelf?edit=prod-serum-retinol']}>
        <Shelf />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText('Edit Skincare Product')).toBeInTheDocument();
    });
    expect(screen.getByDisplayValue('Minimalist Retinol 0.3% Face Serum')).toBeInTheDocument();

    act(() => {
      useStore.getState().resetLocalState();
    });
  });

  it('expands a weekly day to show its basic product steps while keeping them compact by default', () => {
    const originalState = useStore.getState();
    act(() => {
      useStore.getState().enterGuestMode();
    });

    const { unmount } = render(
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Week />
      </BrowserRouter>
    );
    expect(screen.queryByText('CeraVe Hydrating Facial Cleanser')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Show full routine' })).toHaveAttribute(
      'aria-expanded',
      'false'
    );

    fireEvent.click(screen.getByRole('button', { name: 'Show full routine' }));
    expect(screen.getAllByText('CeraVe Hydrating Facial Cleanser').length).toBeGreaterThan(0);
    expect(screen.getAllByText('CeraVe Moisturising Cream').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Beauty of Joseon Relief Sun/).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Hide full routine' })).toHaveAttribute(
      'aria-expanded',
      'true'
    );

    unmount();
    act(() => {
      useStore.setState({
        profile: originalState.profile,
        products: originalState.products,
        checkIns: originalState.checkIns,
        isGuest: originalState.isGuest,
        user: originalState.user,
      });
    });
  });

  it('renders Welcome landing page with call to action', () => {
    render(
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Welcome />
      </BrowserRouter>
    );

    expect(screen.getByText('Start My Skin Journey')).toBeInTheDocument();
    expect(screen.getByText('Personalised skincare starts here.')).toBeInTheDocument();
    expect(screen.getAllByText(/skincare ritual/i).length).toBeGreaterThanOrEqual(1);

    // How It Works 3-step process in navigation & sections
    expect(screen.getAllByText(/How It Works/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Tell us about your skin')).toBeInTheDocument();
    expect(screen.getByText('Discover your recommendations')).toBeInTheDocument();
    expect(screen.getByText('Get your daily routine')).toBeInTheDocument();

    // The Science section is rendered
    expect(screen.getByText('The Science Behind Every Ritual')).toBeInTheDocument();

    // Skincare safety disclaimer is rendered near the bottom
    expect(screen.getByText(/Skincare recommendations are provided for informational purposes/i)).toBeInTheDocument();
    expect(screen.getByText(/consult a dermatologist/i)).toBeInTheDocument();

    // Verify removed elements are completely absent
    expect(screen.queryByText(/Explore with Sample Shelf/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Signed in as/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/^My Routine$/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Sign In$/i })).not.toBeInTheDocument();
  });

  it('renders Quiz and navigates to the Ritual Ready Google Sign-In step', () => {
    render(
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Quiz />
      </BrowserRouter>
    );
    completeAboutStep();

    // Step 0: Foundation
    expect(screen.getByText('How does your skin usually feel throughout the day?')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Balanced / Normal'));
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));

    // Step 1: Goals
    expect(screen.getByText('What would you like your skincare routine to help with?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));

    // Step 2: Reactivity & Experience
    expect(screen.getByText('How does your skin usually react to skincare products?')).toBeInTheDocument();
    expect(
      screen.getByText(/Choose the option that feels closest/)
    ).toBeInTheDocument();
    expect(screen.getByText('Rarely reacts')).toBeInTheDocument();
    expect(screen.getByText('Sometimes reacts')).toBeInTheDocument();
    expect(screen.getByText('Reacts easily')).toBeInTheDocument();
    expect(
      screen.getByText('How familiar are you with skincare ingredients like retinol and exfoliating acids?')
    ).toBeInTheDocument();
    expect(screen.getByText('Beginner')).toBeInTheDocument();
    expect(screen.getByText('Some experience')).toBeInTheDocument();
    expect(screen.getByText('Experienced')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));

    // Step 3: Exclusions
    expect(screen.getByText('Which ingredients should we keep out of your routine?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));
    fireEvent.click(screen.getByRole('button', { name: /continue/i })); // past current care

    // Step 4: Profile Confirmation
    expect(screen.getByText('Review your skin profile')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /generate my ritual/i }));

    // Step 5: Personal Ritual Ready (Celebration & Google Sign-In)
    expect(screen.getByText('Your Personal Skin Ritual is Ready')).toBeInTheDocument();
    expect(screen.getByText(/Sign in with Google to unlock your routine/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign in with google/i })).toBeInTheDocument();
  });

  it('renders updated skin feel question, user-friendly options, and modal explanation helper', () => {
    render(
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Quiz />
      </BrowserRouter>
    );
    completeAboutStep();

    // Question and supporting text
    expect(screen.getByText('How does your skin usually feel throughout the day?')).toBeInTheDocument();
    expect(
      screen.getByText(/Think about how your skin feels a few hours after washing it/)
    ).toBeInTheDocument();

    // 4 User-friendly explanations
    expect(
      screen.getByText('My skin generally feels comfortable, without excessive oiliness or dryness.')
    ).toBeInTheDocument();
    expect(screen.getByText('My skin often feels tight, rough, or flaky.')).toBeInTheDocument();
    expect(
      screen.getByText('My face tends to look shiny or feel greasy throughout the day.')
    ).toBeInTheDocument();
    expect(
      screen.getByText('My forehead and nose get oily, while my cheeks stay normal or dry.')
    ).toBeInTheDocument();

    // Helper link
    const helperLink = screen.getByRole('button', {
      name: /Not sure\? Learn how to identify your skin type/i,
    });
    expect(helperLink).toBeInTheDocument();

    // Modal is initially not visible
    expect(screen.queryByText('Identifying Your Skin Type')).not.toBeInTheDocument();

    // Click helper link opens modal without leaving the quiz
    fireEvent.click(helperLink);
    expect(screen.getByText('Identifying Your Skin Type')).toBeInTheDocument();
    expect(screen.getByText('Bare-Face Observation (a starting point)')).toBeInTheDocument();
    expect(screen.getByText(/Dehydration is a condition, not a type/i)).toBeInTheDocument();
    expect(screen.getByText(/Skin type is not a medical diagnosis/i)).toBeInTheDocument();
    expect(screen.getByText(/changes over time/i)).toBeInTheDocument();

    // Close modal via "Back to Quiz"
    const backBtn = screen.getByRole('button', { name: /Back to Quiz/i });
    fireEvent.click(backBtn);
    expect(screen.queryByText('Identifying Your Skin Type')).not.toBeInTheDocument();

    // Quiz is still on Step 0, intact
    expect(screen.getByText('How does your skin usually feel throughout the day?')).toBeInTheDocument();
  });

  it('renders updated skincare goals question, live counter, options, and 3-concern limit notice', () => {
    render(
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Quiz />
      </BrowserRouter>
    );
    completeAboutStep();

    // Proceed past Step 0
    fireEvent.click(screen.getByText('Balanced / Normal'));
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));

    // Step 1: Goals
    expect(
      screen.getByText('What would you like your skincare routine to help with?')
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Choose up to 3 concerns\. Pick the ones that matter most to you\./)
    ).toBeInTheDocument();

    // Initial counter is 0/3
    expect(screen.getByText('Choose up to 3 concerns · 0/3 selected')).toBeInTheDocument();

    // Check all 8 option labels and user-friendly explanations
    expect(screen.getByText('Breakouts & clogged pores')).toBeInTheDocument();
    expect(screen.getByText(/Occasional pimples, blackheads, or clogged pores/)).toBeInTheDocument();

    expect(screen.getByText('Skin barrier support')).toBeInTheDocument();
    expect(screen.getByText('Skin that feels irritated, tight, or easily uncomfortable.')).toBeInTheDocument();

    expect(screen.getByText('Dark spots & uneven tone')).toBeInTheDocument();
    expect(screen.getByText('Post-breakout marks or uneven pigmentation.')).toBeInTheDocument();

    expect(screen.getByText('Fine lines & skin firmness')).toBeInTheDocument();
    expect(screen.getByText('Early visible lines or changes in skin firmness.')).toBeInTheDocument();

    expect(screen.getByText('Rough or uneven texture')).toBeInTheDocument();
    expect(screen.getByText('Skin that feels bumpy or uneven.')).toBeInTheDocument();

    expect(screen.getByText('Redness & sensitivity')).toBeInTheDocument();
    expect(screen.getByText('Skin that frequently looks flushed or feels irritated.')).toBeInTheDocument();

    expect(screen.getByText('Dullness & radiance')).toBeInTheDocument();
    expect(screen.getByText('Skin that looks tired or lacks radiance.')).toBeInTheDocument();

    expect(screen.getByText('Dehydrated skin')).toBeInTheDocument();
    expect(screen.getByText('Skin that feels tight or lacks moisture, even if oily.')).toBeInTheDocument();

    // Select 1 concern
    fireEvent.click(screen.getByText('Breakouts & clogged pores'));
    expect(screen.getByText('Choose up to 3 concerns · 1/3 selected')).toBeInTheDocument();

    // Select 2 concerns
    fireEvent.click(screen.getByText('Skin barrier support'));
    expect(screen.getByText('Choose up to 3 concerns · 2/3 selected')).toBeInTheDocument();

    // Select 3rd concern
    fireEvent.click(screen.getByText('Dehydrated skin'));
    expect(screen.getByText('Choose up to 3 concerns · 3/3 selected')).toBeInTheDocument();

    // Attempting to select a 4th concern does not add it
    fireEvent.click(screen.getByText('Dullness & radiance'));
    expect(screen.getByText('Choose up to 3 concerns · 3/3 selected')).toBeInTheDocument();

    // Deselect one
    fireEvent.click(screen.getByText('Breakouts & clogged pores'));
    expect(screen.getByText('Choose up to 3 concerns · 2/3 selected')).toBeInTheDocument();
  });

  it('renders separated reactivity and ingredient experience questions with 3-tier pacing', () => {
    render(
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Quiz />
      </BrowserRouter>
    );
    completeAboutStep();

    // Proceed past Step 0 & 1
    fireEvent.click(screen.getByText('Balanced / Normal'));
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));

    // Question A
    expect(screen.getByText('How does your skin usually react to skincare products?')).toBeInTheDocument();
    expect(
      screen.getByText(/Choose the option that feels closest/)
    ).toBeInTheDocument();
    expect(screen.getByText('Rarely reacts')).toBeInTheDocument();
    expect(screen.getByText('Most products feel comfortable on my skin.')).toBeInTheDocument();
    expect(screen.getByText('Sometimes reacts')).toBeInTheDocument();
    expect(screen.getByText('Certain products cause irritation or redness.')).toBeInTheDocument();
    expect(screen.getByText('Reacts easily')).toBeInTheDocument();
    expect(screen.getByText('My skin frequently feels irritated or uncomfortable.')).toBeInTheDocument();

    // Question B
    expect(
      screen.getByText('How familiar are you with skincare ingredients like retinol and exfoliating acids?')
    ).toBeInTheDocument();
    expect(screen.getByText("I'm new to these, so we'll introduce them gradually.")).toBeInTheDocument();
    expect(screen.getByText('Some experience')).toBeInTheDocument();
    expect(screen.getByText("I've used them a few times or now and then.")).toBeInTheDocument();
    expect(screen.getByText('Experienced')).toBeInTheDocument();
    expect(screen.getByText('I use them regularly.')).toBeInTheDocument();

    // Select "Reacts easily"
    fireEvent.click(screen.getByText('Reacts easily'));
    // Select "Some experience"
    fireEvent.click(screen.getByText('Some experience'));

    fireEvent.click(screen.getByRole('button', { name: /continue/i })); // to exclusions
    fireEvent.click(screen.getByRole('button', { name: /continue/i })); // to confirmation
    fireEvent.click(screen.getByRole('button', { name: /continue/i })); // past current care

    // Verify Confirmation review shows updated reactivity and experience with individual edit actions
    expect(screen.getByText('Skin Sensitivity')).toBeInTheDocument();
    expect(screen.getByText('Reacts easily')).toBeInTheDocument();
    expect(screen.getByText('Ingredient Experience')).toBeInTheDocument();
    expect(screen.getByText('Some experience')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Edit Skin Sensitivity/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Edit Ingredient Experience/i })).toBeInTheDocument();
  });

  it('renders updated ingredients exclusion question, concise descriptions, and expandable explanations distinguishing preference from allergy', () => {
    render(
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Quiz />
      </BrowserRouter>
    );
    completeAboutStep();

    // Proceed past Step 0, 1, 2
    fireEvent.click(screen.getByText('Balanced / Normal'));
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));

    // Heading and the allergy / preference distinction
    expect(screen.getByText('Which ingredients should we keep out of your routine?')).toBeInTheDocument();
    expect(screen.getAllByText('Need to avoid').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Prefer not to use').length).toBeGreaterThan(0);
    expect(screen.getByText(/We can't diagnose allergies/i)).toBeInTheDocument();

    // Verify concise neutral descriptions
    expect(
      screen.getByText('An over-the-counter vitamin A ingredient used for acne and visible signs of ageing.')
    ).toBeInTheDocument();
    expect(
      screen.getByText('Finely ground oats used to calm dry or irritated skin.')
    ).toBeInTheDocument();

    // A much larger selection than the original six
    const learnMoreButtons = screen.getAllByRole('button', { name: /learn more/i });
    expect(learnMoreButtons.length).toBeGreaterThanOrEqual(15);

    // Learn more covers benefits, irritation risks and precautions
    const retinolCard = screen.getByText('Retinol').closest('.rounded-2xl') as HTMLElement;
    fireEvent.click(within(retinolCard).getByRole('button', { name: /learn more/i }));
    expect(within(retinolCard).getByText('Benefits')).toBeInTheDocument();
    expect(within(retinolCard).getByText('Common irritation risks')).toBeInTheDocument();
    expect(within(retinolCard).getByText('Precautions')).toBeInTheDocument();
    expect(within(retinolCard).getByText(/Skip it in pregnancy or while nursing/i)).toBeInTheDocument();

    const oatCard = screen.getByText('Colloidal Oatmeal').closest('.rounded-2xl') as HTMLElement;
    fireEvent.click(within(oatCard).getByRole('button', { name: /learn more/i }));
    expect(within(oatCard).getByText(/diagnosed oat or avenanthramide allergy/i)).toBeInTheDocument();

    // Retinol is an allergy; it cannot also sit in the preference list
    fireEvent.click(within(retinolCard).getByRole('button', { name: 'Need to avoid' }));
    expect(within(retinolCard).getByRole('button', { name: 'Need to avoid' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(within(retinolCard).getByRole('button', { name: 'Prefer not to use' }));
    expect(within(retinolCard).getByRole('button', { name: 'Need to avoid' })).toHaveAttribute('aria-pressed', 'false');
    expect(within(retinolCard).getByRole('button', { name: 'Prefer not to use' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(within(retinolCard).getByRole('button', { name: 'Need to avoid' }));
    expect(within(retinolCard).getByRole('button', { name: 'Prefer not to use' })).toHaveAttribute('aria-pressed', 'false');

    // Add another ingredient manually, as an allergy
    fireEvent.change(screen.getByLabelText('Ingredient name'), { target: { value: 'Lanolin' } });
    fireEvent.click(screen.getByRole('button', { name: /^add$/i }));
    expect(screen.getByRole('button', { name: 'Remove Lanolin' })).toBeInTheDocument();
    expect(screen.getByText('Ingredients I need to avoid (2)')).toBeInTheDocument();

    // Typing a known ingredient maps onto it instead of duplicating it
    fireEvent.change(screen.getByLabelText('Ingredient name'), { target: { value: 'retinol' } });
    fireEvent.click(screen.getByRole('button', { name: /^add$/i }));
    expect(screen.getByText('Ingredients I need to avoid (2)')).toBeInTheDocument();

    // Move to Step 4: Profile Confirmation
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));
    fireEvent.click(screen.getByRole('button', { name: /continue/i })); // past current care

    // Confirmation shows both lists separately
    expect(screen.getByText('Ingredients I need to avoid')).toBeInTheDocument();
    expect(screen.getByText('Ingredients I prefer not to use')).toBeInTheDocument();
    expect(screen.getByText('Retinol, Lanolin')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Edit Ingredients I need to avoid/i })).toBeInTheDocument();
  });

  it('renders clean user-friendly labels with Edit actions and optional pregnancy guidance explanation', () => {
    render(
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Quiz />
      </BrowserRouter>
    );
    completeAboutStep();

    // Step 0: Select Oily
    fireEvent.click(screen.getByText('Oily'));
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));

    // Step 1: Select Breakouts and Dark spots
    fireEvent.click(screen.getByText('Breakouts & clogged pores'));
    fireEvent.click(screen.getByText('Dark spots & uneven tone'));
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));

    // Step 2: Select Sometimes reacts and Some experience
    fireEvent.click(screen.getByText('Sometimes reacts'));
    fireEvent.click(screen.getByText('Some experience'));
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));

    // Step 3: Mark Colloidal Oatmeal as an ingredient to avoid
    const oatPick = screen.getByText('Colloidal Oatmeal').closest('.rounded-2xl') as HTMLElement;
    fireEvent.click(within(oatPick).getByRole('button', { name: 'Need to avoid' }));
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));
    fireEvent.click(screen.getByRole('button', { name: /continue/i })); // past current care

    // Step 4: Profile Confirmation
    expect(screen.getByText('Review your skin profile')).toBeInTheDocument();

    // Verify all 5 user-facing fields and formatted display values (NO internal slugs like colloidal-oatmeal)
    expect(screen.getByText('Skin Type')).toBeInTheDocument();
    expect(screen.getByText('Oily')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Edit Skin Type/i })).toBeInTheDocument();

    expect(screen.getByText('Skincare Goals')).toBeInTheDocument();
    expect(screen.getByText('Breakouts & clogged pores, Dark spots & uneven tone')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Edit Skincare Goals/i })).toBeInTheDocument();

    expect(screen.getByText('Skin Sensitivity')).toBeInTheDocument();
    expect(screen.getByText('Sometimes reacts')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Edit Skin Sensitivity/i })).toBeInTheDocument();

    expect(screen.getByText('Ingredient Experience')).toBeInTheDocument();
    expect(screen.getByText('Some experience')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Edit Ingredient Experience/i })).toBeInTheDocument();

    expect(screen.getByText('Ingredients I need to avoid')).toBeInTheDocument();
    expect(screen.getByText('Colloidal Oatmeal')).toBeInTheDocument();
    expect(screen.queryByText('colloidal-oatmeal')).not.toBeInTheDocument();
    expect(screen.getByText('Ingredients I prefer not to use')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Edit Ingredients I need to avoid/i })).toBeInTheDocument();

    // Pregnancy, planning and breastfeeding are separate, optional choices
    expect(screen.getByText('Optional')).toBeInTheDocument();
    for (const label of ['Currently pregnant', 'Planning to become pregnant', 'Breastfeeding', 'None of these', 'Prefer not to say']) {
      expect(screen.getByRole('button', { name: new RegExp(`^${label}`, 'i') })).toHaveAttribute('aria-pressed', 'false');
    }
    // The consequence of answering is always visible, and nothing is called "safe"
    const effects = screen.getByRole('region', { name: 'What this answer changes' });
    expect(within(effects).getByText(/no pregnancy or breastfeeding rules are applied/i)).toBeInTheDocument();
    expect(within(effects).getByText(/not medical advice/i)).toBeInTheDocument();
    expect(screen.queryByText(/pregnancy-safe/i)).not.toBeInTheDocument();

    // Pregnant: retinoids held out, salicylic acid / benzoyl peroxide flagged for review
    fireEvent.click(screen.getByRole('button', { name: /^Currently pregnant/i }));
    expect(within(effects).getByText(/Kept out of your routine:/)).toBeInTheDocument();
    expect(within(effects).getByText(/Flagged for review with a clinician:/)).toBeInTheDocument();
    expect(within(effects).getByText(/Prescription retinoids/)).toBeInTheDocument();
    expect(within(effects).getByText(/Other vitamin A derivatives/)).toBeInTheDocument();
    expect(within(effects).getByText(/We do not certify any ingredient or product as safe/i)).toBeInTheDocument();

    // Breastfeeding is its own case, not the pregnancy rules
    fireEvent.click(screen.getByRole('button', { name: /^Currently pregnant/i }));
    fireEvent.click(screen.getByRole('button', { name: /^Breastfeeding/i }));
    expect(within(effects).getByText(/not the same as for pregnancy/i)).toBeInTheDocument();
    expect(within(effects).queryByText(/Kept out of your routine:/)).not.toBeInTheDocument();

    // The two opt-outs stand alone
    fireEvent.click(screen.getByRole('button', { name: /^Prefer not to say/i }));
    expect(screen.getByRole('button', { name: /^Breastfeeding/i })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: /^Prefer not to say/i })).toHaveAttribute('aria-pressed', 'true');

    // Verify Edit jump action navigates directly back to that step without clicking back repeatedly
    fireEvent.click(screen.getByRole('button', { name: /Edit Skin Type/i }));
    expect(screen.getByText('How does your skin usually feel throughout the day?')).toBeInTheDocument();
  });

  it('does not display streak or skin type when user has not completed onboarding', () => {
    useStore.getState().resetOnboarding();

    const { container: navContainer } = render(
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Navbar />
      </BrowserRouter>
    );
    expect(navContainer.querySelector('.fa-flame, [title*="streak"]')).not.toBeInTheDocument();
    expect(screen.queryByText(/0d streak/i)).not.toBeInTheDocument();

    render(
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Today />
      </BrowserRouter>
    );
    expect(screen.queryByText(/combination skin/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/0 Day Streak/i)).not.toBeInTheDocument();
  });

  it('renders actual product suggestions on Shelf and Routine and adds them to shelf', () => {
    useStore.getState().clearAllData();
    useStore.getState().updateProfile({
      skinType: 'oily',
      concerns: ['acne'],
      sensitive: false,
      skinReactivity: 'rarely',
      excludedIngredients: ['colloidal-oatmeal'],
      experienceLevel: 'beginner',
      pregnancyOrNursing: true,
      isOnboarded: true,
    });

    const { unmount } = render(
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Shelf />
      </BrowserRouter>
    );

    expect(screen.getByText('Suggested Products for Your Skin')).toBeInTheDocument();
    expect(screen.getByText('Pregnancy & breastfeeding precautions on')).toBeInTheDocument();
    expect(screen.getByText('Build Suggested Starter Shelf')).toBeInTheDocument();

    // Add first suggested product to shelf
    const images = document.querySelectorAll('img');
    expect(images.length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Verified on /i).length).toBeGreaterThan(0);

    const addButtons = screen.getAllByRole('button', { name: /add to shelf/i });
    expect(addButtons.length).toBeGreaterThan(0);
    fireEvent.click(addButtons[0]);

    expect(useStore.getState().products).toHaveLength(1);
    expect(useStore.getState().products[0].imageUrl).toMatch(/^https:\/\//);
    expect(useStore.getState().products[0].productUrl).toMatch(/^https:\/\//);
    expect(screen.getByText('On Your Shelf')).toBeInTheDocument();

    unmount();

    // Now render Routine and confirm missing slots show suggested real products
    render(
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routine />
      </BrowserRouter>
    );
    expect(screen.getByText('Suggested Additions for Your Routine')).toBeInTheDocument();
  });
});