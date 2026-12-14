import { useEffect, useRef, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { api } from '../../lib/api';
import { Link2, Copy, Check, RefreshCw, Ban, Download } from 'lucide-react';

export default function InviteBox() {
  const [invite, setInvite] = useState<any>(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const qrRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    api
      .get('/letter-invite')
      .then((res) => setInvite(res.data.invite))
      .catch((e) => setError(e.response?.data?.message || 'Gagal memuat tautan.'))
      .finally(() => setLoaded(true));
  }, []);

  const link = invite ? `${window.location.origin}/surat/${invite.token}` : '';

  const create = async () => {
    if (invite && !window.confirm('Tautan lama akan berhenti berlaku. Lanjutkan?')) return;
    setBusy(true);
    setError('');
    try {
      const res = await api.post('/letter-invite', {});
      setInvite(res.data.invite);
    } catch (e: any) {
      setError(e.response?.data?.message || 'Gagal membuat tautan.');
    } finally {
      setBusy(false);
    }
  };

  const revoke = async () => {
    if (!window.confirm('Cabut tautan? Warga tidak bisa mengajukan sampai Anda membuat tautan baru.')) return;
    setBusy(true);
    setError('');
    try {
      await api.delete('/letter-invite');
      setInvite(null);
    } catch (e: any) {
      setError(e.response?.data?.message || 'Gagal mencabut tautan.');
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      const el = document.getElementById('invite-link') as HTMLInputElement | null;
      el?.select();
      document.execCommand('copy');
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadQr = () => {
    const c = qrRef.current;
    if (!c) return;
    const a = document.createElement('a');
    a.href = c.toDataURL('image/png');
    a.download = 'qr-pengajuan-surat.png';
    a.click();
  };

  const wa = `https://wa.me/?text=${encodeURIComponent('Pengajuan surat RT secara online bisa lewat tautan berikut:\n' + link)}`;

  if (!loaded) return null;

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
      <div className="flex items-center gap-2 mb-2">
        <Link2 size={18} className="text-teal-600" />
        <h2 className="font-semibold text-slate-800 dark:text-white text-base">Tautan untuk warga</h2>
      </div>

      {invite ? (
        <>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="invite-link"
              readOnly
              value={link}
              onFocus={(e) => e.target.select()}
              className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-700 dark:text-slate-200"
            />
            <button onClick={copy} className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 text-sm font-semibold text-white hover:bg-teal-800">
              {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? 'Tersalin' : 'Salin'}
            </button>
            <a href={wa} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center rounded-lg bg-green-600 px-3 py-2 text-sm font-semibold text-white hover:bg-green-700">
              Bagikan WhatsApp
            </a>
          </div>
          <div className="mt-4 flex flex-col items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white p-4">
            <QRCodeCanvas ref={qrRef} value={link} size={512} marginSize={4} level="M" style={{ width: 176, height: 176 }} />
            <p className="text-center text-xs text-slate-500">Warga cukup memindai kode ini dengan kamera HP.</p>
            <button onClick={downloadQr} className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-teal-700 px-3 py-2 text-sm font-semibold text-teal-700 hover:bg-teal-50">
              <Download size={15} /> Unduh QR (PNG)
            </button>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-500">
            <span>
              {invite.expires_at
                ? `Berlaku sampai ${new Date(invite.expires_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`
                : 'Tidak ada batas waktu'}
            </span>
            <button disabled={busy} onClick={create} className="inline-flex items-center gap-1 hover:text-teal-700 disabled:opacity-50">
              <RefreshCw size={12} /> Buat tautan baru
            </button>
            <button disabled={busy} onClick={revoke} className="inline-flex items-center gap-1 hover:text-red-600 disabled:opacity-50">
              <Ban size={12} /> Cabut
            </button>
          </div>
        </>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm text-slate-500">Belum ada tautan aktif. Buat satu untuk dibagikan ke warga.</p>
          <button disabled={busy} onClick={create} className="rounded-lg bg-teal-700 px-3 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60">
            {busy ? 'Membuat...' : 'Buat tautan'}
          </button>
        </div>
      )}
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  );
}
