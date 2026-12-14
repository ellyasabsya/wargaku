export type FieldType = 'text' | 'textarea' | 'date' | 'select' | 'radio' | 'checkbox' | 'file';
export type BlockType = 'kop' | 'title' | 'paragraph' | 'fields_table' | 'signature';

export interface TField { key: string; label: string; type: FieldType; required: boolean; optionsText: string }
export interface TBlock { type: BlockType; text: string }

export interface ApiField { key: string; label: string; type: FieldType; required?: boolean | null; options?: string[] | null }
export interface ApiBlock { type: BlockType; text?: string | null }
export interface ApiVersion {
  id: number; version: number; status: string; number_format?: string | null;
  schema: { fields: ApiField[] }; layout: { blocks: ApiBlock[] };
}
export interface ScanDraft {
  name?: string | null;
  schema: { fields: ApiField[] };
  layout: { blocks: ApiBlock[] };
  warnings?: string[];
}

export const RESERVED = [
  'nomor_surat', 'tanggal_surat', 'rt', 'rw', 'kelurahan', 'kecamatan',
  'kota', 'provinsi', 'alamat_rt', 'penandatangan', 'jabatan_penandatangan',
];

export const FIELD_TYPES: { value: FieldType; label: string }[] = [
  { value: 'text', label: 'Teks singkat' },
  { value: 'textarea', label: 'Teks panjang' },
  { value: 'date', label: 'Tanggal' },
  { value: 'select', label: 'Pilihan (dropdown)' },
  { value: 'radio', label: 'Pilihan (radio)' },
  { value: 'checkbox', label: 'Centang' },
  { value: 'file', label: 'Unggah berkas' },
];

export const BLOCK_LABELS: Record<BlockType, string> = {
  kop: 'Kop surat (otomatis dari data RT)',
  title: 'Judul',
  paragraph: 'Paragraf',
  fields_table: 'Tabel isian (otomatis dari daftar isian)',
  signature: 'Tanda tangan (otomatis dari data RT)',
};

export const TEXT_BLOCKS: BlockType[] = ['title', 'paragraph'];
export const DEFAULT_NUMBER_FORMAT = '{no}/RT{rt}/RW{rw}/{bulan_romawi}/{tahun}';

export function toField(f: ApiField): TField {
  return {
    key: f.key || '',
    label: f.label || '',
    type: f.type || 'text',
    required: !!f.required,
    optionsText: (f.options || []).join('\n'),
  };
}

export function toBlock(b: ApiBlock): TBlock {
  return { type: b.type, text: b.text || '' };
}

export function blankField(): TField {
  return { key: '', label: '', type: 'text', required: true, optionsText: '' };
}

export function toKey(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/^[^a-z]+/, '').slice(0, 40);
}

export function errMsg(e: unknown, fallback: string): string {
  const r = (e as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } })?.response?.data;
  if (r?.errors) {
    const all = Object.values(r.errors).flat().join(' ');
    if (all) return all;
  }
  return r?.message || fallback;
}

export function unknownPlaceholders(blocks: TBlock[], fields: TField[]): string[] {
  const known = new Set<string>([...RESERVED, ...fields.map((f) => f.key).filter(Boolean)]);
  const unknown = new Set<string>();
  for (const b of blocks) {
    if (!TEXT_BLOCKS.includes(b.type)) continue;
    for (const m of b.text.matchAll(/\{\{\s*([a-z0-9_]+)\s*\}\}/gi)) {
      if (!known.has(m[1])) unknown.add(m[1]);
    }
  }
  return [...unknown];
}

export function validateDraft(name: string | null, fields: TField[], blocks: TBlock[]): string | null {
  if (name !== null && !name.trim()) return 'Nama template wajib diisi.';
  if (fields.length < 1) return 'Minimal harus ada satu isian.';
  if (blocks.length < 1) return 'Minimal harus ada satu blok surat.';
  const seen = new Set<string>();
  for (const f of fields) {
    if (!f.key || !f.label.trim()) return 'Setiap isian harus punya label dan key.';
    if (RESERVED.includes(f.key)) return `Key "${f.key}" sudah dipakai sistem. Ganti dengan key lain.`;
    if (seen.has(f.key)) return `Key "${f.key}" dipakai dua kali.`;
    seen.add(f.key);
    if ((f.type === 'select' || f.type === 'radio') && !f.optionsText.trim()) {
      return `Isian "${f.label}" bertipe pilihan, jadi pilihannya wajib diisi.`;
    }
  }
  return null;
}

export function toPayload(fields: TField[], blocks: TBlock[], numberFormat: string) {
  return {
    schema: {
      fields: fields.map((f) => ({
        key: f.key,
        label: f.label.trim(),
        type: f.type,
        required: f.required,
        options: f.type === 'select' || f.type === 'radio'
          ? f.optionsText.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 30)
          : null,
      })),
    },
    layout: {
      blocks: blocks.map((b) => (TEXT_BLOCKS.includes(b.type) ? { type: b.type, text: b.text } : { type: b.type })),
    },
    number_format: numberFormat.trim() || undefined,
  };
}
