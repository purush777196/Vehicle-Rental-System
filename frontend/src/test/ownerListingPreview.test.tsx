import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { OwnerListingPreviewPage } from '../dashboards/owner/OwnerListingPreviewPage';
import { useMockRepository } from '../mocks/mockRepository';

describe('OwnerListingPreviewPage', () => {
  beforeEach(() => {
    useMockRepository.getState().resetDemoData();
  });

  it('displays public listing details and hides private registration/chassis info', () => {
    const repo = useMockRepository.getState();
    const vehicle = repo.vehicles[0];

    render(
      <MemoryRouter initialEntries={[`/owner/vehicles/${vehicle.id}/preview`]}>
        <Routes>
          <Route path="/owner/vehicles/:vehicleId/preview" element={<OwnerListingPreviewPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText(`${vehicle.brand} ${vehicle.model}`)).toBeInTheDocument();
    expect(screen.getByText(vehicle.city)).toBeInTheDocument();
    expect(screen.getByText(vehicle.status)).toBeInTheDocument();
    expect(screen.getByText(vehicle.approvalStatus)).toBeInTheDocument();

    // Private fields must not be exposed
    expect(screen.queryByText(vehicle.registrationNumber)).not.toBeInTheDocument();
    expect(screen.queryByText(vehicle.chassisNumber)).not.toBeInTheDocument();
    expect(screen.queryByText(vehicle.insurancePolicyNumber)).not.toBeInTheDocument();
  });
});
