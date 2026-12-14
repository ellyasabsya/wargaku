import { useEffect, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { X } from 'lucide-react';
import { api } from '../../lib/api';
import type { TBlock, TField } from './templateShared';
import { KOP_DEFAULTS, type KopStyle } from './KopPreview';
import { KopHeader, SignBlock, mergeStyle, withSamples, type Lh } from './KopParts';

const fmtDate = (d: Date) => d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
const ROMAWI = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

const isChoice = (f: TField) => (f.type === 'select' || f.type === 'radio') && f.optionsText.trim() !== '';
const optsOf = (f: TField) => f.optionsText.split('\n').map((x) => x.trim()).filter(Boolean);
const standalone = (line: string) => line.match(/^\s*\{\{\s*([a-z0-9_]+)\s*\}\}\s*$/i)?.[1];

function sample(f: TField): string {
  const k = f.key;
  if (f.type === 'date') return fmtDate(new Date());
  if (f.type === 'checkbox') return 'Ya';
  if (isChoice(f)) return optsOf(f)[0] || 'Pilihan';
  if (/^nama(_lengkap)?$/.test(k)) return 'Budi Santoso';
  if (/(^|_)nik($|_)/.test(k)) return '3201010101900001';
  if (k.includes('lahir')) return 'Kota Contoh, 12 Mei 1990';
  if (k.includes('alamat')) return 'Jl. Melati No. 12';
  if (k.includes('tempat_kerja')) return 'PT Contoh Sejahtera';
  return f.label ? `Contoh ${f.label}` : 'Contoh isian';
}

const DOTS = '………………………';

// Pilihan dicetak sebagai kotak centang. "X (Baru)" + "X (Perpanjang)" digabung satu baris.
// Lebih dari 6 pilihan dibuat dua kolom, diisi per kolom.
function Checks({ options, selected, other = '' }: { options: string[]; selected: string; other?: string }) {
  const ck = (on: boolean) => (
    <span style={{ fontFamily: '"DejaVu Sans", Arial, sans-serif', fontSize: '10pt' }}>{on ? '☑' : '☐'}</span>
  );
  const parts: { label: string; subs: { name: string; full: string }[] | null }[] = [];
  const groups: Record<string, number> = {};
  options.forEach((o) => {
    const m = o.match(/^(.+?) \((Baru|Perpanjang)\)$/);
    if (m) {
      if (!(m[1] in groups)) {
        groups[m[1]] = parts.length;
        parts.push({ label: m[1], subs: [] });
      }
      parts[groups[m[1]]].subs!.push({ name: m[2], full: o });
    } else {
      parts.push({ label: o, subs: null });
    }
  });

  const nodes = parts.map((p) => {
    if (p.subs) {
      return (
        <span key={p.label} style={{ whiteSpace: 'nowrap' }}>
          {ck(p.subs.some((x) => x.full === selected))} {p.label}
          {p.subs.map((x) => (
            <span key={x.full} style={{ marginLeft: 8 }}>{ck(x.full === selected)} {x.name}</span>
          ))}
        </span>
      );
    }
    const label = p.label === 'Surat Keterangan Lainnya'
      ? `Surat Keterangan ${p.label === selected && other.trim() ? other : DOTS}`
      : p.label;
    return <span key={p.label} style={{ whiteSpace: 'nowrap' }}>{ck(p.label === selected)} {label}</span>;
  });

  if (nodes.length <= 6) return <>{nodes.map((n, i) => <span key={i} style={{ marginRight: 14 }}>{n}</span>)}</>;
  const half = Math.ceil(nodes.length / 2);
  return (
    <div style={{ display: 'grid', gridAutoFlow: 'column', gridTemplateRows: `repeat(${half}, auto)`, gridTemplateColumns: '1fr 1fr', columnGap: 8, rowGap: 2, fontSize: '11pt' }}>
      {nodes.map((n, i) => <div key={i}>{n}</div>)}
    </div>
  );
}

export default function TemplatePreview({ fields, blocks, onClose }: { fields: TField[]; blocks: TBlock[]; onClose: () => void }) {
  const [mark, setMark] = useState(true);
  const [lh, setLh] = useState<Lh>({});
  const [style, setStyle] = useState<KopStyle>(KOP_DEFAULTS);

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  useEffect(() => {
    api
      .get('/letterhead')
      .then((res) => {
        setLh({ name: res.data.letterhead?.name || '', ...(res.data.letterhead || {}) });
        setStyle(mergeStyle(res.data.style));
      })
      .catch(() => { /* pakai contoh */ });
  }, []);

  const L = withSamples(lh);
  const now = new Date();
  const today = fmtDate(now);
  const values: Record<string, string> = {};
  for (const f of fields) if (f.key) values[f.key] = sample(f);
  Object.assign(values, {
    nomor_surat: `001/RT ${L.rt_number}-RW ${L.rw_number}/S.Ket/${ROMAWI[now.getMonth()]}/${now.getFullYear()}`,
    tanggal_surat: today,
    rt: L.rt_number,
    rw: L.rw_number,
    kelurahan: L.village,
    kecamatan: L.district,
    kota: L.city,
    provinsi: L.province,
    alamat_rt: L.address,
    penandatangan: L.signer_name,
    jabatan_penandatangan: L.signer_title || `Ketua RT ${L.rt_number}`,
  });

  const fill = (text: string): ReactNode[] => {
    const out: ReactNode[] = [];
    let last = 0;
    let n = 0;
    for (const m of text.matchAll(/\{\{\s*([a-z0-9_]+)\s*\}\}/gi)) {
      const at = m.index ?? 0;
      if (at > last) out.push(text.slice(last, at));
      const k = m[1];
      if (k in values) {
        out.push(<span key={n++} style={mark ? { background: '#fef08a' } : undefined}>{values[k]}</span>);
      } else {
        out.push(<span key={n++} style={{ background: '#fecaca', color: '#991b1b' }}>{`{{${k}}}`}</span>);
      }
      last = at + m[0].length;
    }
    if (last < text.length) out.push(text.slice(last));
    return out;
  };

  const choiceOf = (key: string) => fields.find((f) => f.key === key && isChoice(f));

  // Isian pilihan yang berdiri sendiri di satu baris paragraf dicetak di sana, bukan di tabel.
  const inline = new Set<string>();
  for (const b of blocks) {
    if (b.type !== 'paragraph') continue;
    for (const line of b.text.split(/\r?\n/)) {
      const k = standalone(line);
      if (k && choiceOf(k)) inline.add(k);
    }
  }

  const hasPlace = fields.some((f) => f.key === 'tempat_lahir');
  // Isian "xxx_lain" / "xxx_lainnya" yang melengkapi pilihan "...lainnya" ditulis di baris pilihannya, bukan di daftar.
  const absorbed = new Set<string>();
  fields.forEach((f) => {
    if (!isChoice(f) || !optsOf(f).some((o) => /lainnya$/i.test(o))) return;
    const k = [`${f.key}_lain`, `${f.key}_lainnya`].find((x) => fields.some((g) => g.key === x));
    if (k) absorbed.add(k);
  });
  const hasDate = fields.some((f) => f.key === 'tanggal_lahir');

  const paragraph = (text: string, i: number) => {
    const out: ReactNode[] = [];
    let buf: string[] = [];
    const flush = () => {
      if (buf.length) {
        out.push(<p key={`p${out.length}`} style={{ whiteSpace: 'pre-line', margin: '0 0 8px' }}>{fill(buf.join('\n'))}</p>);
        buf = [];
      }
    };
    for (const line of text.split(/\r?\n/)) {
      const k = standalone(line);
      const f = k ? choiceOf(k) : undefined;
      const mk = line.match(/^(>>|>\||\^\^|~)(.*)$/);
      if (mk) {
        flush();
        const st: Record<string, CSSProperties> = {
          '>>': { textAlign: 'right', margin: '0 0 6px' },
          '>|': { width: '50%', marginLeft: '50%', textAlign: 'center' },
          '^^': { textAlign: 'center', fontSize: '9pt', fontStyle: 'italic', marginTop: 14 },
          '~': { textIndent: '36pt', margin: '0 0 8px' },
        };
        out.push(<div key={`m${out.length}`} style={st[mk[1]]}>{fill(mk[2].trim())}</div>);
      } else if (f) {
        flush();
        out.push(
          <div key={`c${out.length}`} style={{ margin: '4px 0 10px' }}>
            <Checks options={optsOf(f)} selected={optsOf(f)[0]} />
          </div>
        );
      } else {
        buf.push(line);
      }
    }
    flush();
    return <div key={i}>{out}</div>;
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 overflow-y-auto p-4" onClick={onClose}>
      <div className="max-w-[860px] mx-auto" onClick={(e) => e.stopPropagation()}>
        <div className="rounded-xl bg-white dark:bg-slate-900 p-3 mb-3 flex flex-wrap items-center gap-3">
          <h2 className="font-semibold text-lg">Pratinjau surat</h2>
          <label className="flex items-center gap-1 text-sm">
            <input type="checkbox" checked={mark} onChange={(e) => setMark(e.target.checked)} /> Sorot bagian yang berubah
          </label>
          <button type="button" onClick={onClose} className="ml-auto inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-sm hover:bg-slate-50 dark:hover:bg-slate-800">
            <X size={16} /> Tutup
          </button>
          <p className="basis-full text-xs text-slate-500">
            Isian warga memakai data contoh. Kop dan tanda tangan memakai data dan tampilan dari menu Kop &amp; Penandatangan (yang masih kosong diisi contoh). Warna merah berarti placeholder belum punya isian. Hasil PDF sebenarnya dirender server, jadi bisa sedikit berbeda.
          </p>
        </div>

        <div
          className="bg-white text-black shadow-xl mx-auto"
          style={{ width: '100%', maxWidth: 794, minHeight: 600, padding: '48px 56px', fontFamily: '"Times New Roman", serif', fontSize: '12pt', lineHeight: 1.5 }}
        >
          {blocks.map((b, i) => {
            if (b.type === 'kop') return <KopHeader key={i} lh={L} style={style} />;

            if (b.type === 'title') {
              const [first, ...rest] = b.text.split(/\r?\n/);
              const sub = rest.join('\n').trim();
              return (
                <div key={i}>
                  <h2 style={{ textAlign: 'center', textDecoration: 'underline', letterSpacing: 2, fontSize: '13pt', fontWeight: 'bold', margin: '12px 0 2px' }}>
                    {fill(first)}
                  </h2>
                  {sub && <div style={{ textAlign: 'center', fontSize: '11pt', marginBottom: 14, whiteSpace: 'pre-line' }}>{fill(sub)}</div>}
                </div>
              );
            }

            if (b.type === 'paragraph') return paragraph(b.text, i);

            if (b.type === 'fields_table') {
              return (
                <table key={i} style={{ margin: '4px 0 8px', width: '100%', borderCollapse: 'collapse' }}>
                  <tbody>
                    {fields.filter((f) => f.type !== 'file' && f.key && !inline.has(f.key) && !absorbed.has(f.key) && !(f.key === 'tanggal_lahir' && hasPlace)).map((f) => {
                      const birth = f.key === 'tempat_lahir' && hasDate;
                      const spaced = f.key === 'nama_lengkap' || f.key === 'alamat';
                      const label = birth ? 'Tempat & Tanggal Lahir' : f.key === 'nama_lengkap' ? 'Nama' : f.key === 'alamat' ? 'Alamat' : f.label;
                      const bx: CSSProperties = { border: '1px solid #000', padding: '0 6px', fontSize: '10pt' };
                      return (
                        <tr key={f.key}>
                          <td style={{ padding: '2px 6px', verticalAlign: 'top', width: '30%', letterSpacing: spaced ? 6 : undefined }}>- {label}</td>
                          <td style={{ padding: '2px 0', verticalAlign: 'top', width: 8 }}>:</td>
                          <td style={{ padding: '2px 6px', verticalAlign: 'top' }}>
                            {birth ? (
                              <table style={{ borderCollapse: 'collapse' }}>
                                <tbody>
                                  <tr>
                                    <td style={{ paddingRight: 8 }}>Kota Contoh</td>
                                    {([['TGL', '12', 24], ['BLN', '05', 24], ['THN', '1990', 40]] as [string, string, number][]).flatMap(([k, v, w]) => [
                                      <td key={k} style={{ ...bx, fontWeight: 'bold' }}>{k}</td>,
                                      <td key={k + 'v'} style={{ ...bx, textAlign: 'center', width: w }}>{v}</td>,
                                      <td key={k + 's'} style={{ width: 6 }} />,
                                    ])}
                                  </tr>
                                </tbody>
                              </table>
                            ) : isChoice(f) ? (
                              <Checks options={optsOf(f)} selected={optsOf(f)[0]} />
                            ) : (
                              <span style={{ ...(mark ? { background: '#fef08a' } : {}), fontWeight: f.key === 'nama_lengkap' ? 'bold' : undefined }}>{values[f.key]}</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              );
            }

            return <SignBlock key={i} lh={L} style={style} date={today} />;
          })}
          <p style={{ marginTop: 32, fontSize: '8pt', color: '#444', textAlign: 'center' }}>
            Kode verifikasi dan QR dibuat otomatis saat surat terbit.
          </p>
        </div>
      </div>
    </div>
  );
}
