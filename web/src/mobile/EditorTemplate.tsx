import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, BadgeCheck, ChevronDown, Eye, Loader2, Plus, Save, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import {
  BLOCK_LABELS, DEFAULT_NUMBER_FORMAT, FIELD_TYPES, RESERVED, TEXT_BLOCKS,
  blankField, errMsg, toBlock, toField, toKey, toPayload, unknownPlaceholders, validateDraft,
} from '../pages/surat/templateShared';
import type { ApiVersion, BlockType, ScanDraft, TBlock, TField } from '../pages/surat/templateShared';
import TemplatePreview from '../pages/surat/TemplatePreview';

const display = { fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif" };
const inputCls = 'w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-800 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500';
const labelCls = 'mb-1.5 block text-sm font-bold text-slate-700';
const iconBtn = 'flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-600 active:bg-slate-200 disabled:opacity-30';

function move<T>(arr: T[], i: number, dir: -1 | 1): T[] {
  const j = i + dir;
  if (j < 0 || j >= arr.length) return arr;
  const c = arr.slice();
  [c[i], c[j]] = [c[j], c[i]];
  return c;
}

const START_BLOCKS: TBlock[] = [
  { type: 'kop', text: '' },
  { type: 'title', text: '' },
  { type: 'paragraph', text: '' },
  { type: 'fields_table', text: '' },
  { type: 'signature', text: '' },
];

function Bagian({ judul, ket, awal = true, children }: { judul: string; ket?: string; awal?: boolean; children: ReactNode }) {
  const [buka, setBuka] = useState(awal);
  return (
    <section className="rounded-2xl border border-slate-200 bg-white">
      <button type="button" onClick={() => setBuka((v) => !v)} aria-expanded={buka} className="flex min-h-14 w-full items-center gap-3 px-4 text-left">
        <span className="min-w-0 flex-1">
          <b className="block text-base" style={display}>{judul}</b>
          {ket && <span className="block truncate text-xs text-slate-500">{ket}</span>}
        </span>
        <ChevronDown size={20} className={`shrink-0 text-slate-400 transition ${buka ? 'rotate-180' : ''}`} />
      </button>
      {buka && <div className="space-y-3 border-t border-slate-100 p-4">{children}</div>}
    </section>
  );
}

// Editor Template Surat untuk HP. Alamat API dan aturan sama dengan versi desktop.
function Editor({ id }: { id?: string }) {
  const nav = useNavigate();
  const loc = useLocation();
  const state = loc.state as { draft?: ScanDraft; flash?: string } | null;
  const draft = state?.draft;

  const [name, setName] = useState(draft?.name || '');
  const [letterType, setLetterType] = useState('');
  const [fields, setFields] = useState<TField[]>(draft ? draft.schema.fields.map(toField) : [blankField()]);
  const [blocks, setBlocks] = useState<TBlock[]>(draft ? draft.layout.blocks.map(toBlock) : START_BLOCKS);
  const [numberFormat, setNumberFormat] = useState(DEFAULT_NUMBER_FORMAT);
  const [version, setVersion] = useState<{ id: number; version: number; status: string } | null>(null);
  const [loading, setLoading] = useState(!!id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(state?.flash || '');
  const [info, setInfo] = useState('');
  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    if (!id) return;
    api.get(`/letter-templates/${id}`)
      .then((res) => {
        const t = res.data;
        const versions = (t.versions || []) as ApiVersion[];
        const latest = [...versions].sort((a, b) => b.version - a.version)[0];
        setName(t.name || '');
        setLetterType(t.letter_type || '');
        if (latest) {
          setVersion({ id: latest.id, version: latest.version, status: latest.status });
          setFields((latest.schema?.fields || []).map(toField));
          setBlocks((latest.layout?.blocks || []).map(toBlock));
          if (latest.number_format) setNumberFormat(latest.number_format);
        }
      })
      .catch((e) => setError(errMsg(e, 'Template tidak dapat dimuat.')))
      .finally(() => setLoading(false));
  }, [id]);

  const unknown = unknownPlaceholders(blocks, fields);
  const chips = [...RESERVED, ...fields.map((f) => f.key).filter(Boolean)];
  const approved = version?.status === 'approved';

  const setField = (i: number, patch: Partial<TField>) =>
    setFields((fs) => fs.map((f, idx) => (idx === i ? { ...f, ...patch } : f)));
  const setBlock = (i: number, patch: Partial<TBlock>) =>
    setBlocks((bs) => bs.map((b, idx) => (idx === i ? { ...b, ...patch } : b)));

  async function persist(): Promise<{ tid: number; vid: number } | null> {
    const problem = validateDraft(id ? null : name, fields, blocks);
    if (problem) { setError(problem); return null; }
    const payload = toPayload(fields, blocks, numberFormat);

    if (!id) {
      const res = await api.post('/letter-templates', { name: name.trim(), letter_type: letterType.trim() || null, ...payload });
      const vs = (res.data.versions || []) as ApiVersion[];
      return { tid: res.data.id as number, vid: vs[0]?.id ?? 0 };
    }
    if (version && version.status === 'draft') {
      const res = await api.put(`/letter-templates/${id}/versions/${version.id}`, payload);
      setVersion({ id: res.data.id, version: res.data.version, status: res.data.status });
      return { tid: Number(id), vid: res.data.id as number };
    }
    const res = await api.post(`/letter-templates/${id}/versions`, payload);
    setVersion({ id: res.data.id, version: res.data.version, status: res.data.status });
    return { tid: Number(id), vid: res.data.id as number };
  }

  async function onSave(approve: boolean) {
    setBusy(true);
    setError('');
    setInfo('');
    let createdTid: number | null = null;
    try {
      const r = await persist();
      if (!r) return;
      if (!id) createdTid = r.tid;
      if (approve) {
        if (!r.vid) throw new Error('Versi tidak ditemukan.');
        await api.post(`/letter-templates/${r.tid}/versions/${r.vid}/approve`);
        nav('/surat-online/template');
        return;
      }
      if (!id) {
        nav(`/surat-online/template/${r.tid}`, { replace: true });
        return;
      }
      setInfo('Draf tersimpan. Template belum tampil di formulir warga sebelum disetujui.');
    } catch (e) {
      const msg = errMsg(e, 'Gagal menyimpan.');
      if (createdTid) {
        nav(`/surat-online/template/${createdTid}`, { replace: true, state: { flash: `Draf tersimpan, tetapi belum disetujui: ${msg}` } });
      } else {
        setError(msg);
      }
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="py-10 text-center text-sm text-slate-400">Memuat template...</p>;

  return (
    <div className="space-y-4">
      <div className="px-1">
        <h2 className="truncate text-2xl font-extrabold text-slate-900" style={display}>{id ? name || 'Template' : 'Template baru'}</h2>
        {version && <p className="text-xs text-slate-500">Versi {version.version} · {approved ? 'sudah disetujui' : 'draf'}</p>}
      </div>

      {draft && !id && <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">Draf ini dibaca otomatis oleh AI dan bisa keliru. Periksa semua isian dan teks, bandingkan dengan surat contoh, lalu simpan.</p>}
      {approved && <p className="rounded-2xl bg-slate-100 px-4 py-3 text-sm text-slate-700">Versi ini sudah disetujui dan tidak bisa diubah. Perubahan yang Anda simpan menjadi versi baru.</p>}
      {unknown.length > 0 && <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">Placeholder belum punya isian: {unknown.map((u) => `{{${u}}}`).join(', ')}. Tambahkan isian dengan key itu, atau ubah teksnya. Template tidak bisa disetujui sebelum ini beres.</p>}
      {error && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-600">{error}</p>}
      {info && <p className="rounded-2xl bg-teal-50 px-4 py-3 text-sm font-semibold text-teal-800">{info}</p>}

      {!id && (
        <Bagian judul="Nama template">
          <div>
            <label className={labelCls}>Nama template</label>
            <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Mis. Surat Keterangan Domisili" />
          </div>
          <div>
            <label className={labelCls}>Jenis surat (opsional)</label>
            <input className={inputCls} value={letterType} onChange={(e) => setLetterType(e.target.value)} placeholder="Mis. domisili" />
          </div>
        </Bagian>
      )}

      <Bagian judul="Isian untuk warga" ket={`${fields.length} isian`}>
        {fields.map((f, i) => (
          <div key={i} className="space-y-3 rounded-xl border border-slate-200 p-3">
            <div>
              <label className={labelCls}>Label</label>
              <input
                className={inputCls}
                placeholder="Mis. Nama Lengkap"
                value={f.label}
                onChange={(e) => {
                  const label = e.target.value;
                  setField(i, { label, ...(f.key === '' || f.key === toKey(f.label) ? { key: toKey(label) } : {}) });
                }}
              />
            </div>
            <div>
              <label className={labelCls}>Key (untuk placeholder)</label>
              <input className={`${inputCls} font-mono`} placeholder="mis. nama_lengkap" value={f.key} onChange={(e) => setField(i, { key: toKey(e.target.value) })} />
            </div>
            <div>
              <label className={labelCls}>Jenis isian</label>
              <select className={inputCls} value={f.type} onChange={(e) => setField(i, { type: e.target.value as TField['type'] })}>
                {FIELD_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            {(f.type === 'select' || f.type === 'radio') && (
              <div>
                <label className={labelCls}>Pilihan (satu per baris)</label>
                <textarea className={inputCls} rows={3} value={f.optionsText} onChange={(e) => setField(i, { optionsText: e.target.value })} />
              </div>
            )}
            <label className="flex min-h-12 items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 text-base text-slate-700">
              <span>Wajib diisi</span>
              <input type="checkbox" className="h-5 w-5 accent-teal-700" checked={f.required} onChange={(e) => setField(i, { required: e.target.checked })} />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" aria-label="Naikkan" className={iconBtn} disabled={i === 0} onClick={() => setFields((fs) => move(fs, i, -1))}><ArrowUp size={18} /></button>
              <button type="button" aria-label="Turunkan" className={iconBtn} disabled={i === fields.length - 1} onClick={() => setFields((fs) => move(fs, i, 1))}><ArrowDown size={18} /></button>
              <button type="button" aria-label="Hapus isian" className={`${iconBtn} !bg-red-50 !text-red-600`} disabled={fields.length <= 1} onClick={() => setFields((fs) => fs.filter((_, idx) => idx !== i))}><Trash2 size={18} /></button>
            </div>
          </div>
        ))}
        <button type="button" onClick={() => setFields((fs) => [...fs, blankField()])} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-teal-700 text-sm font-bold text-teal-700 active:bg-teal-50">
          <Plus size={18} /> Tambah isian
        </button>
      </Bagian>

      <Bagian judul="Isi surat" ket={`${blocks.length} blok`}>
        <p className="text-xs text-slate-500">Urutan blok = urutan di surat. Ketuk placeholder untuk menyalin. Kop dan tanda tangan diambil dari bagian Kop.</p>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {chips.map((c) => (
            <button key={c} type="button" onClick={() => navigator.clipboard?.writeText(`{{${c}}}`)}
              className="min-h-10 shrink-0 rounded-full bg-slate-100 px-3 font-mono text-xs active:bg-slate-200">{`{{${c}}}`}</button>
          ))}
        </div>
        {blocks.map((b, i) => (
          <div key={i} className="space-y-3 rounded-xl border border-slate-200 p-3">
            <select aria-label="Jenis blok" className={inputCls} value={b.type} onChange={(e) => setBlock(i, { type: e.target.value as BlockType })}>
              {(Object.keys(BLOCK_LABELS) as BlockType[]).map((t) => <option key={t} value={t}>{BLOCK_LABELS[t]}</option>)}
            </select>
            {TEXT_BLOCKS.includes(b.type) && (
              <textarea
                className={inputCls}
                rows={b.type === 'title' ? 2 : 5}
                value={b.text}
                onChange={(e) => setBlock(i, { text: e.target.value })}
                placeholder={b.type === 'title' ? 'SURAT KETERANGAN\nNOMOR: {{nomor_surat}}' : 'Teks paragraf. Gunakan {{key}} untuk data yang berubah.'}
              />
            )}
            <div className="flex justify-end gap-2">
              <button type="button" aria-label="Naikkan" className={iconBtn} disabled={i === 0} onClick={() => setBlocks((bs) => move(bs, i, -1))}><ArrowUp size={18} /></button>
              <button type="button" aria-label="Turunkan" className={iconBtn} disabled={i === blocks.length - 1} onClick={() => setBlocks((bs) => move(bs, i, 1))}><ArrowDown size={18} /></button>
              <button type="button" aria-label="Hapus blok" className={`${iconBtn} !bg-red-50 !text-red-600`} disabled={blocks.length <= 1} onClick={() => setBlocks((bs) => bs.filter((_, idx) => idx !== i))}><Trash2 size={18} /></button>
            </div>
          </div>
        ))}
        <button type="button" onClick={() => setBlocks((bs) => [...bs, { type: 'paragraph', text: '' }])} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-teal-700 text-sm font-bold text-teal-700 active:bg-teal-50">
          <Plus size={18} /> Tambah blok
        </button>
      </Bagian>

      <Bagian judul="Format nomor surat" awal={false}>
        <input aria-label="Format nomor surat" className={`${inputCls} font-mono`} value={numberFormat} onChange={(e) => setNumberFormat(e.target.value)} />
      </Bagian>

      <div className="sticky bottom-0 -mx-4 -mb-4 space-y-2 border-t border-slate-200 bg-white px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-3">
        <button type="button" onClick={() => onSave(true)} disabled={busy || unknown.length > 0}
          className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-teal-700 text-base font-bold text-white active:bg-teal-800 disabled:opacity-60">
          {busy ? <Loader2 size={18} className="animate-spin" /> : <BadgeCheck size={18} />} Simpan dan setujui
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => setShowPreview(true)} className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-teal-700 text-sm font-bold text-teal-700 active:bg-teal-50">
            <Eye size={18} /> Pratinjau
          </button>
          <button type="button" onClick={() => onSave(false)} disabled={busy} className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 text-sm font-bold text-slate-700 active:bg-slate-50 disabled:opacity-60">
            <Save size={18} /> Simpan draf
          </button>
        </div>
      </div>
      {showPreview && <TemplatePreview fields={fields} blocks={blocks} onClose={() => setShowPreview(false)} />}
    </div>
  );
}

export default function EditorTemplate() {
  const { id } = useParams();
  return <Editor key={id || 'baru'} id={id} />;
}
