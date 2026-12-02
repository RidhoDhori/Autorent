import React from 'react';
import { motion } from 'motion/react';
import { Car, LogOut, User, Calendar, Settings, ShieldCheck } from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { NotificationCenter } from './NotificationCenter';
import { cn } from '../lib/utils';

interface NavbarProps {
  onShowBookings: () => void;
  onToggleAdmin?: () => void;
  onNavigate: (section: 'home' | 'fleet' | 'pricing' | 'support') => void;
  activeSection: string;
  onEditProfile?: () => void;
  onToggleAI?: () => void;
}

export default function Navbar({
  onShowBookings,
  onToggleAdmin,
  onNavigate,
  activeSection,
  onEditProfile,
  onToggleAI,
}: NavbarProps) {
  const { user, profile, signIn, logout } = useAuth();

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 modern-blur border-b border-slate-200/50">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 sm:h-20 flex items-center justify-between gap-2">
        {/* Brand Logo */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="flex items-center gap-2 sm:gap-3 cursor-pointer min-w-0"
          onClick={() => onNavigate('home')}
        >
          <div className="w-9 h-9 sm:w-10 sm:h-10 accent-gradient flex items-center justify-center rounded-xl shadow-lg shadow-accent/20 shrink-0">
            <Car className="text-white w-6 h-6" />
          </div>
          <span className="text-lg sm:text-2xl font-display font-bold tracking-tight text-primary whitespace-nowrap">
            AUTO<span className="text-accent underline decoration-accent/30 underline-offset-4">RENT</span>
          </span>
        </motion.div>

        {/* Center Links */}
        <div className="flex items-center gap-2 sm:gap-4 min-w-0">
          <div className="hidden md:flex items-center gap-8 mr-4">
            <button
              onClick={() => onNavigate('fleet')}
              className={cn(
                "text-sm font-bold transition-colors uppercase tracking-widest cursor-pointer",
                activeSection === 'fleet' ? "text-accent" : "text-slate-500 hover:text-accent"
              )}
            >
              Fleet
            </button>

            <button
              onClick={() => onNavigate('pricing')}
              className={cn(
                "text-sm font-bold transition-colors uppercase tracking-widest cursor-pointer",
                activeSection === 'pricing' ? "text-accent" : "text-slate-500 hover:text-accent"
              )}
            >
              Pricing
            </button>

            {profile?.role === 'admin' && (
              <button
                onClick={onToggleAdmin}
                className="text-sm font-bold text-accent hover:text-accent transition-colors uppercase tracking-widest flex items-center gap-2 cursor-pointer"
              >
                <Settings className="w-4 h-4" />
                Admin Panel
              </button>
            )}

            <button
              onClick={() => onNavigate('support')}
              className={cn(
                "text-sm font-bold transition-colors uppercase tracking-widest cursor-pointer",
                activeSection === 'support' ? "text-accent" : "text-slate-500 hover:text-accent"
              )}
            >
              Support
            </button>
          </div>

          <div className="h-4 w-[1px] bg-slate-200 hidden md:block" />

          {/* Right Section with Notification Center & Profile */}
          <div className="flex items-center gap-2 sm:gap-4">
            {/* Real-Time Notification Center Bell */}
            <NotificationCenter />

            {user ? (
              <div className="flex items-center gap-1 sm:gap-6 min-w-0">
                <button
                  onClick={onShowBookings}
                  className="flex items-center gap-1 sm:gap-2 text-[9px] sm:text-sm font-bold text-slate-700 hover:text-accent transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Calendar className="w-4 h-4" />
                  My Rentals
                </button>

                <div
                  className="flex items-center gap-1.5 sm:gap-3 border-l border-slate-100 pl-2 sm:pl-6 cursor-pointer group/navprof"
                  onClick={onEditProfile}
                  title="Edit Profil"
                >
                  <div className="text-right hidden sm:block">
                    <p className="text-sm font-bold leading-tight group-hover/navprof:text-accent transition-colors">
                      {profile?.displayName || user.displayName}
                    </p>
                    <p className="text-[10px] text-accent font-bold uppercase tracking-widest">
                      {profile?.role}
                    </p>
                  </div>
                  {user.photoURL && user.photoURL.length > 0 ? (
                    <img
                      src={user.photoURL}
                      alt="Avatar"
                      className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl border-2 border-white shadow-md group-hover/navprof:border-accent transition-colors object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-slate-100 flex items-center justify-center border border-slate-200 group-hover/navprof:border-accent transition-colors shrink-0">
                      <User className="w-5 h-5 text-slate-400 group-hover/navprof:text-accent transition-colors" />
                    </div>
                  )}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      signIn();
                    }}
                    className="p-1.5 sm:p-2 hover:bg-accent/10 rounded-lg text-slate-400 hover:text-accent transition-all cursor-pointer"
                    title="Pengaturan Akun / Google Auth"
                  >
                    <ShieldCheck className="w-4 h-4 text-accent" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      logout();
                    }}
                    className="p-1.5 sm:p-2 hover:bg-red-50 rounded-lg text-slate-400 hover:text-red-500 transition-all cursor-pointer"
                    title="Logout"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={signIn}
                className="px-2.5 sm:px-4 py-2.5 bg-white hover:bg-slate-50 text-[10px] sm:text-xs font-bold rounded-xl border border-slate-200 hover:border-accent hover:shadow-sm transition-all active:scale-95 shadow-xs cursor-pointer flex items-center gap-1.5 sm:gap-2.5 whitespace-nowrap"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24">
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
                <span>Masuk dengan Google</span>
                <span className="w-1.5 h-1.5 rounded-full bg-accent" title="Firebase Auth" />
              </button>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
