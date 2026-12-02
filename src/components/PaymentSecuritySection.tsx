import React from 'react';
import { motion } from 'motion/react';
import { 
  ShieldCheck, 
  Lock, 
  CreditCard, 
  QrCode, 
  Building2, 
  FileCheck, 
  RefreshCcw, 
  CheckCircle,
  Clock
} from 'lucide-react';

export const PaymentSecuritySection: React.FC = () => {
  return (
    <section id="payment-security" className="max-w-7xl mx-auto px-4 sm:px-6 py-20 border-t border-slate-100">
      <div className="text-center max-w-2xl mx-auto mb-16">
        <span className="text-accent text-[11px] font-bold uppercase tracking-[0.3em] block mb-2">
          Secure Payment Architecture
        </span>
        <h2 className="text-3xl sm:text-4xl font-display font-bold text-slate-900 leading-tight">
          Integrasi Pembayaran Aman &amp; <br />
          <span className="text-slate-400">Verifikasi Otomatis di Dalam Aplikasi</span>
        </h2>
        <p className="text-slate-500 text-sm mt-3 leading-relaxed">
          Seluruh transaksi rental mobil dienkripsi menggunakan protokol keamanan standar perbankan. Anda menerima struk elektronik resmi dan pembaruan notifikasi instan.
        </p>
      </div>

      {/* Grid of Security Features */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-16">
        {/* Feature 1 */}
        <div className="p-8 rounded-3xl bg-slate-50 border border-slate-100 hover:shadow-lg transition-all duration-300">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-accent flex items-center justify-center mb-6">
            <Lock className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 mb-2">256-Bit SSL &amp; PCI-DSS Level 1</h3>
          <p className="text-xs text-slate-500 leading-relaxed">
            Data transaksi, nomor kartu, dan informasi sensitif dilindungi dengan enkripsi end-to-end tanpa pernah disimpan dalam bentuk teks polos.
          </p>
          <div className="mt-6 flex items-center gap-2 text-[11px] text-emerald-600 font-bold">
            <CheckCircle className="w-4 h-4" />
            <span>Terproteksi 3D Secure OTP</span>
          </div>
        </div>

        {/* Feature 2 */}
        <div className="p-8 rounded-3xl bg-slate-50 border border-slate-100 hover:shadow-lg transition-all duration-300">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-6">
            <QrCode className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 mb-2">Multi-Channel Gateway</h3>
          <p className="text-xs text-slate-500 leading-relaxed">
            Mendukung QRIS instan dari semua e-wallet (GoPay, OVO, Dana), serta Virtual Account Bank resmi.
          </p>
          <div className="mt-6 flex items-center gap-2 text-[11px] text-emerald-600 font-bold">
            <Clock className="w-4 h-4" />
            <span>Konfirmasi Otomatis Real-Time</span>
          </div>
        </div>

        {/* Feature 3 */}
        <div className="p-8 rounded-3xl bg-slate-50 border border-slate-100 hover:shadow-lg transition-all duration-300">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-6">
            <FileCheck className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 mb-2">E-Receipt &amp; Notifikasi Instan</h3>
          <p className="text-xs text-slate-500 leading-relaxed">
            Setiap pembayaran menghasilkan invoice resmi dengan kode autentikasi unik yang dapat diunduh, dicetak, serta tersimpan rapi di riwayat akun.
          </p>
          <div className="mt-6 flex items-center gap-2 text-[11px] text-emerald-600 font-bold">
            <ShieldCheck className="w-4 h-4" />
            <span>Garansi 100% Kepuasan Rental</span>
          </div>
        </div>
      </div>

      {/* Payment Logos & Badges Banner */}
      <div className="p-8 rounded-3xl bg-gradient-to-r from-slate-900 to-indigo-950 text-white flex flex-col md:flex-row items-center justify-between gap-6">
        <div>
          <span className="text-[10px] font-bold text-indigo-300 uppercase tracking-widest block mb-1">
            Certified In-App Payments
          </span>
          <h4 className="text-xl font-display font-bold">Metode Pembayaran Resmi yang Didukung</h4>
          <p className="text-xs text-slate-400 mt-1">
            Bebas biaya admin tersembunyi &bull; Pembayaran langsung diproses tanpa perantara pihak ketiga mencurigakan
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {['QRIS ASPI', 'VISA', 'Mastercard', 'BCA VA', 'Mandiri VA', 'BNI VA'].map((badge, bIdx) => (
            <span
              key={`pay-badge-${badge}-${bIdx}`}
              className="px-3 py-1.5 rounded-xl bg-white/10 border border-white/15 text-xs font-mono font-bold tracking-wider text-slate-200"
            >
              {badge}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
};
