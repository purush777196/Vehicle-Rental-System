import React, { useState } from 'react';
import { FileCheck2, UploadCloud } from 'lucide-react';

export interface FileUploadPreviewProps {
  label: string;
  initialFileName?: string;
  accept?: string;
  onFileSelect?: (fileName: string) => void;
}

export const FileUploadPreview: React.FC<FileUploadPreviewProps> = ({
  label,
  initialFileName,
  accept = 'image/*,.pdf',
  onFileSelect,
}) => {
  const [fileName, setFileName] = useState(initialFileName || '');

  return (
    <div className="space-y-1.5">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">{label}</p>
      <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 hover:border-[#2563EB] cursor-pointer transition-colors">
        <div className="flex items-center gap-2.5 min-w-0">
          {fileName ? (
            <FileCheck2 className="h-5 w-5 text-[#16A34A] shrink-0" />
          ) : (
            <UploadCloud className="h-5 w-5 text-[#2563EB] shrink-0" />
          )}
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-800 dark:text-slate-100 truncate">
              {fileName || 'Select file for demo preview'}
            </p>
            <p className="text-xs text-slate-500">Demo preview only — no sensitive document uploaded to external servers</p>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0">
          Browse
        </span>
        <input
          type="file"
          accept={accept}
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              setFileName(file.name);
              onFileSelect?.(file.name);
            }
          }}
        />
      </label>
    </div>
  );
};
