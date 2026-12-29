import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { OwnerOnboardingPage } from '../dashboards/owner/OwnerOnboardingPage';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';
import { ownerService } from '../services/ownerService';

describe('OwnerOnboardingPage & ownerService onboarding', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useMockRepository.getState().resetDemoData();
    useAppStore.getState().loginAsDemoRole('VEHICLE_OWNER');
  });

  it('saves and resumes onboarding draft via ownerService', async () => {
    const data = await ownerService.getOwnerOnboarding();
    expect(data).not.toBeNull();

    const saved = await ownerService.saveOwnerOnboardingDraft(data!.owner.id, {
      ...data!.draft,
      currentStep: 2,
      businessName: 'Draft Fleet LLP',
    });
    expect(saved.currentStep).toBe(2);
    expect(saved.businessName).toBe('Draft Fleet LLP');

    const reloaded = await ownerService.getOwnerOnboarding(data!.owner.id);
    expect(reloaded?.draft.currentStep).toBe(2);
    expect(reloaded?.draft.businessName).toBe('Draft Fleet LLP');
  });

  it('validates step 1 fields before advancing', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <OwnerOnboardingPage />
      </MemoryRouter>
    );

    const emailInput = await screen.findByLabelText(/email address/i);
    await user.clear(emailInput);
    await user.type(emailInput, 'bad-email');

    await user.click(screen.getByRole('button', { name: /next/i }));
    expect(await screen.findByText(/enter a valid email address/i)).toBeInTheDocument();
  });

  it('completes multi-step onboarding, enforces document checklist, and submits', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <OwnerOnboardingPage />
      </MemoryRouter>
    );

    // Step 1 -> Step 2
    expect(await screen.findByRole('heading', { name: /personal information/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /next/i }));

    // Step 2 -> Step 3
    expect(await screen.findByRole('heading', { name: /business information/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /next/i }));

    // Step 3 -> Step 4
    expect(await screen.findByRole('heading', { name: /business address & contact/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /next/i }));

    // Step 4: Documents required check
    expect(await screen.findByRole('heading', { name: /required document checklist/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /next/i }));
    expect(await screen.findByText(/please confirm all required documents/i)).toBeInTheDocument();

    const docCheckboxes = screen.getAllByRole('checkbox');
    for (const checkbox of docCheckboxes) {
      await user.click(checkbox);
    }
    await user.click(screen.getByRole('button', { name: /next/i }));

    // Step 5: Review & Submit
    expect(await screen.findByRole('heading', { name: /review & submit/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /submit onboarding/i }));
    expect(await screen.findByText(/you must accept the declaration/i)).toBeInTheDocument();

    await user.click(screen.getByRole('checkbox', { name: /i confirm that all information/i }));
    await user.click(screen.getByRole('button', { name: /submit onboarding/i }));

    await waitFor(() => {
      expect(screen.getByText(/onboarding submitted for review/i)).toBeInTheDocument();
    });
  });

  it('displays checklist completion percentage, pending steps, and prevents self-approval', async () => {
    const data = await ownerService.getOwnerOnboarding();
    const saved = await ownerService.saveOwnerOnboardingDraft(data!.owner.id, {
      ...data!.draft,
      status: 'APPROVED',
    });
    expect(saved.status).toBe('IN_PROGRESS');

    render(
      <MemoryRouter>
        <OwnerOnboardingPage />
      </MemoryRouter>
    );

    const summary = await screen.findByTestId('onboarding-checklist-summary');
    expect(summary).toHaveTextContent(/67% complete/i);
    expect(summary).toHaveTextContent(/pending steps \(1\): required documents/i);
    expect(screen.getByRole('button', { name: /submit for verification/i })).toBeInTheDocument();
  });
});
