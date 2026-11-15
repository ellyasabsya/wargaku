import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { CreditCard, Landmark, Zap } from 'lucide-react';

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
  'w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:ring-2 focus:ring-teal-500 outline-none text-sm text-slate-800 dark:text-white';

function Switch({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
        checked ? 'bg-teal-700' : 'bg-slate-300 dark:bg-slate-700'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-0.5'
        }`}
      />
    </button>
  );
}

export default function AdminPaymentSettings() {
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

  const handleSave = async (e: React.FormEvent) => {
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
    return <p className="text-sm text-slate-400">Memuat...</p>;
  }

  return (
    <div className="space-y-6 pb-10">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 dark:text-white flex items-center">
          Pengaturan Pembayaran <CreditCard className="ml-2 text-teal-500" size={20} />
        </h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">
          Atur metode yang bisa dipakai RT saat berlangganan paket.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 p-5 flex items-center justify-between gap-4">
          <div className="flex items-start space-x-3">
            <div className="p-2 rounded-lg bg-teal-50 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300">
              <Zap size={20} />
            </div>
            <div>
              <p className="font-semibold text-slate-800 dark:text-white text-sm">Pembayaran Online</p>
              <p className="text-xs text-slate-500 mt-0.5">RT membayar langsung lewat payment gateway dan langganan aktif otomatis.</p>
            </div>
          </div>
          <Switch checked={form.online_enabled} onChange={(v) => setForm({ ...form, online_enabled: v })} />
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-start space-x-3">
              <div className="p-2 rounded-lg bg-teal-50 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300">
                <Landmark size={20} />
              </div>
              <div>
                <p className="font-semibold text-slate-800 dark:text-white text-sm">Transfer Manual</p>
                <p className="text-xs text-slate-500 mt-0.5">RT transfer ke rekening di bawah, lalu pembayaran dikonfirmasi manual.</p>
              </div>
            </div>
            <Switch checked={form.manual_enabled} onChange={(v) => setForm({ ...form, manual_enabled: v })} />
          </div>

          {form.manual_enabled && (
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Nama Bank</label>
                  <input className={inputClass} value={form.bank_name} onChange={(e) => setForm({ ...form, bank_name: e.target.value })} placeholder="Contoh: BCA" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Nomor Rekening</label>
                  <input className={inputClass} value={form.bank_account_number} onChange={(e) => setForm({ ...form, bank_account_number: e.target.value })} placeholder="1234567890" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Atas Nama</label>
                <input className={inputClass} value={form.bank_account_holder} onChange={(e) => setForm({ ...form, bank_account_holder: e.target.value })} />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Petunjuk tambahan (opsional)</label>
                <textarea className={`${inputClass} h-20 resize-none`} value={form.manual_instructions} onChange={(e) => setForm({ ...form, manual_instructions: e.target.value })} placeholder="Contoh: Cantumkan nama RT pada berita transfer" />
              </div>
            </div>
          )}
        </div>

        {message && (
          <div className={`text-sm px-4 py-3 rounded-lg ${message.type === 'ok' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}`}>
            {message.text}
          </div>
        )}

        <button type="submit" disabled={saving} className="block ml-auto px-5 py-2.5 rounded-lg bg-teal-700 text-white font-medium hover:bg-teal-800 disabled:opacity-70 text-sm">
          {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
        </button>
      </form>
    </div>
  );
}
