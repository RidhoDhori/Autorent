import React from 'react';
import { motion } from 'motion/react';
import { X, Calendar, Car } from 'lucide-react';
import { Booking, Vehicle } from '../lib/models';
import { BookingService, VehicleService } from '../lib/services';
import { useAuth } from '../lib/AuthContext';
import { cn } from '../lib/utils';

interface MyBookingsOverlayProps {
  onClose: () => void;
  onEditProfile?: () => void;
}

export default function MyBookingsOverlay({ onClose, onEditProfile }: MyBookingsOverlayProps) {
  const { user, signIn } = useAuth();
  const [bookings, setBookings] = React.useState<Booking[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [vehicles, setVehicles] = React.useState<Record<string, Vehicle>>({});

  React.useEffect(() => {
    if (user) {
      const fetchAll = async () => {
        const [b, v] = await Promise.all([
          BookingService.getMyBookings(user.uid),
          VehicleService.getAllVehicles(),
        ]);
        setBookings(b);
        const vehicleMap = v.reduce((acc, vehicle) => {
          if (vehicle.id) acc[vehicle.id] = vehicle;
          return acc;
        }, {} as Record<string, Vehicle>);
        setVehicles(vehicleMap);
        setLoading(false);
      };
      fetchAll();
    } else {
      setLoading(false);
    }
  }, [user]);

  const formatDate = (date: Date) => {
    try {
      return new Date(date).toLocaleDateString('id-ID', { month: 'short', day: 'numeric' });
    } catch {
      return '';
    }
  };

  return (
    <motion.div
      initial={{ x: '100%' }}
      animate={{ x: 0 }}
      exit={{ x: '100%' }}
      transition={{ type: 'spring', damping: 30, stiffness: 300 }}
      className="fixed inset-y-0 right-0 z-[110] w-full max-w-lg bg-white shadow-2xl border-l border-slate-100"
    >
      <div className="h-full flex flex-col">
        <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
          <div>
            <h2 className="text-3xl font-display font-bold text-primary">
              Your <span className="text-accent">Rentals</span>
            </h2>
            <p className="text-[10px] text-slate-400 uppercase tracking-[0.2em] mt-1 font-bold">
              Manage your active fleet
            </p>
            <button
              onClick={onEditProfile}
              className="text-[9px] text-accent hover:underline uppercase tracking-widest font-bold mt-2 flex items-center gap-1 cursor-pointer"
            >
              Edit Profil Anda &rarr;
            </button>
          </div>
          <button onClick={onClose} className="p-3 hover:bg-slate-100 rounded-2xl transition-colors group cursor-pointer">
            <X className="w-6 h-6 text-slate-400 group-hover:text-primary transition-colors" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-8 space-y-6">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 gap-4">
              <div className="w-10 h-10 border-4 border-accent/20 border-t-accent rounded-full animate-spin" />
              <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">Retrieving history...</p>
            </div>
          ) : !user ? (
            <div className="text-center py-16 px-8 bg-slate-50/70 rounded-3xl border border-dashed border-slate-200">
              <div className="w-16 h-16 bg-white rounded-2xl flex items-center justify-center mx-auto mb-5 shadow-sm border border-slate-100">
                <svg className="w-8 h-8" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
              </div>
              <h3 className="text-lg font-bold text-slate-800 mb-2">Masuk dengan Akun Google</h3>
              <p className="text-xs text-slate-500 mb-6 leading-relaxed max-w-sm mx-auto">
                Silakan masuk dengan Akun Google Anda via Firebase Authentication untuk mengakses dan memantau riwayat penyewaan mobil.
              </p>
              <button
                onClick={signIn}
                className="px-6 py-3.5 bg-primary hover:bg-slate-800 text-white text-xs font-bold uppercase tracking-wider rounded-xl transition-all cursor-pointer shadow-md inline-flex items-center gap-2"
              >
                <span>Masuk dengan Google</span>
              </button>
            </div>
          ) : bookings.length === 0 ? (
            <div className="text-center py-20 px-10 bg-slate-50/50 rounded-3xl border border-dashed border-slate-200">
              <div className="w-16 h-16 bg-white rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-sm">
                <Calendar className="w-8 h-8 text-accent/30" />
              </div>
              <h3 className="text-lg font-bold text-primary mb-2">No active rentals</h3>
              <p className="text-sm text-slate-400 mb-8">
                You haven't reserved any vehicles yet. Start exploring our premium fleet today.
              </p>
              <button
                onClick={onClose}
                className="px-6 py-3 bg-primary text-white text-xs font-bold uppercase tracking-widest rounded-xl hover:bg-slate-800 transition-all cursor-pointer"
              >
                Browse Fleet
              </button>
            </div>
          ) : (
            bookings.map((booking, idx) => {
              const vehicle = vehicles[booking.vehicleId];
              return (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: idx * 0.1 }}
                  key={`booking-${booking.id || idx}-${idx}`}
                  className="bg-white border border-slate-100 rounded-3xl overflow-hidden shadow-sm hover:shadow-lg transition-all duration-300"
                >
                  <div className="flex h-36">
                    <div className="w-1/3 overflow-hidden">
                      <img
                        src={vehicle?.imageUrl && vehicle.imageUrl.length > 0 ? vehicle.imageUrl : 'https://images.unsplash.com/photo-1542281286-9e0a16bb7366?q=80&w=800'}
                        alt={vehicle?.brand || 'Car'}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 p-5 flex flex-col justify-between">
                      <div>
                        <div className="flex justify-between items-start mb-2">
                          <h4 className="text-lg font-display font-bold text-primary">{vehicle?.brand || 'Vehicle'}</h4>
                          <span
                            className={cn(
                              "text-[8px] font-bold uppercase tracking-widest px-2 py-1 rounded-full",
                              booking.status === 'confirmed' || booking.status === 'paid' ? "bg-green-100 text-green-700 font-bold" :
                              booking.status === 'pending' ? "bg-indigo-100 text-indigo-700 font-bold" :
                              "bg-slate-100 text-slate-500"
                            )}
                          >
                            {booking.status}
                          </span>
                        </div>
                        <div className="flex flex-col gap-2">
                          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                            ID: {vehicle?.vehicleId || ''} &bull; {vehicle?.plate || ''}
                          </p>
                          <div className="flex items-center gap-4">
                            <div className="flex items-center gap-1.5 text-xs text-slate-600 font-medium">
                              <Calendar className="w-3.5 h-3.5 text-accent" />
                              {formatDate(booking.startDate)} - {formatDate(booking.endDate)}
                            </div>
                            <div className="text-sm font-display font-bold text-primary">
                              Rp {Number(booking.totalPrice).toLocaleString('id-ID')}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })
          )}
        </div>

        <div className="p-8 bg-slate-50/50 border-t border-slate-100">
          <div className="flex items-center justify-center gap-2 opacity-50">
            <div className="w-6 h-6 accent-gradient rounded-lg flex items-center justify-center">
              <Car className="text-white w-3 h-3" />
            </div>
            <p className="text-[10px] text-slate-800 font-bold uppercase tracking-[0.3em]">
              AutoRent Tech &copy; 2024
            </p>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
