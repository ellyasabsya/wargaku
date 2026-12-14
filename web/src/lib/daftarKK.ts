import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';
import { toast } from './toast';
import type { PageMeta } from '../components/Pagination';

// Daftar KK berhalaman dengan pencarian nama, NIK, atau nomor KK. Dipakai desktop dan HP.
export function useDaftarKK() {
  const [households, setHouseholds] = useState<any[]>([]);
  const [meta, setMeta] = useState<PageMeta | null>(null);
  const [page, setPage] = useState(1);
  const [cari, setCari] = useState('');
  const [q, setQ] = useState('');
  const [muat, setMuat] = useState(true);
  const urutan = useRef(0);

  // Tunggu pengguna berhenti mengetik sebelum mencari
  useEffect(() => {
    const t = setTimeout(() => {
      if (cari.trim() !== q) { setQ(cari.trim()); setPage(1); }
    }, 350);
    return () => clearTimeout(t);
  }, [cari, q]);

  const muatUlang = useCallback(async () => {
    const ke = ++urutan.current;
    try {
      const res = await api.get('/households', { params: { page, q: q || undefined } });
      if (ke !== urutan.current) return; // jawaban lama diabaikan
      const list = res.data.data || [];
      if (list.length === 0 && page > 1) { setPage(page - 1); return; }
      setHouseholds(list);
      setMeta(res.data.meta);
    } catch (error) {
      console.error('Gagal mengambil data', error);
      toast.error('Gagal mengambil data warga.');
    } finally {
      if (ke === urutan.current) setMuat(false);
    }
  }, [page, q]);

  useEffect(() => { muatUlang(); }, [muatUlang]);

  return { households, meta, setPage, cari, setCari, q, muat, muatUlang };
}

// Anggota yang cocok dengan pencarian (selain kepala keluarga yang sudah tampil)
export function anggotaCocok(h: any, q: string): any[] {
  if (!q) return [];
  const k = q.toLowerCase();
  return (h.residents ?? []).filter((r: any) => String(r.name ?? '').toLowerCase().includes(k) || String(r.nik ?? '').includes(k));
}
