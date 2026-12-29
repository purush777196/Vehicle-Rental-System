import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  FileText,
  RefreshCw,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Skeleton } from '../../components/ui/Skeleton';
import { ownerService } from '../../services/ownerService';
import type { OwnerDocumentCategory, OwnerDocumentRecord } from '../../types/domain';
import { formatDate } from '../../utils/formatters';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const IDENTITY_DOC_TYPES = [
  'PAN Card',
  'Aadhaar Card (Masked)',
  'Passport',
  'Driving Licence',
];

const BUSINESS_DOC_TYPES = [
  'GST Registration Certificate',
  'Business Registration (Udyam / COI)',
  'Business Address Proof',
  'Cancelled Cheque / Bank Proof',
];

function validateDocumentFile(file: File): string | null {
  const validType =
    (file.type === 'application/pdf' && /\.pdf$/i.test(file.name)) ||
    (file.type === 'image/jpeg' && /\.jpe?g$/i.test(file.name)) ||
    (file.type === 'image/png' && /\.png$/i.test(file.name));
  if (!validType) {
    return 'Only PDF, JPG, and PNG files are allowed.';
  }
  if (!file.size) return 'The selected file is empty.';
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return 'File size must not exceed 5 MB.';
  }
  return null;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const OwnerDocumentsPage: React.FC = () => {
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [documents, setDocuments] = useState<OwnerDocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [identityDocType, setIdentityDocType] = useState(IDENTITY_DOC_TYPES[0]);
  const [businessDocType, setBusinessDocType] = useState(BUSINESS_DOC_TYPES[0]);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await ownerService.getOwnerDocuments();
      if (!result) {
        setOwnerId(null);
        setDocuments([]);
        return;
      }
      setOwnerId(result.owner.id);
      setDocuments(result.documents);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load documents';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);

  const handleUpload = async (
    category: OwnerDocumentCategory,
    documentType: string,
    file: File | undefined,
    replaceDocId?: string
  ) => {
    if (!file || !ownerId) return;
    const fileError = validateDocumentFile(file);
    if (fileError) {
      setValidationError(fileError);
      toast.error(fileError);
      return;
    }
    setValidationError(null);
    setBusyId(replaceDocId || category);
    try {
      const saved = await ownerService.uploadOwnerDocument(ownerId, {
        category,
        documentType,
        file,
        replaceDocId,
      });
      setDocuments((prev) =>
        replaceDocId
          ? prev.map((d) => (d.id === replaceDocId ? saved : d))
          : [saved, ...prev]
      );
      toast.success(replaceDocId ? 'Document replaced' : 'Document uploaded');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to upload document';
      toast.error(msg);
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (docId: string) => {
    if (!ownerId) return;
    setBusyId(docId);
    try {
      await ownerService.removeOwnerDocument(ownerId, docId);
      setDocuments((prev) => prev.filter((d) => d.id !== docId));
      toast.success('Document removed');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to remove document';
      toast.error(msg);
    } finally {
      setBusyId(null);
    }
  };

  const identityDocs = documents.filter((d) => d.category === 'IDENTITY');
  const businessDocs = documents.filter((d) => d.category === 'BUSINESS');

  const renderSection = (
    title: string,
    subtitle: string,
    icon: React.ReactNode,
    category: OwnerDocumentCategory,
    docTypes: string[],
    selectedType: string,
    onSelectType: (value: string) => void,
    items: OwnerDocumentRecord[]
  ) => (
    <Card className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="p-2 rounded-xl bg-[#2563EB]/10 text-[#2563EB] shrink-0">{icon}</div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">{title}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label={`${title} type`}
            value={selectedType}
            onChange={(e) => onSelectType(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs text-slate-900 dark:text-slate-100"
          >
            {docTypes.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
          <label
            className={`inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium cursor-pointer transition-colors ${
              busyId === category ? 'opacity-60 pointer-events-none' : ''
            }`}
          >
            <Upload className="h-3.5 w-3.5" />
            {busyId === category ? 'Uploading...' : 'Upload'}
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              className="hidden"
              disabled={busyId !== null}
              data-testid={`upload-${category.toLowerCase()}`}
              onChange={(e) => {
                const file = e.target.files?.[0];
                void handleUpload(category, selectedType, file);
                e.target.value = '';
              }}
            />
          </label>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="p-6 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-center text-xs text-slate-500 dark:text-slate-400">
          No {category.toLowerCase()} documents uploaded yet. Accepted: PDF, JPG, PNG (max 5 MB).
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((doc) => (
            <div
              key={doc.id}
              className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-3 min-w-0">
                <FileText className="h-5 w-5 text-slate-400 mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {doc.documentType}
                    </p>
                    <StatusBadge status={doc.status} />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {doc.fileName} • {formatFileSize(doc.fileSize)} • Uploaded {formatDate(doc.uploadedAt)}
                  </p>
                  {doc.status === 'REJECTED' && doc.rejectionReason && (
                    <p className="text-xs text-red-600 dark:text-red-400 mt-1">
                      Reason: {doc.rejectionReason}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <label className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-100 cursor-pointer">
                  <RefreshCw className="h-3.5 w-3.5" />
                  {busyId === doc.id ? 'Updating...' : 'Replace'}
                  <input
                    type="file"
                    aria-label={`Replace ${doc.fileName}`}
                    disabled={busyId !== null}
                    accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      void handleUpload(doc.category, doc.documentType, file, doc.id);
                      e.target.value = '';
                    }}
                  />
                </label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busyId !== null}
                  onClick={() => void handleRemove(doc.id)}
                  aria-label={`Remove ${doc.fileName}`}
                >
                  <Trash2 className="h-3.5 w-3.5 text-red-500" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );

  if (loading) {
    return (
      <div className="space-y-6" data-testid="owner-documents-loading">
        <PageHeader title="Owner Documents" subtitle="Upload and manage verification documents." />
        <Card className="space-y-3">
          <Skeleton className="h-6 w-56" />
          <Skeleton className="h-16 w-full" />
        </Card>
      </div>
    );
  }

  if (error || !ownerId) {
    return (
      <div className="space-y-6">
        <PageHeader title="Owner Documents" subtitle="Upload and manage verification documents." />
        <Card className="p-8 text-center space-y-4">
          <AlertCircle className="h-10 w-10 text-red-500 mx-auto" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            {error ? 'Unable to load documents' : 'No owner account found'}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {error || 'Please sign in as a vehicle owner to manage documents.'}
          </p>
          <Button onClick={() => void loadDocuments()}>Retry</Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Owner Documents"
        subtitle="Upload identity and business ownership documents (PDF, JPG, PNG • max 5 MB). Replacements require verification again."
      />

      {validationError && (
        <div
          role="alert"
          className="p-3 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-sm text-red-700 dark:text-red-300 flex items-center gap-2"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{validationError}</span>
        </div>
      )}

      {renderSection(
        'Owner Identity Documents',
        'Government-issued ID proof for the primary vehicle owner.',
        <UserCheck className="h-5 w-5" />,
        'IDENTITY',
        IDENTITY_DOC_TYPES,
        identityDocType,
        setIdentityDocType,
        identityDocs
      )}

      {renderSection(
        'Business Ownership Documents',
        'Registration, GST, address, and settlement bank verification files.',
        <Building2 className="h-5 w-5" />,
        'BUSINESS',
        BUSINESS_DOC_TYPES,
        businessDocType,
        setBusinessDocType,
        businessDocs
      )}
    </div>
  );
};
