import React from 'react';
import { PageHeader } from '../../components/common/PageHeader';
import { CustomerRentalAnalyticsSection } from './CustomerRentalAnalyticsSection';

export const CustomerAnalyticsPage: React.FC = () => {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Rental Expense Summary & Analytics"
        subtitle="Track your DriveSphere spending, promotional savings, refunds, booking trends, and most rented vehicles."
      />
      <CustomerRentalAnalyticsSection />
    </div>
  );
};
