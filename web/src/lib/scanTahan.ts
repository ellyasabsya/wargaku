// Perlindungan scan: foto disimpan di perangkat (IndexedDB) selama 1 jam supaya scan yang
// terputus oleh refresh bisa dilanjutkan tanpa foto ulang dan tanpa memotong kuota dua kali.
import { api } from './api';

const NAMA_DB = 'wargaku-scan';
const TOKO = 'scan';
const BATAS = 60 * 60 * 1000;

export type ScanTertunda = { id: string; jenis: 'kk' | 'surat'; nama: string; tipe: string; blob: Blob | null; hasil?: any; ts: number };

let idLanjut: string | null = null;
const diklaim = new Set<string>();

// Dipanggil sebelum melanjutkan scan lama, supaya nomor scan yang sama dipakai lagi.
export const lanjutkanDenganId = (id: string) => { idLanjut = id; };
export function klaimLanjut(id: string): boolean {
  if (diklaim.has(id)) return false;
  diklaim.add(id);
  return true;
}

export function buatIdScan(): string {
  if (idLanjut) { const i = idLanjut; idLanjut = null; return i; }
  const c: any = typeof crypto !== 'undefined' ? crypto : null;
  const u = c && c.randomUUID ? c.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  return String(u).replace(/[^A-Za-z0-9_-]/g, '');
}

function buka(): Promise<IDBDatabase> {
  return new Promise((ok, gagal) => {
    const r = indexedDB.open(NAMA_DB, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore(TOKO, { keyPath: 'id' }); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => gagal(r.error);
  });
}

async function pakai<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  try {
    const db = await buka();
    return await new Promise<T | null>((ok) => {
      const t = db.transaction(TOKO, mode);
      const r = fn(t.objectStore(TOKO));
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ok(null);
      t.onabort = () => ok(null);
    });
  } catch { return null; }
}

async function semua(): Promise<ScanTertunda[]> {
  const r = await pakai<any[]>('readonly', (s) => s.getAll());
  return (r || []) as ScanTertunda[];
}

export async function simpanScan(jenis: 'kk' | 'surat', id: string, file: File): Promise<void> {
  await pakai('readwrite', (s) => s.put({ id, jenis, nama: file.name, tipe: file.type, blob: file, ts: Date.now() }));
}

export async function simpanHasil(id: string, hasil: any): Promise<void> {
  const r = (await semua()).find((x) => x.id === id);
  const dasar = r || { id, jenis: 'kk' as const, nama: '', tipe: '' };
  await pakai('readwrite', (s) => s.put({ ...dasar, hasil, blob: null, ts: Date.now() }));
}

export async function hapusScan(id: string): Promise<void> {
  await pakai('readwrite', (s) => s.delete(id));
}

export async function hapusScanJenis(jenis: 'kk' | 'surat'): Promise<void> {
  for (const r of (await semua()).filter((x) => x.jenis === jenis)) await hapusScan(r.id);
}

export async function scanTertunda(jenis: 'kk' | 'surat'): Promise<ScanTertunda | null> {
  const sekarang = Date.now();
  const daftar = (await semua()).filter((r) => r.jenis === jenis);
  const hidup: ScanTertunda[] = [];
  for (const r of daftar) {
    if (sekarang - r.ts <= BATAS) hidup.push(r);
    else await hapusScan(r.id);
  }
  hidup.sort((a, b) => b.ts - a.ts);
  return hidup[0] || null;
}

// Kirim scan. Jawaban 202 berarti server masih memproses scan dengan nomor yang sama,
// jadi kirim ulang tiap 4 detik (maksimal sekitar 3 menit) sampai hasilnya ada.
export async function postTunggu(url: string, data: any, config?: any) {
  for (let i = 0; i < 45; i++) {
    const res = await api.post(url, data, config);
    if (res.status !== 202) return res;
    await new Promise((r) => setTimeout(r, 4000));
  }
  throw new Error('Scan masih diproses. Coba lagi sebentar lagi.');
}
