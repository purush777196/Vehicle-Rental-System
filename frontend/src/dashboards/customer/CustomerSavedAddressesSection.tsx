import React, { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Briefcase,
  CheckCircle2,
  Home,
  MapPin,
  Pencil,
  Plus,
  Star,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useMockRepository } from '../../mocks/mockRepository';
import { useAppStore } from '../../store/appStore';
import { addressService, INDIAN_PIN_CODE_REGEX } from '../../services/addressService';
import type { AddressLabel, SavedAddress } from '../../types/domain';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';

const ADDRESS_LABEL_OPTIONS: Array<{ value: AddressLabel; label: string }> = [
  { value: 'HOME', label: 'Home' },
  { value: 'WORK', label: 'Work' },
  { value: 'OTHER', label: 'Other' },
];

const savedAddressSchema = z.object({
  label: z.enum(['HOME', 'WORK', 'OTHER']),
  addressLine: z
    .string()
    .trim()
    .min(5, 'Address must be at least 5 characters')
    .max(250, 'Address must not exceed 250 characters'),
  city: z
    .string()
    .trim()
    .min(2, 'City is required')
    .max(80, 'City must not exceed 80 characters'),
  state: z
    .string()
    .trim()
    .min(2, 'State is required')
    .max(80, 'State must not exceed 80 characters'),
  pinCode: z
    .string()
    .trim()
    .regex(INDIAN_PIN_CODE_REGEX, 'Enter a valid 6-digit Indian PIN code (e.g. 560038)'),
  landmark: z.string().trim().max(120, 'Landmark must not exceed 120 characters').optional(),
  isDefault: z.boolean().optional(),
});

type SavedAddressFormValues = z.infer<typeof savedAddressSchema>;

function renderLabelIcon(label: AddressLabel) {
  if (label === 'HOME') return <Home className="h-3.5 w-3.5 text-[#2563EB]" />;
  if (label === 'WORK') return <Briefcase className="h-3.5 w-3.5 text-[#F59E0B]" />;
  return <MapPin className="h-3.5 w-3.5 text-[#16A34A]" />;
}

function formatLabelName(label: AddressLabel): string {
  if (label === 'HOME') return 'Home';
  if (label === 'WORK') return 'Work';
  return 'Other';
}

export const CustomerSavedAddressesSection: React.FC = () => {
  const currentUser = useAppStore((s) => s.currentUser);
  const { savedAddresses, branches } = useMockRepository();

  const customerId = currentUser?.id?.startsWith('cust-') ? currentUser.id : 'cust-01';

  const myAddresses = useMemo(
    () =>
      savedAddresses
        .filter((a) => a.customerId === customerId)
        .sort((a, b) => Number(b.isDefault) - Number(a.isDefault)),
    [savedAddresses, customerId]
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [editingAddress, setEditingAddress] = useState<SavedAddress | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SavedAddress | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SavedAddressFormValues>({
    resolver: zodResolver(savedAddressSchema),
    defaultValues: {
      label: 'HOME',
      addressLine: '',
      city: '',
      state: '',
      pinCode: '',
      landmark: '',
      isDefault: false,
    },
  });

  const openCreateModal = () => {
    setEditingAddress(null);
    setSubmitError('');
    reset({
      label: 'HOME',
      addressLine: '',
      city: '',
      state: '',
      pinCode: '',
      landmark: '',
      isDefault: myAddresses.length === 0,
    });
    setModalOpen(true);
  };

  const openEditModal = (addr: SavedAddress) => {
    setEditingAddress(addr);
    setSubmitError('');
    reset({
      label: addr.label,
      addressLine: addr.addressLine,
      city: addr.city,
      state: addr.state,
      pinCode: addr.pinCode,
      landmark: addr.landmark || '',
      isDefault: addr.isDefault,
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: SavedAddressFormValues) => {
    setSubmitting(true);
    setSubmitError('');
    try {
      if (editingAddress) {
        await addressService.updateAddress(editingAddress.id, values, customerId);
        toast.success('Saved address updated');
      } else {
        await addressService.createAddress(values, customerId);
        toast.success('New address saved');
      }
      setModalOpen(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save address.';
      setSubmitError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetDefault = async (addr: SavedAddress) => {
    try {
      await addressService.setDefaultAddress(addr.id, customerId);
      toast.success(`${formatLabelName(addr.label)} address set as default`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to update default address.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await addressService.deleteAddress(deleteTarget.id, customerId);
      toast.success('Saved address deleted');
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to delete address.');
    }
  };

  return (
    <section className="space-y-4" aria-labelledby="saved-addresses-heading">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 id="saved-addresses-heading" className="text-lg font-bold text-slate-900 dark:text-white">
            Saved Addresses ({myAddresses.length})
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Save Home, Work, or Other Indian pickup/return addresses for faster checkout.
          </p>
        </div>
        <Button size="sm" leftIcon={<Plus className="h-4 w-4" />} onClick={openCreateModal}>
          Add New Address
        </Button>
      </div>

      {myAddresses.length === 0 ? (
        <EmptyState
          icon={<MapPin className="h-6 w-6" />}
          title="No saved addresses yet"
          description="Add your Home, Work, or preferred pickup address to auto-fill checkout locations."
          actionLabel="Add New Address"
          onAction={openCreateModal}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {myAddresses.map((addr) => {
            const supportedHub = branches.some(
              (b) => b.city.toLowerCase() === addr.city.trim().toLowerCase()
            );

            return (
              <Card
                key={addr.id}
                data-testid={`address-card-${addr.id}`}
                className={`flex flex-col justify-between gap-4 ${
                  addr.isDefault ? 'border-[#2563EB] ring-1 ring-[#2563EB]/30' : ''
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100">
                      {renderLabelIcon(addr.label)}
                      {formatLabelName(addr.label)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {addr.isDefault && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-[#2563EB] dark:bg-blue-900/40 dark:text-blue-300">
                          <CheckCircle2 className="h-3 w-3" /> Default
                        </span>
                      )}
                      {supportedHub && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
                          Hub City
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                    {addr.addressLine}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {addr.city}, {addr.state} — <span className="font-mono font-bold">{addr.pinCode}</span>
                  </p>
                  {addr.landmark && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Landmark: {addr.landmark}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  {!addr.isDefault ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      leftIcon={<Star className="h-3.5 w-3.5" />}
                      onClick={() => void handleSetDefault(addr)}
                    >
                      Set as Default
                    </Button>
                  ) : (
                    <span className="text-[11px] font-semibold text-[#2563EB]">Primary Pickup Default</span>
                  )}

                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      aria-label={`Edit ${formatLabelName(addr.label)} address`}
                      leftIcon={<Pencil className="h-3.5 w-3.5" />}
                      onClick={() => openEditModal(addr)}
                    >
                      Edit
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      aria-label={`Delete ${formatLabelName(addr.label)} address`}
                      className="text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/30"
                      leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                      onClick={() => setDeleteTarget(addr)}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Address Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingAddress ? 'Edit Saved Address' : 'Add New Address'}
        subtitle="Enter an Indian delivery or pickup address with a valid 6-digit PIN code."
        size="lg"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {submitError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 text-xs text-[#DC2626] font-medium"
            >
              {submitError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Address Label"
              {...register('label')}
              options={ADDRESS_LABEL_OPTIONS}
              error={errors.label?.message}
            />
            <Input
              label="Indian PIN Code"
              inputMode="numeric"
              maxLength={6}
              placeholder="560038"
              {...register('pinCode')}
              error={errors.pinCode?.message}
            />
          </div>

          <Input
            label="Address Line"
            placeholder="House / Flat No., Building, Street, Locality"
            {...register('addressLine')}
            error={errors.addressLine?.message}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="City"
              placeholder="Bengaluru"
              {...register('city')}
              error={errors.city?.message}
            />
            <Input
              label="State"
              placeholder="Karnataka"
              {...register('state')}
              error={errors.state?.message}
            />
          </div>

          <Input
            label="Landmark (Optional)"
            placeholder="Near Metro Pillar 42"
            {...register('landmark')}
            error={errors.landmark?.message}
          />

          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
            <input type="checkbox" {...register('isDefault')} className="accent-[#2563EB]" />
            Set as Default Address
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              {editingAddress ? 'Save Changes' : 'Save Address'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
        title="Delete Saved Address?"
        description={
          deleteTarget
            ? `Remove "${deleteTarget.addressLine}, ${deleteTarget.city}" from your saved addresses? Existing bookings will retain their original address records.`
            : ''
        }
        confirmLabel="Delete Address"
      />
    </section>
  );
};
