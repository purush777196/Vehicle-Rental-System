import { ENV } from '../config/env';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';
import type { OwnerDocumentRecord, Vehicle } from '../types/domain';
import { apiClient } from './apiClient';
import { useOwnerOverview } from './backendSync';

export type CertificateType = 'RC' | 'INSURANCE' | 'PUC';
export type Certificate = Omit<OwnerDocumentRecord, 'category' | 'documentType'> & {
  documentType: CertificateType;
  expiryDate: string;
};

const endpoint = (v: Vehicle) => `/owners/${v.ownerId}/vehicles/${v.id}/documents`;

// Demo files stay in memory and are never written to the persisted vehicle store.
const demoFiles = new Map<string, { doc: Certificate; file: File }>();
function demoKey(v: Vehicle) {
  const user = useAppStore.getState().currentUser;
  const repo = useMockRepository.getState();
  const owner = repo.owners.find(o => o.id === user?.id || o.email === user?.email);
  if (!owner || user?.role !== 'VEHICLE_OWNER' || owner.id !== v.ownerId ||
      !repo.vehicles.some(item => item.id === v.id && item.ownerId === owner.id)) {
    throw new Error('Unauthorized vehicle');
  }
  return endpoint(v) + '/';
}

export async function listCertificates(v: Vehicle): Promise<Certificate[]> {
  if (!ENV.USE_MOCK_API) return (await apiClient.get<Certificate[]>(endpoint(v))).data;
  const prefix = demoKey(v);
  return [...demoFiles].filter(([key]) => key.startsWith(prefix)).map(([, value]) => value.doc);
}

export async function previewCertificate(v: Vehicle, doc: Certificate): Promise<Blob> {
  if (!ENV.USE_MOCK_API) {
    return (await apiClient.get<Blob>(`${endpoint(v)}/${doc.id}`, { responseType: 'blob' })).data;
  }
  const entry = demoFiles.get(demoKey(v) + doc.documentType);
  if (entry?.doc.id !== doc.id) throw new Error('Document no longer available');
  return entry.file;
}

export async function uploadCertificate(v: Vehicle, documentType: CertificateType, expiryDate: string,
  file: File, replaceId?: string): Promise<Certificate> {
  let doc: Certificate;
  if (ENV.USE_MOCK_API) {
    const key = demoKey(v) + documentType;
    if (demoFiles.get(key)?.doc.id !== replaceId) throw new Error('Reload the current document before replacing it.');
    doc = {
      id: crypto.randomUUID(), documentType, expiryDate, fileName: file.name, fileSize: file.size,
      mimeType: file.type, uploadedAt: new Date().toISOString(), status: 'PENDING',
    };
    demoFiles.set(key, { doc, file });
  } else {
    const form = new FormData();
    form.append('file', file);
    form.append('documentType', documentType);
    form.append('expiryDate', expiryDate);
    if (replaceId) form.append('replaceId', replaceId);
    doc = (await apiClient.post<Certificate>(endpoint(v), form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })).data;
  }
  const patch: Partial<Vehicle> = {};
  if (documentType === 'INSURANCE') patch.insuranceExpiry = expiryDate;
  if (documentType === 'RC' && expiryDate !== v.registrationExpiry) {
    patch.registrationExpiry = expiryDate;
    patch.approvalStatus = 'PENDING';
    patch.status = 'PENDING_APPROVAL';
  }
  if (Object.keys(patch).length) {
    const { data, user } = useOwnerOverview.getState();
    if (data?.owner.id === v.ownerId && user === useAppStore.getState().currentUser) {
      useOwnerOverview.setState({ data: { ...data, vehicles: data.vehicles.map(item =>
        item.id === v.id ? { ...item, ...patch } : item) } });
    }
    useMockRepository.getState().updateVehicle(v.id, patch);
  }
  return doc;
}
