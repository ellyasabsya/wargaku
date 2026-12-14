import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { Package, Plus, X, Pencil, Trash2, Star } from 'lucide-react';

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

const periodLabel: Record<string, string> = {
  monthly: 'per bulan',
  yearly: 'per tahun',
  one_time: 'sekali bayar',
};

const inputClass =
  'w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:ring-2 focus:ring-teal-500 outline-none text-sm text-slate-800 dark:text-white';

export default function AdminPlans() {
  const [plans, setPlans] = useState<any[]>([]);
  const [catalog, setCatalog] = useState<Feature[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState<PlanForm>(emptyForm);
  const [loading, setLoading] = useState(false);

  const fetchPlans = async () => {
    try {
      const res = await api.get('/admin/plans');
      setPlans(res.data);
    } catch (error) {
      console.error('Gagal mengambil paket', error);
    }
  };

  useEffect(() => {
    fetchPlans();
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

  const handleSubmit = async (e: React.FormEvent) => {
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

  const toggleActive = async (p: any) => {
    const selected: Record<number, string> = {};
    (p.features || []).forEach((f: any) => {
      selected[f.id] = f.pivot?.quota ? String(f.pivot.quota) : '';
    });
    try {
      await api.put(`/admin/plans/${p.id}`, {
        ...buildPayload({
          ...emptyForm,
          name: p.name,
          description: p.description || '',
          price: p.price ? String(Number(p.price)) : '',
          billing_period: p.billing_period,
          highlightsText: (p.highlights || []).join('\n'),
          selected,
          is_featured: p.is_featured,
          sort_order: p.sort_order,
        }),
        is_active: !p.is_active,
      });
      fetchPlans();
    } catch (error) {
      alert('Gagal mengubah status paket');
    }
  };

  const handleDelete = async (p: any) => {
    if (!confirm(`Hapus paket "${p.name}"?`)) return;
    try {
      await api.delete(`/admin/plans/${p.id}`);
      fetchPlans();
    } catch (error: any) {
      alert(error.response?.data?.message || 'Gagal menghapus paket');
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-white flex items-center">
            Kelola Paket <Package className="ml-2 text-teal-500" size={20} />
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">Fitur yang dicentang di sini benar-benar menentukan akses RT.</p>
        </div>
        <button onClick={openCreate} className="flex items-center space-x-2 bg-teal-700 text-white px-4 py-2 rounded-lg hover:bg-teal-800 font-medium text-sm">
          <Plus size={18} />
          <span>Tambah Paket</span>
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 text-slate-500 text-xs uppercase tracking-wider">
              <th className="px-6 py-4 font-semibold">Urutan</th>
              <th className="px-6 py-4 font-semibold">Paket</th>
              <th className="px-6 py-4 font-semibold">Harga</th>
              <th className="px-6 py-4 font-semibold">Fitur</th>
              <th className="px-6 py-4 font-semibold">RT Aktif</th>
              <th className="px-6 py-4 font-semibold">Status</th>
              <th className="px-6 py-4 font-semibold text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {plans.length === 0 && (
              <tr><td colSpan={7} className="px-6 py-12 text-center text-slate-400">Belum ada paket.</td></tr>
            )}
            {plans.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <td className="px-6 py-4 text-sm text-slate-500">{p.sort_order}</td>
                <td className="px-6 py-4">
                  <p className="font-semibold text-slate-800 dark:text-white text-sm flex items-center">
                    {p.name}
                    {p.is_featured && <Star size={14} className="ml-1.5 text-amber-500 fill-amber-400" />}
                  </p>
                  <p className="text-xs text-slate-400 font-mono">{p.slug}</p>
                </td>
                <td className="px-6 py-4 text-sm text-slate-700 dark:text-slate-300">
                  {p.price ? `Rp ${Number(p.price).toLocaleString('id-ID')} ${periodLabel[p.billing_period]}` : <span className="text-slate-400">Belum ditetapkan</span>}
                </td>
                <td className="px-6 py-4 text-sm text-slate-500">{(p.features || []).length} fitur</td>
                <td className="px-6 py-4 text-sm text-slate-500">{p.active_subscriptions_count}</td>
                <td className="px-6 py-4">
                  <button onClick={() => toggleActive(p)} className={`text-xs font-bold px-2.5 py-1 rounded-full ${p.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>
                    {p.is_active ? 'Dijual' : 'Disembunyikan'}
                  </button>
                </td>
                <td className="px-6 py-4 text-right">
                  <div className="flex justify-end space-x-2">
                    <button onClick={() => openEdit(p)} className="p-1.5 bg-teal-50 text-teal-700 hover:bg-teal-100 rounded-lg" title="Ubah"><Pencil size={16} /></button>
                    <button onClick={() => handleDelete(p)} className="p-1.5 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg" title="Hapus"><Trash2 size={16} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-auto border border-slate-200 dark:border-slate-800">
            <div className="flex justify-between items-center p-5 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-lg font-bold text-slate-800 dark:text-white">{form.id ? 'Ubah Paket' : 'Tambah Paket'}</h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-red-500 bg-slate-100 dark:bg-slate-800 p-1.5 rounded-lg"><X size={20} /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Nama Paket</label>
                <input required className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Deskripsi</label>
                <textarea className={`${inputClass} h-20 resize-none`} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Harga per bulan (Rp)</label>
                  <input type="number" min="0" className={inputClass} value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="Kosong = belum ditetapkan" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Periode</label>
                  <select className={inputClass} value={form.billing_period} onChange={(e) => setForm({ ...form, billing_period: e.target.value })}>
                    <option value="monthly">Per bulan</option>
                    <option value="yearly">Per tahun</option>
                    <option value="one_time">Sekali bayar</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">Fitur dalam paket</label>
                <div className="rounded-lg border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-800">
                  {catalog.map((f) => {
                    const checked = f.id in form.selected;
                    return (
                      <div key={f.id} className="flex items-center justify-between gap-3 px-4 py-3">
                        <label className="flex items-center space-x-3 text-sm text-slate-700 dark:text-slate-200">
                          <input type="checkbox" checked={checked} onChange={() => toggleFeature(f.id)} />
                          <span>{f.label}</span>
                        </label>
                        {checked && f.limit_unit && (
                          <div className="flex items-center space-x-2 shrink-0">
                            <input
                              type="number"
                              min="1"
                              value={form.selected[f.id]}
                              onChange={(e) => setQuota(f.id, e.target.value)}
                              placeholder="Wajib diisi" required
                              className="w-28 px-2 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-800 dark:text-white"
                            />
                            <span className="text-xs text-slate-500">{f.limit_label}{f.limit_unit === 'bulanan' ? ' / bln' : ''}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Layanan tambahan (hanya tulisan, satu baris satu item)</label>
                <textarea className={`${inputClass} h-24`} value={form.highlightsText} onChange={(e) => setForm({ ...form, highlightsText: e.target.value })} placeholder="Contoh: Pelatihan online awal" />
              </div>

              <div className="grid grid-cols-3 gap-4 items-end">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Urutan</label>
                  <input type="number" min="0" className={inputClass} value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) })} />
                </div>
                <label className="flex items-center space-x-2 text-sm text-slate-700 dark:text-slate-300 pb-2.5">
                  <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
                  <span>Dijual</span>
                </label>
                <label className="flex items-center space-x-2 text-sm text-slate-700 dark:text-slate-300 pb-2.5">
                  <input type="checkbox" checked={form.is_featured} onChange={(e) => setForm({ ...form, is_featured: e.target.checked })} />
                  <span>Unggulan</span>
                </label>
              </div>
              <div className="pt-2 flex space-x-3">
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-medium text-sm">Batal</button>
                <button type="submit" disabled={loading} className="flex-1 px-4 py-2.5 rounded-lg bg-teal-700 text-white font-medium hover:bg-teal-800 disabled:opacity-70 text-sm">{loading ? 'Menyimpan...' : 'Simpan'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
