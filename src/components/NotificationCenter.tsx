import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Bell, 
  CheckCheck, 
  Sparkles, 
  CreditCard, 
  Calendar, 
  Tag, 
  AlertCircle, 
  X, 
  Clock, 
  ChevronRight,
  ShieldCheck
} from 'lucide-react';
import { useNotifications } from '../context/NotificationContext';
import { AppNotification, NotificationType } from '../types';

interface NotificationCenterProps {
  onSelectBooking?: (bookingId: string) => void;
  onSelectVehicle?: (vehicleId: string) => void;
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({
  onSelectBooking,
  onSelectVehicle,
}) => {
  const { notifications, unreadCount, markAsRead, markAllAsRead, toasts, dismissToast } = useNotifications();
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'all' | 'payment' | 'ai' | 'promo'>('all');
  const panelRef = useRef<HTMLDivElement>(null);

  // Close when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const filteredNotifications = notifications.filter((n) => {
    if (activeTab === 'all') return true;
    if (activeTab === 'payment') return n.type === 'payment' || n.type === 'booking';
    if (activeTab === 'ai') return n.type === 'ai_recommendation';
    if (activeTab === 'promo') return n.type === 'promo' || n.type === 'system' || n.type === 'maintenance';
    return true;
  });

  const getIcon = (type: NotificationType) => {
    switch (type) {
      case 'payment':
        return <CreditCard className="w-4 h-4 text-emerald-500" />;
      case 'ai_recommendation':
        return <Sparkles className="w-4 h-4 text-indigo-500" />;
      case 'booking':
        return <Calendar className="w-4 h-4 text-blue-500" />;
      case 'promo':
        return <Tag className="w-4 h-4 text-amber-500" />;
      case 'maintenance':
      case 'system':
      default:
        return <ShieldCheck className="w-4 h-4 text-slate-500" />;
    }
  };

  const formatTimeAgo = (timestamp: string) => {
    try {
      const diffMs = Date.now() - new Date(timestamp).getTime();
      const diffSec = Math.floor(diffMs / 1000);
      const diffMin = Math.floor(diffSec / 60);
      const diffHours = Math.floor(diffMin / 60);
      const diffDays = Math.floor(diffHours / 24);

      if (diffSec < 60) return 'Baru saja';
      if (diffMin < 60) return `${diffMin} menit yang lalu`;
      if (diffHours < 24) return `${diffHours} jam yang lalu`;
      return `${diffDays} hari yang lalu`;
    } catch {
      return 'Beberapa waktu lalu';
    }
  };

  return (
    <>
      {/* Toast Notification Stack at Top-Right */}
      <div className="fixed top-20 right-6 z-[100] flex flex-col gap-3 pointer-events-none max-w-sm w-full">
        <AnimatePresence>
          {toasts.map((toast, idx) => (
            <motion.div
              key={`toast-${toast.id || idx}-${idx}`}
              initial={{ opacity: 0, y: -20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 50, scale: 0.95 }}
              className="pointer-events-auto bg-white/95 text-slate-900 backdrop-blur-xl p-4 rounded-2xl shadow-xl border border-slate-200/80 flex items-start gap-3.5"
            >
              <div className="w-9 h-9 rounded-xl bg-slate-50 flex items-center justify-center shrink-0 border border-slate-100">
                {getIcon(toast.type)}
              </div>
              <div className="flex-1 min-w-0 pr-1">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-900 truncate">{toast.title}</h4>
                  <span className="text-[10px] text-slate-400 ml-2 shrink-0">Sekarang</span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5 line-clamp-2 leading-relaxed">{toast.message}</p>
              </div>
              <button
                onClick={() => dismissToast(toast.id)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Bell Trigger Button */}
      <div className="relative" ref={panelRef}>
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="relative p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 transition-all focus:outline-none focus:ring-2 focus:ring-accent/20 cursor-pointer"
          aria-label="Notifikasi"
          title="Notifikasi & Pembaruan Terkini"
        >
          <Bell className="w-5 h-5 text-slate-700" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center px-1.5 text-[10px] font-bold text-white bg-accent rounded-full ring-2 ring-white animate-pulse">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>

        {/* Dropdown Popover */}
        <AnimatePresence>
          {isOpen && (
            <motion.div
              key="notification-popover"
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              transition={{ duration: 0.2 }}
              className="absolute right-0 mt-3 w-96 sm:w-[420px] bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden z-50 origin-top-right text-slate-900"
            >
              {/* Header */}
              <div className="p-5 pb-4 border-b border-slate-100 bg-slate-50/70">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-accent/10 text-accent flex items-center justify-center">
                      <Bell className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900 leading-tight">Pusat Notifikasi</h3>
                      <p className="text-[11px] text-slate-500 font-medium">
                        {unreadCount > 0 ? `${unreadCount} pesan belum dibaca` : 'Semua pembaruan telah dibaca'}
                      </p>
                    </div>
                  </div>
                  {unreadCount > 0 && (
                    <button
                      onClick={markAllAsRead}
                      className="text-[11px] font-bold text-accent hover:text-accent/80 flex items-center gap-1 transition-colors px-2 py-1 rounded-lg hover:bg-accent/5 cursor-pointer"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      Tandai Dibaca
                    </button>
                  )}
                </div>

                {/* Filter Tabs */}
                <div className="flex items-center gap-1.5 bg-slate-200/60 p-1 rounded-xl text-xs font-semibold">
                  <button
                    onClick={() => setActiveTab('all')}
                    className={`flex-1 py-1.5 px-2 rounded-lg text-center transition-all ${
                      activeTab === 'all'
                        ? 'bg-white text-slate-900 shadow-xs font-bold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Semua
                  </button>
                  <button
                    onClick={() => setActiveTab('payment')}
                    className={`flex-1 py-1.5 px-2 rounded-lg text-center transition-all ${
                      activeTab === 'payment'
                        ? 'bg-white text-slate-900 shadow-xs font-bold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Bayar
                  </button>
                  <button
                    onClick={() => setActiveTab('ai')}
                    className={`flex-1 py-1.5 px-2 rounded-lg text-center transition-all ${
                      activeTab === 'ai'
                        ? 'bg-white text-slate-900 shadow-xs font-bold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    AI Rekom
                  </button>
                  <button
                    onClick={() => setActiveTab('promo')}
                    className={`flex-1 py-1.5 px-2 rounded-lg text-center transition-all ${
                      activeTab === 'promo'
                        ? 'bg-white text-slate-900 shadow-xs font-bold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Promo
                  </button>
                </div>
              </div>

              {/* Notification Items List */}
              <div className="max-h-[380px] overflow-y-auto divide-y divide-slate-100">
                {filteredNotifications.length === 0 ? (
                  <div className="py-12 px-6 text-center">
                    <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-3 text-slate-400">
                      <Bell className="w-6 h-6" />
                    </div>
                    <p className="text-sm font-bold text-slate-700">Belum ada notifikasi baru</p>
                    <p className="text-xs text-slate-400 mt-1">
                      Pembaruan status sewa, pembayaran aman, dan rekomendasi AI akan muncul di sini secara real-time.
                    </p>
                  </div>
                ) : (
                  filteredNotifications.map((notif, idx) => (
                    <div
                      key={`notif-${notif.id || idx}-${idx}`}
                      onClick={() => {
                        markAsRead(notif.id);
                        if (notif.metadata?.vehicleId && onSelectVehicle) {
                          onSelectVehicle(notif.metadata.vehicleId);
                          setIsOpen(false);
                        }
                      }}
                      className={`p-4 transition-all flex items-start gap-3.5 cursor-pointer ${
                        notif.read ? 'bg-white hover:bg-slate-50' : 'bg-indigo-50/40 hover:bg-indigo-50/70'
                      }`}
                    >
                      <div className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center shrink-0 border border-slate-200/60 mt-0.5">
                        {getIcon(notif.type)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="text-xs font-bold text-slate-900 truncate">
                            {notif.title}
                          </h4>
                          {!notif.read && (
                            <span className="w-2 h-2 rounded-full bg-accent shrink-0" />
                          )}
                        </div>
                        <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                          {notif.message}
                        </p>
                        <div className="flex items-center gap-2 mt-2 text-[10px] text-slate-400 font-medium">
                          <Clock className="w-3 h-3" />
                          <span>{formatTimeAgo(notif.timestamp)}</span>
                          {notif.metadata?.invoiceNumber && (
                            <>
                              <span>&bull;</span>
                              <span className="font-mono text-accent font-bold">
                                {notif.metadata.invoiceNumber}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Footer */}
              <div className="p-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                <span className="flex items-center gap-1.5 font-medium text-slate-600">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  Sistem Real-Time AutoRent Aktif
                </span>
                <button
                  onClick={() => setIsOpen(false)}
                  className="font-bold text-slate-700 hover:text-slate-900 cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
};
