import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ZoomIn, ZoomOut, Maximize } from 'lucide-react';

export type KopStyle = {
  align: 'center' | 'left';
  scale: 'small' | 'normal' | 'large';
  line: 'none' | 'single' | 'thick' | 'double';
  show_org: boolean;
  sign_space: 'small' | 'normal' | 'large';
  model: 'resmi' | 'ringkas';
  sign_style: 'formal' | 'klasik';
};

export const KOP_DEFAULTS: KopStyle = { model: 'resmi', align: 'center', scale: 'normal', line: 'double', show_org: true, sign_space: 'normal', sign_style: 'formal' };

// Tabel ini harus sama dengan api/app/Support/KopStyle.php.
export const SCALE = { small: 0.9, normal: 1, large: 1.2 };
export const LINE = { none: 'none', single: '2px solid #000', thick: '4px solid #000', double: '4px double #000' };
export const SIGN_SPACE = { small: 45, normal: 70, large: 100 };

const PAGE_W = 794;
const PAGE_H = 1123;

const fmtDate = (d: Date) => d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

export default function KopPreview({ form, orgName, style }: { form: Record<string, string>; orgName: string; style: KopStyle }) {
  const box = useRef<HTMLDivElement>(null);
  const [z, setZ] = useState(0.6);
  const [pos, setPos] = useState({ x: 12, y: 12 });
  const zr = useRef(z);
  const pr = useRef(pos);
  zr.current = z;
  pr.current = pos;
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);

  const fit = useCallback(() => {
    const w = box.current?.clientWidth || 600;
    const nz = Math.min(1, (w - 24) / PAGE_W);
    setZ(nz);
    setPos({ x: (w - PAGE_W * nz) / 2, y: 12 });
  }, []);

  const touched = useRef(false);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    fit();
    const ro = new ResizeObserver(() => { if (!touched.current) fit(); });
    ro.observe(el);
    return () => ro.disconnect();
  }, [fit]);

  const zoomAt = (factor: number, cx: number, cy: number) => {
    touched.current = true;
    const nz = Math.min(3, Math.max(0.25, zr.current * factor));
    const k = nz / zr.current;
    setPos({ x: cx - (cx - pr.current.x) * k, y: cy - (cy - pr.current.y) * k });
    setZ(nz);
  };

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const h = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAt(e.deltaY < 0 ? 1.1 : 1 / 1.1, e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener('wheel', h, { passive: false });
    return () => el.removeEventListener('wheel', h);
  }, []);

  const zoomCenter = (factor: number) => {
    const el = box.current;
    if (el) zoomAt(factor, el.clientWidth / 2, el.clientHeight / 2);
  };

  const m = SCALE[style.scale];
  const pt = (n: number) => `${Math.round(n * m * 2) / 2}pt`;
  const f = (k: string) => (form[k] || '').trim();

  const head = `RT ${f('rt_number') || '-'} / RW ${f('rw_number') || '-'}`;
  const addr = [
    f('address'),
    f('village') ? `Kel. ${f('village')}` : '',
    f('district') ? `Kec. ${f('district')}` : '',
    f('city'),
    f('province'),
    f('postal_code'),
  ].filter(Boolean).join(', ');

  const rwTitle = (f('rw_signer_title') || `Ketua RW ${f('rw_number')}`).trim();
  const rtTitle = (f('signer_title') || `Ketua RT ${f('rt_number')}`).trim();
  const place = `${f('city') ? f('city') + ', ' : ''}${fmtDate(new Date())}`;
  const space = SIGN_SPACE[style.sign_space];
  const formal = style.sign_style === 'formal';
  const line1 = `RUKUN TETANGGA ${f('rt_number') || '-'} DAN RUKUN WARGA ${f('rw_number') || '-'}`;
  const line2 = [f('village') && `KELURAHAN ${f('village')}`, f('district') && `KECAMATAN ${f('district')}`, f('city')]
    .filter(Boolean).join(' ').toUpperCase();
  const kodePos = f('postal_code') ? `Kode Pos ${f('postal_code')}` : '';
  const signName = (n: string) => formal ? (
    <>
      <div style={{ borderTop: '1px solid #000', margin: '0 8%' }} />
      <div>({n.toUpperCase()})</div>
    </>
  ) : (
    <div style={{ fontWeight: 'bold', textDecoration: 'underline' }}>{n}</div>
  );

  const btn = 'p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700';

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 p-4">
      <div className="flex items-center gap-2 mb-3">
        <h2 className="text-lg font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300 mr-auto">Pratinjau surat</h2>
        <span className="text-xs text-slate-500 w-12 text-right">{Math.round(z * 100)}%</span>
        <button type="button" className={btn} onClick={() => zoomCenter(1 / 1.2)} title="Perkecil"><ZoomOut size={16} /></button>
        <button type="button" className={btn} onClick={() => zoomCenter(1.2)} title="Perbesar"><ZoomIn size={16} /></button>
        <button type="button" className={btn} onClick={() => { touched.current = false; fit(); }} title="Pas lebar"><Maximize size={16} /></button>
      </div>

      <div
        ref={box}
        className="relative overflow-hidden rounded-lg bg-slate-200 dark:bg-slate-950 cursor-grab active:cursor-grabbing"
        style={{ height: 'clamp(360px, calc(100vh - 17rem), 720px)', touchAction: 'none' }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          touched.current = true;
          drag.current = { x: e.clientX, y: e.clientY, px: pr.current.x, py: pr.current.y };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (d) setPos({ x: d.px + e.clientX - d.x, y: d.py + e.clientY - d.y });
        }}
        onPointerUp={() => { drag.current = null; }}
        onPointerCancel={() => { drag.current = null; }}
      >
        <div
          className="absolute left-0 top-0 bg-white text-black shadow-xl select-none"
          style={{
            width: PAGE_W,
            height: PAGE_H,
            boxSizing: 'border-box',
            padding: '48px 56px',
            transform: `translate(${pos.x}px, ${pos.y}px) scale(${z})`,
            transformOrigin: '0 0',
            fontFamily: '"Times New Roman", Times, serif',
            fontSize: '12pt',
            lineHeight: 1.5,
          }}
        >
          <div style={{ textAlign: style.align, borderBottom: LINE[style.line], paddingBottom: 8, marginBottom: 16 }}>
            {style.model === 'ringkas' && style.show_org && <div style={{ fontSize: pt(11) }}>{(orgName || 'NAMA ORGANISASI').toUpperCase()}</div>}
            {style.model === 'resmi' ? (
              <>
                <div style={{ fontSize: pt(15), fontWeight: 'bold' }}>{line1}</div>
                {line2 && <div style={{ fontSize: pt(15), fontWeight: 'bold' }}>{line2}</div>}
                {kodePos && <div style={{ fontSize: pt(12), fontWeight: 'bold' }}>{kodePos}</div>}
              </>
            ) : (
              <div style={{ fontSize: pt(15), fontWeight: 'bold' }}>{head}</div>
            )}
            {style.model === 'ringkas' && <div style={{ fontSize: pt(10) }}>{addr || 'Alamat belum diisi'}</div>}
          </div>

          <h2 style={{ textAlign: 'center', textDecoration: 'underline', fontSize: '13pt', fontWeight: 'bold', margin: '12px 0' }}>SURAT KETERANGAN</h2>
          <p style={{ margin: '0 0 8px' }}>Yang bertanda tangan di bawah ini, Ketua {head}, menerangkan bahwa:</p>
          <table style={{ margin: '4px 0 8px' }}>
            <tbody>
              {[['Nama Lengkap', 'Budi Santoso'], ['NIK', '3201010101900001'], ['Alamat', 'Jl. Melati No. 12']].map(([a, b]) => (
                <tr key={a}>
                  <td style={{ padding: '2px 6px', verticalAlign: 'top' }}>{a}</td>
                  <td style={{ padding: '2px 6px', verticalAlign: 'top' }}>: {b}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p style={{ margin: '0 0 8px' }}>Demikian surat ini dibuat untuk dipergunakan sebagaimana mestinya.</p>

          <table style={{ width: '100%', marginTop: 24, borderCollapse: 'collapse' }}>
            <tbody>
              <tr>
                <td style={{ width: '50%', textAlign: 'center', verticalAlign: 'top', padding: '0 8px' }}>
                  <div>Mengetahui,</div>
                  <div style={formal ? { fontWeight: 'bold' } : undefined}>{formal ? rwTitle.toUpperCase() : rwTitle}</div>
                  <div style={{ height: space }} />
                  {signName(f('rw_signer_name') || '..........')}
                </td>
                <td style={{ width: '50%', textAlign: 'center', verticalAlign: 'top', padding: '0 8px' }}>
                  <div>{place}</div>
                  <div style={formal ? { fontWeight: 'bold' } : undefined}>{formal ? rtTitle.toUpperCase() : rtTitle}</div>
                  <div style={{ height: space }} />
                  {signName(f('signer_name') || '..........')}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <p className="mt-2 text-xs text-slate-500">
        Roda mouse untuk zoom, tarik untuk menggeser. Isi surat hanya contoh. Margin halaman PDF diatur Dompdf, jadi bisa sedikit berbeda dari pratinjau.
      </p>
    </div>
  );
}
