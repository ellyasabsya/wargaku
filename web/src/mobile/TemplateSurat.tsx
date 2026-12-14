import { buatIdScan, simpanScan, hapusScanJenis, scanTertunda, lanjutkanDenganId, klaimLanjut, postTunggu } from '../lib/scanTahan';
import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FileText, Keyboard, Loader2, MoreVertical, Plus, Trash2, Upload, X } from 'lucide-react';
import { api } from '../lib/api';
import { errMsg } from '../pages/surat/templateShared';

const display = { fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif" };

interface Row {
  id: number;
  name: string;
  letter_type?: string | null;
  status: string;
  active_version_id?: number | null;
  is_builtin?: boolean;
  versions?: { id: number; version: number; status: string }[];
}

function Lembar({ judul, onClose, children }: { judul: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/50" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label={judul} className="flex max-h-[92%] w-full flex-col rounded-t-3xl bg-white text-slate-800">
        <div className="shrink-0 px-5 pt-3">
          <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200" />
          <div className="flex items-center justify-between gap-3 pb-3">
            <h2 className="truncate text-base font-extrabold" style={display}>{judul}</h2>
            <button type="button" aria-label="Tutup" onClick={onClose} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 active:bg-slate-200"><X size={20} /></button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain border-t border-slate-100 px-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] pt-4">{children}</div>
      </div>
    </div>
  );
}

function Saklar({ checked, disabled, onChange, label }: { checked: boolean; disabled?: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)}
      className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors disabled:opacity-40 ${checked ? 'bg-teal-700' : 'bg-slate-300'}`}>
      <span className={`inline-block h-6 w-6 transform rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-7' : 'translate-x-1'}`} />
    </button>
  );
}

// Daftar Template Surat untuk HP. Alamat API dan aturan sama dengan versi desktop.
export default function TemplateSurat() {
  const nav = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState('');
  const [pilih, setPilih] = useState(false);
  const [menu, setMenu] = useState<Row | null>(null);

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
    setMenu(null);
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
    <div className="space-y-4">
      <input ref={fileRef} type="file" accept="image/jpeg,image/png,application/pdf" className="hidden" onChange={onPick} />

      {scanning && (
        <p className="flex items-center justify-center gap-2 rounded-2xl bg-teal-50 px-4 py-3 text-sm font-bold text-teal-800">
          <Loader2 size={18} className="animate-spin" /> Membaca surat...
        </p>
      )}
      {error && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-600">{error}</p>}

      {loading ? (
        <p className="py-10 text-center text-sm text-slate-400">Memuat template...</p>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 px-4 py-12 text-center text-sm text-slate-400">
          <FileText className="mx-auto mb-2" size={32} />
          Belum ada template.
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((t) => {
            const latest = [...(t.versions || [])].sort((a, b) => b.version - a.version)[0];
            return (
              <li key={t.id} className={`flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 ${t.status === 'archived' ? 'opacity-60' : ''}`}>
                <Saklar checked={t.status === 'active'} disabled={!t.active_version_id} onChange={(v) => toggle(t, v)} label={`Tampilkan ${t.name} di formulir warga`} />
                <Link to={`/surat-online/template/${t.id}`} className="min-w-0 flex-1">
                  <p className="truncate font-bold text-slate-900">{t.name}</p>
                  <p className="truncate text-xs text-slate-500">
                    {latest ? `Versi ${latest.version}` : 'Belum ada versi'}{t.is_builtin ? ' · Bawaan sistem' : ''}
                  </p>
                  {!t.active_version_id && <p className="text-xs font-semibold text-amber-600">Setujui dulu agar bisa diaktifkan</p>}
                </Link>
                {!t.is_builtin && (
                  <button type="button" aria-label={`Menu ${t.name}`} onClick={() => setMenu(t)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-400 active:bg-slate-100"><MoreVertical size={20} /></button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <div className="sticky bottom-3 z-10">
        <button type="button" disabled={scanning} onClick={() => setPilih(true)}
          className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-teal-700 text-base font-bold text-white shadow-lg active:bg-teal-800 disabled:opacity-60">
          <Plus size={20} /> Tambah template
        </button>
      </div>

      {pilih && (
        <Lembar judul="Tambah template" onClose={() => setPilih(false)}>
          <div className="space-y-3">
            <button type="button" onClick={() => { setPilih(false); fileRef.current?.click(); }}
              className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-slate-200 px-4 text-left active:bg-slate-50">
              <Upload size={24} className="text-teal-700" />
              <span className="flex-1"><b className="block">Dari surat contoh</b><span className="text-sm text-slate-500">Foto atau PDF, isian terbaca otomatis</span></span>
            </button>
            <button type="button" onClick={() => { setPilih(false); nav('/surat-online/template/baru'); }}
              className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-slate-200 px-4 text-left active:bg-slate-50">
              <Keyboard size={24} className="text-teal-700" />
              <span className="flex-1"><b className="block">Buat manual</b><span className="text-sm text-slate-500">Susun isian dan teks sendiri</span></span>
            </button>
          </div>
        </Lembar>
      )}

      {menu && (
        <Lembar judul={menu.name} onClose={() => setMenu(null)}>
          <button type="button" onClick={() => remove(menu)}
            className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-red-50 text-base font-bold text-red-600 active:bg-red-100">
            <Trash2 size={20} /> Hapus template ini
          </button>
        </Lembar>
      )}
    </div>
  );
}
