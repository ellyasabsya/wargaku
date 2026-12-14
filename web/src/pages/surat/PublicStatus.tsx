import { ProgresPengajuan, SAH_TEXT } from './pengajuanKit';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../../lib/api';
import { STATUS } from './status';

export default function PublicStatus() {
  const { publicToken } = useParams();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [nik, setNik] = useState('');
  const [dlBusy, setDlBusy] = useState(false);
  const [dlError, setDlError] = useState('');

  useEffect(() => {
    api
      .get(`/public/surat-status/${publicToken}`)
      .then((res) => setData(res.data))
      .catch((e) => setError(e.response?.data?.message || 'Pengajuan tidak ditemukan.'));
  }, [publicToken]);

  const download = async (e: React.FormEvent) => {
    e.preventDefault();
    setDlBusy(true);
    setDlError('');
    try {
      const res = await api.post(`/public/surat-status/${publicToken}/download`, { nik }, { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `surat-${data.submission_number}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      let msg = 'Gagal mengunduh surat. Coba lagi.';
      try {
        const body = JSON.parse(await (err.response.data as Blob).text());
        msg = body.errors?.nik?.[0] || body.message || msg;
      } catch { /* pakai pesan bawaan */ }
      setDlError(msg);
    } finally {
      setDlBusy(false);
    }
  };

  const st = data ? STATUS[data.status] || { label: data.status, cls: 'bg-slate-100 text-slate-600' } : null;

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4">
      <div className="mx-auto max-w-xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-800">Status Pengajuan Surat</h1>
        {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {data == null && error === '' && <p className="mt-4 text-sm text-slate-500">Memuat...</p>}
        {data && st && (
          <div className="mt-4 space-y-3 text-sm">
            <div><p className="text-slate-500">Nomor</p><p className="font-mono font-semibold text-slate-800">{data.submission_number}</p></div>
            <div><p className="text-slate-500">Jenis surat</p><p className="font-semibold text-slate-800">{data.letter_name || '-'}</p></div>
            <div><p className="text-slate-500">RT</p><p className="font-semibold text-slate-800">{data.tenant_name || '-'}</p></div>
            <div>
              <p className="text-slate-500">Diajukan</p>
              <p className="text-slate-800">{new Date(data.submitted_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
            </div>
            <div><p className="mb-1 text-slate-500">Status</p><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${st.cls}`}>{st.label}</span></div>
            <ProgresPengajuan status={data.status} />
            {data.note && (
              <div className="rounded-lg bg-amber-50 p-3 text-amber-800">
                <p className="text-xs font-semibold uppercase">Catatan pengurus</p>
                <p className="mt-1">{data.note}</p>
              </div>
            )}
            {data.status !== 'disetujui' && data.status !== 'ditolak' && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">Surat dapat diunduh setelah disetujui pengurus RT. Tombol unduh akan muncul di halaman ini.</div>
            )}
            {data.status === 'disetujui' && (
              <form onSubmit={download} className="rounded-lg border border-teal-200 bg-teal-50 p-3 space-y-2">
                <p className="font-semibold text-teal-800">Surat sudah terbit</p>
                <p className="text-xs text-teal-700">Masukkan NIK pemohon (16 digit) untuk mengunduh PDF.</p>
                <p className="text-xs font-semibold text-amber-800">{SAH_TEXT}</p>
                <input
                  value={nik}
                  onChange={(e) => setNik(e.target.value.replace(/\D/g, '').slice(0, 16))}
                  inputMode="numeric"
                  placeholder="NIK"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-teal-500"
                />
                {dlError && <p className="text-xs text-red-600">{dlError}</p>}
                <button disabled={dlBusy || nik.length !== 16} className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60">
                  {dlBusy ? 'Mengunduh...' : 'Unduh surat (PDF)'}
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
