import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, 
  Calendar, 
  DollarSign, 
  Info, 
  ArrowRight, 
  AlertCircle, 
  Sparkles, 
  CreditCard, 
  QrCode, 
  Building2, 
  Lock, 
  CheckCircle2, 
  ShieldCheck, 
  Clock, 
  Copy, 
  Check, 
  Printer,
  Camera,
  Scan,
  UserCheck,
  Users,
  Fuel,
  Gauge,
  Luggage,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { Vehicle, Booking, RentalType, DailyRentalContract, WeeklyRentalContract, MonthlyRentalContract, KycVerificationData } from '../lib/models';
import { useAuth } from '../lib/AuthContext';
import { BookingService, VehicleService, UserService } from '../lib/services';
import { useNotifications } from '../context/NotificationContext';
import { cn } from '../lib/utils';
import IdentityScannerModal from './IdentityScannerModal';

interface BookingModalProps {
  car: Vehicle | null;
  onClose: () => void;
  onSuccess: () => void;
}

export default function BookingModal({ car, onClose, onSuccess }: BookingModalProps) {
  const { user, profile, signIn, refreshProfile, updateKycVerification } = useAuth();
  const { pushNotification } = useNotifications();

  // Wizard Sub-steps: 'details' (original step) -> 'payment' (secure payment) -> 'receipt' (payment success)
  const [modalStage, setModalStage] = React.useState<'details' | 'payment' | 'receipt'>('details');

  const carImages = (car as any)?.images && (car as any).images.length > 0
    ? (car as any).images
    : [car?.imageUrl || 'https://images.unsplash.com/photo-1542281286-9e0a16bb7366?q=80&w=800'];
  const [photoIndex, setPhotoIndex] = React.useState(0);
  const [showFullSpecs, setShowFullSpecs] = React.useState(true);

  const [startDate, setStartDate] = React.useState(() => {
    return new Date().toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = React.useState(() => {
    return new Date(Date.now() + 86400000).toISOString().split('T')[0];
  });
  const [rentalType, setRentalType] = React.useState<RentalType>('Daily');
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [customerInfo, setCustomerInfo] = React.useState({
    licenseExpiry: '',
    companyTaxId: '',
    poNumber: '',
  });

  const [displayName, setDisplayName] = React.useState('');
  const [phoneNumber, setPhoneNumber] = React.useState('');
  const [identityNo, setIdentityNo] = React.useState('');
  const [address, setAddress] = React.useState('');

  // e-KYC Identity & Biometric Verification States
  const [showKycModal, setShowKycModal] = React.useState(false);
  const [isKycVerified, setIsKycVerified] = React.useState(false);
  // Admin accounts are whitelisted Google accounts: no KTP/face e-KYC required (ERD v8: KYC only for customers)
  const isAdmin = profile?.role === 'admin';
  const [kycData, setKycData] = React.useState<KycVerificationData | null>(null);
  const [autoFilledNotice, setAutoFilledNotice] = React.useState<string | null>(null);

  // Payment states
  const [paymentMethod, setPaymentMethod] = React.useState<'qris' | 'virtual_account'>('qris');
  const [cardNumber, setCardNumber] = React.useState('4242 •••• •••• 4242');
  const [cardHolder, setCardHolder] = React.useState('PEMEGANG KARTU');
  const [cardExpiry, setCardExpiry] = React.useState('12/28');
  const [cardCvv, setCardCvv] = React.useState('888');
  const [vaBank, setVaBank] = React.useState<'BCA' | 'Mandiri' | 'BNI'>('BCA');
  const [showOtpModal, setShowOtpModal] = React.useState(false);
  const [otpCode, setOtpCode] = React.useState('');
  const [copiedVa, setCopiedVa] = React.useState(false);
  const [qrisTimer, setQrisTimer] = React.useState(15 * 60);
  const [paymentReceipt, setPaymentReceipt] = React.useState<any>(null);

  React.useEffect(() => {
    // Reset KYC state whenever Firebase UID changes; never reuse another account's identity data.
    setIsKycVerified(false);
    setKycData(null);
    setIdentityNo('');
    setDisplayName('');
    setPhoneNumber('');
    setAddress('');
    if (profile) {
      setDisplayName(profile.displayName || '');
      setPhoneNumber(profile.phoneNumber || '');
      setIdentityNo(profile.identityNo || '');
      setAddress(profile.address || '');
      if (profile.isKycVerified && profile.kycVerification) {
        setIsKycVerified(true);
        setKycData(profile.kycVerification);
      }
    }
  }, [user?.uid, profile]);

  // Show validation errors where the user can see them (the form is long, the button is at the bottom)
  React.useEffect(() => {
    if (error) document.getElementById('booking-error')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [error]);

  const handleKycVerificationComplete = (data: KycVerificationData) => {
    setIsKycVerified(true);
    setKycData(data);
    setDisplayName(data.fullName);
    setIdentityNo(data.documentNumber);
    setAutoFilledNotice(data.documentNumber);
    if (data.address) setAddress(data.address);
    setError(null);
    if (user) {
      updateKycVerification(data);
    }
    pushNotification({
      type: 'system',
      title: 'NIK & Biometrik Terisi Otomatis',
      message: `NIK ${data.documentNumber} (${data.documentType}) berhasil diverifikasi & terisi otomatis ke formulir pemesanan.`,
    });
  };

  React.useEffect(() => {
    let interval: any;
    if (modalStage === 'payment' && paymentMethod === 'qris') {
      interval = setInterval(() => {
        setQrisTimer((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [modalStage, paymentMethod]);

  // A new/closed vehicle starts a fresh booking: never show the previous booking's payment/receipt
  React.useEffect(() => {
    setModalStage('details');
    setPaymentReceipt(null);
    setError(null);
    setSubmitting(false);
    setShowOtpModal(false);
    setOtpCode('');
    setQrisTimer(15 * 60);
    setCopiedVa(false);
    setPhotoIndex(0);
    setRentalType('Daily');
    setPaymentMethod('qris');
    setStartDate(new Date().toISOString().split('T')[0]);
    setEndDate(new Date(Date.now() + 86400000).toISOString().split('T')[0]);
  }, [car?.id]);

  if (!car) return null;

  const handleStartDateChange = (val: string) => {
    setStartDate(val);
    setError(null);
    const start = new Date(val);
    let end = new Date(endDate);

    if (rentalType === 'Weekly') {
      end = new Date(start.getTime() + 7 * 86400000);
      setEndDate(end.toISOString().split('T')[0]);
    } else if (rentalType === 'Monthly') {
      end = new Date(start.getTime() + 30 * 86400000);
      setEndDate(end.toISOString().split('T')[0]);
    } else {
      if (end.getTime() - start.getTime() < 86400000) {
        end = new Date(start.getTime() + 86400000);
        setEndDate(end.toISOString().split('T')[0]);
      }
    }
  };

  const handleEndDateChange = (val: string) => {
    setEndDate(val);
    setError(null);
    const start = new Date(startDate);
    const end = new Date(val);
    const diff = Math.ceil((end.getTime() - start.getTime()) / 86400000);

    if (rentalType === 'Weekly' && diff < 7) {
      setError('Paket rental mingguan membutuhkan durasi sewa minimal 7 hari.');
    } else if (rentalType === 'Monthly' && diff < 30) {
      setError('Sewa bulanan membutuhkan durasi sewa minimal 30 hari.');
    } else if (diff < 1) {
      setError('Tanggal pengembalian minimal 1 hari setelah tanggal pengambilan.');
    }
  };

  const handleRentalTypeChange = (type: RentalType) => {
    setRentalType(type);
    setError(null);
    const start = new Date(startDate);
    let end = new Date(endDate);

    if (type === 'Weekly') {
      end = new Date(start.getTime() + 7 * 86400000);
    } else if (type === 'Monthly') {
      end = new Date(start.getTime() + 30 * 86400000);
    } else {
      if (end.getTime() - start.getTime() < 86400000) {
        end = new Date(start.getTime() + 86400000);
      }
    }
    setEndDate(end.toISOString().split('T')[0]);
  };

  const startParsed = new Date(startDate);
  const endParsed = new Date(endDate);
  const rawDays = Math.ceil((endParsed.getTime() - startParsed.getTime()) / 86400000);
  const days = Math.max(1, rawDays);

  // Contract Factory Logic
  let contract;
  switch (rentalType) {
    case 'Weekly':
      contract = new WeeklyRentalContract(car.dailyRate, days);
      break;
    case 'Monthly':
      contract = new MonthlyRentalContract(car.dailyRate, days);
      break;
    default:
      contract = new DailyRentalContract(car.dailyRate, days);
  }
  const total = contract.calculateTotal();
  const discountInfo = contract.getDiscountDescription();

  // Validate form before proceeding to secure payment step
  const handleProceedToPayment = () => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const diff = Math.ceil((end.getTime() - start.getTime()) / 86400000);

    if (diff < 1) {
      setError('Pilih tanggal pengembalian yang valid.');
      return;
    }
    if (rentalType === 'Weekly' && diff < 7) {
      setError('Paket sewa mingguan membutuhkan minimal 7 hari.');
      return;
    }
    if (rentalType === 'Monthly' && diff < 30) {
      setError('Sewa bulanan membutuhkan minimal 30 hari.');
      return;
    }

    // Authentication check: Require Google Firebase account
    if (!user) {
      setError('Silakan masuk dengan Akun Google (Firebase Auth) terlebih dahulu sebelum melanjutkan sewa.');
      signIn();
      return;
    }

    // Anti-Fraud check: User MUST scan KTP/SIM and Face
    if (!isAdmin && (!isKycVerified || !kycData)) {
      setError('Wajib scan KTP/SIM dan wajah (biometrik) untuk memverifikasi keaslian identitas.');
      setShowKycModal(true);
      return;
    }

    if (!displayName.trim()) {
      setError('Nama Lengkap wajib terverifikasi.');
      return;
    }
    if (!phoneNumber.trim()) {
      setError('Nomor HP aktif wajib diisi untuk koordinasi serah terima kendaraan.');
      return;
    }
    if (!isAdmin && !identityNo.trim()) {
      setError('Nomor Identitas (KTP/SIM) wajib terverifikasi.');
      return;
    }
    if (!isAdmin && !address.trim()) {
      setError('Alamat domisili wajib terverifikasi.');
      return;
    }

    setError(null);
    setModalStage('payment');
  };

  // Process secure payment
  const handleFinalizePayment = async () => {
    setSubmitting(true);
    setError(null);

    try {
      if (user && kycData) {
        await UserService.updateProfile(user.uid, {
          displayName,
          phoneNumber,
          identityNo,
          address,
          isKycVerified: true,
          kycVerification: kycData,
        });
        await refreshProfile();
      }

      const type = 'Individual';
      const invNum = `INV-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;

      const booking = new Booking({
        vehicleId: car.id,
        userId: user ? user.uid : 'guest-user',
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        totalPrice: total,
        status: 'pending', // admin must confirm before the rental becomes active
        customerType: type,
        rentalType: rentalType,
        poNumber: customerInfo.poNumber || undefined,
        paymentMethod,
        invoiceNumber: invNum,
        paidAt: new Date().toISOString(),
        isKycVerified: true,
        kycVerification: kycData || undefined,
      });
      (booking as any).customerDetails = {
        ...customerInfo,
        phoneNumber,
        address,
        identityNo,
      };
      (booking as any).customerName = displayName;
      (booking as any).customerPhone = phoneNumber;
      (booking as any).isKycVerified = true;
      (booking as any).kycVerification = kycData;

      await BookingService.createBooking(booking);

      // Vehicle availability is managed by the server (RENTED only after an admin confirms the booking)

      const receiptData = {
        invoiceNumber: invNum,
        vehicleBrand: car.brand,
        vehiclePlate: car.plate,
        totalPaid: total,
        paymentMethod,
        paidAt: new Date().toISOString(),
        customerName: displayName,
        isKycVerified: true,
        kycDocType: kycData?.documentType || 'KTP',
        kycDocNumber: kycData?.documentNumber || identityNo,
      };

      setPaymentReceipt(receiptData);
      setShowOtpModal(false);
      setModalStage('receipt');

      // Emit real-time notification
      pushNotification({
        type: 'payment',
        title: `Pembayaran Terverifikasi (${invNum})`,
        message: `Pembayaran sebesar Rp ${Math.round(total).toLocaleString('id-ID')} untuk sewa ${car.brand} berhasil diverifikasi secara aman via ${paymentMethod.toUpperCase()}.`,
        metadata: { invoiceNumber: invNum, amount: total },
      });
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Terjadi kesalahan saat memproses pembayaran aman.');
    } finally {
      setSubmitting(false);
    }
  };

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const mockVaNumber = `8802${phoneNumber.replace(/[^0-9]/g, '').slice(-8) || '44910283'}`;

  return (
    <>
    <AnimatePresence>
      <motion.div
        key="booking-modal-overlay"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[100] flex items-start justify-center p-2 sm:p-6 bg-black/40 backdrop-blur-sm overflow-y-auto overscroll-contain"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.95, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.95, opacity: 0, y: 20 }}
          className="bg-white w-full max-w-xl rounded-2xl sm:rounded-3xl overflow-hidden shadow-2xl border border-slate-100 my-auto relative shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header Image Gallery */}
          <div className="relative h-56 sm:h-64 overflow-hidden text-black bg-slate-900 group">
            <AnimatePresence mode="wait">
              <motion.img
                key={`bmodal-img-${photoIndex}`}
                src={carImages[photoIndex]}
                alt={`${car.brand} ${car.model || ''}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
                className="w-full h-full object-cover"
              />
            </AnimatePresence>

            <button
              onClick={onClose}
              className="absolute top-4 right-4 p-2 bg-black/40 hover:bg-black/70 backdrop-blur-md rounded-full text-white transition-all font-bold cursor-pointer z-20"
              title="Tutup"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Gallery Navigation Controls */}
            {carImages.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => setPhotoIndex((p) => (p - 1 + carImages.length) % carImages.length)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/40 hover:bg-black/70 text-white flex items-center justify-center backdrop-blur-md transition-all active:scale-90 cursor-pointer z-20"
                  title="Foto Sebelumnya"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPhotoIndex((p) => (p + 1) % carImages.length)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/40 hover:bg-black/70 text-white flex items-center justify-center backdrop-blur-md transition-all active:scale-90 cursor-pointer z-20"
                  title="Foto Selanjutnya"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}

            {/* Badges Overlay */}
            <div className="absolute top-4 left-4 flex flex-wrap gap-2 z-10">
              <span className="px-3 py-1 bg-accent/90 backdrop-blur-md text-white text-[10px] font-bold uppercase tracking-widest rounded-lg transition-all">
                {car.type}
              </span>
              <span className="px-3 py-1 bg-emerald-600/90 backdrop-blur-md text-white text-[10px] font-bold uppercase tracking-widest rounded-lg flex items-center gap-1">
                <Lock className="w-3 h-3" /> Garansi Aman AutoRent
              </span>
            </div>

            {/* Bottom thumbnail dots & counter */}
            <div className="absolute bottom-3 inset-x-4 flex items-center justify-between z-10">
              <div className="flex items-center gap-1.5 bg-black/40 backdrop-blur-md px-2.5 py-1 rounded-full">
                {carImages.map((_: string, idx: number) => (
                  <button
                    key={`bmodal-dot-${idx}`}
                    type="button"
                    onClick={() => setPhotoIndex(idx)}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      idx === photoIndex ? 'w-5 bg-accent' : 'w-1.5 bg-white/60 hover:bg-white'
                    }`}
                  />
                ))}
              </div>
              <span className="text-[10px] font-bold text-white bg-black/50 backdrop-blur-md px-2 py-0.5 rounded-md">
                Foto {photoIndex + 1}/{carImages.length}
              </span>
            </div>
          </div>

          <div className="p-4 sm:p-6 lg:p-8">
            {/* Title & Price */}
            <div className="flex justify-between items-start mb-4">
              <div>
                <h2 className="text-2xl sm:text-3xl font-display font-bold text-primary leading-tight">
                  {car.brand} <span className="text-accent font-semibold">{car.model}</span>
                </h2>
                <div className="flex items-center gap-2 mt-1.5 text-xs text-slate-400">
                  <span className="font-bold text-accent">ID #{car.vehicleId}</span>
                  <span>&bull;</span>
                  <span className="font-semibold text-slate-600 font-mono">Plat {car.plate}</span>
                  <span>&bull;</span>
                  <span className="text-slate-500">{car.category} Class</span>
                </div>
              </div>
              <div className="text-right shrink-0">
                <p className="text-2xl font-display font-bold text-primary">Rp {Number(car.dailyRate).toLocaleString('id-ID')}</p>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">per hari</p>
              </div>
            </div>

            {/* Comprehensive Vehicle Details & Specifications Card */}
            <div className="mb-6 bg-slate-50 border border-slate-100 rounded-2xl p-4 space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-accent" />
                  Spesifikasi Lengkap Unit
                </span>
                <button
                  type="button"
                  onClick={() => setShowFullSpecs((prev) => !prev)}
                  className="text-[11px] font-semibold text-accent hover:underline cursor-pointer"
                >
                  {showFullSpecs ? 'Sembunyikan' : 'Buka Detail'}
                </button>
              </div>

              <p className="text-xs text-slate-500 leading-relaxed">
                {car.description || 'Armada siap jalan dalam kondisi prima, interior bersih wangi, serta telah lolos uji kelayakan teknis menyeluruh.'}
              </p>

              {showFullSpecs && (
                <>
                  {/* 4-Grid Core Specs */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 border-t border-slate-200/60">
                    <div className="bg-white p-2.5 rounded-xl border border-slate-100">
                      <div className="flex items-center gap-1.5 text-slate-400 mb-1">
                        <Users className="w-3.5 h-3.5 text-accent" />
                        <span className="text-[10px] font-bold uppercase">Kapasitas</span>
                      </div>
                      <p className="text-xs font-bold text-slate-800">
                        {(car as any).seatCapacity ? `${(car as any).seatCapacity} Penumpang` : '5 Orang'}
                      </p>
                    </div>

                    <div className="bg-white p-2.5 rounded-xl border border-slate-100">
                      <div className="flex items-center gap-1.5 text-slate-400 mb-1">
                        <Gauge className="w-3.5 h-3.5 text-accent" />
                        <span className="text-[10px] font-bold uppercase">Transmisi</span>
                      </div>
                      <p className="text-xs font-bold text-slate-800">
                        {(car as any).transmission || 'Automatic'}
                      </p>
                    </div>

                    <div className="bg-white p-2.5 rounded-xl border border-slate-100">
                      <div className="flex items-center gap-1.5 text-slate-400 mb-1">
                        <Fuel className="w-3.5 h-3.5 text-accent" />
                        <span className="text-[10px] font-bold uppercase">Bahan Bakar</span>
                      </div>
                      <p className="text-xs font-bold text-slate-800">
                        {(car as any).fuelType || 'Bensin / Hybrid'}
                      </p>
                      <p className="text-[9px] text-slate-400">{(car as any).consumption || 'Hemat BBM'}</p>
                    </div>

                    <div className="bg-white p-2.5 rounded-xl border border-slate-100">
                      <div className="flex items-center gap-1.5 text-slate-400 mb-1">
                        <Luggage className="w-3.5 h-3.5 text-accent" />
                        <span className="text-[10px] font-bold uppercase">Bagasi</span>
                      </div>
                      <p className="text-xs font-bold text-slate-800">
                        {(car as any).luggageCapacity || '2-3 Koper'}
                      </p>
                    </div>
                  </div>

                  {/* Included Features & Guarantees */}
                  {Array.isArray((car as any).features) && (car as any).features.length > 0 && (
                    <div className="pt-2">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">Fitur Unggulan Mobil:</p>
                      <div className="flex flex-wrap gap-1.5">
                        {(car as any).features.map((feat: string, fIdx: number) => (
                          <span
                            key={`bmodal-feat-${fIdx}`}
                            className="px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-slate-700 text-[10px] font-medium flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-2.5 h-2.5 text-emerald-500" />
                            {feat}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-200/60 flex flex-wrap items-center gap-3 text-[10px] font-semibold text-emerald-700">
                    <span className="flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Asuransi All-Risk Termasuk
                    </span>
                    <span className="flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> 100% Bersih & Steril
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-emerald-600" /> Bantuan Darurat 24 Jam
                    </span>
                  </div>
                </>
              )}
            </div>

            {error && (
              <div id="booking-error" className="mb-6 p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 text-red-600 text-sm font-medium">
                <AlertCircle className="w-5 h-5 shrink-0" />
                {error}
              </div>
            )}

            {/* STAGE 1: DETAILS & DURATION */}
            {modalStage === 'details' && (
              <>
                <div className="space-y-2 mb-6">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                    Select Rental Plan
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3">
                    {(['Daily', 'Weekly', 'Monthly'] as RentalType[]).map((type, tIdx) => (
                      <button
                        key={`bmodal-plan-${type}-${tIdx}`}
                        type="button"
                        onClick={() => handleRentalTypeChange(type)}
                        className={cn(
                          "py-3 px-2 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all border flex flex-col items-center gap-1 cursor-pointer",
                          rentalType === type
                            ? "bg-primary text-white border-primary shadow-lg shadow-primary/20 ring-2 ring-primary/10"
                            : "bg-slate-50 text-slate-400 border-slate-100 hover:border-accent hover:text-accent hover:bg-white"
                        )}
                      >
                        {type === 'Monthly' ? 'Bulanan' : type === 'Daily' ? 'Harian' : 'Mingguan'}
                        {type !== 'Daily' && <span className="text-[8px] opacity-70">Hemat Biaya</span>}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 mb-6 sm:mb-8">
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Tanggal Pengambilan</label>
                    <div className="relative">
                      <Calendar className="absolute left-4 top-3.5 w-4 h-4 text-accent" />
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => handleStartDateChange(e.target.value)}
                        min={new Date().toISOString().split('T')[0]}
                        className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-medium focus:ring-2 focus:ring-accent/20 focus:border-accent outline-none transition-all"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Tanggal Pengembalian</label>
                    <div className="relative">
                      <Calendar className="absolute left-4 top-3.5 w-4 h-4 text-accent" />
                      <input
                        type="date"
                        value={endDate}
                        onChange={(e) => handleEndDateChange(e.target.value)}
                        min={startDate}
                        className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-medium focus:ring-2 focus:ring-accent/20 focus:border-accent outline-none transition-all"
                      />
                    </div>
                  </div>
                </div>

                {/* Customer Details Segment */}
                {/* Google Account Authentication Banner */}
                <div className="bg-white border-t border-slate-100 pt-6 pb-2 mb-2">
                  {user ? (
                    <div className="mb-4 p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        {user.photoURL ? (
                          <img src={user.photoURL} alt={user.displayName} className="w-8 h-8 rounded-full border border-slate-200 object-cover" />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center text-xs font-bold text-slate-700">
                            {user.displayName.charAt(0)}
                          </div>
                        )}
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-slate-800">{user.displayName}</span>
                            <span className="text-[9px] px-1.5 py-0.5 bg-emerald-100 text-emerald-800 rounded font-bold">Google Auth</span>
                          </div>
                          <span className="text-[10px] text-slate-500 font-mono">{user.email}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={signIn}
                        className="text-[10px] font-bold text-accent hover:underline cursor-pointer"
                      >
                        Ganti Akun
                      </button>
                    </div>
                  ) : (
                    <div className="mb-4 p-3 bg-indigo-50/60 border border-indigo-200/60 rounded-xl flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-white border border-indigo-200/80 flex items-center justify-center shrink-0">
                          <svg className="w-4 h-4" viewBox="0 0 24 24">
                            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                          </svg>
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-900">Masuk dengan Akun Google</p>
                          <p className="text-[10px] text-slate-500">Autentikasi resmi via Firebase untuk menyimpan pesanan & e-KYC.</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={signIn}
                        className="px-3 py-1.5 bg-accent hover:bg-indigo-700 text-white text-[11px] font-bold rounded-lg cursor-pointer shrink-0 transition-all shadow-xs"
                      >
                        Masuk Google
                      </button>
                    </div>
                  )}

                  {!isAdmin && (
                  <>
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-[10px] font-bold text-slate-700 uppercase tracking-widest flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-emerald-600" />
                      Verifikasi Identitas & Biometrik Wajah
                    </h4>
                    <span className={`text-[9px] px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                      isKycVerified 
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' 
                        : 'bg-amber-100 text-amber-800 border border-amber-200'
                    }`}>
                      {isKycVerified ? 'Terverifikasi e-KYC' : 'Wajib Scan KTP/SIM & Wajah'}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-500 mb-4">
                    Untuk mencegah pencurian armada dan pemalsuan data identitas orang lain, penyewa <strong>wajib memindai KTP atau SIM asli</strong> serta melakukan <strong>selfie biometrik wajah langsung</strong>.
                  </p>

                  {/* NOT VERIFIED STATE: Big Action Banner */}
                  {!isKycVerified ? (
                    <div className="p-4 bg-amber-500/10 border border-amber-400/40 rounded-2xl mb-4 space-y-3">
                      <div className="flex items-start gap-3">
                        <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-800 flex items-center justify-center shrink-0 mt-0.5">
                          <AlertCircle className="w-5 h-5 text-amber-700" />
                        </div>
                        <div>
                          <p className="font-bold text-xs text-amber-950">
                            Data Diri Belum Diverifikasi
                          </p>
                          <p className="text-[11px] text-amber-800 mt-0.5">
                            Ketik manual dibatasi untuk mencegah data fiktif. Pindai KTP atau SIM resmi Anda dan lakukan pencocokan biometrik wajah.
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setShowKycModal(true)}
                        className="w-full py-3 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-md shadow-amber-600/20 cursor-pointer transition-all"
                      >
                        <Camera className="w-4 h-4" />
                        Mulai Scan KTP/SIM & Wajah (e-KYC)
                      </button>
                    </div>
                  ) : (
                    /* VERIFIED STATE: Security Card with Thumbnails */
                    <div className="p-4 bg-emerald-500/10 border border-emerald-400/40 rounded-2xl mb-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-emerald-900 font-bold text-xs">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          <span>Identitas & Biometrik Terverifikasi ({kycData?.documentType || 'KTP'})</span>
                        </div>
                        <span className="text-[10px] font-mono bg-emerald-200/80 text-emerald-900 px-2 py-0.5 rounded-full font-bold">
                          {kycData?.matchScore || 98.4}% Match
                        </span>
                      </div>

                      {/* Side by side previews */}
                      <div className="flex items-center gap-3 bg-white p-2.5 rounded-xl border border-emerald-200/60">
                        {kycData?.idCardPhotoUrl && (
                          <div className="w-16 h-12 rounded-lg overflow-hidden bg-slate-900 shrink-0 border border-slate-200">
                            <img src={kycData.idCardPhotoUrl} alt="ID Document" className="w-full h-full object-cover" />
                          </div>
                        )}
                        {kycData?.facePhotoUrl && (
                          <div className="w-12 h-12 rounded-full overflow-hidden bg-slate-900 shrink-0 border-2 border-emerald-400">
                            <img src={kycData.facePhotoUrl} alt="Face Selfie" className="w-full h-full object-cover" />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">{displayName}</p>
                          <p className="text-[10px] font-mono text-slate-500 truncate">
                            {kycData?.documentType}: {identityNo}
                          </p>
                          <span className="text-[9px] text-emerald-600 font-bold block flex items-center gap-1 mt-0.5">
                            <Lock className="w-2.5 h-2.5" /> Liveness Passed (Anti-Fraud)
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowKycModal(true)}
                          className="px-2.5 py-1 text-[10px] font-bold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                        >
                          Pindai Ulang
                        </button>
                      </div>
                    </div>
                  )}
                  </>
                  )}

                  {/* Form Fields: locked with shield when verified */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                    <div className="col-span-2 sm:col-span-1">
                      <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center justify-between">
                        <span>Nama Lengkap</span>
                        {isKycVerified && <span className="text-emerald-600 text-[8px] font-bold flex items-center gap-0.5"><Lock className="w-2.5 h-2.5" /> Dari {kycData?.documentType}</span>}
                      </label>
                      <input
                        placeholder="Nama Lengkap (Terverifikasi)"
                        value={displayName}
                        disabled={isKycVerified}
                        onChange={(e) => setDisplayName(e.target.value)}
                        className={`w-full px-4 py-3 rounded-xl text-xs font-medium outline-none transition-all ${
                          isKycVerified
                            ? 'bg-slate-100 border border-slate-200 text-slate-700 font-bold cursor-not-allowed'
                            : 'bg-slate-50 border border-slate-200 text-slate-400'
                        }`}
                      />
                    </div>

                    <div className="col-span-2 sm:col-span-1">
                      <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1 block">
                        Nomor HP (WhatsApp) *
                      </label>
                      <input
                        placeholder="Contoh: 081234567890"
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value)}
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-accent/20 outline-none transition-all focus:bg-white"
                      />
                    </div>

                    <div className="col-span-2">
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                          <span>Nomor Identitas (NIK KTP / SIM)</span>
                          {isKycVerified ? (
                            <span className="text-emerald-700 bg-emerald-100 border border-emerald-300 text-[9px] px-2.5 py-0.5 rounded-full font-bold flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Otomatis Terisi via Scan {kycData?.documentType || 'KTP'}
                            </span>
                          ) : (
                            <span className="text-amber-700 bg-amber-100 border border-amber-300 text-[9px] px-2.5 py-0.5 rounded-full font-bold flex items-center gap-1">
                              <Sparkles className="w-3 h-3 text-amber-600" /> Otomatis Diisi via Scan KTP/SIM
                            </span>
                          )}
                        </label>
                        {autoFilledNotice && isKycVerified && (
                          <span className="text-[9px] font-bold text-emerald-600 animate-pulse flex items-center gap-1">
                            <Sparkles className="w-2.5 h-2.5" /> Terisi Otomatis!
                          </span>
                        )}
                      </div>

                      <div className="relative">
                        <input
                          placeholder={isKycVerified ? identityNo : "NIK otomatis terisi setelah Anda memindai KTP atau SIM"}
                          value={identityNo}
                          readOnly={!isAdmin}
                          onChange={(e) => { if (isAdmin) setIdentityNo(e.target.value); }}
                          onClick={() => {
                            if (!isKycVerified && !isAdmin) setShowKycModal(true);
                          }}
                          className={`w-full pl-4 pr-36 py-3.5 rounded-xl text-xs font-mono font-bold outline-none transition-all ${
                            isKycVerified
                              ? 'bg-emerald-50/80 border-2 border-emerald-400 text-emerald-950 cursor-default shadow-xs'
                              : 'bg-slate-50 border border-amber-300 text-slate-600 cursor-pointer hover:border-amber-500 hover:bg-amber-50/20'
                          }`}
                        />

                        {!isKycVerified && isAdmin ? null : !isKycVerified ? (
                          <button
                            type="button"
                            onClick={() => setShowKycModal(true)}
                            className="absolute right-1.5 top-1.5 bottom-1.5 px-3 bg-amber-600 hover:bg-amber-700 active:scale-95 text-white text-[11px] font-bold rounded-lg flex items-center gap-1.5 cursor-pointer shadow-sm transition-all"
                          >
                            <Camera className="w-3.5 h-3.5" />
                            Scan KTP/SIM
                          </button>
                        ) : (
                          <div className="absolute right-2 top-2 bottom-2 flex items-center gap-1.5 text-[10px] font-bold text-emerald-800 bg-emerald-200/90 px-3 rounded-lg border border-emerald-300">
                            <Lock className="w-3 h-3 text-emerald-600" />
                            Terkunci Sah
                          </div>
                        )}
                      </div>

                      {!isAdmin && (
                      <p className="text-[10px] mt-1.5">
                        {isKycVerified ? (
                          <span className="text-emerald-700 font-medium flex items-center gap-1">
                            <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                            NIK <strong>{identityNo}</strong> berhasil diekstrak otomatis dari dokumen fisik resmi & lolos anti-fraud biometrik wajah.
                          </span>
                        ) : (
                          <span className="text-amber-800 font-medium flex items-center gap-1">
                            <AlertCircle className="w-3 h-3 text-amber-600 shrink-0" />
                            Pengetikan manual dilarang untuk mencegah data palsu. Klik tombol di atas untuk memindai KTP/SIM agar NIK terisi otomatis.
                          </span>
                        )}
                      </p>
                      )}
                    </div>

                    <div className="col-span-2">
                      <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center justify-between">
                        <span>Alamat Domisili</span>
                        {isKycVerified && <span className="text-emerald-600 text-[8px] font-bold flex items-center gap-0.5"><Lock className="w-2.5 h-2.5" /> Terverifikasi</span>}
                      </label>
                      <textarea
                        placeholder="Alamat domisili saat ini"
                        value={address}
                        disabled={isKycVerified}
                        onChange={(e) => setAddress(e.target.value)}
                        rows={2}
                        className={`w-full px-4 py-3 rounded-xl text-xs font-medium outline-none transition-all resize-none ${
                          isKycVerified
                            ? 'bg-slate-100 border border-slate-200 text-slate-700 cursor-not-allowed'
                            : 'bg-slate-50 border border-slate-200 text-slate-400'
                        }`}
                      />
                    </div>
                  </div>
                </div>

                {/* Total Summary Box */}
                <div className="bg-slate-50 p-6 rounded-2xl mb-8 border border-slate-100">
                  <div className="flex justify-between items-center mb-2">
                    <div className="flex items-center gap-3 text-sm text-slate-600 font-medium">
                      <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center border border-slate-100">
                        <Calendar className="w-4 h-4 text-accent" />
                      </div>
                      <span>Durasi sewa ({days} hari)</span>
                    </div>
                    <p className="font-bold text-slate-400 text-sm">Rp {Number(car.dailyRate).toLocaleString('id-ID')}/hari</p>
                  </div>
                  {rentalType !== 'Daily' && (
                    <div className="flex justify-between items-center mb-4 py-2 border-y border-dashed border-slate-200 text-green-600">
                      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
                        <Sparkles className="w-3.5 h-3.5" />
                        {discountInfo}
                      </div>
                      <p className="text-xs font-bold">Diterapkan</p>
                    </div>
                  )}
                  <div className="flex justify-between items-center mt-2 pt-2 border-t border-slate-200">
                    <span className="text-primary font-bold">Total Tagihan Sewa</span>
                    <p className="text-2xl font-display font-bold text-primary">Rp {Math.round(total).toLocaleString('id-ID')}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleProceedToPayment}
                  className="w-full min-h-12 py-3 sm:py-4 bg-primary text-white font-bold rounded-2xl hover:bg-slate-800 transition-all flex items-center justify-center gap-3 group shadow-xl shadow-primary/20 cursor-pointer"
                >
                  Lanjut ke Pembayaran Aman
                  <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </button>
              </>
            )}

            {/* STAGE 2: SECURE PAYMENT GATEWAY INTEGRATION */}
            {modalStage === 'payment' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    Pilih Metode Pembayaran Aman
                  </h3>
                  <span className="text-xs font-bold text-accent">Rp {Math.round(total).toLocaleString('id-ID')}</span>
                </div>

                {/* Tabs */}
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('qris')}
                    className={`py-3 px-2 rounded-xl text-center border transition-all cursor-pointer ${
                      paymentMethod === 'qris'
                        ? 'border-accent bg-accent/5 ring-1 ring-accent'
                        : 'border-slate-200 bg-slate-50 hover:bg-white'
                    }`}
                  >
                    <QrCode className="w-4 h-4 mx-auto mb-1 text-accent" />
                    <span className="text-[11px] font-bold block text-slate-900">QRIS</span>
                    <span className="text-[9px] text-slate-400">GoPay/OVO/BCA</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('virtual_account')}
                    className={`py-3 px-2 rounded-xl text-center border transition-all cursor-pointer ${
                      paymentMethod === 'virtual_account'
                        ? 'border-accent bg-accent/5 ring-1 ring-accent'
                        : 'border-slate-200 bg-slate-50 hover:bg-white'
                    }`}
                  >
                    <Building2 className="w-4 h-4 mx-auto mb-1 text-accent" />
                    <span className="text-[11px] font-bold block text-slate-900">VA Bank</span>
                    <span className="text-[9px] text-slate-400">BCA/Mandiri/BNI</span>
                  </button>
                </div>

                {/* QRIS Body */}
                {paymentMethod === 'qris' && (
                  <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center flex flex-col items-center">
                    <div className="flex items-center justify-between w-full mb-3 text-xs">
                      <span className="font-bold text-slate-700">QRIS Standar Nasional (ASPI)</span>
                      <span className="font-mono text-amber-600 font-bold bg-amber-50 px-2 py-0.5 rounded flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {formatTimer(qrisTimer)}
                      </span>
                    </div>

                    <div className="p-3 bg-white rounded-xl shadow-xs border border-slate-200 mb-3 inline-block">
                      <div className="w-32 h-32 sm:w-36 sm:h-36 bg-slate-900 p-2 rounded-lg flex items-center justify-center text-white">
                        <QrCode className="w-28 h-28 text-white" />
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-500 max-w-xs mb-4">
                      Scan kode QR di atas menggunakan GoPay, OVO, Dana, LinkAja, BCA Mobile, atau Livin' Mandiri.
                    </p>

                    <button
                      type="button"
                      onClick={handleFinalizePayment}
                      disabled={submitting}
                      className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs uppercase tracking-wider cursor-pointer"
                    >
                      {submitting ? 'Memverifikasi Pembayaran...' : 'Simulasi Pembayaran QRIS Sukses'}
                    </button>
                  </div>
                )}

                {/* Credit Card Body */}

                {/* Virtual Account Body */}
                {paymentMethod === 'virtual_account' && (
                  <div className="space-y-4">
                    <div className="flex gap-2">
                      {(['BCA', 'Mandiri', 'BNI'] as const).map((b, bIdx) => (
                        <button
                          key={`bmodal-bank-${b}-${bIdx}`}
                          type="button"
                          onClick={() => setVaBank(b)}
                          className={`flex-1 py-2 rounded-xl text-xs font-bold border ${
                            vaBank === b ? 'bg-accent text-white border-accent' : 'bg-slate-50 border-slate-200'
                          }`}
                        >
                          {b}
                        </button>
                      ))}
                    </div>

                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                      <div>
                        <span className="text-[9px] font-bold text-slate-400 uppercase block">No. Virtual Account {vaBank}</span>
                        <span className="font-mono text-base font-bold text-slate-900">{mockVaNumber}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(mockVaNumber);
                          setCopiedVa(true);
                          setTimeout(() => setCopiedVa(false), 2000);
                        }}
                        className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        {copiedVa ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedVa ? 'Disalin' : 'Salin'}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleFinalizePayment}
                      disabled={submitting}
                      className="w-full py-3.5 bg-accent hover:bg-accent/90 text-white rounded-xl font-bold text-xs uppercase tracking-wider cursor-pointer"
                    >
                      {submitting ? 'Memverifikasi Pembayaran...' : 'Simulasi Pembayaran VA Selesai'}
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setModalStage('details')}
                  className="w-full text-center text-xs font-bold text-slate-400 hover:text-slate-600 pt-2 cursor-pointer"
                >
                  &larr; Ubah Rincian Tanggal &amp; Profil
                </button>
              </div>
            )}

            {/* STAGE 3: RECEIPT */}
            {modalStage === 'receipt' && paymentReceipt && (
              <div className="space-y-6 text-center">
                <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-inner">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-slate-900">Pembayaran Terkonfirmasi!</h3>
                  <p className="text-xs text-slate-400 mt-0.5">Transaksi sewa kendaraan telah berhasil diamankan</p>
                </div>

                <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 text-left text-xs space-y-2.5">
                  <div className="flex justify-between border-b pb-2">
                    <span className="text-slate-400">Nomor Invoice</span>
                    <span className="font-mono font-bold text-slate-900">{paymentReceipt.invoiceNumber}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Kendaraan</span>
                    <span className="font-bold text-slate-900">{paymentReceipt.vehicleBrand} ({paymentReceipt.vehiclePlate})</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Penyewa</span>
                    <span className="font-bold text-slate-900">{paymentReceipt.customerName}</span>
                  </div>
                  <div className="flex justify-between border-t pt-2">
                    <span className="font-bold text-slate-900">Total Dibayar</span>
                    <span className="text-base font-bold text-emerald-600 font-display">Rp {Math.round(paymentReceipt.totalPaid).toLocaleString('id-ID')}</span>
                  </div>
                </div>

                <div className="flex flex-col-reverse sm:flex-row gap-2 sm:gap-3">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="flex-1 py-3 bg-slate-900 text-white rounded-xl text-xs font-bold uppercase flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Printer className="w-4 h-4" /> Cetak Struk
                  </button>
                  <button
                    type="button"
                    onClick={onSuccess}
                    className="flex-1 py-3 bg-accent text-white rounded-xl text-xs font-bold uppercase cursor-pointer"
                  >
                    Buka Sewa Saya
                  </button>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>

      {/* 3D SECURE OTP SIMULATION MODAL */}
      <AnimatePresence>
        {showOtpModal && (
          <motion.div
            key="otp-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[160] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-3xl p-6 sm:p-8 max-w-sm w-full shadow-2xl text-center border border-slate-100"
            >
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-accent flex items-center justify-center mx-auto mb-4">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">Otorisasi 3D Secure Kartu</h3>
              <p className="text-xs text-slate-500 mt-1 mb-5">
                Masukkan kode verifikasi SMS simulasi (contoh: 123456) untuk menyelesaikan pembayaran senilai Rp {Math.round(total).toLocaleString('id-ID')}.
              </p>

              <input
                type="text"
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="123456"
                className="w-full text-center text-xl font-mono font-bold tracking-[0.5em] py-3 bg-slate-50 border rounded-xl mb-6"
              />

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowOtpModal(false)}
                  className="flex-1 py-2.5 border rounded-xl text-xs font-bold"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleFinalizePayment}
                  disabled={submitting}
                  className="flex-1 py-2.5 bg-accent text-white rounded-xl text-xs font-bold"
                >
                  {submitting ? 'Memverifikasi...' : 'Konfirmasi'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mandatory e-KYC Identity & Biometric Face Scanner Modal */}
      <IdentityScannerModal
        isOpen={showKycModal}
        onClose={() => setShowKycModal(false)}
        initialName={displayName}
        onIdExtracted={(docNumber, docType, fullName) => {
          setIdentityNo(docNumber);
          if (fullName) setDisplayName(fullName);
          setAutoFilledNotice(docNumber);
        }}
        onVerificationComplete={handleKycVerificationComplete}
      />
    </>
  );
}
