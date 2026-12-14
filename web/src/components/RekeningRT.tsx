import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { toast } from '../lib/toast';

export default function RekeningRT({ bare = false }: { bare?: boolean }) {
  const [f, setF] = useState<any>({ bank_name: '', account_no: '', holder: '' });
  useEffect(() => { api.get('/cash/setup').then((r) => r.data.bank && setF(r.data.bank)).catch(() => {}); }, []);
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    api.put('/cash/bank', f).then(() => toast.success('Rekening tersimpan.')).catch(() => toast.error('Gagal menyimpan.'));
  };
  return (
    <form onSubmit={save} className={bare ? 'space-y-3' : 'space-y-3 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'}>
      {!bare && <h2 className="font-bold text-base">Rekening RT untuk transfer</h2>}
      <div className="grid gap-2 sm:grid-cols-3">
        {[['bank_name', 'Nama bank'], ['account_no', 'Nomor rekening'], ['holder', 'Atas nama']].map(([k, t]) => (
          <input key={k} required placeholder={t} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} className="rounded-lg border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700" />
        ))}
      </div>
      <div className="flex justify-end"><button className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white">Simpan rekening</button></div>
    </form>
  );
}
