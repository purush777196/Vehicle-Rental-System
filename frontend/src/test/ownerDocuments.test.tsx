import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { OwnerDocumentsPage } from '../dashboards/owner/OwnerDocumentsPage';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK_API', 'true');
  vi.stubEnv('VITE_ENABLE_DEMO_MODE', 'true');
});

describe('OwnerDocumentsPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useMockRepository.getState().resetDemoData();
    useAppStore.getState().loginAsDemoRole('VEHICLE_OWNER');
  });

  it('rejects unsupported file types and files larger than 5 MB', async () => {
    const user = userEvent.setup({ applyAccept: false });
    render(
      <MemoryRouter>
        <OwnerDocumentsPage />
      </MemoryRouter>
    );

    const input = await screen.findByTestId('upload-identity');

    const badFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    await user.upload(input, badFile);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /only pdf, jpg, and png files are allowed/i
    );

    const oversized = new File([new Uint8Array(5 * 1024 * 1024 + 10)], 'big.pdf', {
      type: 'application/pdf',
    });
    await user.upload(input, oversized);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /file size must not exceed 5 mb/i
    );
  });

  it('uploads valid PDF/JPG/PNG documents, displays status, and allows removal', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <OwnerDocumentsPage />
      </MemoryRouter>
    );

    const identityInput = await screen.findByTestId('upload-identity');
    const panFile = new File(['pan-data'], 'owner-pan.pdf', { type: 'application/pdf' });
    await user.upload(identityInput, panFile);

    expect(await screen.findByText(/owner-pan\.pdf/i)).toBeInTheDocument();
    expect(screen.getByText('PENDING')).toBeInTheDocument();

    const businessInput = screen.getByTestId('upload-business');
    const gstFile = new File(['gst-data'], 'gst-cert.png', { type: 'image/png' });
    await user.upload(businessInput, gstFile);

    expect(await screen.findByText(/gst-cert\.png/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /remove owner-pan\.pdf/i }));
    await waitFor(() => {
      expect(screen.queryByText(/owner-pan\.pdf/i)).not.toBeInTheDocument();
    });
  });

  it('displays Approved and Rejected statuses including rejection reason', async () => {
    const repo = useMockRepository.getState();
    const owner = repo.owners[0];
    repo.updateOwner(owner.id, {
      documents: [
        {
          id: 'doc-approved',
          category: 'IDENTITY',
          documentType: 'PAN Card',
          fileName: 'pan-verified.jpg',
          mimeType: 'image/jpeg',
          fileSize: 20480,
          uploadedAt: '2026-12-20T10:00:00Z',
          status: 'APPROVED',
        },
        {
          id: 'doc-rejected',
          category: 'BUSINESS',
          documentType: 'GST Registration Certificate',
          fileName: 'gst-blurry.pdf',
          mimeType: 'application/pdf',
          fileSize: 40960,
          uploadedAt: '2026-12-21T10:00:00Z',
          status: 'REJECTED',
          rejectionReason: 'Image is unreadable',
        },
      ],
    });

    render(
      <MemoryRouter>
        <OwnerDocumentsPage />
      </MemoryRouter>
    );

    expect(await screen.findByText('APPROVED')).toBeInTheDocument();
    expect(screen.getByText('REJECTED')).toBeInTheDocument();
    expect(screen.getByText(/image is unreadable/i)).toBeInTheDocument();

    await userEvent.setup().upload(screen.getByLabelText('Replace pan-verified.jpg'),
      new File(['updated'], 'new-pan.jpg', { type: 'image/jpeg' }));
    expect(await screen.findByText(/new-pan.jpg/)).toBeInTheDocument();
    expect(screen.queryByText('APPROVED')).not.toBeInTheDocument();
    expect(screen.getByText('PENDING')).toBeInTheDocument();
  });
});
