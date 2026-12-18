import React, { useState } from 'react';
import { cn } from '../../utils/formatters';

export const ImageGallery: React.FC<{ images: string[]; alt: string }> = ({ images, alt }) => {
  const [selected, setSelected] = useState(0);
  const current = images[selected] || images[0];

  return (
    <div className="space-y-3">
      <div className="rounded-2xl overflow-hidden bg-slate-900 border border-slate-200 dark:border-slate-800 aspect-[16/9]">
        <img src={current} alt={alt} className="w-full h-full object-cover" />
      </div>
      {images.length > 1 && (
        <div className="grid grid-cols-3 gap-2.5">
          {images.map((img, idx) => (
            <button
              key={`${img}-${idx}`}
              type="button"
              onClick={() => setSelected(idx)}
              className={cn(
                'rounded-xl overflow-hidden aspect-[16/9] border-2 transition-all bg-slate-900',
                idx === selected ? 'border-[#2563EB] ring-2 ring-[#2563EB]/30' : 'border-transparent opacity-75 hover:opacity-100'
              )}
            >
              <img src={img} alt={`${alt} view ${idx + 1}`} className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
