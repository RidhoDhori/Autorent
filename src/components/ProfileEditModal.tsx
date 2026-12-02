import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, User, Phone, MapPin, CreditCard, Save, AlertCircle, CheckCircle, ShieldCheck, Camera, Lock } from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { UserService } from '../lib/services';
import { KycVerificationData } from '../lib/models';
import IdentityScannerModal from './IdentityScannerModal';

interface ProfileEditModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function ProfileEditModal({ isOpen, onClose }: ProfileEditModalProps) {
  const { user, profile, refreshProfile, updateKycVerification, signIn } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [identityNo, setIdentityNo] = useState('');
  const [address, setAddress] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const [showKycScanner, setShowKycScanner] = useState(false);
  const [kycData, setKycData] = useState<KycVerificationData | null>(null);
  const [isKycVerified, setIsKycVerified] = useState(false);

  useEffect(() => {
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
  }, [profile, isOpen, user?.uid]);

  const handleKycDone = (data: KycVerificationData) => {
    if (profile?.role === 'admin') return;
    setIsKycVerified(true);
    setKycData(data);
    setDisplayName(data.fullName);
    setIdentityNo(data.documentNumber);
    if (data.address) setAddress(data.address);
    updateKycVerification(data);
  };

  if (!isOpen) return null;

  if (profile?.role === 'admin') {
    return (
      <AnimatePresence>
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white w-full max-w-md rounded-3xl p-7 shadow-2xl text-center">
            <ShieldCheck className="w-10 h-10 text-emerald-600 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-slate-900">Profil Administrator</h3>
            <p className="text-xs text-slate-500 mt-2">Profil admin tidak menggunakan scan KTP, scan wajah, NIK, atau alamat domisili customer.</p>
            <button type="button" onClick={onClose} className="mt-6 w-full py-3 bg-primary text-white rounded-xl text-xs font-bold">Tutup</button>
          </motion.div>
        </div>
      </AnimatePresence>
    );
  }

  if (!user) {
    return (
      <AnimatePresence>
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <motion.div
            initial={{ scale: 0.95, opacity: 0, y: 15 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 15 }}
            className="bg-white w-full max-w-sm rounded-3xl p-6 text-center space-y-4 shadow-2xl border border-slate-100"
          >
            <div className="w-14 h-14 bg-slate-50 rounded-2xl flex items-center justify-center mx-auto border border-slate-200">
              <svg className="w-7 h-7" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
            </div>
            <h3 className="text-base font-bold text-slate-900">Masuk dengan Akun Google</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Untuk mengedit profil dan menghubungkan data e-KYC NIK, silakan masuk dengan Akun Google melalui Firebase.
            </p>
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl cursor-pointer transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  signIn();
                }}
                className="flex-1 py-3 bg-accent hover:bg-indigo-700 text-white font-bold text-xs rounded-xl cursor-pointer transition-colors shadow-md shadow-accent/20"
              >
                Masuk Google
              </button>
            </div>
          </motion.div>
        </div>
      </AnimatePresence>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (!displayName.trim()) {
      setError('Nama Lengkap tidak boleh kosong.');
      return;
    }

    if (phoneNumber && !/^[0-9+\s\-()]+$/.test(phoneNumber)) {
      setError('Format Nomor HP tidak valid. Hanya diperbolehkan angka, spasi, tanda tambah (+), tanda hubung (-), dan tanda kurung ().');
      return;
    }

    setSaving(true);
    try {
      await UserService.updateProfile(user.uid, {
        displayName,
        phoneNumber,
        identityNo,
        address,
      });
      await refreshProfile();
      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        onClose();
      }, 1200);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Gagal memperbarui profil. Silakan coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
        <motion.div
          initial={{ scale: 0.95, opacity: 0, y: 15 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.95, opacity: 0, y: 15 }}
          className="bg-white w-full max-w-lg rounded-3xl overflow-hidden shadow-2xl border border-slate-100 relative"
        >
          {/* Header */}
          <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
            <div>
              <h3 className="text-xl font-display font-bold text-primary">
                Edit <span className="text-accent">Profil Anda</span>
              </h3>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">
                Perbarui nomor hp dan identitas Anda
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-slate-100 rounded-xl transition-colors text-slate-400 hover:text-primary cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Form Content */}
          <form onSubmit={handleSave} className="p-6 space-y-6">
            {error && (
              <div className="p-4 bg-red-50 border border-red-100 rounded-2xl flex items-start gap-3 text-red-600 text-xs font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div className="p-4 bg-green-50 border border-green-100 rounded-2xl flex items-start gap-3 text-green-600 text-xs font-semibold">
                <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>Profil Anda berhasil diperbarui!</span>
              </div>
            )}

            {/* e-KYC Verification Box */}
            <div className={`p-4 rounded-2xl border transition-all ${
              isKycVerified
                ? 'bg-emerald-50/80 border-emerald-200'
                : 'bg-amber-50/80 border-amber-200'
            }`}>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className={`w-4 h-4 ${isKycVerified ? 'text-emerald-600' : 'text-amber-600'}`} />
                  <span className={`text-xs font-bold ${isKycVerified ? 'text-emerald-900' : 'text-amber-900'}`}>
                    {isKycVerified ? 'Identitas Terverifikasi Biometrik (e-KYC)' : 'Verifikasi Identitas & Biometrik Wajib'}
                  </span>
                </div>
                <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                  isKycVerified ? 'bg-emerald-200 text-emerald-900' : 'bg-amber-200 text-amber-900'
                }`}>
                  {isKycVerified ? `${kycData?.matchScore || 98.4}% Match` : 'Belum Scan'}
                </span>
              </div>

              <p className="text-[11px] text-slate-500 mb-3">
                {isKycVerified
                  ? 'KTP/SIM dan wajah Anda telah diverifikasi anti-fraud. Data tersinkronisasi otomatis untuk seluruh pemesanan.'
                  : 'Pindai KTP/SIM dan foto wajah selfie Anda untuk mengaktifkan status penyewa resmi dan mencegah penyalahgunaan data palsu.'}
              </p>

              {isKycVerified && kycData && (
                <div className="flex items-center gap-3 bg-white p-2.5 rounded-xl border border-emerald-200/60 mb-3">
                  {kycData.idCardPhotoUrl && (
                    <div className="w-14 h-10 rounded-lg overflow-hidden bg-slate-900 shrink-0 border border-slate-200">
                      <img src={kycData.idCardPhotoUrl} alt="ID Document" className="w-full h-full object-cover" />
                    </div>
                  )}
                  {kycData.facePhotoUrl && (
                    <div className="w-10 h-10 rounded-full overflow-hidden bg-slate-900 shrink-0 border-2 border-emerald-400">
                      <img src={kycData.facePhotoUrl} alt="Face Selfie" className="w-full h-full object-cover" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">{kycData.fullName}</p>
                    <p className="text-[10px] font-mono text-slate-500 truncate">{kycData.documentType}: {kycData.documentNumber}</p>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowKycScanner(true)}
                className={`w-full py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-all ${
                  isKycVerified
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : 'bg-amber-600 hover:bg-amber-700 text-white shadow-md shadow-amber-600/20'
                }`}
              >
                <Camera className="w-4 h-4" />
                {isKycVerified ? 'Pindai Ulang Dokumen & Wajah' : 'Mulai Scan KTP/SIM & Wajah Sekarang'}
              </button>
            </div>

            <div className="space-y-4">
              {/* Nama Lengkap */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
                  Nama Lengkap
                </label>
                <div className="relative">
                  <User className="absolute left-4 top-3.5 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Nama Lengkap Anda"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-100 focus:border-accent hover:border-slate-200 rounded-2xl text-xs font-semibold focus:bg-white focus:ring-4 focus:ring-accent/5 outline-none transition-all"
                  />
                </div>
              </div>

              {/* Email (Read Only) */}
              <div className="space-y-1.5 opacity-70">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
                  Alamat Email (Akun)
                </label>
                <input
                  type="email"
                  disabled
                  value={user.email || ''}
                  className="w-full px-4 py-3 bg-slate-100 border border-slate-100 rounded-2xl text-xs font-mono text-slate-500 cursor-not-allowed outline-none"
                />
              </div>

              {/* Nomor HP */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
                  Nomor HP
                </label>
                <div className="relative">
                  <Phone className="absolute left-4 top-3.5 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Contoh: 081234567890"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-100 focus:border-accent hover:border-slate-200 rounded-2xl text-xs font-semibold focus:bg-white focus:ring-4 focus:ring-accent/5 outline-none transition-all"
                  />
                </div>
              </div>

              {/* Nomor Identitas */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
                    No Identitas / KTP / SIM
                  </label>
                  {isKycVerified ? (
                    <span className="text-[9px] font-bold text-emerald-700 bg-emerald-100 border border-emerald-300 px-2 py-0.5 rounded-full flex items-center gap-1">
                      <Lock className="w-2.5 h-2.5 text-emerald-600" /> Otomatis Terisi via Scan {kycData?.documentType || 'KTP'}
                    </span>
                  ) : (
                    <span className="text-[9px] font-bold text-amber-700 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-full flex items-center gap-1">
                      <Camera className="w-2.5 h-2.5 text-amber-600" /> Otomatis dari Scan KTP/SIM
                    </span>
                  )}
                </div>
                <div className="relative">
                  <CreditCard className="absolute left-4 top-3.5 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    readOnly
                    onClick={() => {
                      if (!isKycVerified) setShowKycScanner(true);
                    }}
                    placeholder={isKycVerified ? identityNo : "NIK otomatis terisi setelah scan KTP atau SIM"}
                    value={identityNo}
                    className={`w-full pl-11 pr-32 py-3 rounded-2xl text-xs font-mono font-bold outline-none transition-all ${
                      isKycVerified
                        ? 'bg-emerald-50/70 border-2 border-emerald-300 text-emerald-950 cursor-default'
                        : 'bg-slate-50 border border-amber-300 text-slate-600 cursor-pointer hover:border-amber-500'
                    }`}
                  />
                  {!isKycVerified ? (
                    <button
                      type="button"
                      onClick={() => setShowKycScanner(true)}
                      className="absolute right-1.5 top-1.5 bottom-1.5 px-3 bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-bold rounded-xl flex items-center gap-1 cursor-pointer transition-all"
                    >
                      <Camera className="w-3 h-3" />
                      Scan KTP/SIM
                    </button>
                  ) : (
                    <div className="absolute right-3 top-3 text-[10px] font-bold text-emerald-700 flex items-center gap-1">
                      <Lock className="w-3 h-3 text-emerald-600" /> Terverifikasi
                    </div>
                  )}
                </div>
                <p className="text-[10px] text-slate-400">
                  {isKycVerified ? (
                    <span className="text-emerald-700 font-medium">✓ NIK sah dan terkunci otomatis dari scan dokumen fisik asli e-KYC.</span>
                  ) : (
                    <span className="text-amber-700 font-medium">ℹ️ Scan KTP atau SIM untuk mengisi NIK otomatis dan mencegah pemalsuan identitas.</span>
                  )}
                </p>
              </div>

              {/* Alamat Lengkap */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
                  Alamat Lengkap
                </label>
                <div className="relative">
                  <MapPin className="absolute left-4 top-3.5 w-4 h-4 text-slate-400" />
                  <textarea
                    placeholder="Alamat domisili saat ini untuk verifikasi rental"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    rows={2}
                    className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-100 focus:border-accent hover:border-slate-200 rounded-2xl text-xs font-semibold focus:bg-white focus:ring-4 focus:ring-accent/5 outline-none transition-all resize-none"
                  />
                </div>
              </div>
            </div>

            {/* Footer buttons */}
            <div className="flex gap-3 justify-end pt-4 border-t border-slate-50">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-3 text-xs font-bold uppercase tracking-widest border border-slate-200 text-slate-500 hover:bg-slate-50 rounded-xl transition-all cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-3 bg-primary text-white text-xs font-bold uppercase tracking-widest rounded-xl hover:bg-slate-800 disabled:opacity-50 transition-all flex items-center gap-2 group shadow-lg shadow-primary/10 cursor-pointer"
              >
                {saving ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <Save className="w-4 h-4 group-hover:scale-110 transition-transform" />
                    Simpan Perubahan
                  </>
                )}
              </button>
            </div>
          </form>
        </motion.div>
      </div>

      <IdentityScannerModal
        isOpen={showKycScanner}
        onClose={() => setShowKycScanner(false)}
        initialName={displayName}
        onIdExtracted={(docNumber, docType, fullName) => {
          setIdentityNo(docNumber);
          if (fullName) setDisplayName(fullName);
        }}
        onVerificationComplete={handleKycDone}
      />
    </AnimatePresence>
  );
}
