import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, BadgeCheck, Eye, Loader2, Plus, Save, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import {
  BLOCK_LABELS, DEFAULT_NUMBER_FORMAT, FIELD_TYPES, RESERVED, TEXT_BLOCKS,
  blankField, errMsg, toBlock, toField, toKey, toPayload, unknownPlaceholders, validateDraft,
} from './templateShared';
import type { ApiVersion, BlockType, ScanDraft, TBlock, TField } from './templateShared';
import TemplatePreview from './TemplatePreview';

const inputCls = 'w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm outline-none focus:ring-2 focus:ring-teal-500';
const cardCls = 'rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4';
const iconBtn = 'p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30';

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

  if (loading) return <p className="text-sm text-slate-500">Memuat...</p>;

  return (
    <div className="w-full space-y-4 pb-8">
      <div>
        <Link to="/surat-online/template" className="text-sm text-teal-700 hover:underline">&larr; Kembali ke daftar</Link>
        <h1 className="text-2xl font-bold mt-1">{id ? name || 'Template' : 'Template Surat Baru'}</h1>
        {version && <p className="text-xs text-slate-500">Versi {version.version} · {approved ? 'sudah disetujui' : 'draf'}</p>}
        <button type="button" onClick={() => setShowPreview(true)} className="mt-2 inline-flex items-center gap-1 text-sm text-teal-700 hover:underline">
          <Eye size={16} /> Pratinjau surat
        </button>
      </div>

      {draft && !id && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 text-amber-800 text-sm p-3">
          Draf ini dibaca otomatis oleh AI dan bisa keliru. Periksa semua isian dan teks, bandingkan dengan surat contoh, lalu simpan.
        </div>
      )}
      {approved && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 dark:bg-slate-800 dark:border-slate-700 text-sm p-3">
          Versi ini sudah disetujui dan tidak bisa diubah. Perubahan yang Anda simpan akan menjadi versi baru.
        </div>
      )}
      {unknown.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 text-amber-800 text-sm p-3">
          Placeholder belum punya isian: {unknown.map((u) => `{{${u}}}`).join(', ')}. Tambahkan isian dengan key itu, atau ubah teksnya. Template tidak bisa disetujui sebelum ini beres.
        </div>
      )}
      {error && <div className="rounded-lg border border-red-200 bg-red-50 text-red-700 text-sm p-3">{error}</div>}
      {info && <div className="rounded-lg border border-teal-200 bg-teal-50 text-teal-800 text-sm p-3">{info}</div>}

      {!id && (
        <div className={`${cardCls} grid gap-2 sm:grid-cols-2`}>
          <div>
            <label className="text-xs text-slate-500">Nama template</label>
            <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Mis. Surat Keterangan Domisili" />
          </div>
          <div>
            <label className="text-xs text-slate-500">Jenis surat (opsional)</label>
            <input className={inputCls} value={letterType} onChange={(e) => setLetterType(e.target.value)} placeholder="Mis. domisili" />
          </div>
        </div>
      )}

      <section className={`${cardCls} space-y-3`}>
        <div>
          <h2 className="font-semibold text-base">Isian untuk warga</h2>
          <p className="text-xs text-slate-500">Key dipakai sebagai placeholder di teks surat, contoh {'{{nama_lengkap}}'}.</p>
        </div>
        {fields.map((f, i) => (
          <div key={i} className="rounded-lg border border-slate-200 dark:border-slate-700 p-3 space-y-2">
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                className={inputCls}
                placeholder="Label (mis. Nama Lengkap)"
                value={f.label}
                onChange={(e) => {
                  const label = e.target.value;
                  setField(i, { label, ...(f.key === '' || f.key === toKey(f.label) ? { key: toKey(label) } : {}) });
                }}
              />
              <input
                className={`${inputCls} font-mono`}
                placeholder="key (mis. nama_lengkap)"
                value={f.key}
                onChange={(e) => setField(i, { key: toKey(e.target.value) })}
              />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <select
                className={`${inputCls} !w-auto`}
                value={f.type}
                onChange={(e) => setField(i, { type: e.target.value as TField['type'] })}
              >
                {FIELD_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
              <label className="flex items-center gap-1 text-sm">
                <input type="checkbox" checked={f.required} onChange={(e) => setField(i, { required: e.target.checked })} /> Wajib diisi
              </label>
              <div className="ml-auto flex">
                <button type="button" className={iconBtn} disabled={i === 0} onClick={() => setFields((fs) => move(fs, i, -1))}><ArrowUp size={16} /></button>
                <button type="button" className={iconBtn} disabled={i === fields.length - 1} onClick={() => setFields((fs) => move(fs, i, 1))}><ArrowDown size={16} /></button>
                <button type="button" className={iconBtn} disabled={fields.length <= 1} onClick={() => setFields((fs) => fs.filter((_, idx) => idx !== i))}><Trash2 size={16} /></button>
              </div>
            </div>
            {(f.type === 'select' || f.type === 'radio') && (
              <textarea
                className={inputCls}
                rows={3}
                placeholder="Satu pilihan per baris"
                value={f.optionsText}
                onChange={(e) => setField(i, { optionsText: e.target.value })}
              />
            )}
          </div>
        ))}
        <button type="button" onClick={() => setFields((fs) => [...fs, blankField()])} className="inline-flex items-center gap-1 text-sm text-teal-700 hover:underline">
          <Plus size={16} /> Tambah isian
        </button>
      </section>

      <section className={`${cardCls} space-y-3`}>
        <div>
          <h2 className="font-semibold text-base">Isi surat</h2>
          <p className="text-xs text-slate-500">Urutan blok = urutan di surat. Kop dan tanda tangan diambil dari menu Kop &amp; Penandatangan.</p>
        </div>
        <div className="flex flex-wrap gap-1">
          {chips.map((c) => (
            <button
              key={c}
              type="button"
              title="Klik untuk menyalin"
              onClick={() => navigator.clipboard?.writeText(`{{${c}}}`)}
              className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-xs hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              {`{{${c}}}`}
            </button>
          ))}
        </div>
        {blocks.map((b, i) => (
          <div key={i} className="rounded-lg border border-slate-200 dark:border-slate-700 p-3 space-y-2">
            <div className="flex items-center gap-2">
              <select
                className={`${inputCls} !w-auto`}
                value={b.type}
                onChange={(e) => setBlock(i, { type: e.target.value as BlockType })}
              >
                {(Object.keys(BLOCK_LABELS) as BlockType[]).map((t) => <option key={t} value={t}>{BLOCK_LABELS[t]}</option>)}
              </select>
              <div className="ml-auto flex">
                <button type="button" className={iconBtn} disabled={i === 0} onClick={() => setBlocks((bs) => move(bs, i, -1))}><ArrowUp size={16} /></button>
                <button type="button" className={iconBtn} disabled={i === blocks.length - 1} onClick={() => setBlocks((bs) => move(bs, i, 1))}><ArrowDown size={16} /></button>
                <button type="button" className={iconBtn} disabled={blocks.length <= 1} onClick={() => setBlocks((bs) => bs.filter((_, idx) => idx !== i))}><Trash2 size={16} /></button>
              </div>
            </div>
            {TEXT_BLOCKS.includes(b.type) && (
              <textarea
                className={inputCls}
                rows={b.type === 'title' ? 2 : 5}
                value={b.text}
                onChange={(e) => setBlock(i, { text: e.target.value })}
                placeholder={b.type === 'title' ? 'SURAT KETERANGAN\nNOMOR: {{nomor_surat}}' : 'Teks paragraf. Gunakan {{key}} untuk data yang berubah.'}
              />
            )}
          </div>
        ))}
        <button type="button" onClick={() => setBlocks((bs) => [...bs, { type: 'paragraph', text: '' }])} className="inline-flex items-center gap-1 text-sm text-teal-700 hover:underline">
          <Plus size={16} /> Tambah blok
        </button>
      </section>

      <section className={cardCls}>
        <label className="text-xs text-slate-500">Format nomor surat</label>
        <input className={`${inputCls} font-mono`} value={numberFormat} onChange={(e) => setNumberFormat(e.target.value)} />
      </section>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setShowPreview(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-teal-700 text-teal-700 hover:bg-teal-50 dark:hover:bg-slate-800"
        >
          <Eye size={18} /> Pratinjau
        </button>
        <button
          onClick={() => onSave(false)}
          disabled={busy}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
        >
          {busy ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />} Simpan draf
        </button>
        <button
          onClick={() => onSave(true)}
          disabled={busy || unknown.length > 0}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-60"
        >
          <BadgeCheck size={18} /> Simpan &amp; setujui
        </button>
      </div>
      {showPreview && <TemplatePreview fields={fields} blocks={blocks} onClose={() => setShowPreview(false)} />}
    </div>
  );
}

export default function TemplateEditor() {
  const { id } = useParams();
  return <Editor key={id || 'baru'} id={id} />;
}
