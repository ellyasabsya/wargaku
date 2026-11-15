export const STATUS: Record<string, { label: string; cls: string }> = {
  diajukan: { label: 'Diajukan', cls: 'bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300' },
  diproses: { label: 'Diproses', cls: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300' },
  perlu_perbaikan: { label: 'Perlu perbaikan', cls: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300' },
  disetujui: { label: 'Disetujui', cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' },
  ditolak: { label: 'Ditolak', cls: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300' },
};

export const STATUS_FILTERS = [
  { key: '', label: 'Semua' },
  { key: 'diajukan', label: 'Diajukan' },
  { key: 'diproses', label: 'Diproses' },
  { key: 'perlu_perbaikan', label: 'Perlu perbaikan' },
  { key: 'disetujui', label: 'Disetujui' },
  { key: 'ditolak', label: 'Ditolak' },
];
