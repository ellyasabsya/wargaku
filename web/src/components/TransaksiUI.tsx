import { useState } from 'react';
import { STATUS, rupiah, type FormTarikData } from '../lib/transaksi';

const inputClass =
  'w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:ring-2 focus:ring-teal-500 outline-none text-sm text-slate-800 dark:text-white';
const labelClass = 'block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5';

export function StatusPill({ status }: { status: string }) {
  const s = STATUS[status] ?? { label: status, kelas: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' };
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.kelas}`}>{s.label}</span>;
}

export function FormTarik({
  saldo,
  onSubmit,
  onCancel,
}: {
  saldo: number;
  onSubmit: (f: FormTarikData) => Promise<string>;
  onCancel: () => void;
}) {
  const [f, setF] = useState({
    amount: '',
    bank_name: '',
    account_number: '',
    account_holder: '',
    note: '',
    withdrawn_at: new Date().toLocaleDateString('sv-SE'),
  });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    const amount = parseInt(f.amount.replace(/\D/g, ''), 10) || 0;
    if (amount < 1) return setErr('Jumlah penarikan harus diisi.');
    if (amount > saldo) return setErr(`Jumlah melebihi saldo tersedia (${rupiah(saldo)}).`);
    if (!f.bank_name.trim() || !f.account_number.trim() || !f.account_holder.trim()) {
      return setErr('Bank, nomor rekening, dan atas nama wajib diisi.');
    }
    setBusy(true);
    const m = await onSubmit({ ...f, amount });
    setBusy(false);
    if (m) setErr(m);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="rounded-lg bg-teal-50 dark:bg-teal-900/30 px-4 py-3 text-sm text-teal-800 dark:text-teal-300">
        Saldo tersedia: <b>{rupiah(saldo)}</b>
      </div>
      <div>
        <label className={labelClass}>Jumlah (Rp)</label>
        <input
          className={inputClass}
          inputMode="numeric"
          placeholder="0"
          value={f.amount ? Number(f.amount.replace(/\D/g, '')).toLocaleString('id-ID') : ''}
          onChange={(e) => setF({ ...f, amount: e.target.value.replace(/\D/g, '') })}
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={labelClass}>Bank Tujuan</label>
          <input className={inputClass} value={f.bank_name} onChange={(e) => setF({ ...f, bank_name: e.target.value })} placeholder="Contoh: BCA" />
        </div>
        <div>
          <label className={labelClass}>Nomor Rekening</label>
          <input className={inputClass} inputMode="numeric" value={f.account_number} onChange={(e) => setF({ ...f, account_number: e.target.value })} placeholder="1234567890" />
        </div>
      </div>
      <div>
        <label className={labelClass}>Atas Nama</label>
        <input className={inputClass} value={f.account_holder} onChange={(e) => setF({ ...f, account_holder: e.target.value })} />
      </div>
      <div>
        <label className={labelClass}>Tanggal Penarikan</label>
        <input type="date" className={inputClass} value={f.withdrawn_at} onChange={(e) => setF({ ...f, withdrawn_at: e.target.value })} />
      </div>
      <div>
        <label className={labelClass}>Catatan (opsional)</label>
        <textarea className={`${inputClass} h-20 resize-none`} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="Contoh: Penarikan dari dashboard Midtrans" />
      </div>
      {err && <div className="text-sm px-4 py-3 rounded-lg bg-red-50 text-red-600">{err}</div>}
      <div className="flex justify-end gap-3">
        <button type="button" onClick={onCancel} className="px-5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-medium text-sm hover:bg-slate-50 dark:hover:bg-slate-800">
          Batal
        </button>
        <button type="submit" disabled={busy} className="px-5 py-2.5 rounded-lg bg-teal-700 text-white font-medium hover:bg-teal-800 disabled:opacity-70 text-sm">
          {busy ? 'Menyimpan...' : 'Simpan Penarikan'}
        </button>
      </div>
    </form>
  );
}
