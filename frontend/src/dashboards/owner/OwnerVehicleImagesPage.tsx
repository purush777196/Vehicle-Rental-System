import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  RefreshCw,
  ShieldAlert,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { useMockRepository } from '../../mocks/mockRepository';
import { useAppStore } from '../../store/appStore';

const MAX_IMAGES = 8;
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_EXT = /\.(jpe?g|png|webp)$/i;

interface ManagedImage {
  id: string;
  url: string;
  name: string;
  isPrimary: boolean;
}

function validateImageFile(file: File): string | null {
  if (!ALLOWED_MIME_TYPES.has(file.type) && !ALLOWED_EXT.test(file.name)) {
    return 'Only JPG, JPEG, PNG, and WebP images are allowed.';
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return 'Each image must be 5 MB or smaller.';
  }
  return null;
}

export const OwnerVehicleImagesPage: React.FC = () => {
  const { vehicleId } = useParams<{ vehicleId: string }>();
  const navigate = useNavigate();
  const owners = useMockRepository((s) => s.owners);
  const vehicles = useMockRepository((s) => s.vehicles);
  const userEmail = useAppStore((s) => s.currentUser?.email);
  const owner = owners.find((o) => o.email === userEmail) ?? owners[0];
  const vehicle = vehicles.find((v) => v.id === vehicleId);

  const [images, setImages] = useState<ManagedImage[]>(() =>
    (vehicle?.images ?? []).map((url, idx) => ({
      id: `existing-${idx}`,
      url,
      name: `Image ${idx + 1}`,
      isPrimary: idx === 0,
    }))
  );
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);

  if (!vehicle) {
    return (
      <div className="space-y-6">
        <PageHeader title="Vehicle Images" subtitle="Manage vehicle gallery images." />
        <Card className="p-8 text-center space-y-3">
          <AlertCircle className="h-10 w-10 text-red-500 mx-auto" />
          <h2 className="text-lg font-bold">Vehicle not found</h2>
          <Button variant="outline" onClick={() => navigate('/owner/vehicles')}>
            Back to My Vehicles
          </Button>
        </Card>
      </div>
    );
  }

  if (!owner || vehicle.ownerId !== owner.id) {
    return (
      <div className="space-y-6">
        <PageHeader title="Vehicle Images" subtitle="Access restricted." />
        <Card className="p-8 text-center space-y-3">
          <ShieldAlert className="h-10 w-10 text-amber-500 mx-auto" />
          <h2 className="text-lg font-bold">Unauthorized</h2>
          <p className="text-sm text-slate-500">
            You can only manage images for vehicles owned by your account.
          </p>
          <Button variant="outline" onClick={() => navigate('/owner/vehicles')}>
            Back to My Vehicles
          </Button>
        </Card>
      </div>
    );
  }

  const handleAddFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);

    if (images.length + files.length > MAX_IMAGES) {
      const msg = `You can upload at most ${MAX_IMAGES} images per vehicle.`;
      setError(msg);
      toast.error(msg);
      return;
    }

    const fileArr = Array.from(files);
    for (const file of fileArr) {
      const fileError = validateImageFile(file);
      if (fileError) {
        setError(fileError);
        toast.error(fileError);
        return;
      }
    }

    setProgress(40);
    // Keep preview URLs in memory only (never persist large image files in localStorage)
    const added: ManagedImage[] = fileArr.map((file, idx) => ({
      id: `img-${Date.now()}-${idx}`,
      url: typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : `memory://${file.name}`,
      name: file.name,
      isPrimary: images.length === 0 && idx === 0,
    }));

    setImages((prev) => [...prev, ...added]);
    setProgress(100);
    toast.success(`${added.length} image(s) added`);
    setTimeout(() => setProgress(null), 500);
  };

  const handleReplace = (imageId: string, file: File | undefined) => {
    if (!file) return;
    const fileError = validateImageFile(file);
    if (fileError) {
      setError(fileError);
      toast.error(fileError);
      return;
    }
    setError(null);
    const nextUrl =
      typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : `memory://${file.name}`;
    setImages((prev) =>
      prev.map((img) => (img.id === imageId ? { ...img, url: nextUrl, name: file.name } : img))
    );
    toast.success('Image replaced');
  };

  const handleRemove = (imageId: string) => {
    setImages((prev) => {
      const next = prev.filter((img) => img.id !== imageId);
      if (next.length > 0 && !next.some((img) => img.isPrimary)) {
        next[0] = { ...next[0], isPrimary: true };
      }
      return next;
    });
    toast.info('Image removed');
  };

  const handleSetPrimary = (imageId: string) => {
    setImages((prev) => {
      const target = prev.find((img) => img.id === imageId);
      if (!target) return prev;
      const rest = prev.filter((img) => img.id !== imageId).map((img) => ({ ...img, isPrimary: false }));
      return [{ ...target, isPrimary: true }, ...rest];
    });
    toast.success('Primary image updated');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Images — ${vehicle.name}`}
        subtitle={`Upload up to ${MAX_IMAGES} images (JPG, JPEG, PNG, WebP • max 5 MB each).`}
        actions={
          <div className="flex items-center gap-2">
            <label className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium cursor-pointer">
              <Upload className="h-4 w-4" />
              Upload Images
              <input
                type="file"
                multiple
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                className="hidden"
                data-testid="vehicle-images-input"
                onChange={(e) => {
                  handleAddFiles(e.target.files);
                  e.target.value = '';
                }}
              />
            </label>
            <Button variant="outline" onClick={() => navigate('/owner/vehicles')}>
              Back
            </Button>
          </div>
        }
      />

      {error && (
        <div
          role="alert"
          className="p-3 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-sm text-red-700 dark:text-red-300 flex items-center gap-2"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {progress !== null && (
        <div className="space-y-1">
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
            Uploading... {progress}%
          </p>
          <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div className="h-full bg-[#2563EB] transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}

      <Card>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Gallery ({images.length} / {MAX_IMAGES})
          </h2>
        </div>

        {images.length === 0 ? (
          <div className="p-8 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-sm text-slate-500">
            No images uploaded yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {images.map((img) => (
              <div
                key={img.id}
                className={`rounded-xl border overflow-hidden bg-slate-50 dark:bg-slate-900 ${
                  img.isPrimary
                    ? 'border-[#2563EB] ring-1 ring-[#2563EB]'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="relative h-36 bg-slate-200 dark:bg-slate-800">
                  <img src={img.url} alt={img.name} className="w-full h-full object-cover" />
                  {img.isPrimary && (
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#2563EB] text-white">
                      Primary
                    </span>
                  )}
                </div>
                <div className="p-2.5 space-y-2">
                  <p className="text-xs font-medium truncate text-slate-800 dark:text-slate-200">
                    {img.name}
                  </p>
                  <div className="flex items-center gap-1.5">
                    {!img.isPrimary && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleSetPrimary(img.id)}
                        aria-label={`Set ${img.name} as primary`}
                      >
                        <Star className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    <label
                      className="inline-flex items-center justify-center h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 text-xs cursor-pointer"
                      aria-label={`Replace ${img.name}`}
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <input
                        type="file"
                        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          handleReplace(img.id, e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleRemove(img.id)}
                      aria-label={`Remove ${img.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-red-500" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
