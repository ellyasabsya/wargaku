import { useRef } from 'react';
import { Camera } from 'lucide-react';

// Aturan baku: setiap tempat unggah foto wajib punya tombol kamera ini
// berdampingan dengan pilihan galeri/file.
export async function kecilkan(file: File): Promise<File> {
  if (!file.type.startsWith('image/') || file.size < 1_500_000) return file;
  try {
    const bmp = await createImageBitmap(file);
    const skala = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * skala);
    c.height = Math.round(bmp.height * skala);
    c.getContext('2d')?.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.85));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return file;
  }
}

type Props = {
  onFile: (file: File) => void;
  label?: string;
  className?: string;
  hanyaHP?: boolean;
};

export default function TombolKamera({ onFile, label = 'Ambil foto dengan kamera', className = '', hanyaHP = false }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) onFile(await kecilkan(f));
        }}
      />
      <button
        type="button"
        onClick={() => ref.current?.click()}
        className={`flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-teal-700 text-base font-bold text-white active:bg-teal-800 ${hanyaHP ? 'md:hidden' : ''} ${className}`}
      >
        <Camera size={20} /> {label}
      </button>
    </>
  );
}
