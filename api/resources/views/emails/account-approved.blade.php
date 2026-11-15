<!DOCTYPE html>
<html lang="id">
<body style="margin:0;padding:24px;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#1e293b;">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:12px;padding:32px;border:1px solid #e2e8f0;">
    <h2 style="margin:0 0 8px;color:#0f766e;">Selamat datang di Wargaku</h2>
    <p style="margin:0 0 16px;font-size:14px;line-height:1.6;">
      Halo {{ $name }}, pendaftaran <strong>{{ $organization }}</strong> sudah disetujui
      dan pembayaran paket <strong>{{ $planName }}</strong> telah kami terima. Akun Anda sudah aktif.
    </p>

    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:16px;margin:16px 0;font-size:14px;">
      <p style="margin:0 0 6px;color:#64748b;font-size:12px;">EMAIL</p>
      <p style="margin:0 0 14px;font-weight:bold;">{{ $email }}</p>
      <p style="margin:0 0 6px;color:#64748b;font-size:12px;">PASSWORD SEMENTARA</p>
      <p style="margin:0;font-weight:bold;font-family:monospace;font-size:16px;">{{ $password }}</p>
    </div>

    <a href="{{ $loginUrl }}" style="display:inline-block;background:#0f766e;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:8px;font-weight:bold;font-size:14px;">Masuk ke Wargaku</a>

    <p style="margin:24px 0 0;font-size:12px;color:#94a3b8;line-height:1.6;">
      Demi keamanan, segera ganti password Anda setelah login pertama lewat menu Profil Saya.
      Jangan bagikan email ini kepada siapa pun.
    </p>
  </div>
</body>
</html>
