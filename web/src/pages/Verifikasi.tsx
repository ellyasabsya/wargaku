import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { BadgeCheck, ShieldX, Search } from 'lucide-react';

export default function Verifikasi() {
  const { kode } = useParams();
  const navigate = useNavigate();
  const [input, setInput] = useState('');
  const [data, setData] = useState<any>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'ok' | 'invalid' | 'error'>('idle');

  useEffect(() => {
    if (!kode) { setState('idle'); setData(null); return; }
    setState('loading');
    api
      .get(`/public/verifikasi/${encodeURIComponent(kode)}`)
      .then((res) => { setData(res.data); setState('ok'); })
      .catch((e) => setState(e.response?.status === 404 ? 'invalid' : 'error'));
  }, [kode]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const c = input.trim();
    if (c) navigate(`/verifikasi/${encodeURIComponent(c)}`);
  };

  const row = (label: string, value: any) => (
    <div className="flex justify-between gap-4 py-2 border-b border-slate-100 dark:border-slate-800 text-sm">
      <span className="text-slate-500">{label}</span>
      <span className="font-semibold text-slate-800 dark:text-white text-right">{value || '-'}</span>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-start justify-center p-4 pt-12">
      <div className="w-full max-w-md space-y-4">
        <h1 className="text-2xl font-bold text-slate-800 dark:text-white text-center">Verifikasi Surat</h1>

        <form onSubmit={submit} className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Kode verifikasi"
            className="flex-1 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono uppercase outline-none focus:ring-2 focus:ring-teal-500"
          />
          <button className="px-4 rounded-lg bg-teal-700 text-white hover:bg-teal-800"><Search size={18} /></button>
        </form>

        {state === 'idle' && <p className="text-sm text-slate-500 text-center">Scan QR di surat, atau ketik kode yang tercetak di kaki surat.</p>}
        {state === 'loading' && <p className="text-sm text-slate-500 text-center">Memeriksa...</p>}
        {state === 'error' && <p className="text-sm text-red-600 text-center">Gagal memeriksa. Coba lagi nanti.</p>}

        {state === 'invalid' && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-center text-red-700">
            <ShieldX className="mx-auto mb-2" size={32} />
            <p className="font-semibold">Kode tidak ditemukan</p>
            <p className="text-sm">Surat ini tidak terdaftar di sistem. Periksa kembali kodenya.</p>
          </div>
        )}

        {state === 'ok' && data && (
          <div className="rounded-xl border border-teal-200 bg-white dark:bg-slate-900 p-5">
            <div className="text-center text-teal-700 mb-3">
              <BadgeCheck className="mx-auto mb-1" size={36} />
              <p className="font-bold">Surat asli dan terdaftar</p>
            </div>
            {row('Nomor surat', data.letter_number)}
            {row('Jenis surat', data.letter_name)}
            {row('Diterbitkan oleh', data.tenant_name)}
            {row('RT / RW', `${data.rt_number || '-'} / ${data.rw_number || '-'}`)}
            {row('Pemohon', data.applicant_name)}
            {row('Tanggal terbit', data.approved_at ? new Date(data.approved_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '-')}
          </div>
        )}
      </div>
    </div>
  );
}
