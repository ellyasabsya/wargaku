import { PengajuanTersimpan, SAH_TEXT, simpanPengajuan } from './pengajuanKit';
import { useEffect, useRef, useState } from 'react';
import TombolKamera, { kecilkan } from '../../components/TombolKamera';
import { useParams, Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { toast } from '../../lib/toast';
import { AlertCircle, CheckCircle2, ChevronDown, Copy, Check, FileText, Loader2, MapPin, Search, ShieldCheck, Upload } from 'lucide-react';

const base =
  'block w-full h-11 rounded-xl border bg-white px-3.5 text-base text-slate-800 placeholder-slate-400 outline-none transition focus:ring-4 focus:ring-teal-500/15 focus:border-teal-500';
const ok = ' border-slate-300';
const bad = ' border-red-400 bg-red-50/40';

const WIDE_TYPES = ['textarea', 'radio', 'file', 'checkbox'];
const isWide = (f: any) => WIDE_TYPES.includes(f.type) || /nama|alamat/.test(f.key);

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gradient-to-b from-teal-50 via-slate-50 to-slate-50">
      <div className="mx-auto max-w-2xl px-4 pt-8 pb-28 sm:pt-12">
        <div className="mb-6 flex justify-center">
          <img src="/brand/logo.png" alt="Wargaku" className="h-10 w-auto" />
        </div>
        {children}
        <p className="mt-6 text-center text-xs text-slate-400">Data Anda hanya dipakai untuk memproses surat oleh pengurus RT.</p>
      </div>
    </div>
  );
}

function Label({ f }: { f: any }) {
  return (
    <label className="mb-1.5 block text-sm font-medium text-slate-700">
      {f.label}
      {f.required && <span className="ml-0.5 text-red-500">*</span>}
    </label>
  );
}

export default function PublicForm() {
  const { token } = useParams();
  const [info, setInfo] = useState<any>(null);
  const [loadError, setLoadError] = useState('');
  const [templateId, setTemplateId] = useState<number | ''>('');
  const [values, setValues] = useState<Record<string, any>>({});
  const [files, setFiles] = useState<Record<string, File | null>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<any>(null);
  const [copied, setCopied] = useState(false);
  const [lkNik, setLkNik] = useState('');
  const [lkDate, setLkDate] = useState('');
  const [lk, setLk] = useState({ busy: false, ok: false, msg: '' });
  const [verifyToken, setVerifyToken] = useState('');
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    api
      .get(`/public/surat/${token}`)
      .then((res) => setInfo(res.data))
      .catch((e) => setLoadError(e.response?.data?.message || 'Tautan tidak valid atau sudah tidak berlaku.'));
  }, [token]);

  const template = info?.templates?.find((t: any) => t.id === templateId);

  const pick = (id: number | '') => {
    setTemplateId(id);
    setVerifyToken('');
    setLk({ busy: false, ok: false, msg: '' });
    setValues({});
    setFiles({});
    setErrors({});
    setFormError('');
  };

  const setVal = (k: string, v: any) => {
    setValues((s) => ({ ...s, [k]: v }));
    if (k === 'nik') setVerifyToken('');
    if (errors[`data.${k}`]) setErrors((s) => ({ ...s, [`data.${k}`]: '' }));
  };

  const lookup = async () => {
    if (!template) return;
    setLk({ busy: true, ok: false, msg: '' });
    try {
      const res = await api.post(`/public/surat/${token}/lookup`, { nik: lkNik, birth_date: lkDate });
      const d = res.data.data || {};
      const next: Record<string, any> = {};
      for (const f of template.fields) {
        const v = d[f.key];
        if (v === undefined || v === null || v === '') continue;
        if (f.type === 'file' || f.type === 'checkbox') continue;
        if ((f.type === 'select' || f.type === 'radio') && !(f.options || []).includes(v)) continue;
        next[f.key] = v;
      }
      setValues((s) => ({ ...s, ...next }));
      setVerifyToken(res.data.verify_token || '');
      setLk({ busy: false, ok: true, msg: `Data ditemukan, ${Object.keys(next).length} isian terisi. Periksa dan lengkapi sisanya.` });
    } catch (e: any) {
      setVerifyToken('');
      const st = e.response?.status;
      setLk({
        busy: false,
        ok: false,
        msg: st === 422 ? 'Isi NIK 16 digit dan tanggal lahir.' : e.response?.data?.message || 'Data tidak ditemukan, silakan isi manual.',
      });
    }
  };

  const scrollToError = () => {
    setTimeout(() => {
      formRef.current?.querySelector('[data-err="1"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 50);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (template == null) return;
    setBusy(true);
    setErrors({});
    setFormError('');

    const fd = new FormData();
    fd.append('template_id', String(template.id));
    if (verifyToken) fd.append('verify_token', verifyToken);
    for (const f of template.fields) {
      if (f.type === 'file') {
        if (files[f.key]) fd.append(`files[${f.key}]`, files[f.key] as File);
      } else if (f.type === 'checkbox') {
        fd.append(`data[${f.key}]`, values[f.key] ? '1' : '0');
      } else if (values[f.key] !== undefined && values[f.key] !== '') {
        fd.append(`data[${f.key}]`, String(values[f.key]));
      }
    }

    try {
      const res = await api.post(`/public/surat/${token}/submit`, fd);
      simpanPengajuan(res.data);
      setDone(res.data);
      toast.success('Pengajuan berhasil dikirim.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      const errs = err.response?.data?.errors;
      if (errs) {
        const flat: Record<string, string> = {};
        Object.keys(errs).forEach((k) => { flat[k] = errs[k][0]; });
        setErrors(flat);
        setFormError('Ada isian yang belum benar. Periksa yang ditandai merah.');
        scrollToError();
      } else {
        setFormError(err.response?.data?.message || 'Pengajuan gagal dikirim. Coba lagi.');
      }
    } finally {
      setBusy(false);
    }
  };

  if (loadError) {
    return (
      <Shell>
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-white p-5 shadow-sm">
          <AlertCircle className="mt-0.5 shrink-0 text-red-500" size={20} />
          <p className="text-sm text-slate-700">{loadError}</p>
        </div>
      </Shell>
    );
  }

  if (info == null) {
    return (
      <Shell>
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
          <Loader2 className="animate-spin" size={18} /> Memuat formulir...
        </div>
      </Shell>
    );
  }

  const rt = info.tenant?.rt_number;
  const rw = info.tenant?.rw_number;

  if (done) {
    const statusPath = `/surat/status/${done.public_token}`;
    const statusUrl = window.location.origin + statusPath;
    const copy = async (e: React.MouseEvent<HTMLButtonElement>) => {
      const input = e.currentTarget.parentElement?.querySelector('input') as HTMLInputElement | null;
      let done_ = false;

      try {
        await navigator.clipboard.writeText(statusUrl);
        done_ = true;
      } catch { /* coba cara lama */ }

      if (!done_ && input) {
        input.focus();
        input.select();
        input.setSelectionRange(0, statusUrl.length);
        try { done_ = document.execCommand('copy'); } catch { /* abaikan */ }
      }

      if (done_) {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } else {
        setCopied(false);
        window.alert('Penyalinan otomatis gagal. Tautan sudah diblok, tekan Cmd+C (atau Ctrl+C) untuk menyalin.');
      }
    };
    return (
      <Shell>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-teal-100 text-teal-700">
            <CheckCircle2 size={26} />
          </div>
          <h1 className="text-2xl font-bold text-slate-800">Pengajuan terkirim</h1>
          <p className="mt-1 text-sm text-slate-500">Pengurus RT akan memeriksa pengajuan Anda.</p>

          <div className="mt-5 rounded-xl bg-slate-50 p-4">
            <p className="text-xs uppercase tracking-wide text-slate-500">Nomor pengajuan</p>
            <p className="mt-1 font-mono text-lg font-semibold text-teal-700">{done.submission_number}</p>
          </div>

          <div className="mt-4 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <p>Simpan tautan status di bawah ini. Hanya lewat tautan itu Anda bisa memantau pengajuan dan mengunduh surat.</p>
          </div>

          <div className="mt-3 flex gap-2">
            <input readOnly value={statusUrl} onFocus={(e) => e.target.select()} className={base + ok + ' font-mono !text-xs'} />
            <button type="button" onClick={copy} className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? 'Tersalin' : 'Salin'}
            </button>
          </div>

          <Link to={statusPath} className="mt-4 flex h-11 w-full items-center justify-center rounded-xl bg-teal-700 text-sm font-semibold text-white hover:bg-teal-800">
            Lihat status pengajuan
          </Link>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="mb-5 text-center">
        <h1 className="text-2xl font-bold text-slate-800">Pengajuan Surat Online</h1>
        <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-sm text-slate-600 shadow-sm ring-1 ring-slate-200">
          <MapPin size={14} className="text-teal-600" />
          {info.tenant?.name}
          {rt ? ` · RT ${rt}` : ''}
          {rw ? ` / RW ${rw}` : ''}
        </p>
      </div>

      <form ref={formRef} onSubmit={submit} className="space-y-5">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-4 flex items-center gap-3">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-teal-700 text-sm font-bold text-white">1</span>
            <h2 className="font-semibold text-slate-800 text-lg">Jenis surat</h2>
          </div>
          <div className="relative">
            <FileText size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <select
              className={base + ok + ' appearance-none pl-10 pr-10'}
              value={templateId}
              onChange={(e) => pick(e.target.value ? Number(e.target.value) : '')}
            >
              <option value="">Pilih jenis surat</option>
              {info.templates.map((t: any) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
            <ChevronDown size={18} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          </div>
          {errors.template_id && <p className="mt-1.5 text-xs text-red-600">{errors.template_id}</p>}
          {info.templates.length === 0 && <p className="mt-2 text-sm text-slate-500">Belum ada jenis surat yang tersedia. Hubungi pengurus RT.</p>}
        </section>

        {template && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-4 flex items-center gap-3">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-teal-700 text-sm font-bold text-white">2</span>
              <h2 className="font-semibold text-slate-800 text-lg">Data pemohon</h2>
            </div>

            <div className="mb-5 rounded-xl border border-teal-200 bg-teal-50/60 p-4">
              <p className="text-sm font-semibold text-teal-800">Sudah terdaftar di Data Warga?</p>
              <p className="mt-0.5 text-xs text-slate-600">Isi NIK dan tanggal lahir, data Anda akan terisi otomatis.</p>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_11rem_auto]">
                <input
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="NIK (16 digit)"
                  className={base + ok}
                  value={lkNik}
                  onChange={(e) => setLkNik(e.target.value.replace(/\D/g, '').slice(0, 16))}
                />
                <input type="date" className={base + ok} value={lkDate} onChange={(e) => setLkDate(e.target.value)} />
                <button
                  type="button"
                  onClick={lookup}
                  disabled={lk.busy || lkNik.length !== 16 || !lkDate}
                  className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  {lk.busy ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />} Cari data
                </button>
              </div>
              {lk.msg && (
                <p className={`mt-2 text-xs ${lk.ok ? 'font-semibold text-teal-700' : 'text-slate-600'}`}>{lk.msg}</p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2">
              {template.fields.map((f: any) => {
                const err = errors[`data.${f.key}`] || errors[`files.${f.key}`];
                const cls = base + (err ? bad : ok);
                const nikLen = f.key === 'nik' ? String(values[f.key] || '').length : 0;

                return (
                  <div key={f.key} className={isWide(f) ? 'sm:col-span-2' : ''} data-err={err ? '1' : undefined}>
                    {f.type === 'checkbox' ? (
                      <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3 text-sm text-slate-700 hover:bg-slate-50">
                        <input type="checkbox" className="mt-0.5 h-4 w-4 accent-teal-700" checked={Boolean(values[f.key])} onChange={(e) => setVal(f.key, e.target.checked)} />
                        <span>{f.label}{f.required && <span className="ml-0.5 text-red-500">*</span>}</span>
                      </label>
                    ) : (
                      <>
                        <Label f={f} />
                        {f.type === 'textarea' ? (
                          <textarea
                            rows={3}
                            className={cls.replace('h-11', 'min-h-[5.5rem] py-2.5')}
                            value={values[f.key] || ''}
                            onChange={(e) => setVal(f.key, e.target.value)}
                          />
                        ) : f.type === 'select' ? (
                          <div className="relative">
                            <select className={cls + ' appearance-none pr-10'} value={values[f.key] || ''} onChange={(e) => setVal(f.key, e.target.value)}>
                              <option value="">Pilih</option>
                              {(f.options || []).map((o: string) => <option key={o} value={o}>{o}</option>)}
                            </select>
                            <ChevronDown size={18} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                          </div>
                        ) : f.type === 'radio' ? (
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {(f.options || []).map((o: string) => (
                              <label key={o} className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm transition ${values[f.key] === o ? 'border-teal-600 bg-teal-50 text-teal-800' : 'border-slate-300 text-slate-700 hover:bg-slate-50'}`}>
                                <input type="radio" name={f.key} className="accent-teal-700" checked={values[f.key] === o} onChange={() => setVal(f.key, o)} />
                                {o}
                              </label>
                            ))}
                          </div>
                        ) : f.type === 'file' ? (
                          <div className="space-y-2">
                          <label className={`flex cursor-pointer items-center gap-3 rounded-xl border border-dashed px-4 py-3 text-sm transition hover:bg-slate-50 ${err ? 'border-red-400' : 'border-slate-300'}`}>
                            <Upload size={18} className="shrink-0 text-teal-600" />
                            <span className="min-w-0 flex-1 truncate text-slate-600">
                              {files[f.key]?.name || 'Pilih berkas (PDF, JPG, atau PNG, maks. 4 MB)'}
                            </span>
                            <input type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden" onChange={async (e) => { const x = e.target.files?.[0]; setFiles({ ...files, [f.key]: x ? await kecilkan(x) : null }); }} />
                          </label>
                          <TombolKamera hanyaHP onFile={(file) => setFiles({ ...files, [f.key]: file })} label="Foto berkas dengan kamera" />
                          </div>
                        ) : f.key === 'nik' ? (
                          <div className="relative">
                            <input
                              type="text"
                              inputMode="numeric"
                              autoComplete="off"
                              maxLength={16}
                              placeholder="16 digit"
                              className={cls + ' pr-16 tracking-wide'}
                              value={values[f.key] || ''}
                              onChange={(e) => setVal(f.key, e.target.value.replace(/\D/g, '').slice(0, 16))}
                            />
                            <span className={`absolute right-3.5 top-1/2 -translate-y-1/2 text-xs ${nikLen === 16 ? 'text-teal-600' : 'text-slate-400'}`}>{nikLen}/16</span>
                          </div>
                        ) : (
                          <input
                            type={f.type === 'date' ? 'date' : 'text'}
                            className={cls}
                            value={values[f.key] || ''}
                            onChange={(e) => setVal(f.key, e.target.value)}
                          />
                        )}
                      </>
                    )}
                    {err && <p className="mt-1.5 text-xs text-red-600">{err}</p>}
                  </div>
                );
              })}
            </div>

            <div className="mt-5 flex gap-2.5 rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
              <ShieldCheck size={16} className="mt-0.5 shrink-0 text-teal-600" />
              <p>Isian bertanda <span className="text-red-500">*</span> wajib diisi. Setelah dikirim, Anda mendapat tautan untuk memantau status pengajuan.</p>
              <p className="mt-1 font-semibold">{SAH_TEXT}</p>
              <PengajuanTersimpan />
            </div>

            {formError && (
              <div className="mt-4 flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle size={18} className="mt-0.5 shrink-0" /> {formError}
              </div>
            )}
          </section>
        )}

        {template && (
          <div className="fixed inset-x-0 bottom-0 z-10 border-t border-slate-200 bg-white/90 p-3 backdrop-blur">
            <div className="mx-auto max-w-2xl">
              <button
                disabled={busy}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-teal-700 text-base font-semibold text-white shadow-sm transition hover:bg-teal-800 disabled:opacity-60"
              >
                {busy && <Loader2 size={18} className="animate-spin" />}
                {busy ? 'Mengirim...' : 'Kirim pengajuan'}
              </button>
            </div>
          </div>
        )}
      </form>
    </Shell>
  );
}
