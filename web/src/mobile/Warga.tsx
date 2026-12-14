import { buatIdScan, simpanScan, simpanHasil, hapusScan, hapusScanJenis, scanTertunda, lanjutkanDenganId, klaimLanjut, postTunggu } from '../lib/scanTahan';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { cariDraftKk } from '../lib/draftKk';
import TombolKamera, { kecilkan } from '../components/TombolKamera';
import { BarChart3, ChevronRight, Download, Keyboard, Plus, ScanLine, Search, X } from 'lucide-react';
import { toast } from '../lib/toast';
import Pagination from '../components/Pagination';
import { anggotaCocok, useDaftarKK } from '../lib/daftarKK';
import { unduhWarga } from '../lib/eksporWarga';
import KkForm from './KkFormHP';
import WargaStats from '../pages/WargaStats';

const display = { fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif" };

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

// Layar Warga untuk HP. Alamat API dan aturan sama dengan versi desktop.
export default function Warga() {
  const { households, meta, setPage, cari, setCari, q, muat, muatUlang } = useDaftarKK();
  const [awalDraft] = useState(() => cariDraftKk());
  const [showModal, setShowModal] = useState(!!awalDraft);
  const [editId, setEditId] = useState<number | null>(awalDraft ? awalDraft.id : null);
  const [draft, setDraft] = useState<any>(null);
  const [statsKey, setStatsKey] = useState(0);
  const [statistik, setStatistik] = useState(false);
  const [pilih, setPilih] = useState(false);
  const [showScan, setShowScan] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanResult, setScanResult] = useState<any>(null);
  // Lanjutkan scan KK yang terputus karena halaman dimuat ulang
  useEffect(() => {
    let batal = false;
    void scanTertunda('kk').then((r) => {
      if (batal || !r) return;
      if (r.hasil) { setShowScan(true); setScanResult(r.hasil); return; }
      if (r.blob && klaimLanjut(r.id)) {
        setShowScan(true);
        lanjutkanDenganId(r.id);
        void prosesFoto(new File([r.blob], r.nama || 'kk.jpg', { type: r.tipe || 'image/jpeg' }));
      }
    });
    return () => { batal = true; };
  }, []);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchData = () => { setStatsKey((k) => k + 1); muatUlang(); };

  const tutupScan = () => { void hapusScanJenis('kk'); setShowScan(false); setImagePreview(null); setScanResult(null); };

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) void kecilkan(file).then(prosesFoto);
  };

  const prosesFoto = async (file: File) => {
    const reader = new FileReader();
    reader.onload = (ev) => setImagePreview(ev.target?.result as string);
    reader.readAsDataURL(file);
    setIsScanning(true);
    setScanResult(null);
    const data = new FormData();
    const scanId = buatIdScan();
    void simpanScan('kk', scanId, file);
    data.append('image', file);
    data.append('scan_id', scanId);
    try {
      const res = await postTunggu('/ocr/scan', data, { headers: { 'Content-Type': 'multipart/form-data' } });
      setScanResult(res.data.data);
      void simpanHasil(scanId, res.data.data);
      const sisa = res.data.quota?.remaining;
      toast.success('Foto KK berhasil dibaca. Periksa hasilnya lalu lanjutkan.' + (sisa != null ? ` Sisa scan bulan ini: ${sisa}.` : ''));
    } catch (error: any) {
      if (error.response) void hapusScan(scanId);
      const st = error.response?.status;
      toast.error(
        st === 401 ? 'Sesi login habis. Silakan keluar lalu login lagi.'
        : st === 403 ? error.response?.data?.message || 'Paket Anda belum mendukung Scan KK.'
        : st === 413 ? 'Foto terlalu besar. Perkecil ukurannya.'
        : st === 429 ? 'Terlalu banyak permintaan. Coba lagi beberapa menit lagi.'
        : error.response?.data?.message || 'Gagal memproses gambar. Coba foto yang lebih jelas dan tegak.'
      );
      setImagePreview(null);
    } finally {
      setIsScanning(false);
    }
  };

  const openScanForm = () => {
    if (!scanResult) return;
    void hapusScanJenis('kk');
    setDraft(scanResult);
    tutupScan();
    setEditId(null);
    setShowModal(true);
  };

  return (
    <div className="space-y-4">
      <button type="button" onClick={() => setStatistik((v) => !v)} aria-expanded={statistik}
        className="flex min-h-12 w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 text-left font-semibold text-slate-700 active:bg-slate-50">
        <BarChart3 size={20} className="text-teal-700" />
        <span className="flex-1">{statistik ? 'Sembunyikan statistik' : 'Lihat statistik warga'}</span>
        <ChevronRight size={20} className={`text-slate-300 transition ${statistik ? 'rotate-90' : ''}`} />
      </button>
      {statistik && <WargaStats refreshKey={statsKey} />}

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input type="search" value={cari} onChange={(e) => setCari(e.target.value)} aria-label="Cari nama, NIK, atau nomor KK" placeholder="Cari nama atau NIK"
            className="min-h-12 w-full rounded-2xl border border-slate-200 bg-white pl-11 pr-3 text-base text-slate-800 outline-none focus:border-teal-600" />
        </div>
        <button type="button" onClick={() => unduhWarga(q)} disabled={!meta?.total} aria-label={q ? 'Unduh hasil pencarian' : 'Unduh data warga'}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-white text-teal-700 active:bg-slate-50 disabled:opacity-50">
          <Download size={20} />
        </button>
      </div>

      {muat ? (
        <p className="py-10 text-center text-sm text-slate-400">Memuat data keluarga...</p>
      ) : households.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 py-12 text-center text-sm text-slate-400">{q ? 'Tidak ada yang cocok.' : 'Belum ada data KK.'}</p>
      ) : (
        <ul className="space-y-3">
          {households.map((h) => {
            const alamat = [h.address, h.village && `Kel. ${h.village}`, h.district && `Kec. ${h.district}`, h.city].filter(Boolean).join(', ');
            const kosong = (h.residents_count ?? 0) === 0;
            return (
              <li key={h.id}>
                <button type="button" onClick={() => { setEditId(h.id); setShowModal(true); }}
                  className="flex w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left active:bg-slate-50">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold text-slate-900">{h.head_name}</p>
                    <p className="truncate text-sm text-slate-500">
                      {h.kk_number || '-'}{(h.rt || h.rw) ? ` · RT ${h.rt || '-'} / RW ${h.rw || '-'}` : ''}
                    </p>
                    {alamat && <p className="truncate text-xs text-slate-400">{alamat}</p>}
                    {anggotaCocok(h, q).slice(0, 3).map((r) => (
                      <p key={r.id} className="truncate text-xs font-semibold text-teal-700">Cocok: {r.name}{r.nik ? ` · ${r.nik}` : ''}</p>
                    ))}
                    <span className={`mt-2 inline-block rounded-full px-2.5 py-1 text-xs font-bold ${kosong ? 'bg-amber-100 text-amber-700' : 'bg-teal-50 text-teal-800'}`}>
                      {kosong ? 'Belum ada anggota' : `${h.residents_count} orang`}{h.away_count > 0 ? ` · ${h.away_count} di luar daerah` : ''}{h.gone_count > 0 ? ` · ${h.gone_count} pindah/meninggal` : ''}
                    </span>
                  </div>
                  <ChevronRight size={20} className="shrink-0 text-slate-300" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <Pagination meta={meta} onChange={setPage} />

      <div className="sticky bottom-3 z-10">
        <button type="button" onClick={() => setPilih(true)}
          className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-teal-700 text-base font-bold text-white shadow-lg active:bg-teal-800">
          <Plus size={20} /> Tambah keluarga
        </button>
      </div>

      {pilih && (
        <Lembar judul="Tambah keluarga" onClose={() => setPilih(false)}>
          <div className="space-y-3">
            <button type="button" onClick={() => { setPilih(false); setShowScan(true); }}
              className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-slate-200 px-4 text-left active:bg-slate-50">
              <ScanLine size={24} className="text-teal-700" />
              <span className="flex-1"><b className="block">Scan KK</b><span className="text-sm text-slate-500">Foto KK, data terisi otomatis</span></span>
            </button>
            <button type="button" onClick={() => { setPilih(false); setEditId(null); setDraft(null); setShowModal(true); }}
              className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-slate-200 px-4 text-left active:bg-slate-50">
              <Keyboard size={24} className="text-teal-700" />
              <span className="flex-1"><b className="block">Isi manual</b><span className="text-sm text-slate-500">Ketik data keluarga sendiri</span></span>
            </button>
          </div>
        </Lembar>
      )}

      {showScan && (
        <Lembar judul="Scan KK" onClose={tutupScan}>
          <div className="space-y-4">
            <input type="file" accept="image/*" className="hidden" ref={fileInputRef} onChange={handleImageUpload} />
            {imagePreview ? (
              <div className="relative h-52 overflow-hidden rounded-2xl bg-slate-100">
                <img src={imagePreview} alt="Foto KK" className="h-full w-full object-cover" />
                {isScanning && <div className="scanner-line"></div>}
              </div>
            ) : null}
            {isScanning && <p className="animate-pulse text-center text-sm font-bold text-teal-700">Membaca dokumen...</p>}
            {!isScanning && (
              <div className="space-y-2">
                <TombolKamera onFile={prosesFoto} label={imagePreview ? 'Foto ulang dengan kamera' : 'Ambil foto KK dengan kamera'} />
                <button type="button" onClick={() => fileInputRef.current?.click()}
                  className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl border border-slate-300 text-base font-bold text-slate-700 active:bg-slate-50">
                  Pilih dari galeri atau file
                </button>
              </div>
            )}
            {scanResult && (
              <dl className="space-y-2 rounded-2xl bg-slate-50 p-4 text-sm">
                <div><dt className="text-slate-500">Nomor KK</dt><dd className="font-mono font-semibold text-teal-700">{scanResult.kk_number}</dd></div>
                <div><dt className="text-slate-500">Kepala keluarga</dt><dd className="font-semibold">{scanResult.head_name}</dd></div>
                <div><dt className="text-slate-500">Alamat</dt><dd className="font-medium">{scanResult.address}</dd></div>
                <p className="pt-1 text-xs font-semibold text-teal-700">Terdeteksi {scanResult.members?.length ?? 0} anggota keluarga.</p>
              </dl>
            )}
            <button type="button" onClick={openScanForm} disabled={!scanResult}
              className="flex min-h-14 w-full items-center justify-center rounded-2xl bg-teal-700 text-base font-bold text-white active:bg-teal-800 disabled:opacity-50">
              Lanjut: periksa dan lengkapi data
            </button>
          </div>
        </Lembar>
      )}

      {showModal && (
        <KkForm key={editId ?? 'baru'} id={editId} initial={editId ? null : draft} onClose={() => { setShowModal(false); setDraft(null); }}
          onSaved={() => { toast.success(editId ? 'Perubahan data keluarga berhasil disimpan.' : 'Data keluarga baru berhasil disimpan.'); setShowModal(false); fetchData(); }} />
      )}
    </div>
  );
}
