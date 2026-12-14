import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api', // Ubah lewat web/.env (VITE_API_URL)
  headers: {
    'Accept': 'application/json',
    'Content-Type': 'application/json',
  },
});

// Otomatis menyisipkan token jika user sudah login
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Langganan berakhir: arahkan ke halaman perpanjangan
api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (
      error.response?.status === 402 &&
      error.response?.data?.code === 'subscription_expired' &&
      !window.location.pathname.startsWith('/langganan')
    ) {
      if (window.confirm('Langganan sudah berakhir. Data bisa dilihat dan diunduh, tetapi tidak bisa ditambah atau diubah. Perpanjang sekarang?')) {
        window.location.href = '/langganan';
      }
    }
    return Promise.reject(error);
  }
);
