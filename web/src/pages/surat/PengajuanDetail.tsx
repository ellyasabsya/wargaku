import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../lib/api';
import { toast } from '../../lib/toast';
import { STATUS } from './status';
import { ArrowLeft, Download, CheckCircle2, AlertTriangle, UserPlus } from 'lucide-react';

const card = 'bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 p-6';
const btn = 'px-4 py-2 rounded-lg text-sm font-semibold disabled:opacity-60';

const show = (v: any) => {
  if (Array.isArray(v)) return v.join(', ');
  if (typeof v === 'boolean') return v ? 'Ya' : 'Tidak';
  return v === undefined || v === null || v === '' ? '-' : String(v);
};

export default function PengajuanDetail() {
  const { id } = useParams();
  const [d, setD] = useState<any>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<'perbaikan' | 'tolak' | null>(null);
  const [note, setNote] = useState('');
  const [households, setHouseholds] = useState<any[] | null>(null);
  const [householdId, setHouseholdId] = useState('');
  const [info, setInfo] = useState('');
  const [view, setView] = useState<'surat' | 'isian'>('surat');
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewErr, setPreviewErr] = useState('');

  const load = useCallback(() => {
    api
      .get(`/letter-submissions/${id}`)
      .then((res) => setD(res.data))
      .catch((e) => setError(e.response?.data?.message || 'Pengajuan tidak ditemukan.'));
  }, [id]);

  useEffect(() => { load(); }, [load]);

  // Pengajuan berstatus diproses langsung ditampilkan sebagai surat (dirender server, sama dengan PDF akhir).
  const subStatus = d?.submission?.status;
  useEffect(() => {
    if (subStatus !== 'diproses') {
      setPreviewUrl('');
      return;
    }
    let url = '';
    let dead = false;
    setPreviewErr('');
    api
      .get(`/letter-submissions/${id}/preview`, { responseType: 'blob' })
      .then((res) => {
        if (dead) return;
        url = URL.createObjectURL(res.data);
        setPreviewUrl(url);
      })
      .catch(async (e) => {
        let msg = 'Pratinjau surat gagal dimuat.';
        try {
          const data = e.response?.data;
          if (data instanceof Blob) msg = JSON.parse(await data.text()).message || msg;
        } catch { /* pakai pesan umum */ }
        if (!dead) setPreviewErr(msg);
      });
    return () => {
      dead = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, subStatus]);

  const fail = (e: any) => {
    const errs = e.response?.data?.errors;
    const msg = errs ? (Object.values(errs).flat() as string[]).join(' ') : e.response?.data?.message || 'Terjadi kesalahan.';
    setError(msg);
    toast.error(msg);
  };

  const run = async (fn: () => Promise<any>, okMsg = '') => {
    setBusy(true);
    setError('');
    setInfo('');
    try {
      await fn();
      if (okMsg) setInfo(okMsg);
      toast.success(okMsg || 'Berhasil disimpan.');
      setMode(null);
      setNote('');
      load();
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const review = (action: string) =>
    run(
      () => api.post(`/letter-submissions/${id}/review`, { action, note: note.trim() || undefined }),
      action === 'proses' ? 'Pengajuan ditandai diproses.' : action === 'perbaikan' ? 'Permintaan perbaikan dikirim ke warga.' : 'Pengajuan ditolak.'
    );

  const download = async (url: string, name: string) => {
    setError('');
    try {
      const res = await api.get(url, { responseType: 'blob' });
      const href = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = href;
      a.download = name;
      a.click();
      URL.revokeObjectURL(href);
    } catch {
      setError('Gagal mengunduh berkas.');
      toast.error('Gagal mengunduh berkas.');
    }
  };

  const openSave = async () => {
    if (households) return;
    try {
      const res = await api.get('/households');
      setHouseholds(Array.isArray(res.data) ? res.data : res.data.data || []);
    } catch {
      setError('Gagal memuat daftar KK.');
    }
  };

  if (!d) return <p className="text-slate-500">{error || 'Memuat...'}</p>;

  const s = d.submission;
  const st = STATUS[s.status] || { label: s.status, cls: 'bg-slate-100 text-slate-600' };
  const finished = s.status === 'disetujui' || s.status === 'ditolak';
  const fields = (d.fields || []).filter((f: any) => f.type !== 'file');
  const nik = d.nik_match;

  return (
    <div className="space-y-6 pb-10 w-full">
      <Link to="/surat-online/pengajuan" className="inline-flex items-center text-sm text-slate-500 hover:text-teal-700">
        <ArrowLeft size={16} className="mr-1" /> Kembali ke daftar
      </Link>

      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold text-slate-800 dark:text-white">{d.template?.name || 'Pengajuan'}</h1>
        <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${st.cls}`}>{st.label}</span>
      </div>
      <p className="font-mono text-sm text-slate-500">{s.submission_number}</p>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {info && <p className="text-sm text-teal-600">{info}</p>}

      {s.review_note && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-900/20 dark:text-amber-300">
          <p className="font-semibold">Catatan peninjauan</p>
          <p>{s.review_note}</p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className={`${card} lg:col-span-2`}>
          {s.status === 'diproses' && (
            <div className="flex gap-2 mb-4">
              {(['surat', 'isian'] as const).map((v) => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  className={`px-3 py-1.5 rounded-lg text-sm font-semibold ${view === v ? 'bg-teal-700 text-white' : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'}`}
                >
                  {v === 'surat' ? 'Surat' : 'Isian pemohon'}
                </button>
              ))}
            </div>
          )}
          {s.status === 'diproses' && view === 'surat' ? (
            <div>
              {previewUrl ? (
                <iframe src={previewUrl} title="Pratinjau surat" className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white" style={{ height: 1100 }} />
              ) : (
                <p className="text-sm text-slate-500">{previewErr || 'Memuat pratinjau surat...'}</p>
              )}
              <p className="text-xs text-slate-500 mt-2">Nomor surat dan kode verifikasi final dibuat saat surat disetujui.</p>
            </div>
          ) : (
            <>
              <h2 className="text-base font-bold text-slate-600 dark:text-slate-300 mb-4">Isian pemohon</h2>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
            {fields.map((f: any) => (
              <div key={f.key}>
                <dt className="text-xs text-slate-500">{f.label}</dt>
                <dd className="text-sm font-medium text-slate-800 dark:text-white whitespace-pre-line">{show(s.data?.[f.key])}</dd>
              </div>
            ))}
          </dl>
            </>
          )}

          {s.files?.length > 0 && (
            <>
              <h2 className="text-base font-bold text-slate-600 dark:text-slate-300 mt-6 mb-3">Berkas</h2>
              <ul className="space-y-2">
                {s.files.map((f: any) => (
                  <li key={f.id} className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm">
                    <span className="text-slate-700 dark:text-slate-200">{f.original_name}</span>
                    <button
                      onClick={() => download(`/letter-submissions/${s.id}/files/${f.id}`, f.original_name)}
                      className="inline-flex items-center text-teal-600 hover:text-teal-800 font-medium"
                    >
                      <Download size={15} className="mr-1" /> Unduh
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        <div className="space-y-6">
          <div className={card}>
            <h2 className="text-base font-bold text-slate-600 dark:text-slate-300 mb-3">Cek Data Warga</h2>
            {nik.status === 'cocok' ? (
              <div className="text-sm space-y-1">
                <p className="flex items-center text-teal-700 dark:text-teal-400 font-semibold">
                  <CheckCircle2 size={16} className="mr-1.5" /> NIK terdaftar
                </p>
                <p className="text-slate-600 dark:text-slate-300">Nama di Data Warga: {nik.name}</p>
                {s.resident_id && <p className="text-teal-700 dark:text-teal-400">Terverifikasi lewat pengisian otomatis (NIK + tanggal lahir).</p>}
                {nik.warning ? (
                  <div className="mt-2 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-800 dark:border-amber-900/50 dark:bg-amber-900/20 dark:text-amber-300">
                    <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                    <p className="font-semibold">{nik.warning} Periksa dulu sebelum menyetujui.</p>
                  </div>
                ) : (
                  nik.resident_status && nik.resident_status !== 'Aktif' && (
                    <p className="text-indigo-700 dark:text-indigo-400">Status di Data Warga: {nik.resident_status}</p>
                  )
                )}
                <p className={nik.name_matches ? 'text-teal-700 dark:text-teal-400' : 'text-amber-700 dark:text-amber-400'}>
                  {nik.name_matches ? 'Nama sama dengan isian.' : 'Nama berbeda dengan isian, periksa dulu.'}
                </p>
              </div>
            ) : (
              <div className="text-sm space-y-3">
                <p className="flex items-center text-amber-700 dark:text-amber-400 font-semibold">
                  <AlertTriangle size={16} className="mr-1.5" /> NIK belum ada di Data Warga
                </p>
                {s.nik && !s.resident_id && (
                  <>
                    {!households ? (
                      <button onClick={openSave} className={`${btn} border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center`}>
                        <UserPlus size={15} className="mr-1.5" /> Simpan ke Data Warga
                      </button>
                    ) : (
                      <div className="space-y-2">
                        <select
                          value={householdId}
                          onChange={(e) => setHouseholdId(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                        >
                          <option value="">Pilih KK</option>
                          {households.map((h) => (
                            <option key={h.id} value={h.id}>{h.head_name} {h.kk_number ? `(${h.kk_number})` : ''}</option>
                          ))}
                        </select>
                        <button
                          disabled={!householdId || busy}
                          onClick={() => run(() => api.post(`/letter-submissions/${id}/save-resident`, { household_id: Number(householdId) }), 'Pemohon tersimpan di Data Warga.')}
                          className={`${btn} bg-teal-700 text-white hover:bg-teal-800`}
                        >
                          Simpan
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          <div className={card}>
            <h2 className="text-base font-bold text-slate-600 dark:text-slate-300 mb-3">Tindakan</h2>

            {s.status === 'disetujui' && (
              <div className="space-y-3 text-sm">
                <p className="text-slate-600 dark:text-slate-300">Nomor surat: <span className="font-mono font-semibold">{s.letter_number}</span></p>
                <p className="text-slate-600 dark:text-slate-300">Kode verifikasi: <span className="font-mono font-semibold">{s.verification_code}</span></p>
                <button
                  onClick={() => download(`/letter-submissions/${s.id}/pdf`, `surat-${s.submission_number}.pdf`)}
                  className={`${btn} bg-teal-700 text-white hover:bg-teal-800 inline-flex items-center`}
                >
                  <Download size={15} className="mr-1.5" /> Unduh PDF
                </button>
              </div>
            )}

            {s.status === 'ditolak' && <p className="text-sm text-slate-500">Pengajuan ini sudah ditolak dan tidak bisa diubah.</p>}

            {!finished && (
              <div className="space-y-3">
                {mode ? (
                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                      Alasan {mode === 'tolak' ? 'penolakan' : 'perbaikan'}
                    </label>
                    <textarea
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      maxLength={1000}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm h-24 resize-none outline-none focus:ring-2 focus:ring-teal-500"
                    />
                    <p className="text-xs text-slate-500">Alasan ini tampil di halaman status warga.</p>
                    <div className="flex gap-2">
                      <button onClick={() => { setMode(null); setNote(''); }} className={`${btn} border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300`}>Batal</button>
                      <button
                        disabled={busy || !note.trim()}
                        onClick={() => review(mode)}
                        className={`${btn} ${mode === 'tolak' ? 'bg-red-600 hover:bg-red-700' : 'bg-amber-600 hover:bg-amber-700'} text-white`}
                      >
                        Kirim
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    {s.status !== 'diproses' && (
                      <button disabled={busy} onClick={() => review('proses')} className={`${btn} bg-sky-600 text-white hover:bg-sky-700`}>Tandai diproses</button>
                    )}
                    {s.status === 'diproses' && (
                      <button
                        disabled={busy}
                        onClick={() => run(() => api.post(`/letter-submissions/${id}/approve`), 'Surat disetujui dan PDF dibuat.')}
                        className={`${btn} bg-teal-700 text-white hover:bg-teal-800`}
                      >
                        Setujui & terbitkan
                      </button>
                    )}
                    <button disabled={busy} onClick={() => setMode('perbaikan')} className={`${btn} border border-amber-300 text-amber-700 hover:bg-amber-50`}>Minta perbaikan</button>
                    <button disabled={busy} onClick={() => setMode('tolak')} className={`${btn} border border-red-300 text-red-600 hover:bg-red-50`}>Tolak</button>
                    {s.status !== 'diproses' && <p className="text-xs text-slate-500">Surat hanya bisa disetujui setelah berstatus diproses.</p>}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
