// Draft form KK: disimpan di perangkat ini, kedaluwarsa setelah 24 jam.
const AWALAN = 'wargaku-draft-kk:';
const BATAS = 24 * 60 * 60 * 1000;
const kunci = (id: number | null) => AWALAN + (id ?? 'baru');

export type DraftKk = { ts: number; h: any; members: any[] };

export function bacaDraft(id: number | null): DraftKk | null {
  try {
    const raw = localStorage.getItem(kunci(id));
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!d || Date.now() - d.ts > BATAS) { localStorage.removeItem(kunci(id)); return null; }
    return d as DraftKk;
  } catch { return null; }
}

export function simpanDraft(id: number | null, data: { h: any; members: any[] }) {
  try { localStorage.setItem(kunci(id), JSON.stringify({ ...data, ts: Date.now() })); } catch { /* penyimpanan penuh atau diblokir */ }
}

export function hapusDraft(id: number | null) {
  try { localStorage.removeItem(kunci(id)); } catch { /* abaikan */ }
}

// Draft terbaru yang masih berlaku, supaya halaman bisa membuka form yang tadi sedang diisi.
export function cariDraftKk(): { id: number | null; ts: number } | null {
  try {
    let terbaru: { id: number | null; ts: number } | null = null;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith(AWALAN)) continue;
      let d: any = null;
      try { d = JSON.parse(localStorage.getItem(k) || 'null'); } catch { d = null; }
      if (!d || Date.now() - d.ts > BATAS) { localStorage.removeItem(k); i--; continue; }
      const sisa = k.slice(AWALAN.length);
      const id = sisa === 'baru' ? null : Number(sisa);
      if (id !== null && Number.isNaN(id)) continue;
      if (!terbaru || d.ts > terbaru.ts) terbaru = { id, ts: d.ts };
    }
    return terbaru;
  } catch { return null; }
}
