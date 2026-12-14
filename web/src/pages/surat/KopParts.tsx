import { KOP_DEFAULTS, SCALE, LINE, SIGN_SPACE, type KopStyle } from './KopPreview';

export type Lh = Record<string, string>;

export const SAMPLE_LH: Lh = {
  name: 'NAMA ORGANISASI RT',
  rt_number: '03',
  rw_number: '05',
  address: 'Jl. Contoh No. 1',
  village: 'Contoh',
  district: 'Contoh',
  city: 'Kota Contoh',
  province: 'Provinsi Contoh',
  postal_code: '12345',
  signer_name: 'Nama Ketua RT',
  rw_signer_name: 'Nama Ketua RW',
};

export const mergeStyle = (s: unknown): KopStyle => ({ ...KOP_DEFAULTS, ...((s as Partial<KopStyle>) || {}) });

// Isian asli dipakai bila terisi; yang kosong memakai contoh.
export const withSamples = (lh: Lh): Lh => {
  const out: Lh = { ...SAMPLE_LH };
  Object.entries(lh).forEach(([k, v]) => { if (String(v ?? '').trim()) out[k] = String(v).trim(); });
  return out;
};

export function KopHeader({ lh, style }: { lh: Lh; style: KopStyle }) {
  const m = SCALE[style.scale];
  const pt = (n: number) => `${Math.round(n * m * 2) / 2}pt`;
  const f = (k: string) => (lh[k] || '').trim();
  const head = `RT ${f('rt_number') || '-'} / RW ${f('rw_number') || '-'}`;
  const line1 = `RUKUN TETANGGA ${f('rt_number') || '-'} DAN RUKUN WARGA ${f('rw_number') || '-'}`;
  const line2 = [f('village') && `KELURAHAN ${f('village')}`, f('district') && `KECAMATAN ${f('district')}`, f('city')]
    .filter(Boolean).join(' ').toUpperCase();
  const kodePos = f('postal_code') ? `Kode Pos ${f('postal_code')}` : '';
  const addr = [
    f('address'),
    f('village') ? `Kel. ${f('village')}` : '',
    f('district') ? `Kec. ${f('district')}` : '',
    f('city'),
    f('province'),
    f('postal_code'),
  ].filter(Boolean).join(', ');

  return (
    <div style={{ textAlign: style.align, borderBottom: LINE[style.line], paddingBottom: 8, marginBottom: 16 }}>
      {style.model === 'resmi' ? (
        <>
          <div style={{ fontSize: pt(15), fontWeight: 'bold' }}>{line1}</div>
          {line2 && <div style={{ fontSize: pt(15), fontWeight: 'bold' }}>{line2}</div>}
          {kodePos && <div style={{ fontSize: pt(12), fontWeight: 'bold' }}>{kodePos}</div>}
        </>
      ) : (
        <>
          {style.show_org && <div style={{ fontSize: pt(11) }}>{(f('name') || 'NAMA ORGANISASI').toUpperCase()}</div>}
          <div style={{ fontSize: pt(15), fontWeight: 'bold' }}>{head}</div>
          <div style={{ fontSize: pt(10) }}>{addr}</div>
        </>
      )}
    </div>
  );
}

export function SignBlock({ lh, style, date }: { lh: Lh; style: KopStyle; date: string }) {
  const f = (k: string) => (lh[k] || '').trim();
  const formal = style.sign_style === 'formal';
  const space = SIGN_SPACE[style.sign_space];
  const rwTitle = (f('rw_signer_title') || `Ketua RW ${f('rw_number')}`).trim();
  const rtTitle = (f('signer_title') || `Ketua RT ${f('rt_number')}`).trim();
  const place = `${f('city') ? f('city') + ', ' : ''}${date}`;

  const cell = (top: string, title: string, name: string) => (
    <td style={{ width: '50%', textAlign: 'center', verticalAlign: 'top', padding: '0 8px' }}>
      <div>{top}</div>
      <div style={formal ? { fontWeight: 'bold' } : undefined}>{formal ? title.toUpperCase() : title}</div>
      <div style={{ height: space }} />
      {formal ? (
        <>
          <div style={{ borderTop: '1px solid #000', margin: '0 8%' }} />
          <div>({name.toUpperCase()})</div>
        </>
      ) : (
        <div style={{ fontWeight: 'bold', textDecoration: 'underline' }}>{name}</div>
      )}
    </td>
  );

  return (
    <table style={{ width: '100%', marginTop: 24, borderCollapse: 'collapse' }}>
      <tbody>
        <tr>
          {cell('Mengetahui,', rwTitle, f('rw_signer_name') || '..........')}
          {cell(place, rtTitle, f('signer_name') || '..........')}
        </tr>
      </tbody>
    </table>
  );
}
