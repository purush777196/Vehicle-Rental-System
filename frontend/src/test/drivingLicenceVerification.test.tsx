import { describe, it, expect, beforeEach, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { CustomerProfilePage } from '../dashboards/customer/CustomerProfilePage';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';

function createMockFile(name: string, type: string, sizeBytes = 1024): File {
  const file = new File(['demo-content'], name, { type });
  Object.defineProperty(file, 'size', { value: sizeBytes });
  return file;
}

describe('Driving Licence Upload & Verification', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    useMockRepository.getState().resetDemoData();
    useAppStore.getState().loginAsDemoRole('CUSTOMER');
  });

  it('rejects invalid file types and files larger than 5 MB', async () => {
    // Switch to cust-30 (NOT_SUBMITTED) so the upload form is immediately open
    useAppStore.getState().loginUser({
      id: 'cust-30',
      name: 'Zoya Khan',
      email: 'zoya.khan@example.in',
      role: 'CUSTOMER',
      isDemoUser: true,
    });

    render(
      <MemoryRouter>
        <CustomerProfilePage />
      </MemoryRouter>
    );

    const frontInput = (await screen.findByLabelText(/front side document/i)) as HTMLInputElement;

    const badFile = createMockFile('malware.exe', 'application/x-msdownload', 1024);
    fireEvent.change(frontInput, { target: { files: [badFile] } });
    expect(await screen.findByText(/only jpg, png, or pdf files are allowed/i)).toBeInTheDocument();

    const oversizedPdf = createMockFile('huge-dl.pdf', 'application/pdf', 6 * 1024 * 1024);
    fireEvent.change(frontInput, { target: { files: [oversizedPdf] } });
    expect(await screen.findByText(/file size must not exceed 5 mb/i)).toBeInTheDocument();
  });

  it('validates expired driving licence dates and displays EXPIRED status on expired profiles', async () => {
    const user = userEvent.setup();
    // cust-29 is seeded with an expired driving licence (2025-04-10)
    useAppStore.getState().loginUser({
      id: 'cust-29',
      name: 'Tarun Bose',
      email: 'tarun.bose@example.in',
      role: 'CUSTOMER',
      isDemoUser: true,
    });

    render(
      <MemoryRouter>
        <CustomerProfilePage />
      </MemoryRouter>
    );

    const statusCard = await screen.findByTestId('licence-verification-status-card');
    expect(statusCard).toHaveTextContent(/EXPIRED/i);

    const frontInput = screen.getByLabelText(/front side document/i) as HTMLInputElement;
    const backInput = screen.getByLabelText(/back side document/i) as HTMLInputElement;
    fireEvent.change(frontInput, { target: { files: [createMockFile('front.jpg', 'image/jpeg')] } });
    fireEvent.change(backInput, { target: { files: [createMockFile('back.pdf', 'application/pdf')] } });

    const issueInput = screen.getByLabelText(/licence issue date/i);
    await user.clear(issueInput);
    await user.type(issueInput, '2020-01-10');

    const expiryInput = screen.getByLabelText(/licence expiry date/i);
    await user.clear(expiryInput);
    await user.type(expiryInput, '2024-01-10');

    await user.click(screen.getByRole('button', { name: /submit driving licence/i }));

    expect(
      await screen.findByText(/driving licence is expired\. please enter a valid future expiry date\./i)
    ).toBeInTheDocument();
  });

  it('displays rejection reason, supports preview/replacement, and submits as PENDING without storing real documents in localStorage', async () => {
    const user = userEvent.setup();
    // cust-28 is seeded with REJECTED status and rejection reason
    useAppStore.getState().loginUser({
      id: 'cust-28',
      name: 'Bhavna Sood',
      email: 'bhavna.sood@example.in',
      role: 'CUSTOMER',
      isDemoUser: true,
    });

    render(
      <MemoryRouter>
        <CustomerProfilePage />
      </MemoryRouter>
    );

    const statusCard = await screen.findByTestId('licence-verification-status-card');
    expect(statusCard).toHaveTextContent(/REJECTED/i);
    expect(statusCard).toHaveTextContent(/back side image was blurry/i);

    const frontInput = screen.getByLabelText(/front side document/i) as HTMLInputElement;
    const backInput = screen.getByLabelText(/back side document/i) as HTMLInputElement;

    fireEvent.change(frontInput, { target: { files: [createMockFile('dl-front-v1.png', 'image/png', 2048)] } });
    expect(await screen.findByText('dl-front-v1.png')).toBeInTheDocument();

    // Replace front document
    fireEvent.change(frontInput, { target: { files: [createMockFile('dl-front-v2.jpg', 'image/jpeg', 4096)] } });
    expect(await screen.findByText('dl-front-v2.jpg')).toBeInTheDocument();

    fireEvent.change(backInput, { target: { files: [createMockFile('dl-back.pdf', 'application/pdf', 3072)] } });
    expect(await screen.findByText('dl-back.pdf')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText(/licence category/i), 'LMV_MCWG');

    const issueInput = screen.getByLabelText(/licence issue date/i);
    await user.clear(issueInput);
    await user.type(issueInput, '2022-05-01');

    const expiryInput = screen.getByLabelText(/licence expiry date/i);
    await user.clear(expiryInput);
    await user.type(expiryInput, '2035-05-01');

    await user.click(screen.getByRole('button', { name: /resubmit for verification/i }));

    await waitFor(() => {
      expect(screen.getByText(/driving licence submitted for verification \(status: pending\)/i)).toBeInTheDocument();
    });

    // Customers must never self-approve; status becomes PENDING
    const updatedCustomer = useMockRepository.getState().customers.find((c) => c.id === 'cust-28');
    expect(updatedCustomer?.verificationStatus).toBe('PENDING');
    expect(updatedCustomer?.drivingLicenceCategory).toBe('LMV_MCWG');
    expect(updatedCustomer?.licencePreviewLabel).toBe('dl-front-v2.jpg');
    expect(updatedCustomer?.licenceBackLabel).toBe('dl-back.pdf');
    expect(updatedCustomer?.licenceRejectionReason).toBeUndefined();

    // Ensure no base64/blob document contents are persisted in localStorage
    const persistedRepo = localStorage.getItem('drivesphere-demo-repo-v1') || '';
    expect(persistedRepo).not.toContain('data:image');
    expect(persistedRepo).not.toContain('blob:');
  });
});
