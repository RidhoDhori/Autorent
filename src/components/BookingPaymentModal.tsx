import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, 
  Calendar, 
  Shield, 
  CreditCard, 
  QrCode, 
  Building2, 
  CheckCircle2, 
  Lock, 
  Sparkles, 
  ArrowRight, 
  ArrowLeft, 
  Copy, 
  Check, 
  Clock, 
  Printer, 
  Download, 
  FileText,
  AlertCircle,
  HelpCircle
} from 'lucide-react';
import { Vehicle, RentalPlan, PaymentMethod, PaymentReceipt } from '../types';
import { PaymentApi } from '../lib/api';
import { useNotifications } from '../context/NotificationContext';

interface BookingPaymentModalProps {
  vehicle: Vehicle | null;
  onClose: () => void;
  onSuccess: (receipt: PaymentReceipt) => void;
}

export const BookingPaymentModal: React.FC<BookingPaymentModalProps> = ({
  vehicle,
  onClose,
  onSuccess,
}) => {
  const { pushNotification } = useNotifications();

  // Wizard Steps: 1: Schedule & Info, 2: Review & Addons, 3: Secure Payment, 4: Receipt
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  // Form states
  const [startDate, setStartDate] = useState<string>(() => {
    const d = new Date();
    return d.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState<string>(() => {
    const d = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    return d.toISOString().split('T')[0];
  });
  const [rentalPlan, setRentalPlan] = useState<RentalPlan>('Daily');
  
  // Customer Profile
  const [customerName, setCustomerName] = useState('Budi Santoso');
  const [customerEmail, setCustomerEmail] = useState('budi.santoso@gmail.com');
  const [customerPhone, setCustomerPhone] = useState('081234567890');
  const [customerIdentityNo, setCustomerIdentityNo] = useState('3171012345670001');

  // Addons
  const [insuranceType, setInsuranceType] = useState<'basic' | 'all_risk'>('all_risk');
  const [includeDriver, setIncludeDriver] = useState<boolean>(false);
  const [includeChildSeat, setIncludeChildSeat] = useState<boolean>(false);

  // Payment states
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('qris');
  const [cardNumber, setCardNumber] = useState('4242 •••• •••• 4242');
  const [cardHolder, setCardHolder] = useState('BUDI SANTOSO');
  const [cardExpiry, setCardExpiry] = useState('12/28');
  const [cardCvv, setCardCvv] = useState('888');
  const [vaBank, setVaBank] = useState<'BCA' | 'Mandiri' | 'BNI' | 'BRI'>('BCA');

  // OTP Simulation modal for 3D Secure Card
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // QRIS Countdown timer (15 minutes simulation)
  const [qrisTimer, setQrisTimer] = useState(15 * 60);

  // Completed Receipt state
  const [receipt, setReceipt] = useState<PaymentReceipt | null>(null);
  const [copiedVa, setCopiedVa] = useState(false);

  useEffect(() => {
    if (step === 3 && paymentMethod === 'qris') {
      const interval = setInterval(() => {
        setQrisTimer((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [step, paymentMethod]);

  if (!vehicle) return null;

  // Calculation logic
  const startD = new Date(startDate);
  const endD = new Date(endDate);
  const diffTime = Math.max(1, endD.getTime() - startD.getTime());
  const durationDays = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));

  const baseRate = vehicle.dailyRate;
  const subtotal = baseRate * durationDays;

  // Discounts
  let discountRate = 0;
  if (rentalPlan === 'Weekly' || durationDays >= 7) discountRate = 0.15;
  if (rentalPlan === 'Monthly' || durationDays >= 30) discountRate = 0.25;
  const discountAmount = Math.round(subtotal * discountRate);

  // Addons cost
  const insuranceDaily = insuranceType === 'all_risk' ? 75000 : 0;
  const driverDaily = includeDriver ? 200000 : 0;
  const childSeatDaily = includeChildSeat ? 50000 : 0;
  const addonsTotal = (insuranceDaily + driverDaily + childSeatDaily) * durationDays;

  const totalAmount = subtotal - discountAmount + addonsTotal;

  const handleNextToPayment = () => {
    if (!customerName.trim() || !customerPhone.trim() || !customerIdentityNo.trim()) {
      setErrorMsg('Harap lengkapi semua data identitas penyewa.');
      return;
    }
    setErrorMsg(null);
    setStep(3);
  };

  const handleExecutePayment = async () => {
    setIsProcessing(true);
    setErrorMsg(null);

    // If Credit Card, simulate 3D Secure authentication first
    if (paymentMethod === 'credit_card' && !showOtpModal) {
      setTimeout(() => {
        setIsProcessing(false);
        setShowOtpModal(true);
      }, 700);
      return;
    }

    try {
      const payload = {
        bookingId: `tx-${Date.now()}`,
        vehicleId: vehicle.id,
        customerName,
        customerEmail,
        amount: totalAmount,
        paymentMethod,
        cardDetails: {
          cardNumber,
          cardHolder,
          expiryDate: cardExpiry,
          cvv: cardCvv,
        },
        vaBank,
        insuranceType,
      };

      const resReceipt = await PaymentApi.processPayment(payload);
      setReceipt(resReceipt);
      setShowOtpModal(false);
      setStep(4);
      onSuccess(resReceipt);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Terjadi kesalahan saat memproses pembayaran.');
    } finally {
      setIsProcessing(false);
    }
  };

  const formatCurrency = (val: number) => `Rp ${Math.round(val).toLocaleString('id-ID')}`;

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const mockVaNumber = `8902${customerPhone.replace(/[^0-9]/g, '').slice(-8) || '38291044'}`;

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-6 bg-slate-950/75 backdrop-blur-md overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="bg-white w-full max-w-3xl rounded-[32px] overflow-hidden shadow-2xl border border-slate-100 flex flex-col my-auto relative"
      >
        {/* Top Header */}
        <div className="p-6 sm:p-8 pb-5 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-md bg-accent/10 text-accent font-bold text-[10px] uppercase tracking-wider">
                {step === 1 ? 'Langkah 1/3: Rencana Sewa' : step === 2 ? 'Langkah 2/3: Rincian & Proteksi' : step === 3 ? 'Langkah 3/3: Pembayaran Aman' : 'Konfirmasi Selesai'}
              </span>
              <span className="flex items-center gap-1 text-[10px] text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded">
                <Lock className="w-3 h-3" /> 256-Bit SSL Enkripsi
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-display font-bold text-slate-900">
              {step === 4 ? 'Pembayaran Berhasil Diverifikasi' : `Sewa & Checkout: ${vehicle.brand} ${vehicle.model}`}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-2.5 rounded-2xl hover:bg-slate-200 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Wizard Progress Bar */}
        <div className="w-full bg-slate-100 h-1.5 flex">
          <div
            className="bg-accent h-full transition-all duration-300"
            style={{ width: `${(step / 4) * 100}%` }}
          />
        </div>

        {errorMsg && (
          <div className="m-6 mb-0 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-600 text-xs font-semibold flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Modal Body Based on Step */}
        <div className="p-6 sm:p-8 overflow-y-auto max-h-[72vh]">
          {/* ============================================================== */}
          {/* STEP 1: JADWAL & PROFIL PENYEWA */}
          {/* ============================================================== */}
          {step === 1 && (
            <div className="space-y-6">
              {/* Vehicle Snapshot banner */}
              <div className="flex items-center gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-100">
                <img
                  src={vehicle.imageUrl}
                  alt={vehicle.brand}
                  className="w-20 h-16 rounded-xl object-cover"
                />
                <div className="flex-1 min-w-0">
                  <h4 className="text-sm font-bold text-slate-900 truncate">
                    {vehicle.brand} {vehicle.model}
                  </h4>
                  <p className="text-xs text-slate-400">
                    {vehicle.plate} &bull; {vehicle.type} &bull; {vehicle.transmission}
                  </p>
                  <p className="text-xs font-bold text-accent mt-0.5">Rp {Number(vehicle.dailyRate).toLocaleString('id-ID')}/hari</p>
                </div>
              </div>

              {/* Rental Plan Selection */}
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2">
                  Paket Pilihan Rental
                </label>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { id: 'Daily', label: 'Harian Standar', badge: 'Fleksibel' },
                    { id: 'Weekly', label: 'Mingguan 7+ Hari', badge: 'Hemat 15%' },
                    { id: 'Monthly', label: 'Bulanan / 30 Hari', badge: 'Hemat 25%' },
                  ].map((p, pIdx) => (
                    <button
                      key={`rental-plan-${p.id}-${pIdx}`}
                      type="button"
                      onClick={() => setRentalPlan(p.id as RentalPlan)}
                      className={`p-3.5 rounded-2xl text-left border transition-all cursor-pointer ${
                        rentalPlan === p.id
                          ? 'border-accent bg-accent/5 ring-1 ring-accent'
                          : 'border-slate-100 bg-white hover:border-slate-200'
                      }`}
                    >
                      <span className="block text-xs font-bold text-slate-900">{p.label}</span>
                      <span className="inline-block mt-1 text-[9px] font-bold text-accent uppercase tracking-wider">
                        {p.badge}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Pick-up and Return Dates */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1.5">
                    Tanggal Pengambilan
                  </label>
                  <div className="relative">
                    <Calendar className="absolute left-4 top-3.5 w-4 h-4 text-accent" />
                    <input
                      type="date"
                      value={startDate}
                      min={new Date().toISOString().split('T')[0]}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold focus:outline-none focus:border-accent"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1.5">
                    Tanggal Pengembalian ({durationDays} Hari)
                  </label>
                  <div className="relative">
                    <Calendar className="absolute left-4 top-3.5 w-4 h-4 text-accent" />
                    <input
                      type="date"
                      value={endDate}
                      min={startDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold focus:outline-none focus:border-accent"
                    />
                  </div>
                </div>
              </div>

              {/* Customer Verification Details */}
              <div className="pt-2">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">
                  Informasi Identitas Penyewa
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">
                      Nama Lengkap (Sesuai KTP)
                    </label>
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Nama Lengkap"
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:border-accent"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">
                      Nomor HP / WhatsApp
                    </label>
                    <input
                      type="text"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="081234567890"
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:border-accent"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">
                      Alamat Email
                    </label>
                    <input
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="email@domain.com"
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:border-accent"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">
                      Nomor KTP / SIM
                    </label>
                    <input
                      type="text"
                      value={customerIdentityNo}
                      onChange={(e) => setCustomerIdentityNo(e.target.value)}
                      placeholder="31710..."
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:border-accent"
                    />
                  </div>
                </div>
              </div>

              {/* Action */}
              <div className="flex justify-end pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-6 py-3.5 bg-accent hover:bg-accent/90 text-white rounded-xl font-bold text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer shadow-lg shadow-accent/20"
                >
                  Lanjut ke Proteksi & Add-on
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* STEP 2: RINCIAN BIAYA & ADDONS */}
          {/* ============================================================== */}
          {step === 2 && (
            <div className="space-y-6">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                Pilih Perlindungan & Fasilitas Tambahan
              </h3>

              {/* Insurance Options */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div
                  onClick={() => setInsuranceType('basic')}
                  className={`p-5 rounded-2xl border cursor-pointer transition-all ${
                    insuranceType === 'basic'
                      ? 'border-accent bg-accent/5 ring-1 ring-accent'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex justify-between items-start mb-2">
                    <span className="font-bold text-xs text-slate-900">Perlindungan Standar</span>
                    <span className="text-[10px] font-bold text-slate-500 uppercase">Gratis</span>
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Mencakup garansi mekanikal mesin dasar. Tanggung jawab risiko pihak ketiga berlaku deductable standar.
                  </p>
                </div>

                <div
                  onClick={() => setInsuranceType('all_risk')}
                  className={`p-5 rounded-2xl border cursor-pointer transition-all ${
                    insuranceType === 'all_risk'
                      ? 'border-accent bg-accent/5 ring-1 ring-accent'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex justify-between items-start mb-2">
                    <span className="font-bold text-xs text-accent flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5" /> All-Risk Peace of Mind
                    </span>
                    <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded">
                      +Rp 75.000/hari
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Bebas ganti rugi baret/lecet, derek darurat 24 jam gratis, asuransi kecelakaan pengemudi & penumpang.
                  </p>
                </div>
              </div>

              {/* Additional Options */}
              <div className="space-y-3 pt-2">
                <label
                  onClick={() => setIncludeDriver(!includeDriver)}
                  className="flex items-center justify-between p-4 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={includeDriver}
                      readOnly
                      className="w-4 h-4 text-accent rounded"
                    />
                    <div>
                      <span className="text-xs font-bold text-slate-800 block">Sopir Profesional Berpengalaman</span>
                      <span className="text-[11px] text-slate-400">Driver berlisensi resmi, ramah & memahami rute perjalanan</span>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-slate-700">+Rp 200.000/hari</span>
                </label>

                <label
                  onClick={() => setIncludeChildSeat(!includeChildSeat)}
                  className="flex items-center justify-between p-4 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={includeChildSeat}
                      readOnly
                      className="w-4 h-4 text-accent rounded"
                    />
                    <div>
                      <span className="text-xs font-bold text-slate-800 block">Kursi Pengaman Balita (Child Safety Seat)</span>
                      <span className="text-[11px] text-slate-400">Higienis, standar ISOFIX untuk keselamatan si kecil</span>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-slate-700">+Rp 50.000/hari</span>
                </label>
              </div>

              {/* Price Breakdown Calculation */}
              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex justify-between text-xs text-slate-600">
                  <span>Sewa Mobil ({durationDays} hari &times; Rp {baseRate.toLocaleString('id-ID')})</span>
                  <span className="font-mono font-medium">{formatCurrency(subtotal)}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-xs text-emerald-600 font-semibold">
                    <span className="flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" /> Diskon Paket {rentalPlan} ({discountRate * 100}%)
                    </span>
                    <span className="font-mono">-{formatCurrency(discountAmount)}</span>
                  </div>
                )}
                {addonsTotal > 0 && (
                  <div className="flex justify-between text-xs text-slate-600">
                    <span>Proteksi & Add-on Tambahan</span>
                    <span className="font-mono">+{formatCurrency(addonsTotal)}</span>
                  </div>
                )}
                <div className="pt-2 border-t border-slate-200 flex justify-between items-center">
                  <span className="text-sm font-bold text-slate-900">Total Tagihan Final</span>
                  <span className="text-xl font-display font-bold text-accent">{formatCurrency(totalAmount)}</span>
                </div>
              </div>

              {/* Navigation */}
              <div className="flex justify-between pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-5 py-3 border border-slate-200 text-slate-600 rounded-xl font-bold text-xs uppercase cursor-pointer"
                >
                  Kembali
                </button>
                <button
                  type="button"
                  onClick={handleNextToPayment}
                  className="px-6 py-3.5 bg-accent hover:bg-accent/90 text-white rounded-xl font-bold text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer shadow-lg shadow-accent/20"
                >
                  Lanjut ke Pembayaran Aman
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* STEP 3: INTEGRASI PEMBAYARAN AMAN (PAYMENT GATEWAY) */}
          {/* ============================================================== */}
          {step === 3 && (
            <div className="space-y-6">
              {/* Payment Method Selector Tabs */}
              <div className="grid grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('qris')}
                  className={`p-4 rounded-2xl border text-center transition-all cursor-pointer ${
                    paymentMethod === 'qris'
                      ? 'border-accent bg-accent/5 ring-1 ring-accent'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <QrCode className="w-5 h-5 mx-auto mb-1.5 text-accent" />
                  <span className="text-xs font-bold text-slate-900 block">QRIS Instant</span>
                  <span className="text-[10px] text-slate-400">GoPay, OVO, Dana</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('credit_card')}
                  className={`p-4 rounded-2xl border text-center transition-all cursor-pointer ${
                    paymentMethod === 'credit_card'
                      ? 'border-accent bg-accent/5 ring-1 ring-accent'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <CreditCard className="w-5 h-5 mx-auto mb-1.5 text-accent" />
                  <span className="text-xs font-bold text-slate-900 block">Kartu Kredit/Debit</span>
                  <span className="text-[10px] text-slate-400">Visa, Mastercard</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('virtual_account')}
                  className={`p-4 rounded-2xl border text-center transition-all cursor-pointer ${
                    paymentMethod === 'virtual_account'
                      ? 'border-accent bg-accent/5 ring-1 ring-accent'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <Building2 className="w-5 h-5 mx-auto mb-1.5 text-accent" />
                  <span className="text-xs font-bold text-slate-900 block">Virtual Account</span>
                  <span className="text-[10px] text-slate-400">BCA, Mandiri, BNI</span>
                </button>
              </div>

              {/* METHOD 1: QRIS */}
              {paymentMethod === 'qris' && (
                <div className="p-6 rounded-3xl bg-slate-50 border border-slate-200 flex flex-col items-center text-center">
                  <div className="flex items-center justify-between w-full mb-4">
                    <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                      Scan QRIS Terverifikasi
                    </span>
                    <span className="flex items-center gap-1.5 text-xs font-mono font-bold text-amber-600 bg-amber-50 px-2.5 py-1 rounded-lg">
                      <Clock className="w-3.5 h-3.5" /> {formatTimer(qrisTimer)}
                    </span>
                  </div>

                  {/* QR Code SVG / Visual */}
                  <div className="p-4 bg-white rounded-2xl shadow-md border border-slate-200 mb-4 inline-block">
                    <svg
                      viewBox="0 0 160 160"
                      className="w-44 h-44"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <rect width="160" height="160" fill="white" />
                      {/* Outer Targets */}
                      <rect x="10" y="10" width="40" height="40" stroke="#0F172A" strokeWidth="6" fill="white" />
                      <rect x="22" y="22" width="16" height="16" fill="#0F172A" />
                      <rect x="110" y="10" width="40" height="40" stroke="#0F172A" strokeWidth="6" fill="white" />
                      <rect x="122" y="22" width="16" height="16" fill="#0F172A" />
                      <rect x="10" y="110" width="40" height="40" stroke="#0F172A" strokeWidth="6" fill="white" />
                      <rect x="22" y="122" width="16" height="16" fill="#0F172A" />

                      {/* Mock Matrix Data Blocks */}
                      <rect x="60" y="20" width="10" height="10" fill="#0F172A" />
                      <rect x="80" y="20" width="10" height="10" fill="#0F172A" />
                      <rect x="70" y="40" width="10" height="10" fill="#0F172A" />
                      <rect x="90" y="50" width="10" height="10" fill="#0F172A" />
                      <rect x="30" y="70" width="10" height="10" fill="#0F172A" />
                      <rect x="60" y="70" width="20" height="20" fill="#4F46E5" />
                      <rect x="100" y="70" width="10" height="10" fill="#0F172A" />
                      <rect x="120" y="80" width="10" height="10" fill="#0F172A" />
                      <rect x="70" y="100" width="10" height="10" fill="#0F172A" />
                      <rect x="90" y="110" width="10" height="10" fill="#0F172A" />
                      <rect x="110" y="120" width="10" height="10" fill="#0F172A" />
                      <rect x="130" y="130" width="10" height="10" fill="#0F172A" />
                      <rect x="60" y="130" width="10" height="10" fill="#0F172A" />
                    </svg>
                    <div className="mt-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center">
                      NMID: ID1029384756201
                    </div>
                  </div>

                  <p className="text-xs text-slate-500 max-w-sm mb-4">
                    Buka aplikasi BCA Mobile, GoPay, OVO, Dana, atau mobile banking lainnya, lalu scan QRIS di atas untuk menyelesaikan pembayaran senilai <strong className="text-slate-800">{formatCurrency(totalAmount)}</strong>.
                  </p>

                  <button
                    type="button"
                    onClick={handleExecutePayment}
                    disabled={isProcessing}
                    className="w-full sm:w-auto px-8 py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 cursor-pointer"
                  >
                    {isProcessing ? 'Memverifikasi Pembayaran...' : 'Simulasi Pembayaran QRIS Sukses'}
                  </button>
                </div>
              )}

              {/* METHOD 2: KARTU KREDIT / DEBIT */}
              {paymentMethod === 'credit_card' && (
                <div className="space-y-6">
                  {/* Visual 3D Credit Card */}
                  <div className="w-full max-w-sm mx-auto h-48 rounded-2xl bg-gradient-to-tr from-slate-900 via-indigo-950 to-indigo-800 text-white p-6 shadow-xl relative overflow-hidden flex flex-col justify-between border border-white/20">
                    <div className="flex justify-between items-start">
                      <div className="w-10 h-7 rounded bg-amber-400/80 border border-amber-300" />
                      <span className="font-display font-bold text-sm tracking-widest text-white/90">VISA</span>
                    </div>
                    <div>
                      <p className="font-mono text-lg tracking-widest text-white mb-2">{cardNumber || '•••• •••• •••• ••••'}</p>
                      <div className="flex justify-between text-[10px] uppercase text-white/70">
                        <div>
                          <span>Cardholder</span>
                          <p className="font-bold text-white text-xs">{cardHolder || 'PEMEGANG KARTU'}</p>
                        </div>
                        <div>
                          <span>Expires</span>
                          <p className="font-bold text-white text-xs">{cardExpiry || 'MM/YY'}</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Inputs */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2">
                      <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">
                        Nomor Kartu (16 Digit)
                      </label>
                      <input
                        type="text"
                        value={cardNumber}
                        onChange={(e) => setCardNumber(e.target.value)}
                        placeholder="4242 4242 4242 4242"
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-medium focus:outline-none focus:border-accent"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">
                        Nama Pemegang Kartu
                      </label>
                      <input
                        type="text"
                        value={cardHolder}
                        onChange={(e) => setCardHolder(e.target.value.toUpperCase())}
                        placeholder="NAMA LENGKAP"
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:border-accent uppercase"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">
                          Masa Berlaku
                        </label>
                        <input
                          type="text"
                          value={cardExpiry}
                          onChange={(e) => setCardExpiry(e.target.value)}
                          placeholder="MM/YY"
                          className="w-full px-3 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-center focus:outline-none focus:border-accent"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">
                          CVV / CVC
                        </label>
                        <input
                          type="password"
                          maxLength={4}
                          value={cardCvv}
                          onChange={(e) => setCardCvv(e.target.value)}
                          placeholder="•••"
                          className="w-full px-3 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-center focus:outline-none focus:border-accent"
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleExecutePayment}
                    disabled={isProcessing}
                    className="w-full py-4 bg-accent hover:bg-accent/90 text-white rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-xl shadow-accent/20 cursor-pointer"
                  >
                    <Lock className="w-4 h-4" />
                    {isProcessing ? 'Memproses Enkripsi 3D Secure...' : `Bayar Sekarang ${formatCurrency(totalAmount)}`}
                  </button>
                </div>
              )}

              {/* METHOD 3: VIRTUAL ACCOUNT */}
              {paymentMethod === 'virtual_account' && (
                <div className="space-y-5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase block">
                    Pilih Bank Virtual Account
                  </label>
                  <div className="grid grid-cols-4 gap-2.5">
                    {(['BCA', 'Mandiri', 'BNI', 'BRI'] as const).map((b, bIdx) => (
                      <button
                        key={`vabank-opt-${b}-${bIdx}`}
                        type="button"
                        onClick={() => setVaBank(b)}
                        className={`p-3 rounded-xl border text-center font-bold text-xs transition-all cursor-pointer ${
                          vaBank === b
                            ? 'border-accent bg-accent/10 text-accent ring-1 ring-accent'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-white'
                        }`}
                      >
                        {b}
                      </button>
                    ))}
                  </div>

                  {/* Virtual Account Box */}
                  <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block mb-1">
                      Nomor Virtual Account {vaBank}
                    </span>
                    <div className="flex items-center justify-between">
                      <span className="text-xl font-mono font-bold text-slate-900 tracking-wider">
                        {mockVaNumber}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(mockVaNumber);
                          setCopiedVa(true);
                          setTimeout(() => setCopiedVa(false), 2000);
                        }}
                        className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-100 flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedVa ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedVa ? 'Tersalin' : 'Salin'}
                      </button>
                    </div>
                  </div>

                  <div className="text-xs text-slate-500 space-y-1.5">
                    <p className="font-semibold text-slate-700">Panduan Pembayaran m-Banking:</p>
                    <p>1. Masuk ke m-Banking &gt; Pilih Transfer &gt; Virtual Account.</p>
                    <p>2. Masukkan nomor VA di atas lalu pastikan nama penerima: AutoRent Indonesia.</p>
                    <p>3. Masukkan PIN Anda. Verifikasi instan dalam hitungan detik.</p>
                  </div>

                  <button
                    type="button"
                    onClick={handleExecutePayment}
                    disabled={isProcessing}
                    className="w-full py-4 bg-accent hover:bg-accent/90 text-white rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-xl shadow-accent/20 cursor-pointer"
                  >
                    {isProcessing ? 'Mengecek Penerimaan Dana...' : 'Simulasi Verifikasi Transfer VA'}
                  </button>
                </div>
              )}

              {/* Bottom Back Button */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="text-xs font-bold text-slate-500 hover:text-slate-800 flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Ubah Jadwal & Rincian
                </button>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* STEP 4: STRUK PEMBAYARAN RESMI (E-RECEIPT) */}
          {/* ============================================================== */}
          {step === 4 && receipt && (
            <div className="space-y-6">
              {/* Success Badge */}
              <div className="text-center py-2">
                <div className="w-16 h-16 rounded-3xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-3 shadow-inner">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h3 className="text-2xl font-display font-bold text-slate-900">Pembayaran Berhasil!</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Transaksi telah diamankan dan dikonfirmasi secara real-time.
                </p>
              </div>

              {/* Struk Card (Printable) */}
              <div id="printable-receipt" className="p-6 rounded-3xl bg-slate-50 border border-slate-200 relative overflow-hidden">
                <div className="flex justify-between items-start border-b border-dashed border-slate-300 pb-4 mb-4">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">No. Invoice Resmi</span>
                    <span className="font-mono font-bold text-sm text-slate-900">{receipt.invoiceNumber}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Status Transaksi</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-bold text-[10px] uppercase">
                      LUNAS (VERIFIED)
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 text-xs mb-4">
                  <div>
                    <span className="text-slate-400 block">Armada Disewa</span>
                    <strong className="text-slate-900">{receipt.vehicleInfo.brand} {receipt.vehicleInfo.model}</strong>
                    <p className="text-[11px] text-slate-500">{receipt.vehicleInfo.plate}</p>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Atas Nama Penyewa</span>
                    <strong className="text-slate-900">{receipt.customerInfo.name}</strong>
                    <p className="text-[11px] text-slate-500">{receipt.customerInfo.email}</p>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Periode Rental</span>
                    <strong className="text-slate-900">{receipt.rentalPeriod.durationDays} Hari</strong>
                    <p className="text-[10px] text-slate-500">
                      {new Date(receipt.rentalPeriod.startDate).toLocaleDateString()} - {new Date(receipt.rentalPeriod.endDate).toLocaleDateString()}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Metode Pembayaran</span>
                    <strong className="text-slate-900">{receipt.paymentMethodLabel}</strong>
                    <p className="text-[10px] text-slate-500">{new Date(receipt.paymentTimestamp).toLocaleTimeString()}</p>
                  </div>
                </div>

                <div className="pt-4 border-t border-dashed border-slate-300 flex justify-between items-center">
                  <div>
                    <span className="text-[10px] text-slate-400 font-mono block">Auth Code: {receipt.authCode}</span>
                    <span className="text-[9px] text-slate-400 font-mono block truncate max-w-[200px]">SecHash: {receipt.securityHash}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Total Dibayar</span>
                    <span className="text-2xl font-display font-bold text-emerald-600">{formatCurrency(receipt.paidAmount)}</span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex-1 py-3.5 px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-md"
                >
                  <Printer className="w-4 h-4" /> Cetak / Unduh Bukti Pembayaran
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="py-3.5 px-6 bg-accent hover:bg-accent/90 text-white rounded-xl font-bold text-xs uppercase tracking-wider transition-all cursor-pointer text-center"
                >
                  Selesai
                </button>
              </div>
            </div>
          )}
        </div>
      </motion.div>

      {/* 3D SECURE OTP SIMULATION MODAL */}
      <AnimatePresence>
        {showOtpModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[150] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-3xl p-6 sm:p-8 max-w-sm w-full shadow-2xl text-center border border-slate-100"
            >
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-accent flex items-center justify-center mx-auto mb-4">
                <Shield className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">Verifikasi 3D Secure (Bank OTP)</h3>
              <p className="text-xs text-slate-500 mt-1 mb-5">
                Kode verifikasi SMS telah dikirimkan ke nomor ponsel terdaftar kartu Anda. Masukkan kode untuk memvalidasi pembayaran sebesar {formatCurrency(totalAmount)}.
              </p>

              <div className="space-y-4 mb-6">
                <input
                  type="text"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="Ketik 123456"
                  className="w-full text-center text-xl font-mono font-bold tracking-[0.5em] py-3 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:border-accent"
                />
                <span className="text-[10px] text-slate-400 block">
                  Simulasi Sandbox: Gunakan kode sembarang (misal 123456)
                </span>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowOtpModal(false)}
                  className="flex-1 py-3 bg-slate-100 text-slate-600 rounded-xl font-bold text-xs uppercase"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleExecutePayment}
                  disabled={isProcessing}
                  className="flex-1 py-3 bg-accent text-white rounded-xl font-bold text-xs uppercase flex items-center justify-center gap-1.5"
                >
                  {isProcessing ? 'Memverifikasi...' : 'Konfirmasi'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
