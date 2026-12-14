import { buatIdScan, simpanScan, simpanHasil, hapusScan, hapusScanJenis, scanTertunda, lanjutkanDenganId, klaimLanjut, postTunggu } from '../lib/scanTahan';
import { useEffect, useState, useRef } from 'react';
import { cariDraftKk } from '../lib/draftKk';
import Pagination from '../components/Pagination';
import { anggotaCocok, useDaftarKK } from '../lib/daftarKK';
import { unduhKK, unduhWarga } from '../lib/eksporWarga';
import { Plus, X, UserPlus, ShieldCheck, UploadCloud, ScanLine, CheckCircle2, Search, Download, Eye } from 'lucide-react';
import KkForm from './KkForm';
import { toast } from '../lib/toast';
import WargaStats from './WargaStats';
import ImporWarga from './ImporWarga';

export default function DataWarga() {
  const { households, meta, setPage, cari, setCari, q, muat, muatUlang } = useDaftarKK();
  const [mengunduh, setMengunduh] = useState(false);
  const [awalDraft] = useState(() => cariDraftKk());
  const [showModal, setShowModal] = useState(!!awalDraft);
  const [editId, setEditId] = useState<number | null>(awalDraft ? awalDraft.id : null);
  const [showScanModal, setShowScanModal] = useState(false);
  
  const [statsKey, setStatsKey] = useState(0);
  const [draft, setDraft] = useState<any>(null);

  // State untuk Scanner
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanResult, setScanResult] = useState<any>(null);
  // Lanjutkan scan KK yang terputus karena halaman dimuat ulang
  useEffect(() => {
    let batal = false;
    void scanTertunda('kk').then((r) => {
      if (batal || !r) return;
      if (r.hasil) { setShowScanModal(true); setScanResult(r.hasil); return; }
      if (r.blob && klaimLanjut(r.id)) {
        setShowScanModal(true);
        lanjutkanDenganId(r.id);
        void handleImageUpload({ target: { files: [new File([r.blob], r.nama || 'kk.jpg', { type: r.tipe || 'image/jpeg' })], value: '' } } as any);
      }
    });
    return () => { batal = true; };
  }, []);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchData = () => { setStatsKey((k) => k + 1); muatUlang(); };

  const unduhSemua = async () => {
    setMengunduh(true);
    await unduhWarga(q);
    setMengunduh(false);
  };

  // Fungsi Simulasi AI Scanner
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Tampilkan preview
    const reader = new FileReader();
    reader.onload = (e) => setImagePreview(e.target?.result as string);
    reader.readAsDataURL(file);

    // Mulai animasi scanner
    setIsScanning(true);
    setScanResult(null);

    // Kirim ke Backend (Simulasi)
    const data = new FormData();
    const scanId = buatIdScan();
    void simpanScan('kk', scanId, file);
    data.append('image', file);
    data.append('scan_id', scanId);

    try {
      const res = await postTunggu('/ocr/scan', data, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setScanResult(res.data.data);
      void simpanHasil(scanId, res.data.data);
      const sisa = res.data.quota?.remaining;
      toast.success('Foto KK berhasil dibaca. Periksa hasilnya lalu lanjutkan.' + (sisa != null ? ` Sisa scan bulan ini: ${sisa}.` : ''));
    } catch (error: any) {
      if (error.response) void hapusScan(scanId);
      const st = error.response?.status;
      toast.error(
        st === 401 ? "Sesi login habis. Silakan keluar lalu login lagi."
        : st === 403 ? error.response?.data?.message || "Paket Anda belum mendukung Scan KK."
        : st === 413 ? "Foto terlalu besar. Perkecil ukurannya."
        : st === 429 ? "Terlalu banyak permintaan. Coba lagi beberapa menit lagi."
        : error.response?.data?.message || "Gagal memproses gambar. Coba foto yang lebih jelas dan tegak."
      );
      setImagePreview(null);
    } finally {
      setIsScanning(false);
    }
  };

  // Hasil scan dibuka di form supaya pengurus memeriksa dan melengkapi sebelum disimpan.
  const openScanForm = () => {
    if (!scanResult) return;
    void hapusScanJenis('kk');
    setDraft(scanResult);
    setShowScanModal(false);
    setImagePreview(null);
    setScanResult(null);
    setEditId(null);
    setShowModal(true);
  };

  return (
    <div className="space-y-6 pb-10 animate-in fade-in duration-500">
      
      {/* Header Halaman */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-white flex items-center">
            Data Keluarga <ShieldCheck className="ml-2 text-teal-500" size={20}/>
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">Kelola data Kepala Keluarga dan anggota keluarga Anda.</p>
        </div>
        <div className="flex gap-2">
          <ImporWarga onSelesai={fetchData} />
          <button 
            onClick={() => setShowScanModal(true)}
            className="flex items-center space-x-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 px-4 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-all font-medium text-sm shadow-sm"
          >
            <ScanLine size={18} className="text-teal-600" />
            <span>Scan KK</span>
          </button>
          <button 
            onClick={() => { setEditId(null); setDraft(null); setShowModal(true); }}
            className="flex items-center space-x-2 bg-teal-700 dark:bg-teal-600 text-white px-4 py-2 rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 transition-all shadow-sm font-medium text-sm"
          >
            <Plus size={18} />
            <span>Tambah Manual</span>
          </button>
        </div>
      </div>

      <WargaStats refreshKey={statsKey} />

      {/* Tabel Card */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-800 dark:text-white">Daftar Keluarga</h2>
            <p className="text-xs text-slate-500">{q ? `${meta?.total ?? 0} keluarga cocok dengan "${q}"` : `${meta?.total ?? 0} keluarga terdaftar`}</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative flex-1 lg:w-80">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={cari}
                onChange={(e) => setCari(e.target.value)}
                aria-label="Cari nama, NIK, atau nomor KK"
                placeholder="Cari nama, NIK, atau nomor KK"
                className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-9 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              {cari && (
                <button type="button" aria-label="Hapus pencarian" onClick={() => setCari('')} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600">
                  <X size={14} />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={unduhSemua}
              disabled={mengunduh || !meta?.total}
              title={q ? 'Unduh hasil pencarian (Excel)' : 'Unduh semua data warga (Excel)'}
              className="flex shrink-0 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Download size={16} className="text-teal-600" />
              <span className="hidden sm:inline">{mengunduh ? 'Menyiapkan...' : 'Excel'}</span>
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                <th className="w-14 px-5 py-3 text-center font-semibold">No</th>
                <th className="px-4 py-3 font-semibold">Kepala Keluarga</th>
                <th className="px-4 py-3 font-semibold">Nomor KK</th>
                <th className="px-4 py-3 font-semibold">Alamat</th>
                <th className="px-4 py-3 font-semibold">Anggota</th>
                <th className="px-5 py-3 text-right font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {households.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-sm text-slate-400">
                    {q ? <Search size={36} className="mx-auto mb-3 text-slate-300 dark:text-slate-600" /> : <UserPlus size={36} className="mx-auto mb-3 text-slate-300 dark:text-slate-600" />}
                    {muat ? 'Memuat data...' : q ? 'Tidak ada nama, NIK, atau nomor KK yang cocok.' : 'Belum ada data KK. Silakan tambah data baru.'}
                  </td>
                </tr>
              ) : (
                households.map((h, i) => {
                  const cocok = anggotaCocok(h, q);
                  return (
                    <tr key={h.id} className="align-middle transition-colors hover:bg-teal-50/40 dark:hover:bg-slate-800/50">
                      <td className="px-5 py-3.5 text-center text-sm tabular-nums text-slate-400">{(meta?.from ?? 1) + i}</td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-100 text-sm font-bold text-teal-800 dark:bg-teal-900/50 dark:text-teal-300">
                            {String(h.head_name || '?').charAt(0).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-800 dark:text-white">{h.head_name}</p>
                            {(h.rt || h.rw) && <p className="text-xs text-slate-400">RT {h.rt || '-'} / RW {h.rw || '-'}</p>}
                            {cocok.slice(0, 3).map((r) => (
                              <p key={r.id} className="text-xs text-teal-700 dark:text-teal-400">Cocok: {r.name}{r.nik ? ` · ${r.nik}` : ''}</p>
                            ))}
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-sm text-slate-600 dark:text-slate-400">{h.kk_number || '-'}</td>
                      <td className="max-w-xs px-4 py-3.5 text-sm text-slate-600 dark:text-slate-400">
                        {[h.address, h.village && `Kel. ${h.village}`, h.district && `Kec. ${h.district}`, h.city].filter(Boolean).join(', ')}
                      </td>
                      <td className="px-4 py-3.5">
                        {(h.residents_count ?? 0) === 0 ? (
                          <span className="whitespace-nowrap rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-700">Belum ada</span>
                        ) : (
                          <>
                            <span className="whitespace-nowrap rounded-full bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800 dark:bg-teal-900/40 dark:text-teal-300">{h.residents_count} orang</span>
                            {h.away_count > 0 && <p className="mt-1.5 text-xs text-indigo-600">{h.away_count} di luar daerah</p>}
                            {h.gone_count > 0 && <p className="mt-1 text-xs text-slate-500">{h.gone_count} pindah/meninggal</p>}
                          </>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex justify-end gap-1.5">
                          <button type="button" title="Lihat detail" aria-label={`Lihat detail ${h.head_name}`} onClick={() => { setEditId(h.id); setShowModal(true); }} className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:border-teal-600 hover:text-teal-700 dark:border-slate-700 dark:text-slate-400">
                            <Eye size={16} />
                          </button>
                          <button type="button" title="Unduh Excel keluarga ini" aria-label={`Unduh data ${h.head_name}`} onClick={() => unduhKK(h.id)} className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:border-teal-600 hover:text-teal-700 dark:border-slate-700 dark:text-slate-400">
                            <Download size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="px-5 pb-4"><Pagination meta={meta} onChange={setPage} /></div>
      </div>

      {/* MODAL SCANNER AI */}
      {showScanModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden animate-in zoom-in-95 duration-200 border border-slate-200 dark:border-slate-800">
            <div className="flex justify-between items-center p-5 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold text-slate-800 dark:text-white flex items-center">
                  <ScanLine className="mr-2 text-teal-500" /> AI Document Scanner
                </h3>
                <p className="text-slate-500 text-sm mt-1">Unggah foto KK, AI akan mengisi form otomatis.</p>
              </div>
              <button onClick={() => { void hapusScanJenis('kk'); setShowScanModal(false); setImagePreview(null); setScanResult(null); }} className="text-slate-400 hover:text-red-500 bg-slate-100 dark:bg-slate-800 p-2 rounded-lg transition-colors">
                <X size={20} />
              </button>
            </div>

            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
              
              {/* Area Upload & Preview */}
              <div>
                <div 
                  className="border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl h-64 flex flex-col items-center justify-center relative overflow-hidden bg-slate-50 dark:bg-slate-800/50 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  onClick={() => fileInputRef.current?.click()}
                >
                  {imagePreview ? (
                    <>
                      <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                      {isScanning && <div className="scanner-line"></div>}
                    </>
                  ) : (
                    <>
                      <div className="w-12 h-12 bg-teal-100 dark:bg-teal-900/50 text-teal-600 dark:text-teal-400 rounded-full flex items-center justify-center mb-3">
                        <UploadCloud size={24} />
                      </div>
                      <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">Klik untuk upload foto</p>
                      <p className="text-xs text-slate-500 mt-1">JPG, PNG (Maks 5MB)</p>
                    </>
                  )}
                  <input 
                    type="file" 
                    accept="image/*" 
                    className="hidden" 
                    ref={fileInputRef}
                    onChange={handleImageUpload}
                  />
                </div>
                {isScanning && <p className="text-center text-sm font-bold text-teal-600 animate-pulse mt-3">AI sedang membaca dokumen...</p>}
              </div>

              {/* Area Hasil Scan */}
              <div className="flex flex-col h-full">
                <div className="flex-1 bg-slate-50 dark:bg-slate-800/50 rounded-xl p-4 border border-slate-200 dark:border-slate-700">
                  <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300 mb-3 uppercase tracking-wide">Hasil Ekstraksi AI</h4>
                  
                  {!scanResult && !isScanning && (
                    <div className="h-full flex flex-col items-center justify-center text-slate-400">
                      <ScanLine size={32} className="mb-2 opacity-50" />
                      <p className="text-sm">Menunggu gambar...</p>
                    </div>
                  )}

                  {scanResult && (
                    <div className="space-y-3 animate-in fade-in slide-in-from-bottom-4">
                      <div>
                        <label className="text-xs text-slate-500">Nomor KK</label>
                        <input type="text" value={scanResult.kk_number} readOnly className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-2 text-sm font-mono text-teal-600 dark:text-teal-400" />
                      </div>
                      <div>
                        <label className="text-xs text-slate-500">Kepala Keluarga</label>
                        <input type="text" value={scanResult.head_name} readOnly className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-2 text-sm font-semibold text-slate-800 dark:text-white" />
                      </div>
                      <div>
                        <label className="text-xs text-slate-500">Alamat</label>
                        <input type="text" value={scanResult.address} readOnly className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-2 text-sm text-slate-800 dark:text-white" />
                      </div>
                      <div className="bg-teal-50 dark:bg-teal-900/20 p-2 rounded-lg flex items-center text-xs text-teal-700 dark:text-teal-400 mt-2">
                        <CheckCircle2 size={14} className="mr-2"/> Terdeteksi {scanResult.members.length} anggota keluarga.
                      </div>
                    </div>
                  )}
                </div>

                {/* Tombol Simpan */}
                <button 
                  onClick={openScanForm}
                  disabled={!scanResult}
                  className="w-full mt-4 bg-teal-700 dark:bg-teal-600 text-white font-bold py-2.5 rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 transition-all shadow-sm disabled:opacity-50"
                >
                  Lanjut: periksa & lengkapi data
                </button>
              </div>

            </div>
          </div>
        </div>
      )}

      {showModal && (
        <KkForm key={editId ?? 'baru'} id={editId} initial={editId ? null : draft} onClose={() => { setShowModal(false); setDraft(null); }} onSaved={() => { toast.success(editId ? 'Perubahan data keluarga berhasil disimpan.' : 'Data keluarga baru berhasil disimpan.'); setShowModal(false); fetchData(); }} />
      )}

    </div>
  );
}
