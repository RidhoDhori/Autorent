import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, 
  Car,
  ShieldCheck, 
  AlertCircle, 
  CheckCircle2,
  LogOut,
  RefreshCw
} from 'lucide-react';
import { useAuth } from '../lib/AuthContext';

export default function FirebaseLoginModal() {
  const { 
    user,
    profile,
    isLoginModalOpen, 
    closeLoginModal, 
    signInWithGoogle, 
    logout 
  } = useAuth();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isLoginModalOpen) return null;

  const getReadableErrorMessage = (err: any): string => {
    const code = err?.code || '';
    if (code === 'auth/popup-closed-by-user') {
      return 'Jendela Google ditutup sebelum selesai masuk.';
    }
    if (code === 'auth/popup-blocked') {
      return 'Pop-up Google diblokir peramban. Harap izinkan pop-up.';
    }
    if (code === 'auth/cancelled-popup-request') {
      return 'Proses masuk dibatalkan. Silakan coba lagi.';
    }
    if (code === 'auth/network-request-failed') {
      return 'Koneksi jaringan terputus. Periksa internet Anda.';
    }
    return err?.message || 'Gagal masuk dengan Google. Silakan coba kembali.';
  };

  const handleGoogleAuth = async () => {
    setError(null);
    setLoading(true);
    try {
      await signInWithGoogle();
      closeLoginModal();
    } catch (err: any) {
      setError(getReadableErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      setError(null);
    } catch (err: any) {
      setError('Gagal keluar. Silakan coba kembali.');
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
        <motion.div
          initial={{ scale: 0.95, opacity: 0, y: 10 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.95, opacity: 0, y: 10 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="relative bg-white w-full max-w-sm rounded-3xl p-6 sm:p-7 shadow-2xl border border-slate-100 flex flex-col items-center text-center"
        >
          {/* Close button */}
          <button
            onClick={closeLoginModal}
            className="absolute top-4 right-4 w-8 h-8 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center transition-all cursor-pointer"
            title="Tutup"
          >
            <X className="w-4 h-4" />
          </button>

          {/* AutoRent Brand Logo */}
          <div className="w-12 h-12 accent-gradient flex items-center justify-center rounded-2xl shadow-lg shadow-accent/25 mb-3.5">
            <Car className="text-white w-6 h-6" />
          </div>

          {/* Title */}
          <h3 className="text-xl font-display font-bold text-primary tracking-tight">
            {user ? (
              'Akun Google'
            ) : (
              <>
                Masuk ke AUTO<span className="text-accent underline decoration-accent/30 underline-offset-4">RENT</span>
              </>
            )}
          </h3>

          <p className="text-xs text-slate-500 mt-1 leading-relaxed max-w-[260px]">
            {user 
              ? 'Akun Anda aktif dan terhubung melalui Google Firebase' 
              : 'Gunakan akun Google Anda untuk sewa mobil & verifikasi instan.'}
          </p>

          {/* Error Alert */}
          {error && (
            <div className="w-full mt-4 p-3 bg-red-50 border border-red-200/80 rounded-xl text-red-600 text-xs flex items-center gap-2 text-left">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
              <span className="flex-1 leading-snug">{error}</span>
            </div>
          )}

          {/* Authenticated State */}
          {user ? (
            <div className="w-full mt-5 space-y-3">
              <div className="p-3.5 bg-slate-50 border border-slate-200/70 rounded-2xl flex items-center gap-3 text-left">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName}
                    className="w-11 h-11 rounded-xl border-2 border-white shadow-xs object-cover shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-xl accent-gradient text-white font-bold flex items-center justify-center shrink-0">
                    {user.displayName.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-900 truncate">
                      {profile?.displayName || user.displayName}
                    </span>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  </div>
                  <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
                  <span className="inline-block mt-1 text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider bg-accent/10 text-accent">
                    {profile?.role === 'admin' ? 'Administrator' : 'Pelanggan'}
                  </span>
                </div>
              </div>

              {/* Action buttons */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleGoogleAuth}
                  disabled={loading}
                  className="py-2.5 px-3 bg-white hover:bg-slate-50 border border-slate-200 hover:border-accent rounded-xl text-xs font-bold text-slate-700 flex items-center justify-center gap-1.5 cursor-pointer transition-all disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-accent ${loading ? 'animate-spin' : ''}`} />
                  <span>Ganti Akun</span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="py-2.5 px-3 bg-red-50 hover:bg-red-100 border border-red-200 text-red-600 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Keluar</span>
                </button>
              </div>

              <button
                type="button"
                onClick={closeLoginModal}
                className="w-full py-3 bg-primary hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all cursor-pointer shadow-md shadow-primary/10 mt-1"
              >
                Lanjut ke Aplikasi
              </button>
            </div>
          ) : (
            /* Unauthenticated Minimalist Google Login */
            <div className="w-full mt-6 space-y-4">
              <button
                type="button"
                onClick={handleGoogleAuth}
                disabled={loading}
                className="w-full py-3.5 px-4 bg-white hover:bg-slate-50 border border-slate-200 hover:border-accent hover:shadow-md rounded-2xl font-bold text-xs text-slate-800 flex items-center justify-center gap-3 transition-all cursor-pointer disabled:opacity-60 active:scale-[0.98] group"
              >
                {loading ? (
                  <div className="flex items-center gap-2.5 text-slate-600 text-xs">
                    <div className="w-4 h-4 border-2 border-accent border-t-transparent rounded-full animate-spin" />
                    <span>Menghubungkan ke Google...</span>
                  </div>
                ) : (
                  <>
                    <svg className="w-5 h-5 shrink-0 group-hover:scale-105 transition-transform" viewBox="0 0 24 24">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                      />
                    </svg>
                    <span>Lanjutkan dengan Google</span>
                  </>
                )}
              </button>

              {/* Minimal Trust Badge */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-center gap-1.5 text-[11px] text-slate-400 font-medium">
                <ShieldCheck className="w-3.5 h-3.5 text-accent" />
                <span>Google Firebase Authentication</span>
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
