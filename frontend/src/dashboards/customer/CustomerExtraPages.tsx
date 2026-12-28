import React from 'react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/ui/Card';
import { CustomerReviewsSection } from './CustomerReviewsSection';
import { CustomerSupportTicketsSection } from './CustomerSupportTicketsSection';

export { CustomerBrowsePage } from './CustomerBrowsePage';
export { CustomerFavoritesPage } from './CustomerFavoritesPage';
export { CustomerPaymentsPage } from './CustomerPaymentsPage';
export { CustomerReviewsSection } from './CustomerReviewsSection';
export { CustomerProfilePage } from './CustomerProfilePage';

export const CustomerSupportPage: React.FC = () => {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Support Tickets & My Reviews"
        subtitle="Manage your support requests, track support responses, or review past rentals."
      />
      <CustomerSupportTicketsSection />
      <Card>
        <CustomerReviewsSection />
      </Card>
    </div>
  );
};
