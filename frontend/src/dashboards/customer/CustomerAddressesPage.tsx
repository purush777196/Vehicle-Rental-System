import React from 'react';
import { PageHeader } from '../../components/common/PageHeader';
import { CustomerSavedAddressesSection } from './CustomerSavedAddressesSection';

export const CustomerAddressesPage: React.FC = () => {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Saved Addresses & Pickup Locations"
        subtitle="Manage your Home, Work, and Other addresses for one-click pickup and return selection."
      />
      <CustomerSavedAddressesSection />
    </div>
  );
};
