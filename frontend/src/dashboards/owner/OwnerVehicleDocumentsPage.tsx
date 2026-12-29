import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { PageHeader } from '../../components/common/PageHeader';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ENV } from '../../config/env';
import { useMockRepository } from '../../mocks/mockRepository';
import { useOwnerOverview } from '../../services/backendSync';
import { listCertificates, previewCertificate, uploadCertificate, type Certificate, type CertificateType } from '../../services/vehicleDocuments';
import { useAppStore } from '../../store/appStore';
import type { Vehicle } from '../../types/domain';
import { formatDate } from '../../utils/formatters';

const titles = {
  RC: 'Registration certificate (RC)',
  INSURANCE: 'Insurance certificate',
  PUC: 'Pollution under control certificate (PUC)',
};

export const OwnerVehicleDocumentsPage: React.FC = () => {
  const { vehicleId } = useParams();
  const user = useAppStore(s => s.currentUser);
  const repo = useMockRepository();
  const live = useOwnerOverview();
  const data = live.user === user ? live.data : undefined;
  if (!ENV.USE_MOCK_API && !data) return <Card>{live.failed ? 'Unable to load fleet.' : 'Loading fleet…'}</Card>;
  const owner = ENV.USE_MOCK_API ? repo.owners.find(o => o.id === user?.id || o.email === user?.email) : data?.owner;
  const vehicle = (ENV.USE_MOCK_API ? repo.vehicles : data?.vehicles)?.find(v => v.id === vehicleId);
  if (!vehicle || !owner || vehicle.ownerId !== owner.id || user?.role !== 'VEHICLE_OWNER') {
    return <Card>Unauthorized or missing vehicle.</Card>;
  }
  return <Documents key={vehicle.id} vehicle={vehicle} />;
};

function Documents({ vehicle }: { vehicle: Vehicle }) {
  const navigate = useNavigate();
  const [docs, setDocs] = useState<Certificate[]>();
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let current = true;
    setError('');
    listCertificates(vehicle).then(result => { if (current) setDocs(result); })
      .catch(err => { if (current) setError(err.message); });
    return () => { current = false; };
  }, [vehicle, retry]);
  return (
    <div className="space-y-5">
      <PageHeader title={`Documents — ${vehicle.name}`}
        subtitle="PDF, JPG or PNG up to 5 MB each. Replacements require a new review."
        actions={<Button variant="outline" onClick={() => navigate('/owner/vehicles')}>Back to fleet</Button>} />
      {error ? <Card><p role="alert">{error}</p><Button onClick={() => setRetry(retry + 1)}>Retry</Button></Card>
        : !docs ? <Card>Loading documents…</Card>
        : (Object.keys(titles) as CertificateType[]).map(type => {
          const doc = docs.find(d => d.documentType === type);
          return <CertificateCard key={doc?.id ?? type} vehicle={vehicle} type={type} doc={doc}
            onSave={saved => setDocs(prev => [...(prev ?? []).filter(d => d.documentType !== type), saved])} />;
        })}
      <Button variant="outline" onClick={() => navigate(`/owner/vehicles/${vehicle.id}/insurance`)}>Insurance policy details</Button>
    </div>
  );
}

function CertificateCard({ vehicle, type, doc, onSave }: {
  vehicle: Vehicle; type: CertificateType; doc?: Certificate; onSave: (saved: Certificate) => void;
}) {
  const [file, setFile] = useState<File>();
  const [expiry, setExpiry] = useState(doc?.expiryDate ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<Blob>();
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!preview) return;
    const src = URL.createObjectURL(preview);
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [preview]);

  async function run(action: () => Promise<void>) {
    setError('');
    setBusy(true);
    try { await action(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Unable to process document'); }
    finally { setBusy(false); }
  }

  const name = type === 'INSURANCE' ? 'Insurance' : type;
  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-bold">{titles[type]}</h2>
        {doc ? <StatusBadge status={doc.status} /> : <span className="text-sm text-slate-500">Not uploaded</span>}
      </div>
      {doc && <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="break-all">{doc.fileName}</span>
        <span>Expires {formatDate(doc.expiryDate)}</span>
        <Button variant="outline" size="sm" disabled={busy}
          onClick={() => run(async () => setPreview(await previewCertificate(vehicle, doc)))}>Preview saved {name}</Button>
        {doc.status === 'REJECTED' && doc.rejectionReason && <p className="text-red-600">{doc.rejectionReason}</p>}
      </div>}
      <form noValidate className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 items-end" onSubmit={event => {
        event.preventDefault();
        if (!file || !expiry) return;
        void run(async () => {
          onSave(await uploadCertificate(vehicle, type, expiry, file, doc?.id));
          toast.success(`${name} submitted for verification`);
        });
      }}>
        <Input label={`${name} file`} type="file" accept=".pdf,.jpg,.jpeg,.png" required disabled={busy}
          onChange={e => {
            const selected = e.target.files?.[0];
            setFile(undefined);
            setError('');
            if (!selected) return;
            if (!/\.(pdf|jpe?g|png)$/i.test(selected.name) || !selected.size || selected.size > 5242880) {
              setError('Select a nonempty PDF, JPG or PNG up to 5 MB.');
              e.target.value = '';
            } else setFile(selected);
          }} />
        <Input label={`${name} expiry date`} type="date" required value={expiry} disabled={busy}
          onChange={e => setExpiry(e.target.value)} />
        <div className="flex gap-2">
          {file && <Button type="button" variant="outline" onClick={() => setPreview(file)}>Preview</Button>}
          <Button type="submit" disabled={busy || !file || !expiry}>{doc ? 'Replace' : 'Upload'} {name}</Button>
        </div>
      </form>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <Modal open={!!preview} onClose={() => { setPreview(undefined); setUrl(''); }} title={titles[type]} size="xl">
        {url && (preview?.type === 'application/pdf'
          ? <iframe title={`${name} preview`} src={url} className="w-full h-[65vh]" />
          : <img src={url} alt={`${name} preview`} className="w-full max-h-[65vh] object-contain" />)}
      </Modal>
    </Card>
  );
}
