import { useRef, useState } from 'react';
import { FileSpreadsheet, UploadCloud, Download, CheckCircle2, AlertTriangle } from 'lucide-react';
import Modal from '../components/Modal';
import { api } from '../lib/api';
import { toast } from '../lib/toast';
import { bacaFileImpor, unduhTemplateImpor } from '../lib/imporWarga';
import type { BarisImpor } from '../lib/imporWarga';

type KkPreview = { kk: string; kepala: string; jumlah: number; valid: boolean; errors: string[]; peringatan: string[] };
type Preview = { total_kk: number; kk_valid: number; kk_bermasalah: number; kk_peringatan: number; warga_valid: number; kk: KkPreview[] };
type Hasil = { kk_masuk: number; warga_masuk: number; gagal: { kk: string; pesan: string }[] };

function pesanError(e: any): string {
  const d = e?.response?.data;
  if (d?.errors) {
    const first = Object.values(d.errors).flat()[0];
    if (first) return String(first);
  }
  if (d?.message) return String(d.message);
  if (e instanceof Error) return e.message;
  return 'Terjadi kesalahan. Coba lagi.';
}

export default function ImporWarga({ onSelesai }: { onSelesai: () => void }) {
  const [buka, setBuka] = useState(false);
  const [namaFile, setNamaFile] = useState('');
  const [rows, setRows] = useState<BarisImpor[]>([]);
  const [abaikan, setAbaikan] = useState<string[]>([]);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [hasil, setHasil] = useState<Hasil | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState('');
  const input = useRef<HTMLInputElement>(null);

  const reset = () => {
    setNamaFile(''); setRows([]); setAbaikan([]); setPreview(null); setHasil(null); setGalat('');
    if (input.current) input.current.value = '';
  };
  const tutup = () => {
    if (sibuk) return;
    if (hasil) onSelesai();
    setBuka(false);
    reset();
  };

  const pilihFile = async (file?: File) => {
    if (!file) return;
    reset();
    setNamaFile(file.name);
    setSibuk(true);
    try {
      const { rows: r, tidakDikenal } = await bacaFileImpor(file);
      if (r.length === 0) throw new Error('File tidak berisi baris data.');
      setRows(r);
      setAbaikan(tidakDikenal);
      const res = await api.post('/households/import/preview', { rows: r });
      setPreview(res.data);
    } catch (e) {
      setGalat(pesanError(e));
    } finally {
      setSibuk(false);
    }
  };

  const simpan = async () => {
    setSibuk(true);
    setGalat('');
    try {
      const res = await api.post('/households/import', { rows });
      setHasil(res.data);
      toast.success(`${res.data.kk_masuk} KK dan ${res.data.warga_masuk} warga berhasil diimpor.`);
    } catch (e) {
      setGalat(pesanError(e));
    } finally {
      setSibuk(false);
    }
  };

  const tombolDasar = 'inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-50';

  return (
    <>
      <button
        type="button"
        onClick={() => setBuka(true)}
        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:border-teal-600 hover:text-teal-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
      >
        <FileSpreadsheet size={18} />
        <span>Impor Excel</span>
      </button>

      {buka && (
        <Modal title="Impor Data Warga dari Excel" icon={<FileSpreadsheet size={18} />} onClose={tutup}>
          {!hasil && (
            <>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Satu baris untuk satu anggota keluarga. Baris dengan nomor KK yang sama digabung menjadi satu keluarga. Format file: .xlsx (Excel).
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tips: format kolom No KK dan NIK sebagai Teks di Excel supaya digit terakhirnya tidak berubah menjadi 0.
              </p>

              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={unduhTemplateImpor} className={`${tombolDasar} border border-slate-200 text-slate-700 hover:border-teal-600 hover:text-teal-700 dark:border-slate-700 dark:text-slate-200`}>
                  <Download size={16} /> Unduh template
                </button>
                <button type="button" disabled={sibuk} onClick={() => input.current?.click()} className={`${tombolDasar} bg-teal-700 text-white hover:bg-teal-800`}>
                  <UploadCloud size={16} /> {namaFile ? 'Ganti file' : 'Pilih file'}
                </button>
                <input ref={input} type="file" accept=".xlsx" className="hidden" onChange={(e) => void pilihFile(e.target.files?.[0])} />
              </div>

              {namaFile && <p className="text-sm font-medium">{namaFile}{sibuk && !preview ? ' — membaca...' : ''}</p>}

              {abaikan.length > 0 && (
                <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
                  Kolom ini tidak dikenali dan diabaikan: {abaikan.join(', ')}
                </p>
              )}
            </>
          )}

          {galat && (
            <p className="flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-900/20 dark:text-red-300">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" /> <span>{galat}</span>
            </p>
          )}

          {preview && !hasil && (
            <>
              <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
                <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800"><div className="text-xl font-bold">{preview.total_kk}</div><div className="text-xs text-slate-500">KK di file</div></div>
                <div className="rounded-lg bg-teal-50 p-3 dark:bg-teal-900/20"><div className="text-xl font-bold text-teal-700">{preview.kk_valid}</div><div className="text-xs text-slate-500">siap diimpor</div></div>
                <div className="rounded-lg bg-amber-50 p-3 dark:bg-amber-900/20"><div className="text-xl font-bold text-amber-600">{preview.kk_peringatan}</div><div className="text-xs text-slate-500">ada data kosong</div></div>
                <div className="rounded-lg bg-red-50 p-3 dark:bg-red-900/20"><div className="text-xl font-bold text-red-600">{preview.kk_bermasalah}</div><div className="text-xs text-slate-500">ditolak</div></div>
              </div>

              {preview.kk_bermasalah > 0 && (
                <div className="max-h-56 space-y-2 overflow-y-auto">
                  {preview.kk.filter((k) => !k.valid).map((k, i) => (
                    <div key={i} className="rounded-lg border border-red-200 p-3 text-sm dark:border-red-900/40">
                      <div className="font-semibold">{k.kk || '(tanpa nomor KK)'} — {k.kepala}</div>
                      <ul className="mt-1 list-disc pl-5 text-xs text-red-700 dark:text-red-300">
                        {k.errors.map((m, j) => <li key={j}>{m}</li>)}
                      </ul>
                    </div>
                  ))}
                </div>
              )}

              {preview.kk_peringatan > 0 && (
                <div className="max-h-48 space-y-2 overflow-y-auto">
                  <div className="text-xs font-semibold text-amber-700 dark:text-amber-300">Data kosong (tetap diimpor, lengkapi nanti di Detail KK):</div>
                  {preview.kk.filter((k) => k.valid && k.peringatan.length > 0).map((k, i) => (
                    <div key={i} className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm dark:border-amber-900/40 dark:bg-amber-900/20">
                      <div className="font-semibold">{k.kk} — {k.kepala}</div>
                      <ul className="mt-1 list-disc pl-5 text-xs text-amber-800 dark:text-amber-200">
                        {k.peringatan.map((m, j) => <li key={j}>{m}</li>)}
                      </ul>
                    </div>
                  ))}
                </div>
              )}

              <p className="text-xs text-slate-500">KK yang ditolak dilewati. Perbaiki di file lalu unggah ulang untuk memasukkannya.</p>

              <button type="button" disabled={sibuk || preview.kk_valid === 0} onClick={() => void simpan()} className={`${tombolDasar} w-full justify-center bg-teal-700 text-white hover:bg-teal-800`}>
                {sibuk ? 'Menyimpan...' : `Simpan ${preview.kk_valid} KK (${preview.warga_valid} warga)`}
              </button>
            </>
          )}

          {hasil && (
            <>
              <p className="flex items-center gap-2 text-sm font-semibold text-teal-700">
                <CheckCircle2 size={18} /> {hasil.kk_masuk} KK dan {hasil.warga_masuk} warga berhasil diimpor.
              </p>
              {hasil.gagal.length > 0 && (
                <div className="space-y-1 rounded-lg bg-red-50 p-3 text-xs text-red-700 dark:bg-red-900/20 dark:text-red-300">
                  <div className="font-semibold">Gagal disimpan:</div>
                  {hasil.gagal.map((g, i) => <div key={i}>{g.kk}: {g.pesan}</div>)}
                </div>
              )}
              <button type="button" onClick={tutup} className={`${tombolDasar} w-full justify-center bg-teal-700 text-white hover:bg-teal-800`}>Selesai</button>
            </>
          )}
        </Modal>
      )}
    </>
  );
}
