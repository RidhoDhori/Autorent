import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, 
  Receipt, 
  Calendar, 
  CreditCard, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  Printer, 
  ArrowRight,
  ShieldCheck,
  Search,
  ExternalLink
} from 'lucide-react';
import { Booking, Vehicle } from '../types';
import { BookingApi } from '../lib/api';

interface RentalHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  vehicles: Vehicle[];
}

export const RentalHistoryModal: React.FC<RentalHistoryModalProps> = ({
  isOpen,
  onClose,
  vehicles,
}) => {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedReceiptBooking, setSelectedReceiptBooking] = useState<Booking | null>(null);

  useEffect(() => {
    if (isOpen) {
      const fetchBookings = async () => {
        setLoading(true);
        try {
          const list = await BookingApi.getAll();
          setBookings(list);
        } catch (e) {
          console.error(e);
        } finally {
          setLoading(false);
        }
      };
      fetchBookings();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const filteredBookings = bookings.filter((b) => {
    const q = searchQuery.toLowerCase();
    const v = vehicles.find((item) => item.id === b.vehicleId);
    return (
      b.invoiceNumber?.toLowerCase().includes(q) ||
      b.customerName?.toLowerCase().includes(q) ||
      v?.brand?.toLowerCase().includes(q) ||
      v?.model?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 sm:p-6 bg-slate-950/70 backdrop-blur-md overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="bg-white w-full max-w-4xl rounded-[32px] overflow-hidden shadow-2xl border border-slate-100 flex flex-col my-auto relative max-h-[85vh]"
      >
        {/* Header */}
        <div className="p-6 sm:p-8 pb-5 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-md bg-accent/10 text-accent font-bold text-[10px] uppercase tracking-wider">
                Digital Invoice &amp; Transactions
              </span>
            </div>
            <h2 className="text-2xl font-display font-bold text-slate-900">
              Riwayat Sewa &amp; Struk Pembayaran
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Daftar reservasi rental mobil dan status pembayaran yang tercatat dalam sistem AutoRent.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2.5 rounded-2xl hover:bg-slate-200 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search bar */}
        <div className="px-6 sm:px-8 py-4 border-b border-slate-100 bg-white flex items-center gap-3">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari berdasarkan No. Invoice, nama mobil, atau nama penyewa..."
            className="w-full text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none"
          />
        </div>

        {/* Content list */}
        <div className="p-6 sm:p-8 overflow-y-auto flex-1 divide-y divide-slate-100">
          {loading ? (
            <div className="py-20 text-center">
              <div className="w-8 h-8 border-3 border-accent border-t-transparent rounded-full animate-spin mx-auto mb-3" />
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                Mengambil data transaksi...
              </p>
            </div>
          ) : filteredBookings.length === 0 ? (
            <div className="py-20 text-center">
              <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
                <Receipt className="w-7 h-7" />
              </div>
              <h4 className="text-sm font-bold text-slate-800">Tidak ada riwayat ditemukan</h4>
              <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                {searchQuery
                  ? 'Tidak ada transaksi yang cocok dengan kata kunci pencarian Anda.'
                  : 'Anda belum memiliki transaksi rental. Pilih mobil di katalog untuk memulai!'}
              </p>
            </div>
          ) : (
            filteredBookings.map((booking, idx) => {
              const car = vehicles.find((v) => v.id === booking.vehicleId);
              const isPaid = booking.status === 'paid' || booking.status === 'confirmed' || booking.status === 'completed';

              return (
                <div
                  key={`history-${booking.id || idx}-${idx}`}
                  className="py-5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-4">
                    <img
                      src={car?.imageUrl || 'https://images.unsplash.com/photo-1549399542-7e3f8b79c341?auto=format&fit=crop&q=80&w=300'}
                      alt={car?.brand || 'Mobil'}
                      className="w-20 h-16 rounded-2xl object-cover shrink-0 border border-slate-100 shadow-xs"
                    />
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-mono text-[11px] font-bold text-slate-400">
                          {booking.invoiceNumber || booking.id}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase ${
                            isPaid
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          {booking.status}
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-slate-900 leading-tight">
                        {car ? `${car.brand} ${car.model}` : 'Kendaraan AutoRent'}
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Penyewa: <strong className="text-slate-700">{booking.customerName}</strong> &bull; {booking.customerPhone}
                      </p>
                      <div className="flex items-center gap-3 mt-1.5 text-[11px] text-slate-400">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-accent" />
                          {new Date(booking.startDate).toLocaleDateString()} - {new Date(booking.endDate).toLocaleDateString()}
                        </span>
                        <span>&bull;</span>
                        <span>{booking.durationDays || 2} Hari</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-3 shrink-0 pt-3 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                    <div className="sm:text-right">
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Total Biaya</span>
                      <span className="text-lg font-display font-bold text-slate-900">Rp {Number(booking.totalPrice).toLocaleString('id-ID')}</span>
                    </div>

                    <button
                      onClick={() => setSelectedReceiptBooking(booking)}
                      className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Lihat Struk
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            Seluruh transaksi dilindungi jaminan keamanan AutoRent
          </span>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-900 text-white font-bold text-xs uppercase cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </motion.div>

      {/* STUK MODAL DETAIL POPUP */}
      <AnimatePresence>
        {selectedReceiptBooking && (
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
              className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl relative"
            >
              <button
                onClick={() => setSelectedReceiptBooking(null)}
                className="absolute top-5 right-5 p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="text-center pb-4 mb-4 border-b border-dashed border-slate-300">
                <div className="w-12 h-12 bg-accent/10 text-accent rounded-2xl flex items-center justify-center mx-auto mb-2">
                  <Receipt className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-slate-900">E-Receipt Resmi AutoRent</h3>
                <p className="text-xs text-slate-400 font-mono mt-0.5">{selectedReceiptBooking.invoiceNumber}</p>
              </div>

              <div className="space-y-3 text-xs mb-6">
                <div className="flex justify-between text-slate-600">
                  <span>Nama Pelanggan:</span>
                  <strong className="text-slate-900">{selectedReceiptBooking.customerName}</strong>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Nomor Kontak:</span>
                  <span className="font-mono">{selectedReceiptBooking.customerPhone}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Paket Sewa:</span>
                  <span>{selectedReceiptBooking.rentalPlan} Plan</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Periode Sewa:</span>
                  <span>
                    {new Date(selectedReceiptBooking.startDate).toLocaleDateString()} - {new Date(selectedReceiptBooking.endDate).toLocaleDateString()}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Metode Pembayaran:</span>
                  <span className="uppercase font-semibold">{selectedReceiptBooking.paymentMethod || 'QRIS'}</span>
                </div>
                <div className="pt-3 border-t border-slate-200 flex justify-between items-center text-sm">
                  <span className="font-bold text-slate-900">Total Nominal:</span>
                  <span className="text-xl font-display font-bold text-emerald-600">
                    Rp {Number(selectedReceiptBooking.totalPrice).toLocaleString('id-ID')}
                  </span>
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex-1 py-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-xs uppercase flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Printer className="w-4 h-4" /> Cetak Struk
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedReceiptBooking(null)}
                  className="py-3 px-5 border border-slate-200 text-slate-600 rounded-xl font-bold text-xs uppercase cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
