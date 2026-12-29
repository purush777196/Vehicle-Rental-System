import { ownerService } from '../../services/ownerService';
import { ENV } from '../../config/env';
import { useOwnerOverview } from '../../services/backendSync';
import { vehicleImageUrl } from '../../utils/vehicleImages';
import type { Vehicle } from '../../types/domain';
import React, { useEffect, useRef, useState } from 'react';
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
interface ManagedImage {
  id: string;
  url: string;
  name: string;
  isPrimary: boolean;
  file?: File;
}

function validateImageFile(file: File): string | null {
  const valid = (file.type === 'image/jpeg' && /\.jpe?g$/i.test(file.name)) ||
    (file.type === 'image/png' && /\.png$/i.test(file.name)) ||
    (file.type === 'image/webp' && /\.webp$/i.test(file.name));
  if (!valid || !file.size) {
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
  const cached = useMockRepository(s => s.vehicles);
  const user = useAppStore(s => s.currentUser);
  const live = useOwnerOverview();
  const data = live.user === user ? live.data : undefined;
  if (!ENV.USE_MOCK_API && !data) {
    return <Card>{live.failed ? 'Unable to load vehicle images.' : 'Loading vehicle images…'}</Card>;
  }
  const owner = ENV.USE_MOCK_API
    ? owners.find(o => o.id === user?.id || o.email.toLowerCase() === user?.email.toLowerCase())
    : data?.owner;
  const vehicle = (ENV.USE_MOCK_API ? cached : data?.vehicles)?.find(v => v.id === vehicleId);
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

  return <GalleryEditor key={vehicle.id} vehicle={vehicle} />;
};

function GalleryEditor({ vehicle }: { vehicle: Vehicle }) {
  const navigate = useNavigate();
  const [original, setOriginal] = useState(vehicle);
  const [images, setImages] = useState<ManagedImage[]>(() =>
    vehicle.images.map((url, idx) => ({
      id: `existing-${idx}`, url, name: `Image ${idx + 1}`, isPrimary: idx === 0,
    }))
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const previews = useRef(new Set<string>());
  useEffect(() => {
    const urls = previews.current;
    return () => urls.forEach(url => URL.revokeObjectURL(url));
  }, []);
  useEffect(() => {
    for (const url of previews.current) {
      if (!images.some(image => image.url === url)) {
        URL.revokeObjectURL(url);
        previews.current.delete(url);
      }
    }
  }, [images]);

  function preview(file: File) {
    if (!URL.createObjectURL) return `memory://${file.name}`;
    const url = URL.createObjectURL(file);
    previews.current.add(url);
    return url;
  }

  const changed = images.length !== original.images.length || images.some((img, i) => img.url !== original.images[i]);
  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const urls = await ownerService.saveVehicleImages(original, images);
      setOriginal({ ...original, images: urls });
      setImages(images.map((img, i) => ({ ...img, file: undefined, url: urls[i] })));
      toast.success('Gallery saved');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save gallery');
    } finally {
      setSaving(false);
    }
  };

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

    const added: ManagedImage[] = fileArr.map((file, idx) => ({
      id: `img-${Date.now()}-${idx}`,
      url: preview(file), file,
      name: file.name,
      isPrimary: images.length === 0 && idx === 0,
    }));

    setImages((prev) => [...prev, ...added]);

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
    const nextUrl = preview(file);
    setImages((prev) =>
      prev.map((img) => (img.id === imageId ? { ...img, file, url: nextUrl, name: file.name } : img))
    );
  };

  const handleRemove = (imageId: string) => {
    setImages((prev) => {
      const next = prev.filter((img) => img.id !== imageId);
      if (next.length > 0 && !next.some((img) => img.isPrimary)) {
        next[0] = { ...next[0], isPrimary: true };
      }
      return next;
    });
  };

  const handleSetPrimary = (imageId: string) => {
    setImages((prev) => {
      const target = prev.find((img) => img.id === imageId);
      if (!target) return prev;
      const rest = prev.filter((img) => img.id !== imageId).map((img) => ({ ...img, isPrimary: false }));
      return [{ ...target, isPrimary: true }, ...rest];
    });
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
                type="file" disabled={saving}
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
            <Button disabled={saving || !changed} onClick={save}>{saving ? 'Saving…' : 'Save Gallery'}</Button>
            <Button variant="outline" disabled={saving} onClick={() => navigate('/owner/vehicles')}>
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

      {changed && <p className="text-sm text-amber-700 dark:text-amber-300">Save the gallery to publish these changes.</p>}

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
                  <img src={vehicleImageUrl(img.url)} alt={img.name} className="w-full h-full object-cover" />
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
                        type="button" disabled={saving}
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
                        type="file" disabled={saving}
                        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          handleReplace(img.id, e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    <Button
                      type="button" disabled={saving}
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
