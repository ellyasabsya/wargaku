import { useEffect, useState, type FormEvent } from 'react';
import { Landmark, Zap } from 'lucide-react';
import { api } from '../lib/api';

const display = { fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif" };

type Settings = {
  online_enabled: boolean;
  manual_enabled: boolean;
  bank_name: string;
  bank_account_number: string;
  bank_account_holder: string;
  manual_instructions: string;
};

const defaults: Settings = {
  online_enabled: true,
  manual_enabled: false,
  bank_name: '',
  bank_account_number: '',
  bank_account_holder: '',
  manual_instructions: '',
};

const inputClass =
  'w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-800 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500';
const labelClass = 'mb-1.5 block text-sm font-bold text-slate-700';

function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors ${checked ? 'bg-teal-700' : 'bg-slate-300'}`}
    >
      <span className={`inline-block h-6 w-6 transform rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-7' : 'translate-x-1'}`} />
    </button>
  );
}

// Layar Pengaturan Pembayaran untuk HP. Alamat API dan aturan sama dengan versi desktop.
export default function AdminPembayaran() {
  const [form, setForm] = useState<Settings>(defaults);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    api
      .get('/payment-settings')
      .then((res) => {
        const d = res.data;
        setForm({
          online_enabled: !!d.online_enabled,
          manual_enabled: !!d.manual_enabled,
          bank_name: d.bank_name || '',
          bank_account_number: d.bank_account_number || '',
          bank_account_holder: d.bank_account_holder || '',
          manual_instructions: d.manual_instructions || '',
        });
      })
      .catch(() => setMessage({ type: 'err', text: 'Gagal memuat pengaturan pembayaran.' }))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setMessage(null);

    if (!form.online_enabled && !form.manual_enabled) {
      setMessage({ type: 'err', text: 'Minimal satu metode pembayaran harus aktif.' });
      return;
    }

    setSaving(true);
    try {
      await api.put('/payment-settings', form);
      setMessage({ type: 'ok', text: 'Pengaturan pembayaran berhasil disimpan.' });
    } catch (error: any) {
      const errors = error.response?.data?.errors;
      const first = errors ? (Object.values(errors)[0] as string[])[0] : null;
      setMessage({ type: 'err', text: first || error.response?.data?.message || 'Terjadi kesalahan.' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p className="py-10 text-center text-sm text-slate-400">Memuat pengaturan...</p>;
  }

  return (
    <form onSubmit={handleSave} className="space-y-4">
      <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><Zap size={22} /></span>
        <div className="min-w-0 flex-1">
          <p className="font-bold text-slate-900" style={display}>Pembayaran online</p>
          <p className="text-sm text-slate-500">Lewat payment gateway, aktif otomatis.</p>
        </div>
        <Switch label="Pembayaran online" checked={form.online_enabled} onChange={(v) => setForm({ ...form, online_enabled: v })} />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><Landmark size={22} /></span>
          <div className="min-w-0 flex-1">
            <p className="font-bold text-slate-900" style={display}>Transfer manual</p>
            <p className="text-sm text-slate-500">Dikonfirmasi manual oleh admin.</p>
          </div>
          <Switch label="Transfer manual" checked={form.manual_enabled} onChange={(v) => setForm({ ...form, manual_enabled: v })} />
        </div>

        {form.manual_enabled && (
          <div className="mt-4 space-y-4 border-t border-slate-100 pt-4">
            <div>
              <label className={labelClass}>Nama bank</label>
              <input className={inputClass} value={form.bank_name} onChange={(e) => setForm({ ...form, bank_name: e.target.value })} placeholder="Contoh: BCA" />
            </div>
            <div>
              <label className={labelClass}>Nomor rekening</label>
              <input className={inputClass} inputMode="numeric" value={form.bank_account_number} onChange={(e) => setForm({ ...form, bank_account_number: e.target.value })} placeholder="1234567890" />
            </div>
            <div>
              <label className={labelClass}>Atas nama</label>
              <input className={inputClass} value={form.bank_account_holder} onChange={(e) => setForm({ ...form, bank_account_holder: e.target.value })} />
            </div>
            <div>
              <label className={labelClass}>Petunjuk tambahan (opsional)</label>
              <textarea rows={3} className={`${inputClass} resize-none`} value={form.manual_instructions} onChange={(e) => setForm({ ...form, manual_instructions: e.target.value })} placeholder="Contoh: Cantumkan nama RT pada berita transfer" />
            </div>
          </div>
        )}
      </div>

      {message && (
        <p role="status" className={`rounded-2xl px-4 py-3 text-sm font-semibold ${message.type === 'ok' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}`}>
          {message.text}
        </p>
      )}

      <div className="sticky bottom-0 -mx-4 -mb-4 bg-gradient-to-t from-slate-50 via-slate-50 to-transparent px-4 pb-4 pt-3">
        <button type="submit" disabled={saving} className="flex min-h-14 w-full items-center justify-center rounded-2xl bg-teal-700 text-base font-bold text-white shadow-lg active:bg-teal-800 disabled:opacity-70">
          {saving ? 'Menyimpan...' : 'Simpan pengaturan'}
        </button>
      </div>
    </form>
  );
}
