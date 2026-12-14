import { useEffect, useState } from 'react';
import { api } from '../lib/api';

export default function KontakAdmin() {
  const [no, setNo] = useState('');
  const [siap, setSiap] = useState(false);
  const [pesan, setPesan] = useState('');

  useEffect(() => {
    api.get('/support-contact').then((r) => { setNo(r.data?.whatsapp || ''); setSiap(true); })
      .catch(() => setPesan('Gagal memuat nomor. Muat ulang halaman.'));
  }, []);

  const simpan = async () => {
    setPesan('Menyimpan...');
    try {
      const r = await api.put('/support-contact', { whatsapp: no });
      setNo(r.data?.whatsapp || '');
      window.dispatchEvent(new Event('wa-admin'));
      setPesan('Nomor tersimpan.');
    } catch (e: any) {
      setPesan(e?.response?.data?.message || 'Gagal menyimpan nomor.');
    }
  };

  return (
    <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <h2 className="text-base font-bold text-slate-800 dark:text-white">WhatsApp Admin</h2>
      <p className="mt-1 text-sm text-slate-500">Nomor tujuan tombol bantuan. Kosongkan untuk menyembunyikan tombol.</p>
      <input inputMode="tel" value={no} onChange={(e) => setNo(e.target.value)} placeholder="08xxxxxxxxxx"
        className="mt-3 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-base text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
      <button type="button" onClick={simpan} disabled={!siap}
        className="mt-3 min-h-11 w-full rounded-xl bg-teal-700 px-5 text-sm font-bold text-white disabled:opacity-40 lg:w-auto">Simpan nomor</button>
      {pesan && <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{pesan}</p>}
    </div>
  );
}
