import { useCallback, useEffect, useState } from 'react';
import { api } from './api';

export type Trx = {
  key: string;
  type: 'in' | 'out';
  date: string;
  ref: string;
  name: string;
  desc: string;
  method: string;
  status: string;
  amount: number;
  withdrawal_id: number | null;
  note: string | null;
  by: string | null;
};

export type Ringkasan = {
  total_in: number;
  total_out: number;
  balance: number;
  pending: number;
  month_in: number;
  month_out: number;
};

export type Filter = { type: string; method: string; status: string; from: string; to: string; q: string };
export const FILTER_AWAL: Filter = { type: '', method: '', status: '', from: '', to: '', q: '' };

export const rupiah = (n: number) => 'Rp ' + Math.round(n || 0).toLocaleString('id-ID');
export const tgl = (s: string) =>
  s ? new Date(s).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-';

export const STATUS: Record<string, { label: string; kelas: string }> = {
  paid: { label: 'Lunas', kelas: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' },
  pending: { label: 'Menunggu', kelas: 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300' },
  failed: { label: 'Gagal', kelas: 'bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-300' },
  rejected: { label: 'Ditolak', kelas: 'bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-300' },
  expired: { label: 'Kedaluwarsa', kelas: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
  done: { label: 'Selesai', kelas: 'bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300' },
};

export const labelMetode = (m: string) =>
  m === 'midtrans' ? 'Midtrans' : m === 'withdrawal' ? 'Penarikan' : /manual|transfer/i.test(m) ? 'Transfer Manual' : m || '-';

// Tanda dan warna jumlah: hijau untuk uang masuk yang lunas, merah untuk penarikan.
export const jumlahTampil = (r: Trx) => {
  if (r.type === 'out') return { teks: '− ' + rupiah(r.amount), kelas: 'text-red-600 dark:text-red-400' };
  if (r.status === 'paid') return { teks: '+ ' + rupiah(r.amount), kelas: 'text-emerald-600 dark:text-emerald-400' };
  return { teks: rupiah(r.amount), kelas: 'text-slate-400' };
};

export type FormTarikData = {
  amount: number;
  bank_name: string;
  account_number: string;
  account_holder: string;
  note: string;
  withdrawn_at: string;
};

export function useTransaksi() {
  const [filter, setFilter] = useState<Filter>(FILTER_AWAL);
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<Trx[]>([]);
  const [meta, setMeta] = useState({ total: 0, last_page: 1 });
  const [sum, setSum] = useState<Ringkasan | null>(null);
  const [methods, setMethods] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const params = useCallback(
    (extra: Record<string, any> = {}) => {
      const p: Record<string, any> = { ...extra };
      (Object.keys(filter) as (keyof Filter)[]).forEach((k) => {
        if (filter[k]) p[k] = filter[k];
      });
      return p;
    },
    [filter]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/admin/transactions', { params: params({ page }) });
      setRows(res.data.data);
      setMeta({ total: res.data.total, last_page: res.data.last_page });
      setSum(res.data.summary);
      setMethods(res.data.methods || []);
    } catch {
      setError('Gagal memuat transaksi.');
    } finally {
      setLoading(false);
    }
  }, [params, page]);

  useEffect(() => {
    const h = setTimeout(() => {
      load();
    }, 250);
    return () => clearTimeout(h);
  }, [load]);

  const ubah = (patch: Partial<Filter>) => {
    setFilter((f) => ({ ...f, ...patch }));
    setPage(1);
  };
  const reset = () => {
    setFilter(FILTER_AWAL);
    setPage(1);
  };

  const pesanError = (e: any, cadangan: string) => {
    const errs = e.response?.data?.errors;
    return (errs ? (Object.values(errs)[0] as string[])[0] : null) || e.response?.data?.message || cadangan;
  };

  const tarik = async (f: FormTarikData): Promise<string> => {
    try {
      await api.post('/admin/withdrawals', f);
      await load();
      return '';
    } catch (e: any) {
      return pesanError(e, 'Gagal menyimpan penarikan.');
    }
  };

  const hapus = async (id: number): Promise<string> => {
    try {
      await api.delete('/admin/withdrawals/' + id);
      await load();
      return '';
    } catch (e: any) {
      return pesanError(e, 'Gagal menghapus catatan.');
    }
  };

  const ekspor = async (): Promise<string> => {
    try {
      const res = await api.get('/admin/transactions', { params: params({ per_page: 'all' }) });
      const data: Trx[] = res.data.data;

      const mod: any = await import('exceljs');
      const ExcelJS = mod.default ?? mod;
      const wb = new ExcelJS.Workbook();
      wb.creator = 'Wargaku';

      const ws = wb.addWorksheet('Transaksi', { views: [{ state: 'frozen', ySplit: 1 }] });
      ws.columns = [
        { header: 'Tanggal', key: 'tgl', width: 14, style: { numFmt: 'dd/mm/yyyy' } },
        { header: 'Jenis', key: 'jenis', width: 10 },
        { header: 'Referensi', key: 'ref', width: 34 },
        { header: 'Nama', key: 'nama', width: 30 },
        { header: 'Keterangan', key: 'ket', width: 34 },
        { header: 'Metode', key: 'metode', width: 18 },
        { header: 'Status', key: 'status', width: 14 },
        { header: 'Jumlah (Rp)', key: 'jumlah', width: 18, style: { numFmt: '#,##0;[Red]-#,##0' } },
      ];
      data.forEach((r) =>
        ws.addRow({
          tgl: new Date(r.date.slice(0, 10) + 'T00:00:00Z'),
          jenis: r.type === 'in' ? 'Masuk' : 'Keluar',
          ref: r.ref,
          nama: r.name,
          ket: r.desc,
          metode: labelMetode(r.method),
          status: STATUS[r.status]?.label ?? r.status,
          jumlah: r.type === 'in' ? r.amount : -r.amount,
        })
      );
      ws.getRow(1).eachCell((cell: any) => {
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F766E' } };
        cell.alignment = { vertical: 'middle' };
      });
      ws.getRow(1).height = 22;
      ws.autoFilter = { from: 'A1', to: 'H1' };

      const masuk = data.filter((r) => r.type === 'in' && r.status === 'paid').reduce((s, r) => s + r.amount, 0);
      const keluar = data.filter((r) => r.type === 'out').reduce((s, r) => s + r.amount, 0);
      const rs = wb.addWorksheet('Ringkasan');
      rs.columns = [{ width: 36 }, { width: 22 }];
      rs.addRow(['Ringkasan transaksi Wargaku', '']).font = { bold: true, size: 13 };
      rs.addRow(['Sesuai filter yang aktif di halaman', '']).font = { italic: true, color: { argb: 'FF64748B' } };
      rs.addRow([]);
      rs.addRow(['Uang masuk (lunas)', masuk]);
      rs.addRow(['Total penarikan', keluar]);
      const selisih = rs.addRow(['Selisih (masuk dikurangi penarikan)', masuk - keluar]);
      selisih.font = { bold: true };
      rs.addRow(['Jumlah transaksi', data.length]);
      rs.addRow(['Dibuat pada', new Date().toLocaleString('id-ID')]);
      [4, 5, 6].forEach((n) => { rs.getRow(n).getCell(2).numFmt = '#,##0'; });

      const buf = await wb.xlsx.writeBuffer();
      const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `transaksi-wargaku-${new Date().toLocaleDateString('sv-SE')}.xlsx`;
      a.click();
      URL.revokeObjectURL(a.href);
      return '';
    } catch {
      return 'Gagal mengekspor data.';
    }
  };

  return { filter, ubah, reset, page, setPage, rows, meta, sum, methods, loading, error, tarik, hapus, ekspor };
}
