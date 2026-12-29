import { vehicleImageUrl } from '../../utils/vehicleImages';
import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';
import { cn } from '../../utils/formatters';

export interface ImageGalleryProps {
  images: string[];
  alt: string;
  fallbackImage?: string;
}

export const ImageGallery: React.FC<ImageGalleryProps> = ({
  images,
  alt,
  fallbackImage = '/images/car.svg',
}) => {
  const safeImages = images.length > 0 ? images : [fallbackImage];
  const [selected, setSelected] = useState(0);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [failedUrls, setFailedUrls] = useState<Record<number, boolean>>({});

  useEffect(() => {
    setSelected(0);
    setFailedUrls({});
  }, [images]);

  useEffect(() => {
    if (!fullscreenOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFullscreenOpen(false);
      } else if (e.key === 'ArrowRight') {
        setSelected((prev) => (prev + 1) % safeImages.length);
      } else if (e.key === 'ArrowLeft') {
        setSelected((prev) => (prev - 1 + safeImages.length) % safeImages.length);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [fullscreenOpen, safeImages.length]);

  const getImageSrc = (idx: number) =>
    failedUrls[idx] ? fallbackImage : vehicleImageUrl(safeImages[idx] || fallbackImage);

  const currentSrc = getImageSrc(selected);

  const handlePrev = () => setSelected((prev) => (prev - 1 + safeImages.length) % safeImages.length);
  const handleNext = () => setSelected((prev) => (prev + 1) % safeImages.length);

  return (
    <div className="space-y-3">
      <div className="relative group rounded-2xl overflow-hidden bg-slate-900 border border-slate-200 dark:border-slate-800 aspect-[16/9]">
        <img
          src={currentSrc}
          alt={alt}
          onError={() => setFailedUrls((prev) => ({ ...prev, [selected]: true }))}
          onClick={() => setFullscreenOpen(true)}
          className="w-full h-full object-cover cursor-zoom-in"
        />

        {safeImages.length > 1 && (
          <>
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous image"
              className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-slate-950/65 text-white hover:bg-slate-950/90 transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next image"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-slate-950/65 text-white hover:bg-slate-950/90 transition-colors"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}

        <div className="absolute bottom-3 right-3 flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-full bg-slate-950/70 text-white text-xs font-semibold tabular-nums">
            {selected + 1} / {safeImages.length}
          </span>
          <button
            type="button"
            onClick={() => setFullscreenOpen(true)}
            aria-label="Open fullscreen image preview"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-950/75 text-white text-xs font-semibold hover:bg-slate-950 transition-colors"
          >
            <Maximize2 className="h-3.5 w-3.5" /> Fullscreen
          </button>
        </div>
      </div>

      {safeImages.length > 1 && (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5" role="list" aria-label="Image thumbnails">
          {safeImages.map((img, idx) => (
            <button
              key={`${img}-${idx}`}
              type="button"
              aria-label={`View image ${idx + 1}`}
              aria-current={idx === selected ? 'true' : undefined}
              onClick={() => setSelected(idx)}
              className={cn(
                'rounded-xl overflow-hidden aspect-[16/9] border-2 transition-all bg-slate-900',
                idx === selected
                  ? 'border-[#2563EB] ring-2 ring-[#2563EB]/30'
                  : 'border-transparent opacity-75 hover:opacity-100'
              )}
            >
              <img
                src={getImageSrc(idx)}
                alt={`${alt} view ${idx + 1}`}
                onError={() => setFailedUrls((prev) => ({ ...prev, [idx]: true }))}
                className="w-full h-full object-cover"
              />
            </button>
          ))}
        </div>
      )}

      {fullscreenOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Fullscreen image preview"
          className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-sm flex flex-col justify-between p-4 sm:p-6"
        >
          <div className="flex items-center justify-between text-white">
            <span className="text-sm font-semibold">
              {alt} — {selected + 1} of {safeImages.length}
            </span>
            <button
              type="button"
              onClick={() => setFullscreenOpen(false)}
              aria-label="Close fullscreen preview"
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="relative flex-1 flex items-center justify-center my-4 min-h-0">
            {safeImages.length > 1 && (
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous fullscreen image"
                className="absolute left-2 sm:left-4 p-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}

            <img
              src={currentSrc}
              alt={`${alt} fullscreen view ${selected + 1}`}
              onError={() => setFailedUrls((prev) => ({ ...prev, [selected]: true }))}
              className="max-h-full max-w-full rounded-2xl object-contain shadow-2xl"
            />

            {safeImages.length > 1 && (
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next fullscreen image"
                className="absolute right-2 sm:right-4 p-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            )}
          </div>

          {safeImages.length > 1 && (
            <div className="flex items-center justify-center gap-2 overflow-x-auto py-1">
              {safeImages.map((img, idx) => (
                <button
                  key={`fs-${img}-${idx}`}
                  type="button"
                  onClick={() => setSelected(idx)}
                  aria-label={`Fullscreen thumbnail ${idx + 1}`}
                  className={cn(
                    'h-14 w-24 rounded-lg overflow-hidden border-2 shrink-0 transition-all',
                    idx === selected ? 'border-[#3B82F6] opacity-100' : 'border-transparent opacity-60 hover:opacity-100'
                  )}
                >
                  <img
                    src={getImageSrc(idx)}
                    alt={`${alt} thumbnail ${idx + 1}`}
                    onError={() => setFailedUrls((prev) => ({ ...prev, [idx]: true }))}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
