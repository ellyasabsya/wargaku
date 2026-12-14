import { isValidElement, useEffect, useRef, useState } from 'react';
import { bacaDraft, simpanDraft, hapusDraft } from '../lib/draftKk';
import { ChevronDown, Plus, Trash2, X } from 'lucide-react';
import { api } from '../lib/api';
import { toast } from '../lib/toast';
import KkView from '../pages/KkView';

export const fullAddress = (h: any) => {
  const rtrw = h.rt || h.rw ? `RT ${h.rt || '-'}/RW ${h.rw || '-'}` : '';
  return [h.address, rtrw, h.village && `Kel. ${h.village}`, h.district && `Kec. ${h.district}`, h.city]
    .filter(Boolean)
    .join(', ');
};

const RELIGIONS = ['Islam', 'Kristen', 'Katolik', 'Hindu', 'Budha', 'Konghucu', 'Kepercayaan terhadap Tuhan YME'];
const EDUCATIONS = [
  'Tidak/Belum Sekolah', 'Belum Tamat SD/Sederajat', 'Tamat SD/Sederajat', 'SLTP/Sederajat', 'SLTA/Sederajat',
  'Diploma I/II', 'Akademi/Diploma III/S. Muda', 'Diploma IV/Strata I', 'Strata II', 'Strata III',
];
const BLOOD = ['A', 'B', 'AB', 'O', '-'];
const HOUSING = ['Milik Sendiri', 'Kontrak', 'Kos'];
const KTP_STATUS = ['Sesuai Domisili', 'Tidak Sesuai Domisili', 'KTP Luar Daerah'];
const RESIDENT_STATUS = ['Aktif', 'Belajar di Luar', 'Bekerja di Luar', 'Dinas di Luar', 'Pindah', 'Meninggal Dunia'];
const AWAY = ['Belajar di Luar', 'Bekerja di Luar', 'Dinas di Luar'];
const SELESAI = ['Pindah', 'Meninggal Dunia'];
const MARITAL = ['Belum Kawin', 'Kawin', 'Cerai Hidup', 'Cerai Mati'];
const RELATIONS = ['Kepala Keluarga', 'Suami', 'Istri', 'Anak', 'Menantu', 'Cucu', 'Orang Tua', 'Mertua', 'Famili Lain', 'Pembantu', 'Lainnya'];

// Semua kolom satu tinggi (h-10) supaya rapi.
const inp =
  'block w-full h-12 px-3 rounded-xl border bg-slate-50 dark:bg-slate-800 text-base text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-teal-500';
const area =
  'block w-full px-3 py-3 rounded-xl border bg-slate-50 dark:bg-slate-800 text-base text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-teal-500 resize-none';
const okB = ' border-slate-200 dark:border-slate-700';
const badB = ' border-red-400 bg-red-50/60';

const s = (v: any) => (v === null || v === undefined ? '' : String(v));
const n = (v: any) => (s(v).trim() === '' ? null : s(v).trim());
const digits = (v: string, max: number) => v.replace(/\D/g, '').slice(0, max);

const blankHead = { kk_number: '', head_name: '', address: '', rt: '', rw: '', village: '', district: '', city: '', province: '', postal_code: '' };

const blankMember = (relation = '') => ({
  id: null as number | null,
  key: Math.random().toString(36).slice(2),
  _delete: false,
  name: '', nik: '', gender: '', birth_place: '', birth_date: '', religion: '', education: '', occupation: '',
  blood_type: '', marital_status: '', marriage_date: '', relation, citizenship: 'WNI',
  passport_number: '', kitas_number: '', father_name: '', mother_name: '',
  housing_status: '', ktp_status: '', resident_status: 'Aktif', move_date: '', move_destination: '',
});

const KOSONG_WAJIB =
  '[&_input]:border-amber-400 [&_input]:bg-amber-50 [&_select]:border-amber-400 [&_select]:bg-amber-50 [&_button]:border-amber-400 [&_button]:bg-amber-50 [&_textarea]:border-amber-400 [&_textarea]:bg-amber-50 dark:[&_input]:bg-amber-900/20 dark:[&_select]:bg-amber-900/20 dark:[&_button]:bg-amber-900/20 dark:[&_textarea]:bg-amber-900/20';
const KOSONG_OPSI =
  '[&_input]:border-sky-300 [&_input]:bg-sky-50 [&_select]:border-sky-300 [&_select]:bg-sky-50 [&_button]:border-sky-300 [&_button]:bg-sky-50 [&_textarea]:border-sky-300 [&_textarea]:bg-sky-50 dark:[&_input]:bg-sky-900/20 dark:[&_select]:bg-sky-900/20 dark:[&_button]:bg-sky-900/20 dark:[&_textarea]:bg-sky-900/20';

// Cari nilai kolom di dalam anak Field (input, Pick, atau pembungkusnya).
const bacaNilai = (c: any): any => {
  if (!isValidElement(c)) return undefined;
  const p: any = c.props;
  if (typeof p.value === 'string') return p.value;
  return Array.isArray(p.children) ? p.children.map(bacaNilai).find((v: any) => v !== undefined) : bacaNilai(p.children);
};

const STATUS_PINDAH =
  '[&_select]:border-amber-400 [&_select]:bg-amber-100 [&_select]:font-semibold [&_select]:text-amber-800 [&_button]:border-amber-400 [&_button]:bg-amber-100 [&_button]:text-amber-800 dark:[&_select]:bg-amber-900/30 dark:[&_select]:text-amber-200 dark:[&_button]:bg-amber-900/30 dark:[&_button]:text-amber-200';
const STATUS_MENINGGAL =
  '[&_select]:border-slate-400 [&_select]:bg-slate-200 [&_select]:font-semibold [&_select]:text-slate-700 [&_button]:border-slate-400 [&_button]:bg-slate-200 [&_button]:text-slate-700 dark:[&_select]:bg-slate-700 dark:[&_select]:text-slate-200 dark:[&_button]:bg-slate-700 dark:[&_button]:text-slate-200';
const STATUS_LUAR =
  '[&_select]:border-indigo-300 [&_select]:bg-indigo-50 [&_select]:text-indigo-800 [&_button]:border-indigo-300 [&_button]:bg-indigo-50 [&_button]:text-indigo-800 dark:[&_select]:bg-indigo-900/20 dark:[&_select]:text-indigo-200 dark:[&_button]:bg-indigo-900/20 dark:[&_button]:text-indigo-200';
const warnaStatus = (s?: string) =>
  s === 'Pindah' ? STATUS_PINDAH : s === 'Meninggal Dunia' ? STATUS_MENINGGAL : s && s !== 'Aktif' ? STATUS_LUAR : undefined;

function Legenda() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
      <span className="flex items-center gap-1.5"><i className="inline-block h-3 w-3 rounded border border-amber-400 bg-amber-100" />Kuning: wajib diisi</span>
      <span className="flex items-center gap-1.5"><i className="inline-block h-3 w-3 rounded border border-sky-300 bg-sky-100" />Biru muda: belum diisi (boleh dikosongkan)</span>
    </div>
  );
}

function Field({ label, span, hint, danger, wajib, status, children }: { label: string; span: string; hint?: string; danger?: boolean; wajib?: boolean; status?: string; children: React.ReactNode }) {
  const nilai = bacaNilai(children);
  const kosong = typeof nilai === 'string' && nilai.trim() === '';

  return (
    <div className={span} data-wajib-kosong={wajib && kosong ? '' : undefined}>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">{label}{wajib && <span className="ml-0.5 text-red-600">*</span>}</label>
        {hint && <span className={`text-xs ${danger ? 'font-semibold text-red-600' : 'text-slate-400'}`}>{hint}</span>}
        {!hint && wajib && kosong && <span className="text-xs font-semibold text-amber-600">Wajib diisi</span>}
      </div>
      <div className={kosong ? (wajib ? KOSONG_WAJIB : KOSONG_OPSI) : warnaStatus(status)}>{children}</div>
    </div>
  );
}

function Pick({ value, onChange, options, placeholder = 'Pilih' }: { value: string; onChange: (v: string) => void; options: string[]; placeholder?: string }) {
  const list = value && !options.includes(value) ? [value, ...options] : options;
  return (
    <div className="relative">
      <select value={value} onChange={(e) => onChange(e.target.value)} className={inp + okB + ' appearance-none pr-9'}>
        <option value="">{placeholder}</option>
        {list.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
      <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
    </div>
  );
}

const pickStr = (o: any, ...ks: string[]) => {
  for (const k of ks) if (o?.[k] !== undefined && o?.[k] !== null && o[k] !== '') return String(o[k]);
  return '';
};
const normDate = (v: string) => {
  const m = v.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : '';
};
const matchOpt = (v: string, opts: string[]) => opts.find((o) => o.toLowerCase() === v.trim().toLowerCase()) || '';
const normGender = (v: string) => {
  const l = v.trim().toLowerCase();
  return l.startsWith('l') ? 'Laki-laki' : l.startsWith('p') ? 'Perempuan' : '';
};

// Hasil scan KK diubah menjadi isian form. Yang tidak dikenali dikosongkan, pengurus melengkapi manual.
function fromScan(init: any) {
  const head = {
    ...blankHead,
    kk_number: pickStr(init, 'kk_number').replace(/\D/g, '').slice(0, 16),
    head_name: pickStr(init, 'head_name'),
    address: pickStr(init, 'address'),
    rt: pickStr(init, 'rt').replace(/\D/g, '').slice(0, 3),
    rw: pickStr(init, 'rw').replace(/\D/g, '').slice(0, 3),
    village: pickStr(init, 'village'),
    district: pickStr(init, 'district'),
    city: pickStr(init, 'city'),
    province: pickStr(init, 'province'),
    postal_code: pickStr(init, 'postal_code').replace(/\D/g, '').slice(0, 5),
  };
  const list = (Array.isArray(init?.members) ? init.members : []).map((r: any) => {
    const m: any = blankMember();
    m.name = pickStr(r, 'name', 'nama', 'nama_lengkap');
    m.nik = pickStr(r, 'nik').replace(/\D/g, '').slice(0, 16);
    m.gender = normGender(pickStr(r, 'gender', 'jenis_kelamin'));
    m.birth_place = pickStr(r, 'birth_place', 'tempat_lahir');
    m.birth_date = normDate(pickStr(r, 'birth_date', 'tanggal_lahir'));
    m.religion = matchOpt(pickStr(r, 'religion', 'agama'), RELIGIONS);
    m.education = matchOpt(pickStr(r, 'education', 'pendidikan'), EDUCATIONS);
    m.occupation = pickStr(r, 'occupation', 'pekerjaan', 'jenis_pekerjaan');
    m.marital_status = matchOpt(pickStr(r, 'marital_status', 'status_perkawinan'), MARITAL);
    m.relation = matchOpt(pickStr(r, 'relation', 'hubungan', 'status_hubungan'), RELATIONS);
    m.blood_type = matchOpt(pickStr(r, 'blood_type', 'golongan_darah'), BLOOD);
    m.citizenship = pickStr(r, 'citizenship', 'kewarganegaraan').toUpperCase() === 'WNA' ? 'WNA' : 'WNI';
    m.father_name = pickStr(r, 'father_name', 'nama_ayah');
    m.mother_name = pickStr(r, 'mother_name', 'nama_ibu');
    return m;
  });
  return { head, members: list.length ? list : [blankMember('Kepala Keluarga')] };
}

export default function KkForm({ id, initial, onClose, onSaved }: { id: number | null; initial?: any; onClose: () => void; onSaved: () => void }) {
  const seed = !id && initial ? fromScan(initial) : null;
  const [h, setH] = useState<typeof blankHead>(seed ? seed.head : { ...blankHead });
  const [members, setMembers] = useState<any[]>(seed ? seed.members : [blankMember('Kepala Keluarga')]);
  const [loading, setLoading] = useState(!!id);
  const [editing, setEditing] = useState(!id);
  const [saving, setSaving] = useState(false);
  const [buka, setBuka] = useState<Record<string, boolean>>({});
  const [error, setErrorRaw] = useState('');
  const [langkah, setLangkah] = useState<'kk' | 'anggota'>('kk');
  const setError = (m: string) => {
    setErrorRaw(m);
    if (!m) return;
    if (/^(Anggota|Kepala Keluarga hanya|Ada NIK)/.test(m)) setLangkah('anggota');
    else if (/^(Nomor KK|Nama kepala|Alamat)/.test(m)) setLangkah('kk');
    toast.error(m);
  };

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    api
      .get(`/households/${id}`)
      .then((res) => {
        const d = res.data;
        const head: any = { ...blankHead };
        Object.keys(blankHead).forEach((k) => { head[k] = s(d[k]); });
        setH(head);
        const list = (d.residents || []).map((r: any) => {
          const m: any = blankMember();
          Object.keys(m).forEach((k) => { if (k in r) m[k] = k === 'id' ? r.id : s(r[k]); });
          m.citizenship = m.citizenship || 'WNI';
          m.resident_status = m.resident_status || 'Aktif';
          return m;
        });
        setMembers(list.length ? list : [blankMember('Kepala Keluarga')]);
      })
      .catch(() => setError('Gagal memuat data KK.'))
      .finally(() => setLoading(false));
  }, [id]);

  const setHead = (k: string, v: string) => setH((p) => ({ ...p, [k]: v }));
  const [tanyaPindah, setTanyaPindah] = useState<string | null>(null);
  const [pindahSemua, setPindahSemua] = useState(false);
  // Cek NIK dan Nomor KK ke data yang sudah ada selagi mengetik
  const [cekDobel, setCekDobel] = useState<{ kk: any; niks: Record<string, any> }>({ kk: null, niks: {} });
  const kunciCek = JSON.stringify([h.kk_number, members.filter((m) => !m._delete && m.nik && m.nik.length === 16).map((m) => m.nik)]);
  useEffect(() => {
    if (loading) return;
    const [kk, niks] = JSON.parse(kunciCek);
    if (kk.length !== 16 && niks.length === 0) { setCekDobel({ kk: null, niks: {} }); return; }
    let batal = false;
    const t = setTimeout(() => {
      api.get('/households/check', { params: { kk_number: kk, niks, ignore_household: id || undefined } })
        .then((r: any) => { if (!batal) setCekDobel({ kk: r.data.kk ? { ...r.data.kk, nomor: kk } : null, niks: r.data.niks || {} }); })
        .catch(() => {});
    }, 500);
    return () => { batal = true; clearTimeout(t); };
  }, [kunciCek, loading]);
  const kkAda: any = h.kk_number.length === 16 && cekDobel.kk && cekDobel.kk.nomor === h.kk_number ? cekDobel.kk : null;
  const nikAda = (m: any): any => (m.nik && m.nik.length === 16 ? cekDobel.niks[m.nik] : null);
  // --- Draft otomatis: isian aman walau halaman dimuat ulang ---
  const siapDraft = useRef(false);
  const dasarDraft = useRef('');
  const [draftPulih, setDraftPulih] = useState(false);
  useEffect(() => {
    if (loading || siapDraft.current) return;
    siapDraft.current = true;
    const dariScan = !!initial && !id;
    dasarDraft.current = dariScan ? '' : JSON.stringify({ h, members });
    if (dariScan) return;
    const d = bacaDraft(id);
    if (d) {
      setH(d.h);
      setMembers(d.members);
      if (id) setEditing(true);
      setDraftPulih(true);
    }
  }, [loading]);
  useEffect(() => {
    if (loading || !siapDraft.current) return;
    const t = setTimeout(() => {
      if (JSON.stringify({ h, members }) === dasarDraft.current) hapusDraft(id);
      else simpanDraft(id, { h, members });
    }, 600);
    return () => clearTimeout(t);
  }, [h, members, loading]);
  useEffect(() => {
    const simpanSekarang = () => {
      if (loading || !siapDraft.current) return;
      if (JSON.stringify({ h, members }) !== dasarDraft.current) simpanDraft(id, { h, members });
    };
    const sebelumKeluar = (e: BeforeUnloadEvent) => {
      if (loading || !siapDraft.current) return;
      if (JSON.stringify({ h, members }) !== dasarDraft.current) { simpanSekarang(); e.preventDefault(); e.returnValue = ''; }
    };
    const saatTersembunyi = () => { if (document.visibilityState === 'hidden') simpanSekarang(); };
    window.addEventListener('beforeunload', sebelumKeluar);
    window.addEventListener('pagehide', simpanSekarang);
    document.addEventListener('visibilitychange', saatTersembunyi);
    return () => {
      window.removeEventListener('beforeunload', sebelumKeluar);
      window.removeEventListener('pagehide', simpanSekarang);
      document.removeEventListener('visibilitychange', saatTersembunyi);
    };
  }, [h, members, loading]);
  // Matikan tarik-untuk-refresh selama form terbuka
  useEffect(() => {
    const a = document.documentElement, b = document.body;
    const a0 = a.style.overscrollBehaviorY, b0 = b.style.overscrollBehaviorY;
    a.style.overscrollBehaviorY = 'none';
    b.style.overscrollBehaviorY = 'none';
    return () => { a.style.overscrollBehaviorY = a0; b.style.overscrollBehaviorY = b0; };
  }, []);
  const tutup = () => { hapusDraft(id); onClose(); };
  const buangDraft = () => {
    if (dasarDraft.current) {
      const b = JSON.parse(dasarDraft.current);
      setH(b.h);
      setMembers(b.members);
    }
    hapusDraft(id);
    setDraftPulih(false);
  };
  const setMember = (key: string, k: string, v: string) =>
    setMembers((p) => p.map((m) => (
      m.key === key || (pindahSemua && (k === 'move_date' || k === 'move_destination') && m.resident_status === 'Pindah' && !m._delete)
        ? { ...m, [k]: v } : m
    )));
  const namaAnggota = (x: any) => x.name || (x.relation === 'Kepala Keluarga' ? h.head_name : '') || 'Anggota tanpa nama';
  // Aturan baku: memilih Pindah wajib ditanyakan, untuk satu orang atau seluruh keluarga.
  const gantiStatusWarga = (key: string, v: string) => {
    setMember(key, 'resident_status', v);
    if (v !== 'Pindah') { setPindahSemua(false); return; }
    const ada = members.some((x) => !x._delete && x.key !== key && !['Pindah', 'Meninggal Dunia'].includes(x.resident_status || 'Aktif'));
    if (ada) setTanyaPindah(key);
  };
  const jawabPindah = (semua: boolean) => {
    const key = tanyaPindah;
    setTanyaPindah(null);
    if (!semua || !key) return;
    setPindahSemua(true);
    setMembers((p) => {
      const asal = p.find((x) => x.key === key);
      return p.map((x) => (x._delete || x.key === key || x.resident_status === 'Meninggal Dunia' ? x
        : { ...x, resident_status: 'Pindah', move_date: asal?.move_date || '', move_destination: asal?.move_destination || '' }));
    });
  };
  const removeMember = (key: string) =>
    setMembers((p) => p.flatMap((m) => (m.key !== key ? [m] : m.id ? [{ ...m, _delete: true }] : [])));

  const visible = members.filter((m) => !m._delete);

  // NIK yang sama di dalam satu KK langsung ditandai.
  const nikCount: Record<string, number> = {};
  visible.forEach((m) => { if (m.nik) nikCount[m.nik] = (nikCount[m.nik] || 0) + 1; });
  const dupNik = (m: any) => !!m.nik && nikCount[m.nik] > 1;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError('');

    if (h.kk_number && !/^\d{16}$/.test(h.kk_number)) return setError('Nomor KK harus 16 digit.');
    if (!h.head_name.trim()) return setError('Nama kepala keluarga wajib diisi.');
    if (!h.address.trim()) return setError('Alamat wajib diisi.');

    if (visible.filter((m) => m.relation === 'Kepala Keluarga' && !['Pindah', 'Meninggal Dunia'].includes(m.resident_status || 'Aktif')).length > 1) {
      return setError('Kepala Keluarga hanya boleh satu orang dalam satu KK.');
    }
    if (Object.values(nikCount).some((c) => c > 1)) return setError('Ada NIK yang diisi dua kali di KK ini.');
    if (kkAda) return setError(`Nomor KK ini sudah terdaftar atas nama ${kkAda.head_name}.`);
    const nikBentrok = visible.find((m) => nikAda(m));
    if (nikBentrok) return setError(`NIK ${nikBentrok.nik} sudah terdaftar atas nama ${nikAda(nikBentrok).name}.`);

    const seen = new Set<string>();
    for (const m of visible) {
      if (!m.birth_date || !m.name.trim()) continue;
      const k = `${m.name.trim().toLowerCase()}|${m.birth_date}`;
      if (seen.has(k)) return setError(`Anggota "${m.name.trim()}" dengan tanggal lahir yang sama terisi dua kali.`);
      seen.add(k);
    }

    const payloadMembers: any[] = [];
    for (const m of members) {
      if (m._delete) { payloadMembers.push({ id: m.id, _delete: true }); continue; }
      const name = m.name.trim() || (m.relation === 'Kepala Keluarga' ? h.head_name.trim() : '');
      const no = visible.indexOf(m) + 1;
      if (!name) return setError(`Anggota ${no}: nama wajib diisi.`);
      if (!m.gender) return setError(`Anggota ${no}: jenis kelamin wajib dipilih.`);
      if (!m.relation) return setError(`Anggota ${no}: status hubungan dalam keluarga wajib dipilih.`);
      const dikecualikan = SELESAI.includes(m.resident_status || 'Aktif');
      const kurang = [
        !m.resident_status && 'status warga di RT',
        !dikecualikan && !m.housing_status && 'status tempat tinggal',
        !dikecualikan && !m.ktp_status && 'status KTP',
      ].filter(Boolean);
      if (kurang.length) {
        setTimeout(() => document.querySelector('[data-wajib-kosong]')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150);
        return setError(`Anggota ${no}: ${kurang.join(', ')} wajib diisi.`);
      }
      if (m.nik && !/^\d{16}$/.test(m.nik)) return setError(`Anggota ${no}: NIK harus 16 digit.`);

      const married = m.marital_status === 'Kawin' || m.marital_status.startsWith('Cerai');
      const foreign = m.citizenship === 'WNA';
      payloadMembers.push({
        id: m.id || undefined,
        name,
        nik: n(m.nik),
        gender: m.gender,
        relation: m.relation,
        birth_place: n(m.birth_place),
        birth_date: n(m.birth_date),
        religion: n(m.religion),
        education: n(m.education),
        occupation: n(m.occupation),
        blood_type: n(m.blood_type),
        marital_status: n(m.marital_status),
        marriage_date: married ? n(m.marriage_date) : null,
        citizenship: m.citizenship || 'WNI',
        passport_number: foreign ? n(m.passport_number) : null,
        kitas_number: foreign ? n(m.kitas_number) : null,
        father_name: n(m.father_name),
        mother_name: n(m.mother_name),
        housing_status: n(m.housing_status),
        ktp_status: n(m.ktp_status),
        resident_status: m.resident_status || 'Aktif',
        move_date: m.resident_status === 'Pindah' || m.resident_status === 'Meninggal Dunia' ? n(m.move_date) : null,
        move_destination: m.resident_status === 'Pindah' || AWAY.includes(m.resident_status) ? n(m.move_destination) : null,
      });
    }

    const payload = {
      kk_number: n(h.kk_number),
      head_name: h.head_name.trim(),
      address: h.address.trim(),
      rt: n(h.rt), rw: n(h.rw), village: n(h.village), district: n(h.district),
      city: n(h.city), province: n(h.province), postal_code: n(h.postal_code),
      members: payloadMembers,
    };

    setSaving(true);
    try {
      if (id) await api.put(`/households/${id}`, payload);
      else await api.post('/households', payload);
      hapusDraft(id); onSaved();
    } catch (err: any) {
      const errs = err.response?.data?.errors;
      setError(errs ? (Object.values(errs).flat() as string[]).join(' ') : err.response?.data?.message || 'Terjadi kesalahan.');
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-white dark:bg-slate-900">
      <div className="min-h-full w-full">
        <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-y-3 border-b border-slate-200 bg-white px-4 pb-3 pt-[calc(env(safe-area-inset-top)+0.75rem)] dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-base font-bold text-slate-800 dark:text-white">{id ? 'Detail Data Keluarga' : 'Tambah Data Keluarga'}</h3>
          <button type="button" onClick={tutup} aria-label="Tutup" className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-800"><X size={22} /></button>
          {!loading && editing && (
            <div className="grid w-full grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800">
              {([['kk', 'Kartu Keluarga'], ['anggota', `Anggota (${visible.length})`]] as const).map(([k, v]) => (
                <button key={k} type="button" aria-pressed={langkah === k} onClick={(e) => { setLangkah(k); e.currentTarget.closest('.overflow-y-auto')?.scrollTo(0, 0); }} className={`min-h-11 rounded-xl text-sm font-bold ${langkah === k ? 'bg-white text-teal-800 shadow-sm dark:bg-slate-900 dark:text-teal-400' : 'text-slate-500'}`}>{v}</button>
              ))}
            </div>
          )}
        </div>

        {loading ? (
          <p className="p-6 text-slate-500">Memuat...</p>
        ) : !editing ? (
          <KkView h={h} members={visible} onEdit={() => setEditing(true)} />
        ) : (
          <form onSubmit={save} className="space-y-6 p-4 pb-0">
          {tanyaPindah && (() => {
            const asal = members.find((x) => x.key === tanyaPindah);
            const lain = members.filter((x) => !x._delete && x.key !== tanyaPindah && x.resident_status !== 'Meninggal Dunia');
            return (
              <div className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-900/50 p-4 sm:items-center" role="dialog" aria-modal="true">
                <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl dark:bg-slate-900">
                  <h4 className="text-base font-bold text-slate-800 dark:text-white">Pindah untuk siapa?</h4>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                    {asal ? namaAnggota(asal) : 'Anggota ini'} diubah menjadi Pindah. Apakah seluruh anggota keluarga ikut pindah?
                  </p>
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    Jika ya, ikut diubah: {lain.map(namaAnggota).join(', ')}. Tanggal dan tujuan pindah yang Anda isi akan sama untuk semuanya. Anggota berstatus Meninggal Dunia tidak diubah.
                  </p>
                  <div className="mt-4 space-y-2">
                    <button type="button" onClick={() => jawabPindah(true)} className="flex min-h-12 w-full items-center justify-center rounded-xl bg-teal-700 px-4 text-sm font-bold text-white active:bg-teal-800">
                      Ya, seluruh keluarga pindah
                    </button>
                    <button type="button" onClick={() => jawabPindah(false)} className="flex min-h-12 w-full items-center justify-center rounded-xl border border-slate-300 px-4 text-sm font-bold text-slate-700 active:bg-slate-50 dark:border-slate-600 dark:text-slate-200">
                      Tidak, hanya {asal ? namaAnggota(asal) : 'anggota ini'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}
          {draftPulih && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:border-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-200">
          <span>Draft dipulihkan: isian terakhir Anda sebelum halaman dimuat ulang.</span>
          <button type="button" onClick={buangDraft} className="font-semibold underline">Buang draft</button>
        </div>
      )}
      <Legenda />
            <section className={langkah === 'kk' ? '' : 'hidden'}>
              <div className="grid grid-cols-12 gap-3">
                <Field span="col-span-12 md:col-span-5" label="Nomor KK" hint={kkAda ? `Sudah terdaftar atas nama ${kkAda.head_name}` : `${h.kk_number.length}/16`} danger={!!kkAda}>
                  <input className={inp + (kkAda ? badB : okB) + ' font-mono'} inputMode="numeric" value={h.kk_number} onChange={(e) => setHead('kk_number', digits(e.target.value, 16))} />
                </Field>
                <Field span="col-span-12 md:col-span-7" label="Nama Kepala Keluarga">
                  <input className={inp + okB} value={h.head_name} onChange={(e) => setHead('head_name', e.target.value)} />
                </Field>
                <Field span="col-span-12" label="Alamat">
                  <textarea rows={2} className={area + okB} value={h.address} onChange={(e) => setHead('address', e.target.value)} />
                </Field>
                <Field span="col-span-6 md:col-span-2" label="RT">
                  <input className={inp + okB} inputMode="numeric" value={h.rt} onChange={(e) => setHead('rt', digits(e.target.value, 3))} />
                </Field>
                <Field span="col-span-6 md:col-span-2" label="RW">
                  <input className={inp + okB} inputMode="numeric" value={h.rw} onChange={(e) => setHead('rw', digits(e.target.value, 3))} />
                </Field>
                <Field span="col-span-6" label="Desa/Kelurahan">
                  <input className={inp + okB} value={h.village} onChange={(e) => setHead('village', e.target.value)} />
                </Field>
                <Field span="col-span-6" label="Kecamatan">
                  <input className={inp + okB} value={h.district} onChange={(e) => setHead('district', e.target.value)} />
                </Field>
                <Field span="col-span-6" label="Kabupaten/Kota">
                  <input className={inp + okB} value={h.city} onChange={(e) => setHead('city', e.target.value)} />
                </Field>
                <Field span="col-span-6" label="Provinsi">
                  <input className={inp + okB} value={h.province} onChange={(e) => setHead('province', e.target.value)} />
                </Field>
                <Field span="col-span-6" label="Kode Pos" hint={`${h.postal_code.length}/5`}>
                  <input className={inp + okB} inputMode="numeric" value={h.postal_code} onChange={(e) => setHead('postal_code', digits(e.target.value, 5))} />
                </Field>
              </div>
            </section>

            <section className={langkah === 'anggota' ? 'space-y-4' : 'hidden'}>

              {visible.map((m, i) => {
                const married = m.marital_status === 'Kawin' || m.marital_status.startsWith('Cerai');
                const foreign = m.citizenship === 'WNA';
                const dup = dupNik(m);
                const terbuka = buka[m.key] ?? ((i === 0 && !m.id) || visible.length === 1);
                return (
                  <div key={m.key} className="rounded-xl border border-slate-200 dark:border-slate-700 p-4">
                    <div className={`flex items-center justify-between ${terbuka ? 'mb-3' : ''}`}>
                      <button type="button" aria-expanded={terbuka} onClick={() => setBuka((p) => ({ ...p, [m.key]: !terbuka }))} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left">
                        <ChevronDown size={20} className={`shrink-0 text-slate-400 ${terbuka ? 'rotate-180' : ''}`} />
                        <span className="min-w-0">
                          <b className="block text-slate-700 dark:text-slate-200">Anggota {i + 1}</b>
                          <span className={`block truncate text-xs ${dup ? 'font-semibold text-red-600' : 'text-slate-500'}`}>{dup ? 'NIK dobel' : [m.name, m.relation].filter(Boolean).join(' · ') || 'Belum diisi'}</span>
                        </span>
                      </button>
                      {visible.length > 1 && (
                        <button type="button" onClick={() => removeMember(m.key)} className="flex min-h-11 shrink-0 items-center gap-1 pl-3 text-sm font-semibold text-red-600">
                          <Trash2 size={14} /> Hapus
                        </button>
                      )}
                    </div>

                    <div className={terbuka ? 'grid grid-cols-12 gap-3' : 'hidden'}>
                      <Field span="col-span-12 md:col-span-5" label="Nama Lengkap">
                        <input className={inp + okB} value={m.name} onChange={(e) => setMember(m.key, 'name', e.target.value)} />
                      </Field>
                      <Field span="col-span-12 md:col-span-4" label="NIK" hint={dup ? 'NIK dobel' : nikAda(m) ? `Sudah terdaftar: ${nikAda(m).name}${nikAda(m).kk_number ? ' (KK ' + nikAda(m).kk_number + ')' : ''}` : `${m.nik.length}/16`} danger={dup || !!nikAda(m)}>
                        <input className={inp + (dup || nikAda(m) ? badB : okB) + ' font-mono'} inputMode="numeric" value={m.nik} onChange={(e) => setMember(m.key, 'nik', digits(e.target.value, 16))} />
                      </Field>
                      <Field span="col-span-6" label="Jenis Kelamin">
                        <Pick value={m.gender} onChange={(v) => setMember(m.key, 'gender', v)} options={['Laki-laki', 'Perempuan']} />
                      </Field>
                      <Field span="col-span-6" label="Hubungan">
                        <Pick value={m.relation} onChange={(v) => setMember(m.key, 'relation', v)} options={RELATIONS} />
                      </Field>

                      <Field span="col-span-6" label="Tempat Lahir">
                        <input className={inp + okB} value={m.birth_place} onChange={(e) => setMember(m.key, 'birth_place', e.target.value)} />
                      </Field>
                      <Field span="col-span-6" label="Tanggal Lahir">
                        <input type="date" className={inp + okB} value={m.birth_date} onChange={(e) => setMember(m.key, 'birth_date', e.target.value)} />
                      </Field>

                      <Field span="col-span-6" label="Agama">
                        <Pick value={m.religion} onChange={(v) => setMember(m.key, 'religion', v)} options={RELIGIONS} />
                      </Field>
                      <Field span="col-span-6" label="Status Perkawinan">
                        <Pick value={m.marital_status} onChange={(v) => setMember(m.key, 'marital_status', v)} options={MARITAL} />
                      </Field>
                      <Field span="col-span-6" label="Kewarganegaraan">
                        <Pick value={m.citizenship} onChange={(v) => setMember(m.key, 'citizenship', v)} options={['WNI', 'WNA']} />
                      </Field>

                      {married && (
                        <Field span="col-span-6" label="Tgl Kawin/Cerai">
                          <input type="date" className={inp + okB} value={m.marriage_date} onChange={(e) => setMember(m.key, 'marriage_date', e.target.value)} />
                        </Field>
                      )}
                      {foreign && (
                        <>
                          <Field span="col-span-12 md:col-span-4" label="No. Paspor">
                            <input className={inp + okB} value={m.passport_number} onChange={(e) => setMember(m.key, 'passport_number', e.target.value)} />
                          </Field>
                          <Field span="col-span-12 md:col-span-4" label="No. KITAS/KITAP">
                            <input className={inp + okB} value={m.kitas_number} onChange={(e) => setMember(m.key, 'kitas_number', e.target.value)} />
                          </Field>
                        </>
                      )}

                      <details className="col-span-12 rounded-xl border border-slate-200 dark:border-slate-700">
                        <summary className="flex min-h-12 cursor-pointer items-center px-3 text-sm font-semibold text-teal-700">Data tambahan (pendidikan, orang tua, status)</summary>
                        <div className="grid grid-cols-12 gap-3 p-3 pt-0">
                      <Field span="col-span-6" label="Pendidikan">
                        <Pick value={m.education} onChange={(v) => setMember(m.key, 'education', v)} options={EDUCATIONS} />
                      </Field>
                      <Field span="col-span-12 md:col-span-5" label="Jenis Pekerjaan">
                        <input className={inp + okB} value={m.occupation} onChange={(e) => setMember(m.key, 'occupation', e.target.value)} />
                      </Field>
                      <Field span="col-span-6" label="Golongan Darah">
                        <Pick value={m.blood_type} onChange={(v) => setMember(m.key, 'blood_type', v)} options={BLOOD} />
                      </Field>

                      <Field span="col-span-6" label="Nama Ayah">
                        <input className={inp + okB} value={m.father_name} onChange={(e) => setMember(m.key, 'father_name', e.target.value)} />
                      </Field>
                      <Field span="col-span-6" label="Nama Ibu">
                        <input className={inp + okB} value={m.mother_name} onChange={(e) => setMember(m.key, 'mother_name', e.target.value)} />
                      </Field>

                      <div className="col-span-12 mt-1 border-t border-slate-100 dark:border-slate-800 pt-3">
                        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Status di lingkungan</p>
                      </div>
                      <Field span="col-span-12 md:col-span-4" label="Status Tempat Tinggal" wajib={!SELESAI.includes(m.resident_status || 'Aktif')}>
                        <Pick value={m.housing_status} onChange={(v) => setMember(m.key, 'housing_status', v)} options={HOUSING} />
                      </Field>
                      <Field span="col-span-12 md:col-span-4" label="Status KTP" wajib={!SELESAI.includes(m.resident_status || 'Aktif')}>
                        <Pick value={m.ktp_status} onChange={(v) => setMember(m.key, 'ktp_status', v)} options={KTP_STATUS} />
                      </Field>
                      <Field span="col-span-12 md:col-span-4" label="Status Warga di RT" wajib status={m.resident_status}>
                        <Pick value={m.resident_status} onChange={(v) => gantiStatusWarga(m.key, v)} options={RESIDENT_STATUS} placeholder="Aktif" />
                      </Field>
                      {(m.resident_status === 'Pindah' || m.resident_status === 'Meninggal Dunia') && (
                        <Field span="col-span-12 md:col-span-4" label={m.resident_status === 'Pindah' ? 'Tanggal Pindah' : 'Tanggal Meninggal'}>
                          <input type="date" className={inp + okB} value={m.move_date} onChange={(e) => setMember(m.key, 'move_date', e.target.value)} />
                        </Field>
                      )}
                      {(m.resident_status === 'Pindah' || AWAY.includes(m.resident_status)) && (
                        <Field span="col-span-12 md:col-span-8" label={m.resident_status === 'Pindah' ? 'Tujuan Pindah' : 'Lokasi (kota/kampus/tempat kerja)'}>
                          <input className={inp + okB} placeholder="Alamat atau kota tujuan" value={m.move_destination} onChange={(e) => setMember(m.key, 'move_destination', e.target.value)} />
                        </Field>
                      )}
                        </div>
                      </details>
                    </div>
                  </div>
                );
              })}
                <button type="button" onClick={() => setMembers((p) => { const last = p.filter((x) => !x._delete).slice(-1)[0]; const baru = { ...blankMember(), housing_status: last?.housing_status || '' }; setBuka((v) => ({ ...v, [baru.key]: true })); return [...p, baru]; })} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-teal-600 text-base font-semibold text-teal-700">
                  <Plus size={16} /> Tambah anggota
                </button>
            </section>

            <div className="sticky bottom-0 -mx-4 space-y-2 border-t border-slate-200 bg-white px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-3 dark:border-slate-800 dark:bg-slate-900">
              {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-2 text-sm font-semibold text-red-600">{error}</p>}
              <div className="flex gap-3">
                <button type="button" onClick={tutup} className="min-h-14 rounded-2xl border border-slate-300 px-5 text-base font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300">Batal</button>
                {!id && langkah === 'kk' ? (
                  <button key="lanjut" type="button" onClick={(e) => { setLangkah('anggota'); e.currentTarget.closest('.overflow-y-auto')?.scrollTo(0, 0); }} className="min-h-14 flex-1 rounded-2xl bg-teal-700 text-base font-bold text-white active:bg-teal-800">Lanjut: periksa anggota</button>
                ) : (
                  <button key="simpan" type="submit" disabled={saving} className="min-h-14 flex-1 rounded-2xl bg-teal-700 text-base font-bold text-white active:bg-teal-800 disabled:opacity-70">{saving ? 'Menyimpan...' : 'Simpan Data'}</button>
                )}
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
