import { useEffect, useState, type FormEvent } from 'react';
import { ChevronRight, Plus, Star, X } from 'lucide-react';
import { api } from '../lib/api';

const display = { fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif" };

type Feature = {
  id: number;
  key: string;
  label: string;
  limit_unit: string | null;
  limit_label: string | null;
};

type PlanForm = {
  id?: number;
  name: string;
  description: string;
  price: string;
  billing_period: string;
  highlightsText: string;
  selected: Record<number, string>;
  is_active: boolean;
  is_featured: boolean;
  sort_order: number;
  activeCount: number;
};

const emptyForm: PlanForm = {
  name: '',
  description: '',
  price: '',
  billing_period: 'monthly',
  highlightsText: '',
  selected: {},
  is_active: true,
  is_featured: false,
  sort_order: 0,
  activeCount: 0,
};

const periodShort: Record<string, string> = {
  monthly: '/ bulan',
  yearly: '/ tahun',
  one_time: 'sekali bayar',
};

const inputClass =
  'w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-800 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500';
const labelClass = 'mb-1.5 block text-sm font-bold text-slate-700';

// Layar Kelola Paket untuk HP. Alamat API dan aturan sama dengan versi desktop.
export default function AdminPaket() {
  const [plans, setPlans] = useState<any[]>([]);
  const [catalog, setCatalog] = useState<Feature[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState<PlanForm>(emptyForm);
  const [loading, setLoading] = useState(false);
  const [muat, setMuat] = useState(true);

  const fetchPlans = async () => {
    try {
      const res = await api.get('/admin/plans');
      setPlans(res.data);
    } catch (error) {
      console.error('Gagal mengambil paket', error);
    }
  };

  useEffect(() => {
    fetchPlans().finally(() => setMuat(false));
    api.get('/admin/features').then((res) => setCatalog(res.data)).catch(() => setCatalog([]));
  }, []);

  const openCreate = () => {
    setForm({ ...emptyForm, sort_order: plans.length + 1 });
    setShowModal(true);
  };

  const openEdit = (p: any) => {
    const selected: Record<number, string> = {};
    (p.features || []).forEach((f: any) => {
      selected[f.id] = f.pivot?.quota ? String(f.pivot.quota) : '';
    });
    setForm({
      id: p.id,
      name: p.name,
      description: p.description || '',
      price: p.price ? String(Number(p.price)) : '',
      billing_period: p.billing_period,
      highlightsText: (p.highlights || []).join('\n'),
      selected,
      is_active: p.is_active,
      is_featured: p.is_featured,
      sort_order: p.sort_order,
      activeCount: p.active_subscriptions_count || 0,
    });
    setShowModal(true);
  };

  const toggleFeature = (id: number) => {
    const next = { ...form.selected };
    if (id in next) delete next[id];
    else next[id] = '';
    setForm({ ...form, selected: next });
  };

  const setQuota = (id: number, value: string) => {
    setForm({ ...form, selected: { ...form.selected, [id]: value } });
  };

  const buildPayload = (f: PlanForm) => ({
    name: f.name,
    description: f.description || null,
    price: f.price === '' ? null : Number(f.price),
    billing_period: f.billing_period,
    highlights: f.highlightsText.split('\n').map((s) => s.trim()).filter(Boolean),
    features: Object.entries(f.selected).map(([id, quota]) => ({
      feature_id: Number(id),
      quota: quota === '' ? null : Number(quota),
    })),
    is_active: f.is_active,
    is_featured: f.is_featured,
    sort_order: f.sort_order,
  });

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (form.id && form.activeCount > 0) {
      const ok = confirm(`${form.activeCount} RT sedang memakai paket ini. Perubahan fitur dan kuota langsung berlaku untuk mereka. Lanjutkan?`);
      if (!ok) return;
    }
    const kosong = catalog.filter((f) => f.limit_unit && f.id in form.selected && !(Number(form.selected[f.id]) >= 1));
    if (kosong.length) {
      alert('Isi batas bulanan untuk: ' + kosong.map((f) => f.label).join(', ') + '.');
      return;
    }
    setLoading(true);
    try {
      if (form.id) {
        await api.put(`/admin/plans/${form.id}`, buildPayload(form));
      } else {
        await api.post('/admin/plans', buildPayload(form));
      }
      setShowModal(false);
      fetchPlans();
    } catch (error: any) {
      alert('Gagal: ' + (error.response?.data?.message || 'Terjadi kesalahan'));
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!form.id) return;
    if (!confirm(`Hapus paket "${form.name}"?`)) return;
    try {
      await api.delete(`/admin/plans/${form.id}`);
      setShowModal(false);
      fetchPlans();
    } catch (error: any) {
      alert(error.response?.data?.message || 'Gagal menghapus paket');
    }
  };

  return (
    <div className="space-y-4">
      {muat ? (
        <p className="py-10 text-center text-sm text-slate-400">Memuat paket...</p>
      ) : plans.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 py-12 text-center text-sm text-slate-400">Belum ada paket.</p>
      ) : (
        <ul className="space-y-3">
          {plans.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => openEdit(p)}
                className="flex w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left active:bg-slate-50">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 truncate font-bold text-slate-900">
                    <span className="truncate">{p.name}</span>
                    {p.is_featured && <Star size={14} className="shrink-0 fill-amber-400 text-amber-500" />}
                  </p>
                  <p className="text-sm text-slate-600">
                    {p.price ? `Rp ${Number(p.price).toLocaleString('id-ID')} ${periodShort[p.billing_period] || ''}` : <span className="text-slate-400">Harga belum ditetapkan</span>}
                  </p>
                  <p className="truncate text-xs text-slate-400">{(p.features || []).length} fitur · {p.active_subscriptions_count || 0} RT aktif</p>
                  <span className={`mt-2 inline-block rounded-full px-2.5 py-1 text-xs font-bold ${p.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>
                    {p.is_active ? 'Dijual' : 'Disembunyikan'}
                  </span>
                </div>
                <ChevronRight size={20} className="shrink-0 text-slate-300" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="sticky bottom-3 z-10">
        <button type="button" onClick={openCreate}
          className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-teal-700 text-base font-bold text-white shadow-lg active:bg-teal-800">
          <Plus size={20} /> Tambah paket
        </button>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/50" onClick={(e) => { if (e.target === e.currentTarget) setShowModal(false); }}>
          <div role="dialog" aria-modal="true" aria-label={form.id ? 'Ubah paket' : 'Tambah paket'} className="flex max-h-[94%] w-full flex-col rounded-t-3xl bg-white text-slate-800">
            <div className="shrink-0 px-5 pt-3">
              <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200" />
              <div className="flex items-center justify-between gap-3 pb-3">
                <h2 className="truncate text-lg font-extrabold" style={display}>{form.id ? `Ubah ${form.name || 'paket'}` : 'Paket baru'}</h2>
                <button type="button" aria-label="Tutup" onClick={() => setShowModal(false)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 active:bg-slate-200"><X size={20} /></button>
              </div>
            </div>

            <form id="form-paket" onSubmit={handleSubmit} className="flex-1 space-y-5 overflow-y-auto overscroll-contain border-t border-slate-100 px-5 py-5">
              <div>
                <label className={labelClass}>Nama paket</label>
                <input required className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div>
                <label className={labelClass}>Deskripsi</label>
                <textarea rows={3} className={`${inputClass} resize-none`} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
              <div>
                <label className={labelClass}>Harga (Rp)</label>
                <input type="number" inputMode="numeric" min="0" className={inputClass} value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="Kosong = belum ditetapkan" />
              </div>
              <div>
                <label className={labelClass}>Periode</label>
                <select className={inputClass} value={form.billing_period} onChange={(e) => setForm({ ...form, billing_period: e.target.value })}>
                  <option value="monthly">Per bulan</option>
                  <option value="yearly">Per tahun</option>
                  <option value="one_time">Sekali bayar</option>
                </select>
              </div>

              <div>
                <label className={labelClass}>Fitur dalam paket</label>
                <p className="mb-2 text-xs text-slate-400">Fitur yang dicentang menentukan akses RT.</p>
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {catalog.map((f) => {
                    const checked = f.id in form.selected;
                    return (
                      <div key={f.id} className="px-4 py-3">
                        <label className="flex min-h-8 items-center gap-3 text-base text-slate-700">
                          <input type="checkbox" className="h-5 w-5 shrink-0 accent-teal-700" checked={checked} onChange={() => toggleFeature(f.id)} />
                          <span>{f.label}</span>
                        </label>
                        {checked && f.limit_unit && (
                          <div className="mt-2 flex items-center gap-2 pl-8">
                            <input type="number" inputMode="numeric" min="1" value={form.selected[f.id]} onChange={(e) => setQuota(f.id, e.target.value)} placeholder="Wajib diisi" required
                              className="h-11 w-32 rounded-lg border border-slate-300 bg-white px-3 text-base outline-none focus:border-teal-600" />
                            <span className="text-sm text-slate-500">{f.limit_label}{f.limit_unit === 'bulanan' ? ' / bln' : ''}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className={labelClass}>Layanan tambahan</label>
                <textarea rows={3} className={inputClass} value={form.highlightsText} onChange={(e) => setForm({ ...form, highlightsText: e.target.value })} placeholder="Satu baris satu item. Contoh: Pelatihan online awal" />
              </div>

              <div>
                <label className={labelClass}>Urutan</label>
                <input type="number" inputMode="numeric" min="0" className={inputClass} value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) })} />
              </div>

              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                <label className="flex min-h-14 items-center justify-between gap-3 px-4 text-base text-slate-700">
                  <span>Dijual</span>
                  <input type="checkbox" className="h-5 w-5 accent-teal-700" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
                </label>
                <label className="flex min-h-14 items-center justify-between gap-3 px-4 text-base text-slate-700">
                  <span>Paket unggulan</span>
                  <input type="checkbox" className="h-5 w-5 accent-teal-700" checked={form.is_featured} onChange={(e) => setForm({ ...form, is_featured: e.target.checked })} />
                </label>
              </div>

              {form.id && (
                <button type="button" onClick={handleDelete} className="flex min-h-12 w-full items-center justify-center rounded-xl bg-red-50 text-sm font-bold text-red-600 active:bg-red-100">
                  Hapus paket ini
                </button>
              )}
            </form>

            <div className="shrink-0 border-t border-slate-200 bg-white px-5 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-3">
              <button type="submit" form="form-paket" disabled={loading} className="flex min-h-14 w-full items-center justify-center rounded-2xl bg-teal-700 text-base font-bold text-white active:bg-teal-800 disabled:opacity-70">
                {loading ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
