import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, BellRing, CheckCircle2, Mail, MessageSquare, RotateCcw, Save } from 'lucide-react';
import { toast } from 'sonner';
import { useAppStore } from '../../store/appStore';
import {
  DEFAULT_CUSTOMER_NOTIFICATION_PREFERENCES,
  notificationService,
} from '../../services/notificationService';
import type { CustomerNotificationPreferences } from '../../types/domain';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Switch } from '../../components/ui/Switch';
import { Skeleton } from '../../components/ui/Skeleton';
import { formatDateTime } from '../../utils/formatters';

const CATEGORY_TOGGLES: Array<{
  key: keyof CustomerNotificationPreferences['categories'];
  label: string;
  description: string;
}> = [
  {
    key: 'bookingUpdates',
    label: 'Booking Updates',
    description: 'Confirmations, handover OTPs, pickup readiness, and trip completions.',
  },
  {
    key: 'paymentUpdates',
    label: 'Payment Updates',
    description: 'INR payment receipts, GST invoices, and security deposit releases.',
  },
  {
    key: 'cancellationUpdates',
    label: 'Cancellation Updates',
    description: 'Cancellation confirmations and simulated refund status alerts.',
  },
  {
    key: 'reschedulingUpdates',
    label: 'Rescheduling Updates',
    description: 'Approval or decline alerts for pickup/return date changes.',
  },
  {
    key: 'extensionUpdates',
    label: 'Rental Extension Updates',
    description: 'Rental duration extension approvals and revised billing summaries.',
  },
  {
    key: 'vehicleReminders',
    label: 'Vehicle Reminders',
    description: 'Upcoming pickup reminders, DL checklist alerts, and return-time reminders.',
  },
  {
    key: 'promotionalOffers',
    label: 'Promotional Offers',
    description: 'Weekend road-trip coupons, EV discounts, and seasonal INR deals.',
  },
];

export const CustomerNotificationPreferencesPage: React.FC = () => {
  const currentUser = useAppStore((s) => s.currentUser);
  const [prefs, setPrefs] = useState<CustomerNotificationPreferences>(
    DEFAULT_CUSTOMER_NOTIFICATION_PREFERENCES
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState('');

  const loadPreferences = useCallback(async () => {
    setLoading(true);
    try {
      const loaded = await notificationService.getCustomerPreferences(currentUser?.id);
      setPrefs(loaded);
    } finally {
      setLoading(false);
    }
  }, [currentUser?.id]);

  useEffect(() => {
    void loadPreferences();
  }, [loadPreferences]);

  const handleSave = async () => {
    setSaving(true);
    setSavedBanner('');
    try {
      const saved = await notificationService.saveCustomerPreferences(prefs, currentUser?.id);
      setPrefs(saved);
      setSavedBanner('Notification preferences saved successfully.');
      toast.success('Notification preferences saved');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save preferences');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setPrefs(DEFAULT_CUSTOMER_NOTIFICATION_PREFERENCES);
    setSavedBanner('');
    toast.info('Reset to default notification preferences. Click Save Preferences to apply.');
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Notification Preferences"
          subtitle="Choose how DriveSphere delivers alerts across Email, SMS, and In-App channels."
        />
        <Card className="space-y-4">
          <Skeleton className="h-12" />
          <Skeleton className="h-12" />
          <Skeleton className="h-12" />
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notification Preferences"
        subtitle="Enable or disable Email, SMS, and In-App notifications and customize alert categories."
        actions={
          <Link to="/customer/notifications">
            <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="h-4 w-4" />}>
              Back to Notification Center
            </Button>
          </Link>
        }
      />

      {savedBanner && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/80 dark:bg-emerald-950/30 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-200"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
          <span className="font-medium">{savedBanner}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5 space-y-5">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Delivery Channels</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Control which communication channels receive your DriveSphere alerts.
            </p>
          </div>

          <div className="space-y-4 divide-y divide-slate-100 dark:divide-slate-800">
            <div className="pt-1 flex items-start gap-3">
              <Mail className="h-5 w-5 text-[#2563EB] shrink-0 mt-0.5" />
              <Switch
                checked={prefs.emailEnabled}
                onChange={(checked) => setPrefs((p) => ({ ...p, emailEnabled: checked }))}
                label="Email Notifications"
                description="Booking confirmations, GST tax invoices, and refund receipts."
              />
            </div>

            <div className="pt-4 flex items-start gap-3">
              <MessageSquare className="h-5 w-5 text-[#16A34A] shrink-0 mt-0.5" />
              <Switch
                checked={prefs.smsEnabled}
                onChange={(checked) => setPrefs((p) => ({ ...p, smsEnabled: checked }))}
                label="SMS Notifications"
                description="Handover OTPs, pickup reminders, and urgent trip updates."
              />
            </div>

            <div className="pt-4 flex items-start gap-3">
              <BellRing className="h-5 w-5 text-[#F59E0B] shrink-0 mt-0.5" />
              <Switch
                checked={prefs.inAppEnabled}
                onChange={(checked) => setPrefs((p) => ({ ...p, inAppEnabled: checked }))}
                label="In-App Notifications"
                description="Real-time alerts in the customer dashboard header bell & Notification Center."
              />
            </div>
          </div>

          {prefs.updatedAt && (
            <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
              Last saved: {formatDateTime(prefs.updatedAt)}
            </p>
          )}
        </Card>

        <Card className="lg:col-span-7 space-y-5">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Notification Categories</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Fine-tune which rental lifecycle events trigger alerts.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {CATEGORY_TOGGLES.map((cat) => (
              <div
                key={cat.key}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40"
              >
                <Switch
                  checked={prefs.categories[cat.key]}
                  onChange={(checked) =>
                    setPrefs((p) => ({
                      ...p,
                      categories: { ...p.categories, [cat.key]: checked },
                    }))
                  }
                  label={cat.label}
                  description={cat.description}
                />
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <Button
              type="button"
              variant="outline"
              size="sm"
              leftIcon={<RotateCcw className="h-4 w-4" />}
              onClick={handleReset}
              disabled={saving}
            >
              Reset Defaults
            </Button>
            <Button
              type="button"
              loading={saving}
              leftIcon={<Save className="h-4 w-4" />}
              onClick={() => void handleSave()}
            >
              Save Preferences
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
};
