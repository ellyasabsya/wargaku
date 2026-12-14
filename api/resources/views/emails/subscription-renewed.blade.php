<!DOCTYPE html>
<html lang="id">
<body style="margin:0;padding:24px;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#1e293b;">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:12px;padding:32px;border:1px solid #e2e8f0;">
    <h2 style="margin:0 0 8px;color:#0f766e;">Perpanjangan berhasil</h2>
    <p style="margin:0 0 16px;font-size:14px;line-height:1.6;">
      Halo {{ $name }}, pembayaran perpanjangan untuk <strong>{{ $organization }}</strong> telah kami terima.
    </p>

    <table style="width:100%;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px;margin:16px 0;font-size:14px;">
      <tr><td style="padding:4px 0;color:#64748b;">Paket</td><td style="text-align:right;">{{ $planName }}</td></tr>
      <tr><td style="padding:4px 0;color:#64748b;">Jumlah</td><td style="text-align:right;font-weight:bold;">{{ $amount }}</td></tr>
      <tr><td style="padding:4px 0;color:#64748b;">Tanggal bayar</td><td style="text-align:right;">{{ $paidAt }}</td></tr>
      <tr><td style="padding:4px 0;color:#64748b;">Aktif sampai</td><td style="text-align:right;font-weight:bold;">{{ $endsAt }}</td></tr>
      <tr><td style="padding:4px 0;color:#64748b;">No. transaksi</td><td style="text-align:right;font-family:monospace;font-size:12px;">{{ $orderId }}</td></tr>
    </table>

    <a href="{{ $loginUrl }}" style="display:inline-block;background:#0f766e;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:8px;font-weight:bold;font-size:14px;">Buka Wargaku</a>

    <p style="margin:24px 0 0;font-size:12px;color:#94a3b8;line-height:1.6;">Simpan email ini sebagai bukti pembayaran.</p>
  </div>
</body>
</html>
