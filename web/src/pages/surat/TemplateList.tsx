import { buatIdScan, simpanScan, hapusScanJenis, scanTertunda, lanjutkanDenganId, klaimLanjut, postTunggu } from '../../lib/scanTahan';
import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FileText, Loader2, Plus, Upload } from 'lucide-react';
import { api } from '../../lib/api';
import { errMsg } from './templateShared';

interface Row {
  id: number;
  name: string;
  letter_type?: string | null;
  status: string;
  active_version_id?: number | null;
  is_builtin?: boolean;
  versions?: { id: number; version: number; status: string }[];
}

export default function TemplateList() {
  const nav = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState('');

  function load() {
    api.get('/letter-templates')
      .then((r) => setItems(r.data.data || []))
      .catch((e) => setError(errMsg(e, 'Daftar template tidak dapat dimuat.')))
      .finally(() => setLoading(false));
  }

  useEffect(() => { load(); }, []);
  // Lanjutkan scan surat contoh yang terputus karena halaman dimuat ulang
  useEffect(() => {
    let batal = false;
    void scanTertunda('surat').then((r) => {
      if (batal || !r || !r.blob || !klaimLanjut(r.id)) return;
      lanjutkanDenganId(r.id);
      void onPick({ target: { files: [new File([r.blob], r.nama || 'surat', { type: r.tipe })], value: '' } } as any);
    });
    return () => { batal = true; };
  }, []);

  async function onPick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { setError('Ukuran file maksimal 5 MB.'); return; }
    setScanning(true);
    setError('');
    try {
      const fd = new FormData();
      const scanId = buatIdScan();
      void simpanScan('surat', scanId, file);
      fd.append('file', file);
      fd.append('scan_id', scanId);
      const res = await postTunggu('/letter-templates/scan', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 90000,
      });
      void hapusScanJenis('surat');
      nav('/surat-online/template/baru', { state: { draft: res.data } });
    } catch (err) {
      if ((err as any)?.response) void hapusScanJenis('surat');
      setError(errMsg(err, 'Surat tidak dapat dibaca. Coba lagi atau buat manual.'));
    } finally {
      setScanning(false);
    }
  }

  async function remove(t: Row) {
    if (!window.confirm(`Hapus surat "${t.name}"? Tindakan ini tidak bisa dibatalkan.`)) return;
    setError('');
    try {
      await api.delete(`/letter-templates/${t.id}`);
      load();
    } catch (err) {
      setError(errMsg(err, 'Surat tidak bisa dihapus.'));
    }
  }

  async function toggle(t: Row, active: boolean) {
    setError('');
    try {
      await api.post(`/letter-templates/${t.id}/active`, { active });
      load();
    } catch (err) {
      setError(errMsg(err, 'Pilihan tidak tersimpan.'));
    }
  }

  return (
    <div className="w-full space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Template Surat</h1>
          <p className="text-sm text-slate-500">Centang surat yang boleh dipakai warga.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,application/pdf" className="hidden" onChange={onPick} />
          <button onClick={() => nav('/surat-online/template/baru')} disabled={scanning} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold border border-slate-300 dark:border-slate-600 hover:bg-white dark:hover:bg-slate-800 disabled:opacity-60">
            <Plus size={16} /> Buat manual
          </button>
          <button onClick={() => fileRef.current?.click()} disabled={scanning} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-60">
            {scanning ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
            {scanning ? 'Membaca surat...' : 'Buat dari surat contoh'}
          </button>
        </div>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 text-red-700 text-sm p-3">{error}</div>}

      {loading ? (
        <p className="text-sm text-slate-500">Memuat...</p>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-slate-500">
          <FileText className="mx-auto mb-2" size={32} />
          <p>Belum ada template. Mulai dari surat contoh atau buat manual.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {items.map((t) => {
            const latest = [...(t.versions || [])].sort((a, b) => b.version - a.version)[0];
            return (
              <li
                key={t.id}
                className={`rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 flex items-center gap-3 ${t.status === 'archived' ? 'opacity-60' : ''}`}
              >
                <input
                  type="checkbox"
                  className="h-5 w-5 shrink-0 accent-teal-700 cursor-pointer disabled:cursor-not-allowed"
                  checked={t.status === 'active'}
                  disabled={!t.active_version_id}
                  onChange={(e) => toggle(t, e.target.checked)}
                  aria-label={`Tampilkan ${t.name} di formulir warga`}
                />
                <Link to={`/surat-online/template/${t.id}`} className="flex-1 min-w-0">
                  <p className="font-semibold truncate text-slate-800 dark:text-white">{t.name}</p>
                  <p className="text-xs text-slate-500">
                    {latest ? `Versi terbaru: ${latest.version}` : 'Belum ada versi'}
                    {t.is_builtin ? ' · Bawaan sistem' : ''}
                    {!t.active_version_id ? ' · setujui dulu sebelum bisa dicentang' : ''}
                  </p>
                </Link>
                {!t.is_builtin && (
                  <button onClick={() => remove(t)} className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900 text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10">Hapus</button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
