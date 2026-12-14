import { api } from './api';

const pesan = (e: any, cadangan: string): string => {
  if (e?.response?.status === 429) return 'Terlalu banyak percobaan. Tunggu satu menit lalu coba lagi.';
  const errs = e?.response?.data?.errors;
  return (errs ? (Object.values(errs)[0] as string[])[0] : null) || e?.response?.data?.message || cadangan;
};

export const kirimTautanSandi = async (email: string): Promise<string> => {
  try {
    await api.post('/forgot-password', { email });
    return '';
  } catch (e: any) {
    return pesan(e, 'Gagal mengirim tautan. Coba lagi sebentar lagi.');
  }
};

export type DataSandiBaru = { email: string; token: string; password: string; password_confirmation: string };

export const aturSandiBaru = async (f: DataSandiBaru): Promise<string> => {
  try {
    await api.post('/reset-password', f);
    return '';
  } catch (e: any) {
    return pesan(e, 'Gagal mengubah kata sandi. Coba lagi.');
  }
};
