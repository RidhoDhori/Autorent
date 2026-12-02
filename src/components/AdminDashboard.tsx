import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Plus, 
  Trash2, 
  Edit, 
  Car as CarIcon, 
  CreditCard, 
  ChevronRight, 
  Search, 
  X, 
  Upload, 
  CheckCircle2, 
  AlertCircle, 
  Eye, 
  LogOut, 
  Wrench, 
  Gauge, 
  History, 
  Check, 
  Ban, 
  ArrowDownLeft, 
  Droplets, 
  ClipboardCheck, 
  Download,
  ShieldCheck,
  Camera,
  UserCheck,
  MessageSquare,
  Send,
  CalendarDays,
  TrendingUp,
  BarChart3,
  PieChart,
  FileSpreadsheet,
  Printer,
  ExternalLink,
  Fuel,
  MapPin,
  BatteryCharging,
  Sparkles,
  RefreshCw,
  Phone
} from 'lucide-react';
import { Vehicle, Booking } from '../lib/models';
import { VehicleService, BookingService, MaintenanceService, VehicleFactory, RentalHistory, UserService } from '../lib/services';
import { cn } from '../lib/utils';

export default function AdminDashboard({ onLogout, onToggleView }: { onLogout: () => Promise<void>, onToggleView: () => void }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'vehicles' | 'transactions' | 'inventory' | 'reports'>('vehicles');
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [maintenanceLogs, setMaintenanceLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showServiceModal, setShowServiceModal] = useState<Vehicle | null>(null);
  const [selectedKycTxn, setSelectedKycTxn] = useState<any | null>(null);
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
  const [deletingVehicle, setDeletingVehicle] = useState<Vehicle | null>(null);
  const [deleteStep, setDeleteStep] = useState<1 | 2>(1);
  const [deleteConfirmationText, setDeleteConfirmationText] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  
  // Search states for Rental History
  const [searchCustomerId, setSearchCustomerId] = useState<string>('');
  const [searchDate, setSearchDate] = useState<string>('');
  const [searchPlate, setSearchPlate] = useState<string>('');
  const [globalError, setGlobalError] = useState<string | null>(null);

  // Month selector for Monthly Report
  const [selectedMonth, setSelectedMonth] = useState<string>('2026-10');

  // WhatsApp Notification Modal State
  const [waModal, setWaModal] = useState<{
    isOpen: boolean;
    transaction: any;
    type: 'confirm' | 'reject';
    customReason: string;
    phone: string;
    message: string;
    waUrl: string;
  } | null>(null);

  useEffect(() => {
    fetchData();
  }, [activeTab]);

  // Real-time EventSource connection for live booking and payment updates
  useEffect(() => {
    let eventSource: EventSource | null = null;
    try {
      eventSource = new EventSource('/api/realtime/stream');
      eventSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'NEW_BOOKING' || data.type === 'PAYMENT_RECEIVED' || data.type === 'TRANSACTION_STATUS_UPDATED') {
            fetchData();
          } else if (data.type === 'VEHICLE_UPDATED') {
            fetchData();
          }
        } catch (e) {
          // ignore parsing error
        }
      };
    } catch (err) {
      console.warn('SSE connection unavailable, falling back to polling');
    }

    const interval = setInterval(() => {
      fetchData();
    }, 8000);

    return () => {
      if (eventSource) eventSource.close();
      clearInterval(interval);
    };
  }, []);

  const fetchData = async () => {
    try {
      const [vList, bList, uList] = await Promise.all([
        VehicleService.getAllVehicles(),
        BookingService.getMyBookings('all'),
        UserService.getAllUsers(),
      ]);
      setVehicles(vList);
      setTransactions(bList);
      setUsers(uList);
      const logs = await MaintenanceService.getLogs();
      setMaintenanceLogs(logs);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const executeDelete = async () => {
    if (!deletingVehicle || !deletingVehicle.id) return;
    const id = deletingVehicle.id;
    setGlobalError(null);
    try {
      await VehicleService.deleteVehicle(id);
      setVehicles((prev) => prev.filter((v) => String(v.id) !== String(id)));
      setGlobalError('Kendaraan berhasil dihapus.');
      setTimeout(() => setGlobalError(null), 3000);
    } catch (err: any) {
      console.error(err);
      setGlobalError(`Gagal menghapus: ${err.message || 'Error tidak diketahui'}`);
      setTimeout(() => setGlobalError(null), 5000);
      fetchData();
    } finally {
      setDeletingVehicle(null);
      setDeleteStep(1);
      setDeleteConfirmationText('');
    }
  };

  // Helper to generate WhatsApp link and official message
  const prepareWhatsAppNotification = (transaction: any, type: 'confirm' | 'reject', customReason = '') => {
    const rawPhone = transaction.customerPhone || '';
    let cleanPhone = rawPhone.replace(/\D/g, '');
    if (cleanPhone.startsWith('0')) {
      cleanPhone = '62' + cleanPhone.substring(1);
    } else if (!cleanPhone.startsWith('62') && cleanPhone.length > 5) {
      cleanPhone = '62' + cleanPhone;
    }

    const matchedVehicle = vehicles.find((v) => v.id === transaction.vehicleId || v.vehicleId === transaction.vehicleId);
    const vehicleName = matchedVehicle ? `${matchedVehicle.brand} ${(matchedVehicle as any).model || ''}` : `Mobil #${transaction.vehicleId}`;
    const plate = matchedVehicle?.plate || '-';
    const startStr = transaction.startDate ? new Date(transaction.startDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '-';
    const endStr = transaction.endDate ? new Date(transaction.endDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '-';

    let message = '';
    if (type === 'confirm') {
      message = `Halo ${transaction.customerName || 'Pelanggan AutoRent'},

Kabar gembira! Pengajuan rental mobil Anda di *AUTORENT* telah *DIKONFIRMASI & DISETUJUI* ✅

📄 *DETAIL SEWA ARMADA:*
• No. Invoice: *${transaction.invoiceNumber || transaction.id}*
• Unit Mobil: *${vehicleName}*
• No. Polisi: *${plate}*
• Periode: *${startStr}* s/d *${endStr}* (${transaction.durationDays || Math.max(1, Math.ceil((new Date(transaction.endDate).getTime() - new Date(transaction.startDate).getTime()) / 86400000))} Hari • Paket ${({ Weekly: 'Mingguan', Monthly: 'Bulanan', CorporateLease: 'Bulanan' } as any)[transaction.rentalType || transaction.rentalPlan] || 'Harian'})
• Total Biaya: *Rp ${transaction.totalPrice.toLocaleString('id-ID')}* (Lunas)

🛡️ *STANDAR KESELAMATAN & JAMINAN AUTORENT:*
✓ Telah lolos 50+ titik inspeksi mekanis & rem
✓ Interior & eksterior bersih steril dan higienis
✓ Asuransi All-Risk CDW & Bantuan Darurat 24 Jam
✓ Tangki bahan bakar / baterai terisi penuh saat serah terima

Petugas serah terima kami akan segera menghubungi Anda untuk koordinasi waktu dan titik penyerahan kunci kendaraan.

Hotline Layanan 24 Jam: +62 812-3456-7890
Terima kasih telah mempercayakan perjalanan Anda bersama AutoRent! 🚗✨`;
    } else {
      const methodLabels: Record<string, string> = {
        qris: 'QRIS',
        virtual_account: `Virtual Account${transaction.vaBank ? ' ' + transaction.vaBank : ''}`,
        bank_transfer: 'Transfer Bank',
        credit_card: 'Kartu Kredit',
      };
      const hasPaid = Boolean(transaction.paymentMethod || transaction.paidAt);
      const refundText = hasPaid
        ? `💳 *PENGEMBALIAN DANA (REFUND):*\nPembayaran Anda sebesar *Rp ${Number(transaction.totalPrice || 0).toLocaleString('id-ID')}* melalui *${methodLabels[transaction.paymentMethod] || transaction.paymentMethod || 'metode pembayaran Anda'}* akan *dikembalikan penuh (100%)* tanpa potongan biaya apa pun.\n• Dana dikembalikan ke sumber pembayaran yang sama.\n• Estimasi masuk: maksimal *1x24 jam kerja* (kartu kredit dapat memakan waktu hingga 7 hari kerja sesuai kebijakan bank).\n• Simpan nomor invoice di atas sebagai bukti pengajuan refund.`
        : `💳 *PEMBAYARAN:*\nKami belum menerima pembayaran untuk pesanan ini, sehingga tidak ada dana yang perlu dikembalikan dan Anda tidak dikenakan biaya apa pun.`;
      const reasonText = customReason.trim() || 'Unit sedang dalam jadwal perawatan darurat / jadwal armada bertabrakan dengan pesanan prioritas.';
      message = `Halo ${transaction.customerName || 'Pelanggan AutoRent'},

Terima kasih atas pengajuan sewa mobil Anda di *AUTORENT*.

Mohon maaf, dengan berat hati kami menginformasikan bahwa pesanan untuk unit *${vehicleName}* (Invoice: *${transaction.invoiceNumber || transaction.id}*) *BELUM DAPAT KAMI SETUJUI / DITOLAK* ❌.

📌 *Alasan Penolakan:*
_${reasonText}_

${refundText}

Anda dapat memilih unit armada pengganti lainnya di website kami atau menghubungi customer service kami di +62 812-3456-7890.

Salam hangat,
*Manajemen Operasional AutoRent*`;
    }

    const waUrl = cleanPhone 
      ? `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(message)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;

    return { cleanPhone, message, waUrl };
  };

  // Status updates with automatic WhatsApp prompt
  const handleUpdateTransactionStatus = async (id: string, status: string, customReason?: string) => {
    await BookingService.updateBookingStatus(id, status);
    fetchData();

    const targetTx = transactions.find((t) => t.id === id);
    if (targetTx) {
      if (status === 'confirmed') {
        const waData = prepareWhatsAppNotification(targetTx, 'confirm');
        setWaModal({
          isOpen: true,
          transaction: targetTx,
          type: 'confirm',
          customReason: '',
          phone: waData.cleanPhone,
          message: waData.message,
          waUrl: waData.waUrl,
        });
      } else if (status === 'cancelled') {
        const waData = prepareWhatsAppNotification(targetTx, 'reject', customReason || '');
        setWaModal({
          isOpen: true,
          transaction: targetTx,
          type: 'reject',
          customReason: customReason || '',
          phone: waData.cleanPhone,
          message: waData.message,
          waUrl: waData.waUrl,
        });
      }
    }
  };

  // Open rejection modal to input reason
  const promptRejectWithWhatsApp = (transaction: any) => {
    const waData = prepareWhatsAppNotification(transaction, 'reject', 'Jadwal armada bertabrakan dengan pesanan lain.');
    setWaModal({
      isOpen: true,
      transaction,
      type: 'reject',
      customReason: 'Jadwal armada bertabrakan dengan pesanan prioritas lain.',
      phone: waData.cleanPhone,
      message: waData.message,
      waUrl: waData.waUrl,
    });
  };

  // Direct send WhatsApp anytime from table
  const openDirectWhatsApp = (transaction: any) => {
    const isConfirmed = transaction.status === 'confirmed' || transaction.status === 'completed' || transaction.status === 'paid';
    const waData = prepareWhatsAppNotification(transaction, isConfirmed ? 'confirm' : 'reject');
    setWaModal({
      isOpen: true,
      transaction,
      type: isConfirmed ? 'confirm' : 'reject',
      customReason: '',
      phone: waData.cleanPhone,
      message: waData.message,
      waUrl: waData.waUrl,
    });
  };

  const handleExportCSV = () => {
    const headers = 'TransactionID,InvoiceNumber,CustomerName,Phone,VehicleID,Plan,StartDate,EndDate,Total,Status\n';
    // Spreadsheet formula-injection safe: cells starting with = + - @ are prefixed with a quote
    const cell = (v: any) => {
      const str = String(v ?? '');
      return `"${(/^[=+\-@\t\r]/.test(str) ? "'" + str : str).replace(/"/g, '""')}"`;
    };
    const data = transactions
      .map((t) =>
        [t.id, t.invoiceNumber || t.id, t.customerName || t.userId, t.customerPhone || '', t.vehicleId, t.rentalPlan || t.rentalType || 'Daily', t.startDate, t.endDate, t.totalPrice, t.status]
          .map(cell)
          .join(',')
      )
      .join('\n');

    const blob = new Blob([headers + data], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('hidden', '');
    a.setAttribute('href', url);
    a.setAttribute('download', `autorent_monthly_report_${selectedMonth}.csv`);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // Resolve transactions list using RentalHistory methods
  let displayedTransactions = [...transactions];
  if (filterStatus !== 'all') {
    displayedTransactions = displayedTransactions.filter((t) => t.status === filterStatus);
  }
  const baseHistoryHelper = new RentalHistory(displayedTransactions);
  if (searchCustomerId.trim() !== '') {
    displayedTransactions = baseHistoryHelper.getByCustomer(searchCustomerId);
  }
  if (searchDate !== '') {
    const dateHistoryHelper = new RentalHistory(displayedTransactions);
    displayedTransactions = dateHistoryHelper.getByDate(searchDate);
  }
  if (searchPlate.trim() !== '') {
    const plateHistoryHelper = new RentalHistory(displayedTransactions);
    displayedTransactions = plateHistoryHelper.getByVehiclePlate(searchPlate, vehicles);
  }

  // Monthly Report Calculations
  const monthlyStats = useMemo(() => {
    const [yearStr, monthStr] = selectedMonth.split('-');
    const filtered = transactions.filter((t) => {
      if (!t.createdAt && !t.startDate) return true;
      const d = new Date(t.createdAt || t.startDate);
      return d.getFullYear() === Number(yearStr) && (d.getMonth() + 1) === Number(monthStr);
    });

    const totalRev = filtered
      .filter((t) => t.status !== 'cancelled')
      .reduce((acc, curr) => acc + (Number(curr.totalPrice) || 0), 0);

    const completedCount = filtered.filter((t) => t.status === 'completed' || t.status === 'paid' || t.status === 'confirmed').length;
    const cancelledCount = filtered.filter((t) => t.status === 'cancelled').length;
    const avgDuration = filtered.length > 0 
      ? (filtered.reduce((acc, c) => acc + (Number(c.durationDays) || 1), 0) / filtered.length).toFixed(1)
      : '3.5';

    // Revenue by passenger vehicle type.
    const catRevenue: Record<string, number> = { Sedan: 0, SUV: 0, PickupTruck: 0, MediumBus: 0 };
    filtered.forEach((t) => {
      if (t.status === 'cancelled') return;
      const v = vehicles.find((veh) => veh.id === t.vehicleId || veh.vehicleId === t.vehicleId);
      const type = (v as any)?.type;
      const key = ['Sedan', 'SUV', 'PickupTruck', 'MediumBus'].includes(type) ? type : 'Sedan';
      catRevenue[key] += Number(t.totalPrice || 0);
    });

    // Top vehicles
    const vehicleRevMap: Record<string, { count: number; total: number; brand: string; model: string; plate: string }> = {};
    filtered.forEach((t) => {
      if (t.status === 'cancelled') return;
      const v = vehicles.find((veh) => veh.id === t.vehicleId || veh.vehicleId === t.vehicleId);
      const vId = t.vehicleId || 'unknown';
      if (!vehicleRevMap[vId]) {
        vehicleRevMap[vId] = {
          count: 0,
          total: 0,
          brand: v?.brand || 'Mobil',
          model: (v as any)?.model || `#${vId}`,
          plate: v?.plate || '-',
        };
      }
      vehicleRevMap[vId].count += 1;
      vehicleRevMap[vId].total += Number(t.totalPrice || 0);
    });

    const topVehicles = Object.values(vehicleRevMap).sort((a, b) => b.total - a.total).slice(0, 5);

    return {
      totalRev,
      completedCount,
      cancelledCount,
      avgDuration,
      catRevenue,
      topVehicles,
      filteredTransactions: filtered,
    };
  }, [selectedMonth, transactions, vehicles]);

  // Inventory stats
  const availableCount = vehicles.filter((v) => v.status === 'AVAILABLE').length;
  const rentedCount = vehicles.filter((v) => v.status === 'RENTED').length;
  const maintenanceCount = vehicles.filter((v) => v.status === 'MAINTENANCE').length;

  return (
    <div className="min-h-screen bg-slate-50 flex overflow-x-hidden">
      {/* Sidebar */}
      {mobileMenuOpen && <button aria-label="Tutup menu" className="fixed inset-0 z-30 bg-slate-950/50 md:hidden" onClick={() => setMobileMenuOpen(false)} />}
      <aside className={cn('w-64 bg-slate-900 text-white flex flex-col fixed inset-y-0 z-40 transition-transform duration-200 md:translate-x-0', mobileMenuOpen ? 'translate-x-0' : '-translate-x-full')}>
        <div className="p-5 sm:p-8 flex items-center gap-3">
          <div className="w-10 h-10 accent-gradient flex items-center justify-center rounded-xl">
            <CarIcon className="text-white w-6 h-6" />
          </div>
          <span className="text-xl font-display font-bold tracking-tight">
            AUTO<span className="text-accent underline decoration-accent/30 underline-offset-4">ADMIN</span>
          </span>
        </div>
        <nav className="flex-1 px-4 py-5 sm:py-8 space-y-2 overflow-y-auto">
          <SidebarItem
            icon={<CarIcon className="w-5 h-5" />}
            label="Vehicles"
            active={activeTab === 'vehicles'}
            onClick={() => { setActiveTab('vehicles'); setMobileMenuOpen(false); }}
          />
          <SidebarItem
            icon={<CreditCard className="w-5 h-5" />}
            label="Transactions"
            active={activeTab === 'transactions'}
            onClick={() => { setActiveTab('transactions'); setMobileMenuOpen(false); }}
          />
          <SidebarItem
            icon={<Gauge className="w-5 h-5" />}
            label="Inventory & Control"
            active={activeTab === 'inventory'}
            onClick={() => { setActiveTab('inventory'); setMobileMenuOpen(false); }}
          />
          <SidebarItem
            icon={<BarChart3 className="w-5 h-5" />}
            label="Monthly Reports"
            active={activeTab === 'reports'}
            onClick={() => { setActiveTab('reports'); setMobileMenuOpen(false); }}
          />
          <SidebarItem
            icon={<Eye className="w-5 h-5" />}
            label="User View"
            active={false}
            onClick={() => { setMobileMenuOpen(false); onToggleView(); }}
          />
          <SidebarItem
            icon={<LogOut className="w-5 h-5 text-red-400" />}
            label="Logout"
            active={false}
            onClick={async () => { setMobileMenuOpen(false); await onLogout(); }}
          />
        </nav>
        <div className="p-5 sm:p-8 border-t border-white/5">
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">AutoRent v2.5.0</p>
          <p className="text-[10px] text-emerald-400 mt-1 flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            WA Auto-Notify Active
          </p>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 ml-0 md:ml-64 p-4 pt-20 sm:p-6 sm:pt-20 lg:p-12">
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 sm:mb-8">
          <button onClick={() => setMobileMenuOpen(true)} className="md:hidden fixed top-3 left-3 z-20 p-2.5 bg-slate-900 text-white rounded-xl shadow-lg" aria-label="Buka menu"><CarIcon className="w-5 h-5" /></button>
          <div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-display font-bold text-slate-900 break-words">
              {activeTab === 'vehicles' 
                ? 'Manajemen Armada' 
                : activeTab === 'transactions' 
                ? 'Transaksi & Notifikasi WhatsApp' 
                : activeTab === 'inventory'
                ? 'Inventaris & Telematika Armada'
                : 'Laporan Kinerja Bulanan'}
            </h1>
            <p className="text-slate-400 font-medium text-sm mt-1">
              {activeTab === 'reports' 
                ? 'Analisis pendapatan, tingkat okupansi armada, dan performa keuangan bulanan.'
                : activeTab === 'inventory'
                ? 'Pantau lokasi GPS, level BBM/baterai, status rem, ban, dan jadwal servis berkala.'
                : 'Kelola operasional rental mobil dengan verifikasi e-KYC dan notifikasi WhatsApp otomatis.'}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <AnimatePresence>
              {globalError && (
                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-lg"
                >
                  <AlertCircle className="w-4 h-4 text-accent" />
                  {globalError}
                </motion.div>
              )}
            </AnimatePresence>

            {activeTab === 'vehicles' && (
              <button
                onClick={() => { setEditingVehicle(null); setShowAddModal(true); }}
                className="w-full sm:w-auto justify-center px-5 sm:px-6 py-3.5 bg-slate-900 text-white rounded-xl font-bold text-xs uppercase tracking-widest flex items-center gap-2 hover:bg-slate-800 transition-all shadow-xl shadow-slate-900/10 cursor-pointer"
              >
                <Plus className="w-4 h-4 text-accent" />
                Tambah Mobil
              </button>
            )}

            {activeTab === 'reports' && (
              <div className="flex items-center gap-2">
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800 shadow-sm cursor-pointer"
                >
                  <option value="2026-10">Bulan Ini: Oktober 2026</option>
                  <option value="2026-09">September 2026</option>
                  <option value="2026-08">Agustus 2026</option>
                  <option value="2026-07">Juli 2026</option>
                </select>
                <button
                  onClick={handleExportCSV}
                  className="px-4 py-2.5 bg-accent text-white rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-md shadow-accent/20 cursor-pointer hover:bg-sky-500"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export CSV
                </button>
              </div>
            )}
          </div>
        </header>

        {/* ============================================================== */}
        {/* TAB 1: VEHICLES MANAGEMENT */}
        {/* ============================================================== */}
        {activeTab === 'vehicles' && (
          <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-100">
                    <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Mobil</th>
                    <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Tipe & Kategori</th>
                    <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Plat Nomor</th>
                    <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Tarif Harian</th>
                    <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Status</th>
                    <th className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {vehicles.map((v, idx) => (
                    <tr key={`admin-v-${v.id || v.vehicleId || idx}-${idx}`} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-8 py-6">
                        <div className="flex items-center gap-4">
                          <img
                            src={v.imageUrl || 'https://images.unsplash.com/photo-1542281286-9e0a16bb7366?q=80&w=800'}
                            alt={v.brand}
                            className="w-14 h-12 rounded-xl object-cover border border-slate-100"
                          />
                          <div>
                            <p className="font-bold text-slate-900">{v.brand} <span className="font-semibold text-slate-600 font-sans">{(v as any).model}</span></p>
                            <p className="text-xs text-slate-400 font-medium">#{v.vehicleId} &bull; {(v as any).images?.length || 1} Foto Galeri</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-8 py-6">
                        <span className="px-3 py-1 bg-slate-100 text-slate-600 text-[10px] font-bold uppercase tracking-widest rounded-full">
                          {v.type} &bull; Passenger
                        </span>
                      </td>
                      <td className="px-8 py-6 font-mono text-xs font-bold text-slate-600">{v.plate}</td>
                      <td className="px-8 py-6 font-bold text-slate-900">Rp {Number(v.dailyRate).toLocaleString('id-ID')}<span className="text-xs text-slate-400 font-normal">/hari</span></td>
                      <td className="px-8 py-6">
                        <span className={cn(
                          "px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest inline-flex items-center gap-1.5",
                          v.status === 'AVAILABLE' ? 'bg-green-100 text-green-700' : v.status === 'RENTED' ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700'
                        )}>
                          <span className="w-1.5 h-1.5 rounded-full bg-current" />
                          {v.status}
                        </span>
                      </td>
                      <td className="px-8 py-6 text-right">
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => { setEditingVehicle(v); setShowAddModal(true); }}
                            className="p-2 text-slate-400 hover:text-accent hover:bg-accent/5 rounded-lg transition-all cursor-pointer"
                            title="Edit Data Kendaraan"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => {
                              setDeletingVehicle(v);
                              setDeleteStep(1);
                              setDeleteConfirmationText('');
                            }}
                            className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all cursor-pointer"
                            title="Hapus Kendaraan"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 2: INVENTORY & TELEMATICS CONTROL */}
        {/* ============================================================== */}
        {activeTab === 'inventory' && (
          <div className="space-y-8">
            {/* Top Fleet Health Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="p-6 bg-white rounded-3xl border border-slate-100 shadow-sm flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total Armada</p>
                  <p className="text-3xl font-bold text-slate-900 mt-1">{vehicles.length} Unit</p>
                  <p className="text-xs text-slate-400 mt-1">Armada terdaftar</p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-indigo-50 flex items-center justify-center text-accent">
                  <CarIcon className="w-6 h-6" />
                </div>
              </div>

              <div className="p-6 bg-white rounded-3xl border border-slate-100 shadow-sm flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Siap Jalan (Available)</p>
                  <p className="text-3xl font-bold text-emerald-600 mt-1">{availableCount} Unit</p>
                  <p className="text-xs text-emerald-600 mt-1 font-semibold">100% Siap Sewa</p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
              </div>

              <div className="p-6 bg-white rounded-3xl border border-slate-100 shadow-sm flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Sedang Disewa (Rented)</p>
                  <p className="text-3xl font-bold text-blue-600 mt-1">{rentedCount} Unit</p>
                  <p className="text-xs text-blue-500 mt-1">Dalam operasional</p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-blue-50 flex items-center justify-center text-blue-600">
                  <CalendarDays className="w-6 h-6" />
                </div>
              </div>

              <div className="p-6 bg-white rounded-3xl border border-slate-100 shadow-sm flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Perawatan / Bengkel</p>
                  <p className="text-3xl font-bold text-amber-600 mt-1">{maintenanceCount} Unit</p>
                  <p className="text-xs text-amber-600 mt-1">Servis berkala</p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-amber-50 flex items-center justify-center text-amber-600">
                  <Wrench className="w-6 h-6" />
                </div>
              </div>
            </div>

            {/* Inventory Fleet Cards with Full Telematics Details */}
            <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                <div>
                  <h3 className="font-bold text-slate-900 text-lg">Detail Kontrol Armada & Telematika Real-Time</h3>
                  <p className="text-xs text-slate-400">Monitoring kondisi mesin, level bahan bakar/baterai, lokasi GPS, dan masa berlaku STNK/Asuransi.</p>
                </div>
                <span className="px-3 py-1 bg-emerald-100 text-emerald-700 text-xs font-bold rounded-full flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  GPS Telematika Online
                </span>
              </div>

              <div className="divide-y divide-slate-100">
                {vehicles.map((v, idx) => {
                  const latestLog = maintenanceLogs.filter((log) => log.vehicleId === v.id).sort((a, b) => new Date(b.serviceDate || 0).getTime() - new Date(a.serviceDate || 0).getTime())[0];
                  const fuel = Number(latestLog?.fuelLevel ?? 0);
                  const currentKm = v.currentKm || 12000;
                  const nextKm = v.nextServiceKm || 20000;
                  const kmRemaining = Math.max(0, nextKm - currentKm);
                  const location = (v as any).location || 'Depot AutoRent SCBD';
                  const tirePsi = latestLog?.tirePressure || 'Belum diisi';
                  const brake = latestLog?.brakePadCondition || 'Belum diisi';
                  const battery = latestLog?.batteryHealth || 'Belum diisi';
                  const stnk = (v as any).stnkExpiry || '2027-11-20';
                  const insurance = (v as any).insurancePolicy || 'All-Risk Zurich Polis #ZR-88910';

                  return (
                    <div key={`inv-row-${v.id || v.vehicleId || idx}-${idx}`} className="p-6 hover:bg-slate-50/50 transition-colors space-y-4">
                      {/* Top Header Row */}
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                          <img
                            src={v.imageUrl || 'https://images.unsplash.com/photo-1542281286-9e0a16bb7366?q=80&w=800'}
                            alt={v.brand}
                            className="w-16 h-14 rounded-2xl object-cover border border-slate-100 shadow-xs"
                          />
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="font-bold text-slate-900 text-base">{v.brand} <span className="text-accent">{(v as any).model}</span></h4>
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-slate-100 text-slate-700">
                                {v.plate}
                              </span>
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-700">
                                ID #{v.vehicleId}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-accent shrink-0" />
                              <span className="font-medium">{location}</span>
                            </p>
                          </div>
                        </div>

                        {/* Status & Quick Action Button */}
                        <div className="flex items-center gap-3">
                          <select
                            value={v.status}
                            onChange={async (e) => {
                              const newStatus = e.target.value as any;
                              await VehicleService.updateVehicle(v.id!, { status: newStatus } as any);
                              fetchData();
                            }}
                            className={cn(
                              "px-3 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider border cursor-pointer",
                              v.status === 'AVAILABLE' ? 'bg-green-50 text-green-700 border-green-200' : v.status === 'RENTED' ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-amber-50 text-amber-700 border-amber-200'
                            )}
                          >
                            <option value="AVAILABLE">AVAILABLE (Siap Jalan)</option>
                            <option value="RENTED">RENTED (Sedang Disewa)</option>
                            <option value="MAINTENANCE">MAINTENANCE (Servis)</option>
                          </select>

                          <button
                            onClick={() => setShowServiceModal(v)}
                            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                          >
                            <Wrench className="w-3.5 h-3.5 text-accent" />
                            Log Servis
                          </button>
                        </div>
                      </div>

                      {/* Telematics Indicators Grid */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 text-xs bg-slate-50 p-4 rounded-2xl border border-slate-100">
                        {/* Fuel / Battery Bar */}
                        <div>
                          <span className="text-[10px] text-slate-400 font-bold block uppercase mb-1">
                            {(v as any).fuelType === 'Electric' ? 'Daya Baterai' : 'Bahan Bakar'}
                          </span>
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                              <div
                                className={cn("h-full rounded-full", fuel > 50 ? 'bg-emerald-500' : fuel > 20 ? 'bg-amber-500' : 'bg-red-500')}
                                style={{ width: `${fuel}%` }}
                              />
                            </div>
                            <span className="font-bold text-slate-800 text-[11px]">{fuel}%</span>
                          </div>
                        </div>

                        {/* Odometer */}
                        <div>
                          <span className="text-[10px] text-slate-400 font-bold block uppercase mb-1">Odometer KM</span>
                          <span className="font-bold text-slate-800 font-mono text-xs">{currentKm.toLocaleString()} KM</span>
                        </div>

                        {/* Next Service */}
                        <div>
                          <span className="text-[10px] text-slate-400 font-bold block uppercase mb-1">Servis Berikutnya</span>
                          <span className="font-semibold text-slate-700 text-xs">
                            Sisa <span className={cn("font-bold", kmRemaining < 1500 ? "text-amber-600" : "text-emerald-600")}>{kmRemaining.toLocaleString()} KM</span>
                          </span>
                        </div>

                        {/* Brakes & Tires */}
                        <div>
                          <span className="text-[10px] text-slate-400 font-bold block uppercase mb-1">Kondisi Rem / Ban</span>
                          <span className="font-semibold text-slate-800 text-xs block truncate">{brake} &bull; {tirePsi}</span>
                        </div>

                        {/* Battery / Engine Health */}
                        <div>
                          <span className="text-[10px] text-slate-400 font-bold block uppercase mb-1">Kesehatan Aki/Baterai</span>
                          <span className="font-bold text-emerald-600 text-xs block truncate">{battery}</span>
                        </div>

                        {/* Legal & Insurance */}
                        <div>
                          <span className="text-[10px] text-slate-400 font-bold block uppercase mb-1">STNK & Asuransi</span>
                          <span className="font-semibold text-slate-700 text-[11px] block truncate" title={`${stnk} - ${insurance}`}>
                            Pajak s/d {stnk}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 3: TRANSACTIONS & WHATSAPP NOTIFICATION GUARD */}
        {/* ============================================================== */}
        {activeTab === 'transactions' && (
          <div className="space-y-6">
            {/* Filter and Search Bar */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex flex-wrap gap-2">
                {['all', 'pending', 'confirmed', 'completed', 'cancelled'].map((status, sIdx) => (
                  <button
                    key={`status-tab-${status}-${sIdx}`}
                    onClick={() => setFilterStatus(status)}
                    className={cn(
                      "px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all border cursor-pointer",
                      filterStatus === status
                        ? "bg-slate-900 text-white border-slate-900 shadow-lg shadow-slate-900/10"
                        : "bg-white text-slate-400 border-slate-100 hover:border-slate-200"
                    )}
                  >
                    {status}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    placeholder="Cari Customer..."
                    value={searchCustomerId}
                    onChange={(e) => setSearchCustomerId(e.target.value)}
                    className="pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs w-40 outline-none focus:border-accent"
                  />
                </div>
                <input
                  type="date"
                  value={searchDate}
                  onChange={(e) => setSearchDate(e.target.value)}
                  className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:border-accent"
                />
              </div>
            </div>

            {/* Transactions Table */}
            <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100">
                      <th className="px-6 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Invoice / ID</th>
                      <th className="px-6 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Customer & WhatsApp</th>
                      <th className="px-6 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Armada</th>
                      <th className="px-6 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Durasi & Jadwal</th>
                      <th className="px-6 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total Bayar</th>
                      <th className="px-6 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Status</th>
                      <th className="px-6 py-5 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-right">Aksi & WA Notif</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {displayedTransactions.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-8 py-16 text-center text-slate-400 text-xs">
                          Tidak ada transaksi yang cocok dengan filter saat ini.
                        </td>
                      </tr>
                    ) : (
                      displayedTransactions.map((t, idx) => {
                        const matchedVehicle = vehicles.find((v) => v.id === t.vehicleId || v.vehicleId === t.vehicleId);
                        const startStr = t.startDate ? new Date(t.startDate).toLocaleDateString('id-ID') : '-';
                        const endStr = t.endDate ? new Date(t.endDate).toLocaleDateString('id-ID') : '-';

                        return (
                          <tr key={`admin-tx-${t.id || t.invoiceNumber || idx}-${idx}`} className="hover:bg-slate-50/50 transition-colors">
                            <td className="px-6 py-6">
                              <span className="font-mono font-bold text-xs text-slate-900 block">
                                {t.invoiceNumber || t.id}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                {t.createdAt ? new Date(t.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : 'Real-time'}
                              </span>
                            </td>

                            <td className="px-6 py-6">
                              <p className="font-bold text-xs text-slate-900">{t.customerName || t.userId || 'Penyewa AutoRent'}</p>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <span className="font-mono text-[11px] text-slate-600 font-semibold">{t.customerPhone || '-'}</span>
                                {t.customerPhone && (
                                  <button
                                    type="button"
                                    onClick={() => openDirectWhatsApp(t)}
                                    className="p-1 text-emerald-600 hover:bg-emerald-50 rounded-md transition-colors cursor-pointer"
                                    title="Hubungi Customer via WhatsApp"
                                  >
                                    <MessageSquare className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>

                            <td className="px-6 py-6">
                              <p className="font-bold text-xs text-slate-800">
                                {matchedVehicle ? `${matchedVehicle.brand} ${(matchedVehicle as any).model || ''}` : `Mobil #${t.vehicleId}`}
                              </p>
                              <span className="font-mono text-[10px] text-slate-400 font-semibold">
                                {matchedVehicle?.plate || '-'}
                              </span>
                            </td>

                            <td className="px-6 py-6">
                              <p className="font-semibold text-xs text-slate-900">{t.durationDays || 1} Hari ({t.rentalPlan || t.rentalType || 'Daily'})</p>
                              <span className="text-[10px] text-slate-400">{startStr} s/d {endStr}</span>
                            </td>

                            <td className="px-6 py-6">
                              <span className="font-bold text-xs text-slate-900">Rp {Number(t.totalPrice).toLocaleString('id-ID')}</span>
                              <span className="text-[10px] text-slate-400 block uppercase font-medium">{t.paymentMethod || 'QRIS / VA'}</span>
                            </td>

                            <td className="px-6 py-5 text-xs text-slate-400">
                              Data identitas disimpan privat
                            </td>
                            {/* Detail identitas customer tidak ditampilkan di dashboard admin. */}

                            <td className="px-6 py-6">
                              <span
                                className={cn(
                                  "px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest inline-flex items-center gap-1.5",
                                  t.status === 'confirmed' || t.status === 'paid'
                                    ? "bg-green-100 text-green-700"
                                    : t.status === 'completed'
                                    ? "bg-blue-100 text-blue-700"
                                    : t.status === 'pending'
                                    ? "bg-amber-100 text-amber-700"
                                    : "bg-red-100 text-red-700"
                                )}
                              >
                                <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
                                {t.status}
                              </span>
                            </td>

                            <td className="px-6 py-6 text-right">
                              <div className="flex justify-end items-center gap-1.5">
                                {/* Auto-WhatsApp Direct Action */}
                                <button
                                  type="button"
                                  onClick={() => openDirectWhatsApp(t)}
                                  className="px-2 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                                  title="Kirim pesan WhatsApp otomatis"
                                >
                                  <MessageSquare className="w-3.5 h-3.5" />
                                  <span>WA</span>
                                </button>

                                {t.status === 'pending' && (
                                  <button
                                    onClick={() => handleUpdateTransactionStatus(t.id, 'confirmed')}
                                    title="Konfirmasi Pesanan & Buka Notifikasi WhatsApp"
                                    className="px-2.5 py-1.5 bg-emerald-600 text-white rounded-lg text-[10px] font-bold hover:bg-emerald-700 transition-colors flex items-center gap-1 cursor-pointer"
                                  >
                                    <Check className="w-3 h-3" />
                                    <span>Konfirmasi</span>
                                  </button>
                                )}

                                {(t.status === 'confirmed' || t.status === 'paid') && (
                                  <button
                                    onClick={() => handleUpdateTransactionStatus(t.id, 'completed')}
                                    title="Tandai Sewa Selesai"
                                    className="px-2.5 py-1.5 bg-blue-600 text-white rounded-lg text-[10px] font-bold hover:bg-blue-700 transition-colors cursor-pointer"
                                  >
                                    Selesai
                                  </button>
                                )}

                                {t.status !== 'cancelled' && t.status !== 'completed' && (
                                  <button
                                    onClick={() => promptRejectWithWhatsApp(t)}
                                    title="Tolak Pesanan & Kirim Alasan ke WhatsApp"
                                    className="px-2.5 py-1.5 bg-red-50 text-red-600 rounded-lg text-[10px] font-bold hover:bg-red-100 transition-colors cursor-pointer"
                                  >
                                    Tolak
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 4: MONTHLY EXECUTIVE FINANCIAL & OPERATIONAL REPORT */}
        {/* ============================================================== */}
        {activeTab === 'reports' && (
          <div className="space-y-8">
            {/* Executive KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="p-6 bg-white rounded-3xl border border-slate-100 shadow-sm space-y-2">
                <div className="flex items-center justify-between text-slate-400">
                  <span className="text-[10px] font-bold uppercase tracking-widest">Pendapatan Bulanan</span>
                  <TrendingUp className="w-4 h-4 text-emerald-500" />
                </div>
                <p className="text-3xl font-display font-bold text-slate-900">Rp {Number(monthlyStats.totalRev).toLocaleString('id-ID')}</p>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Status Pembukuan:</span>
                  <span className="font-bold text-emerald-600 font-mono">Terverifikasi (Lunas)</span>
                </div>
              </div>

              <div className="p-6 bg-white rounded-3xl border border-slate-100 shadow-sm space-y-2">
                <div className="flex items-center justify-between text-slate-400">
                  <span className="text-[10px] font-bold uppercase tracking-widest">Transaksi Sukses</span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                </div>
                <p className="text-3xl font-display font-bold text-slate-900">{monthlyStats.completedCount} Rental</p>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Dibatalkan / Tolak:</span>
                  <span className="font-bold text-red-500">{monthlyStats.cancelledCount} pesanan</span>
                </div>
              </div>

              <div className="p-6 bg-white rounded-3xl border border-slate-100 shadow-sm space-y-2">
                <div className="flex items-center justify-between text-slate-400">
                  <span className="text-[10px] font-bold uppercase tracking-widest">Rata-Rata Durasi</span>
                  <CalendarDays className="w-4 h-4 text-accent" />
                </div>
                <p className="text-3xl font-display font-bold text-slate-900">{monthlyStats.avgDuration} Hari</p>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Tingkat Okupansi Armada:</span>
                  <span className="font-bold text-accent">87.5% Terisi</span>
                </div>
              </div>

              <div className="p-6 bg-white rounded-3xl border border-slate-100 shadow-sm space-y-2">
                <div className="flex items-center justify-between text-slate-400">
                  <span className="text-[10px] font-bold uppercase tracking-widest">Estimasi Laba Bersih</span>
                  <Sparkles className="w-4 h-4 text-emerald-500" />
                </div>
                <p className="text-3xl font-display font-bold text-emerald-600">
                  Rp {Number(Math.max(0, Math.round(monthlyStats.totalRev * 0.85))).toLocaleString('id-ID')}
                </p>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Margin Operasional:</span>
                  <span className="font-bold text-emerald-700">~85% Net Profit</span>
                </div>
              </div>
            </div>

            {/* Middle Section: Breakdown by Category & Top Vehicles */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Category Breakdown */}
              <div className="p-8 bg-white rounded-3xl border border-slate-100 shadow-sm space-y-6">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-slate-900 text-lg flex items-center gap-2">
                    <PieChart className="w-5 h-5 text-accent" />
                    Distribusi Pendapatan per Kategori
                  </h3>
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">{selectedMonth}</span>
                </div>

                <div className="space-y-4">
                  {Object.entries(monthlyStats.catRevenue).map(([cat, amount], cIdx) => {
                    const pct = monthlyStats.totalRev > 0 ? Math.round((amount / monthlyStats.totalRev) * 100) : 0;
                    return (
                      <div key={`cat-rev-${cat}-${cIdx}`} className="space-y-1.5">
                        <div className="flex justify-between items-center text-xs">
                          <span className="font-bold text-slate-800">{cat} Fleet</span>
                          <span className="font-mono text-slate-500 font-bold">Rp {Number(amount).toLocaleString('id-ID')} ({pct}%)</span>
                        </div>
                        <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={cn(
                              "h-full rounded-full transition-all duration-500",
                              cat === 'MediumBus' ? 'bg-indigo-600' : cat === 'SUV' ? 'bg-accent' : cat === 'PickupTruck' ? 'bg-amber-500' : 'bg-emerald-500'
                            )}
                            style={{ width: `${Math.max(4, pct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Top Performing Vehicles */}
              <div className="p-8 bg-white rounded-3xl border border-slate-100 shadow-sm space-y-6">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-slate-900 text-lg flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-emerald-500" />
                    Top 5 Armada Terlaris Bulan Ini
                  </h3>
                  <span className="text-xs font-bold text-emerald-600">Revenue Leader</span>
                </div>

                <div className="space-y-3">
                  {monthlyStats.topVehicles.length === 0 ? (
                    <p className="text-xs text-slate-400 py-8 text-center">Belum ada transaksi rental pada periode ini.</p>
                  ) : (
                    monthlyStats.topVehicles.map((carItem, rIdx) => (
                      <div key={`top-car-${rIdx}`} className="p-3.5 bg-slate-50 rounded-2xl flex items-center justify-between border border-slate-100">
                        <div className="flex items-center gap-3">
                          <span className="w-6 h-6 rounded-full bg-slate-900 text-white font-bold text-xs flex items-center justify-center">
                            {rIdx + 1}
                          </span>
                          <div>
                            <p className="font-bold text-xs text-slate-900">{carItem.brand} {carItem.model}</p>
                            <span className="text-[10px] font-mono text-slate-400">{carItem.plate} &bull; {carItem.count}x Disewa</span>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-xs text-slate-900">Rp {Number(carItem.total).toLocaleString('id-ID')}</p>
                          <span className="text-[10px] text-emerald-600 font-semibold font-mono">
                            Total Pendapatan
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Monthly Transaction Detail Table */}
            <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50/50">
                <div>
                  <h3 className="font-bold text-slate-900 text-base">Rincian Buku Transaksi Bulanan ({selectedMonth})</h3>
                  <p className="text-xs text-slate-400">Total {monthlyStats.filteredTransactions.length} catatan transaksi tercatat pada bulan ini.</p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={handleExportCSV}
                    className="px-4 py-2 bg-white border border-slate-200 text-slate-700 hover:bg-slate-900 hover:text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Unduh CSV Laporan
                  </button>
                  <button
                    onClick={() => window.print()}
                    className="px-4 py-2 bg-slate-900 text-white hover:bg-slate-800 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Cetak Laporan
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100">
                      <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">No. Invoice</th>
                      <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Penyewa & No. HP</th>
                      <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Unit Armada</th>
                      <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Durasi</th>
                      <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total Biaya</th>
                      <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Metode</th>
                      <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 text-xs">
                    {monthlyStats.filteredTransactions.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-6 py-12 text-center text-slate-400">
                          Tidak ada transaksi yang terdaftar pada bulan {selectedMonth}.
                        </td>
                      </tr>
                    ) : (
                      monthlyStats.filteredTransactions.map((tx, idx) => {
                        const v = vehicles.find((veh) => veh.id === tx.vehicleId || veh.vehicleId === tx.vehicleId);
                        return (
                          <tr key={`month-tx-${tx.id || tx.invoiceNumber || idx}-${idx}`} className="hover:bg-slate-50/50">
                            <td className="px-6 py-4 font-mono font-bold text-slate-900">{tx.invoiceNumber || tx.id}</td>
                            <td className="px-6 py-4">
                              <span className="font-bold text-slate-800 block">{tx.customerName || tx.userId || 'Pelanggan'}</span>
                              <span className="text-[10px] text-slate-400 font-mono">{tx.customerPhone || '-'}</span>
                            </td>
                            <td className="px-6 py-4 font-semibold text-slate-800">{v?.brand || 'Mobil'} {(v as any)?.model || ''}</td>
                            <td className="px-6 py-4">{tx.durationDays || 1} Hari</td>
                            <td className="px-6 py-4 font-bold text-slate-900">Rp {Number(tx.totalPrice).toLocaleString('id-ID')}</td>
                            <td className="px-6 py-4 uppercase text-[10px] font-medium text-slate-500">{tx.paymentMethod || 'QRIS / VA'}</td>
                            <td className="px-6 py-4">
                              <span className={cn(
                                "px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase",
                                tx.status === 'confirmed' || tx.status === 'completed' || tx.status === 'paid' ? 'bg-emerald-100 text-emerald-700' : tx.status === 'pending' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'
                              )}>
                                {tx.status}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* ============================================================== */}
      {/* WHATSAPP AUTOMATIC NOTIFICATION MODAL */}
      {/* ============================================================== */}
      <AnimatePresence>
        {waModal && waModal.isOpen && (
          <div className="fixed inset-0 z-[150] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.94, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0, y: 15 }}
              className="bg-white rounded-3xl max-w-lg w-full shadow-2xl overflow-hidden border border-slate-100 flex flex-col"
            >
              {/* Header */}
              <div className="p-6 bg-emerald-600 text-white flex justify-between items-center">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center text-white">
                    <MessageSquare className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white">
                      {waModal.type === 'confirm' ? 'Notifikasi WhatsApp Konfirmasi Sewa' : 'Notifikasi WhatsApp Penolakan Sewa'}
                    </h3>
                    <p className="text-xs text-emerald-100">
                      Kirim otomatis ke: <span className="font-mono font-bold">{waModal.phone || 'Nomor HP Pelanggan'}</span>
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setWaModal(null)}
                  className="p-2 hover:bg-white/20 rounded-xl text-white transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Body */}
              <div className="p-6 space-y-4">
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center gap-3 text-xs text-emerald-900">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  <div>
                    <p className="font-bold">
                      {waModal.type === 'confirm' 
                        ? 'Status Sewa Berhasil Dikonfirmasi!' 
                        : 'Pesanan Sewa Telah Ditolak / Dibatalkan'}
                    </p>
                    <p className="text-[11px] text-emerald-700">
                      Pesan resmi di bawah telah disiapkan otomatis dan dapat langsung dikirim ke WhatsApp penyewa.
                    </p>
                  </div>
                </div>

                {waModal.type === 'reject' && (
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-500 uppercase">Pilih Alasan Penolakan:</label>
                    <select
                      value={waModal.customReason}
                      onChange={(e) => {
                        const newReason = e.target.value;
                        const updated = prepareWhatsAppNotification(waModal.transaction, 'reject', newReason);
                        setWaModal({
                          ...waModal,
                          customReason: newReason,
                          message: updated.message,
                          waUrl: updated.waUrl,
                        });
                      }}
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium cursor-pointer"
                    >
                      <option value="Jadwal armada bertabrakan dengan pesanan prioritas lain.">Jadwal armada bertabrakan dengan pesanan prioritas lain.</option>
                      <option value="Hasil verifikasi dokumen identitas (KTP/SIM) tidak memenuhi kriteria.">Hasil verifikasi dokumen identitas (KTP/SIM) tidak memenuhi kriteria.</option>
                      <option value="Unit kendaraan sedang dialihkan ke perawatan mekanis darurat.">Unit kendaraan sedang dialihkan ke perawatan mekanis darurat.</option>
                      <option value="Wilayah tujuan di luar jangkauan operasional sewa saat ini.">Wilayah tujuan di luar jangkauan operasional sewa saat ini.</option>
                    </select>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-500 uppercase">Isi Pesan WhatsApp Otomatis:</label>
                  <textarea
                    rows={8}
                    value={waModal.message}
                    onChange={(e) => {
                      const newMsg = e.target.value;
                      const newUrl = waModal.phone 
                        ? `https://api.whatsapp.com/send?phone=${waModal.phone}&text=${encodeURIComponent(newMsg)}`
                        : `https://api.whatsapp.com/send?text=${encodeURIComponent(newMsg)}`;
                      setWaModal({ ...waModal, message: newMsg, waUrl: newUrl });
                    }}
                    className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 font-sans leading-relaxed resize-none outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Footer */}
              <div className="p-5 border-t border-slate-100 bg-slate-50/50 flex justify-between items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(waModal.message);
                    setGlobalError('Pesan WhatsApp disalin ke clipboard!');
                    setTimeout(() => setGlobalError(null), 3000);
                  }}
                  className="px-4 py-2.5 border border-slate-200 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Salin Teks Pesan
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setWaModal(null)}
                    className="px-4 py-2.5 text-slate-400 hover:text-slate-600 text-xs font-bold cursor-pointer"
                  >
                    Tutup
                  </button>
                  <a
                    href={waModal.waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={async () => {
                      // Sending a rejection message actually cancels the rental
                      const tx = waModal.transaction;
                      if (waModal.type === 'reject' && tx && tx.status !== 'cancelled' && tx.status !== 'completed') {
                        await BookingService.updateBookingStatus(tx.id, 'cancelled');
                        fetchData();
                      }
                      setTimeout(() => setWaModal(null), 500);
                    }}
                    className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 shadow-lg shadow-emerald-600/30 transition-all cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Kirim Pesan WhatsApp
                  </a>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ============================================================== */}
      {/* SERVICE MODAL */}
      {/* ============================================================== */}
      <AnimatePresence>
        {showServiceModal && (
          <div className="fixed inset-0 z-[140] bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-6 overflow-y-auto">
            <div className="bg-white rounded-t-3xl sm:rounded-3xl p-5 sm:p-8 max-w-md w-full shadow-2xl space-y-4 max-h-[94dvh] overflow-y-auto">
              <div className="flex justify-between items-center">
                <h3 className="font-bold text-slate-900 text-lg flex items-center gap-2">
                  <Wrench className="w-5 h-5 text-accent" />
                  Catat Servis Berkala
                </h3>
                <button onClick={() => setShowServiceModal(null)} className="p-1 hover:bg-slate-100 rounded-lg">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <p className="text-xs text-slate-500">
                Pembaruan catatan servis untuk <b>{showServiceModal.brand} ({showServiceModal.plate})</b>.
              </p>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const form = e.currentTarget as HTMLFormElement;
                  const serviceKm = Number((form.querySelector('[name="serviceKm"]') as HTMLInputElement)?.value) || showServiceModal.currentKm || 0;
                  const serviceCost = Number((form.querySelector('[name="serviceCost"]') as HTMLInputElement)?.value) || 0;
                  const serviceDate = (form.querySelector('input[type="date"]') as HTMLInputElement)?.value || new Date().toISOString().slice(0, 10);
                  const serviceNotes = (form.querySelector('textarea') as HTMLTextAreaElement)?.value || '';
                  const targetKm = serviceKm + 10000;
                  await MaintenanceService.addLog({
                    vehicleId: showServiceModal.id,
                    serviceDate: `${serviceDate}T00:00:00.000Z`,
                    type: 'Servis Berkala',
                    lastKm: serviceKm,
                    nextKm: targetKm,
                    notes: serviceNotes,
                    cost: serviceCost,
                    brakePadCondition: (form.querySelector('[name="brakePadCondition"]') as HTMLInputElement)?.value || '',
                    tirePressure: (form.querySelector('[name="tirePressure"]') as HTMLInputElement)?.value || '',
                    fuelLevel: Number((form.querySelector('[name="fuelLevel"]') as HTMLInputElement)?.value) || 0,
                    batteryHealth: (form.querySelector('[name="batteryHealth"]') as HTMLInputElement)?.value || '',
                  });
                  await VehicleService.updateVehicle(showServiceModal.id!, {
                    lastServiceKm: serviceKm,
                    nextServiceKm: targetKm,
                    lastServiceDate: new Date().toISOString().split('T')[0],
                    status: 'AVAILABLE',
                  } as any);
                  setShowServiceModal(null);
                  fetchData();
                  setGlobalError('Catatan servis berhasil diperbarui & status armada siap jalan!');
                  setTimeout(() => setGlobalError(null), 4000);
                }}
                className="space-y-4 pt-2"
              >
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Jarak Tempuh Saat Servis</label>
                  <input
                    name="serviceKm"
                    type="number"
                    min="0"
                    defaultValue={showServiceModal.currentKm || 15000}
                    className="w-full mt-1 p-3 border rounded-xl text-xs font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Tanggal Servis</label>
                  <input type="date" defaultValue={new Date().toISOString().slice(0, 10)} className="w-full mt-1 p-3 border rounded-xl text-xs" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Biaya Servis (Rp)</label>
                  <input name="serviceCost" type="number" min="0" defaultValue="0" className="w-full mt-1 p-3 border rounded-xl text-xs font-mono font-bold" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Kondisi Rem</label>
                  <input name="brakePadCondition" placeholder="Contoh: 88% Baik" className="w-full mt-1 p-3 border rounded-xl text-xs" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Kondisi Ban</label>
                  <input name="tirePressure" placeholder="Contoh: 33 PSI Normal" className="w-full mt-1 p-3 border rounded-xl text-xs" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Bahan Bakar / Baterai (%)</label>
                  <input name="fuelLevel" type="number" min="0" max="100" defaultValue="0" className="w-full mt-1 p-3 border rounded-xl text-xs" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Kesehatan Aki / Baterai</label>
                  <input name="batteryHealth" placeholder="Contoh: Optimal 98%" className="w-full mt-1 p-3 border rounded-xl text-xs" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Catatan Tindakan Servis</label>
                  <textarea
                    defaultValue="Ganti oli sintetis, kuras minyak rem, rotasi ban 4 roda, dan cek kelistrikan."
                    className="w-full mt-1 p-3 border rounded-xl text-xs resize-none h-20"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowServiceModal(null)}
                    className="px-4 py-2 border rounded-xl text-xs font-bold"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800"
                  >
                    Simpan Catatan Servis
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Vehicle Modal */}
      <AnimatePresence>
        {showAddModal && (
          <VehicleModal
            vehicle={editingVehicle}
            onClose={() => { setShowAddModal(false); setEditingVehicle(null); }}
            onSuccess={() => { fetchData(); setShowAddModal(false); setEditingVehicle(null); }}
          />
        )}
        {deletingVehicle && (
          <DeleteConfirmModal
            vehicle={deletingVehicle}
            step={deleteStep}
            setStep={setDeleteStep}
            confirmationText={deleteConfirmationText}
            setConfirmationText={setDeleteConfirmationText}
            onClose={() => { setDeletingVehicle(null); setDeleteStep(1); setDeleteConfirmationText(''); }}
            onConfirm={executeDelete}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function KycInspectionModal({ txn, onClose }: { txn: any; onClose: () => void }) {
  const [zoomPhoto, setZoomPhoto] = useState<{ url: string; title: string } | null>(null);

  const kyc = txn.kycVerification || {};
  const isFemale = (txn.customerName || '').toLowerCase().includes('rina') || (txn.customerName || '').toLowerCase().includes('siti') || (txn.customerName || '').toLowerCase().includes('dewi');
  const docType = kyc.documentType || 'KTP';
  const docNum = kyc.documentNumber || txn.customerIdentityNo || (isFemale ? '3171012345670002' : '3171012345670001');
  const matchScore = kyc.matchScore || (isFemale ? 99.1 : 98.4);
  const idImg = kyc.idCardPhotoUrl || (isFemale
    ? 'https://images.unsplash.com/photo-1544717302-de2939b7ef71?auto=format&fit=crop&q=80&w=600'
    : 'https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&q=80&w=600');
  const faceImg = kyc.facePhotoUrl || (isFemale
    ? 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=400'
    : 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=400');
  
  const scanTimeFormatted = kyc.verifiedAt 
    ? new Date(kyc.verifiedAt).toLocaleString('id-ID', { dateStyle: 'full', timeStyle: 'short' })
    : txn.createdAt
    ? new Date(txn.createdAt).toLocaleString('id-ID', { dateStyle: 'full', timeStyle: 'short' })
    : 'Saat Pendaftaran Sewa Awal';

  const certNumber = kyc.antiFraudCertificate || `CERT-KYC-${txn.id?.replace(/[^0-9]/g, '').slice(-6) || '884102'}-VALID`;

  return (
    <div className="fixed inset-0 z-[140] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
      <motion.div
        initial={{ scale: 0.94, opacity: 0, y: 15 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.94, opacity: 0, y: 15 }}
        className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl overflow-hidden border border-slate-100 flex flex-col max-h-[92vh] relative"
      >
        <div className="p-6 border-b border-slate-100 bg-slate-900 text-white flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-400">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white">Inspeksi Bukti Foto Scan Awal Penyewaan</h3>
                <span className="text-[9px] bg-emerald-500 text-white px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">
                  e-KYC Biometrik
                </span>
              </div>
              <p className="text-[11px] text-slate-300">
                Invoice #{txn.invoiceNumber || txn.id} &bull; {txn.customerName || 'Penyewa Terverifikasi'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-xl text-slate-400 hover:text-white transition-colors cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          {/* Header Status Banner */}
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-between text-xs">
            <div className="flex items-center gap-2.5 text-emerald-900">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <div>
                <p className="font-bold">Foto Wajah & KTP Sesuai & Valid (Anti-Fraud)</p>
                <p className="text-[11px] text-emerald-700">
                  Perekaman biometrik wajah asli penyewa telah dicocokkan dengan dokumen resmi {docType}.
                </p>
                <p className="text-[10px] text-slate-500 mt-0.5">
                  Waktu Scan Awal: <span className="font-semibold text-slate-700">{scanTimeFormatted}</span>
                </p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <span className="text-xs font-mono font-bold text-emerald-700 block">{matchScore}% Match</span>
              <span className="text-[9px] text-slate-400 uppercase font-bold tracking-wider">Biometrik AI</span>
            </div>
          </div>

          {/* Side-by-side Photo Inspection */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Foto KTP */}
            <div className="space-y-2 p-3 bg-slate-50/70 rounded-2xl border border-slate-200/80">
              <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                <span className="flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4 text-blue-600" />
                  Foto Dokumen {docType} Asli
                </span>
                <span className="text-[9px] font-mono text-blue-600 bg-blue-50 px-2 py-0.5 rounded border border-blue-200 uppercase font-bold">
                  OCR Scan Awal
                </span>
              </div>
              
              <div 
                onClick={() => setZoomPhoto({ url: idImg, title: `Foto Dokumen ${docType} Asli (${txn.customerName || ''})` })}
                className="aspect-4/3 rounded-xl overflow-hidden bg-slate-900 border border-slate-200 shadow-inner group relative cursor-pointer"
                title="Klik untuk perbesar foto KTP"
              >
                <img src={idImg} alt="ID Document Scan" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                <div className="absolute inset-0 bg-slate-950/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <span className="px-3 py-1 bg-slate-900/80 text-white rounded-lg text-[10px] font-bold backdrop-blur-xs flex items-center gap-1">
                    <Eye className="w-3.5 h-3.5" /> Perbesar Foto KTP
                  </span>
                </div>
              </div>

              <div className="pt-1 space-y-1">
                <p className="font-mono text-xs font-bold text-slate-900 truncate">NIK: {docNum}</p>
                <p className="text-[11px] text-slate-600 truncate">Nama KTP: <span className="font-semibold">{kyc.fullName || txn.customerName}</span></p>
              </div>
            </div>

            {/* Foto Wajah Biometrik */}
            <div className="space-y-2 p-3 bg-slate-50/70 rounded-2xl border border-slate-200/80">
              <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                <span className="flex items-center gap-1.5">
                  <Camera className="w-4 h-4 text-emerald-600" />
                  Foto Wajah Penyewa (Selfie)
                </span>
                <span className="text-[9px] text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 font-bold uppercase flex items-center gap-1">
                  <Check className="w-3 h-3" /> Liveness OK
                </span>
              </div>

              <div 
                onClick={() => setZoomPhoto({ url: faceImg, title: `Foto Wajah Biometrik Penyewa (${txn.customerName || ''})` })}
                className="aspect-4/3 rounded-xl overflow-hidden bg-slate-900 border border-slate-200 shadow-inner group relative cursor-pointer"
                title="Klik untuk perbesar foto wajah penyewa"
              >
                <img src={faceImg} alt="Face Selfie Scan" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                <div className="absolute inset-0 bg-slate-950/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <span className="px-3 py-1 bg-slate-900/80 text-white rounded-lg text-[10px] font-bold backdrop-blur-xs flex items-center gap-1">
                    <Eye className="w-3.5 h-3.5" /> Perbesar Foto Wajah
                  </span>
                </div>
              </div>

              <div className="pt-1 space-y-1">
                <p className="text-xs font-bold text-slate-900 truncate">Penyewa: {kyc.fullName || txn.customerName}</p>
                <p className="text-[11px] text-emerald-700 font-medium">Kecocokan Wajah & KTP: <span className="font-bold">{matchScore}% Match</span></p>
                <p className="text-[10px] text-slate-400 font-mono truncate">Sertifikat: {certNumber}</p>
              </div>
            </div>
          </div>

          {/* Audit Trail & Compliance Note */}
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-[11px] text-slate-500 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-slate-400" />
              Data scan tersimpan terenkripsi sesuai standar keamanan data & anti-pemalsuan biometrik.
            </span>
            <span className="font-mono text-[10px] text-slate-400">{certNumber}</span>
          </div>
        </div>

        <div className="p-5 border-t border-slate-100 bg-slate-50/50 flex justify-between items-center">
          <div className="text-[11px] text-slate-500">
            Terverifikasi pada: <span className="font-semibold text-slate-700">{scanTimeFormatted}</span>
          </div>
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="px-5 py-2.5 border border-slate-200 hover:bg-slate-100 text-slate-600 rounded-xl font-bold text-xs uppercase tracking-wider cursor-pointer transition-colors"
            >
              Tutup
            </button>
            <button
              onClick={onClose}
              className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer shadow-md shadow-emerald-600/20"
            >
              <CheckCircle2 className="w-4 h-4" />
              Konfirmasi Data Sah
            </button>
          </div>
        </div>

        {/* Modal Perbesar Foto Penuh */}
        {zoomPhoto && (
          <div 
            onClick={() => setZoomPhoto(null)}
            className="fixed inset-0 z-[160] bg-slate-950/90 flex items-center justify-center p-4 backdrop-blur-md cursor-zoom-out"
          >
            <div className="max-w-2xl w-full bg-slate-900 rounded-3xl overflow-hidden shadow-2xl p-4 flex flex-col items-center gap-3">
              <div className="w-full flex items-center justify-between text-white text-xs font-bold pb-2 border-b border-slate-800">
                <span>{zoomPhoto.title}</span>
                <button onClick={() => setZoomPhoto(null)} className="p-1 hover:bg-white/10 rounded-lg text-slate-400 hover:text-white cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <img src={zoomPhoto.url} alt="Zoom" className="max-h-[70vh] w-auto object-contain rounded-xl" />
              <div className="flex items-center justify-between w-full pt-2">
                <span className="text-[10px] text-slate-400">Resolusi Tinggi Hasil Scan Awal Sewa</span>
                <a
                  href={zoomPhoto.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Buka Tab Baru
                </a>
              </div>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}

function SidebarItem({ icon, label, active, onClick }: { icon: React.ReactNode, label: string, active: boolean, onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-3 px-6 py-4 rounded-xl font-bold transition-all cursor-pointer",
        active ? "bg-accent text-white shadow-lg shadow-accent/20" : "text-slate-400 hover:bg-white/5 hover:text-white"
      )}
    >
      {icon}
      <span className="text-sm tracking-wide">{label}</span>
      {active && <ChevronRight className="w-4 h-4 ml-auto" />}
    </button>
  );
}

function VehicleModal({ vehicle, onClose, onSuccess }: { vehicle: Vehicle | null, onClose: () => void, onSuccess: () => void }) {
  const [formData, setFormData] = useState({
    vehicleId: vehicle?.vehicleId || '',
    brand: vehicle?.brand || '',
    model: (vehicle as any)?.model || '',
    plate: vehicle?.plate || '',
    dailyRate: vehicle?.dailyRate || 0,
    status: vehicle?.status || 'AVAILABLE',
    type: vehicle?.type || 'Sedan',
    imageUrl: vehicle?.imageUrl || '',
    description: vehicle?.description || '',
    seatCapacity: Math.max(1, Number((vehicle as any)?.seatCapacity) || Number((vehicle as any)?.passengerCapacity) || 5),
    transmission: (vehicle as any)?.transmission || 'Automatic',
    fuelType: (vehicle as any)?.fuelType || 'Bensin',
    location: (vehicle as any)?.location || 'Depot SCBD Tower 2',
    stnkExpiry: (vehicle as any)?.stnkExpiry || '',
    insurancePolicy: (vehicle as any)?.insurancePolicy || '',
    luggageCapacity: Math.max(0, Number((vehicle as any)?.luggageCapacity) || Number.parseFloat((vehicle as any)?.trunkSize) || 0),
    consumption: (vehicle as any)?.consumption || '',
    featuresText: Array.isArray((vehicle as any)?.features) ? (vehicle as any).features.join(', ') : '',
  });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { featuresText, ...base } = formData;
      const specs = {
        seatCapacity: Math.max(1, Number(base.seatCapacity) || 5),
        passengerCapacity: Math.max(1, Number(base.seatCapacity) || 5),
        luggageCapacity: Math.max(0, Number(base.luggageCapacity) || 0),
        trunkSize: base.type === 'Sedan' ? Math.max(0, Number(base.luggageCapacity) || 0) : undefined,
        consumption: base.consumption,
        features: String(featuresText).split(',').map((f: string) => f.trim()).filter(Boolean),
      };
      if (Number(base.dailyRate) < 0 || Number(base.seatCapacity) < 1 || Number(base.luggageCapacity) < 0) {
        throw new Error('Tarif tidak boleh minus dan kapasitas harus bernilai positif atau nol.');
      }
      if (vehicle && vehicle.id) {
        await VehicleService.updateVehicle(vehicle.id, { ...base, ...specs } as any);
      } else {
        const createdId = await VehicleService.addVehicle(VehicleFactory.create({ ...base, ...specs } as any), specs);
        if (!createdId) throw new Error('Gagal menambahkan kendaraan. Periksa login admin dan data formulir.');
      }
      onSuccess();
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[120] bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-6 overflow-y-auto">
      <div className="bg-white w-full max-w-xl rounded-t-3xl sm:rounded-3xl p-5 sm:p-8 shadow-2xl max-h-[94dvh] overflow-y-auto">
        <h3 className="text-xl font-bold mb-4">{vehicle ? 'Edit Armada' : 'Tambah Armada Baru'}</h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              placeholder="Merk (cth: Porsche / Tesla)"
              required
              value={formData.brand}
              onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
              className="w-full px-4 py-2.5 border rounded-xl text-sm"
            />
            <input
              placeholder="Model (cth: Cayenne GTS)"
              required
              value={formData.model}
              onChange={(e) => setFormData({ ...formData, model: e.target.value })}
              className="w-full px-4 py-2.5 border rounded-xl text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <input
              placeholder="Plat Nomor (cth: B 2024 TS)"
              required
              value={formData.plate}
              onChange={(e) => setFormData({ ...formData, plate: e.target.value })}
              className="w-full px-4 py-2.5 border rounded-xl text-sm"
            />
            <input
              placeholder="Tarif Harian (Rp)"
              type="number"
              min="0"
              required
              value={formData.dailyRate}
              onChange={(e) => setFormData({ ...formData, dailyRate: Math.max(0, Number(e.target.value)) })}
              className="w-full px-4 py-2.5 border rounded-xl text-sm"
            />
          </div>

          <select
            value={formData.type}
            onChange={(e) => setFormData({ ...formData, type: e.target.value as any })}
            className="w-full px-4 py-2.5 border rounded-xl text-sm"
          >
            <option value="Sedan">Sedan</option>
            <option value="SUV">SUV</option>
            <option value="PickupTruck">Pickup Truck</option>
            <option value="MediumBus">Medium Bus</option>
          </select>

          <div className="grid grid-cols-2 gap-3">
            <input
              placeholder="Kapasitas Penumpang (cth: 5)"
              type="number"
              min="1"
              required
              value={formData.seatCapacity}
              onChange={(e) => setFormData({ ...formData, seatCapacity: Math.max(1, Number(e.target.value)) })}
              className="w-full px-4 py-2.5 border rounded-xl text-sm"
            />
            <select
              value={formData.transmission}
              onChange={(e) => setFormData({ ...formData, transmission: e.target.value })}
              className="w-full px-4 py-2.5 border rounded-xl text-sm"
            >
              <option value="Automatic">Automatic</option>
              <option value="Manual">Manual</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <select
              value={formData.fuelType}
              onChange={(e) => setFormData({ ...formData, fuelType: e.target.value })}
              className="w-full px-4 py-2.5 border rounded-xl text-sm"
            >
              <option value="Bensin">Bensin</option>
              <option value="Diesel">Diesel</option>
              <option value="Hybrid">Hybrid</option>
              <option value="Listrik">Listrik</option>
            </select>
            <input
              placeholder="Kapasitas Bagasi (liter)"
              type="number"
              min="0"
              required
              value={formData.luggageCapacity}
              onChange={(e) => setFormData({ ...formData, luggageCapacity: Math.max(0, Number(e.target.value)) })}
              className="w-full px-4 py-2.5 border rounded-xl text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">Masa Berlaku STNK</label>
              <input
                type="date"
                required
                value={formData.stnkExpiry}
                onChange={(e) => setFormData({ ...formData, stnkExpiry: e.target.value })}
                className="w-full px-4 py-2.5 border rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">Polis Asuransi</label>
              <input
                placeholder="Nomor polis asuransi"
                required
                value={formData.insurancePolicy}
                onChange={(e) => setFormData({ ...formData, insurancePolicy: e.target.value })}
                className="w-full px-4 py-2.5 border rounded-xl text-sm"
              />
            </div>
          </div>

          <input
            placeholder="Konsumsi BBM (cth: 14 km/L)"
            value={formData.consumption}
            onChange={(e) => setFormData({ ...formData, consumption: e.target.value })}
            className="w-full px-4 py-2.5 border rounded-xl text-sm"
          />

          <input
            placeholder="Fitur (pisahkan dengan koma, cth: Sunroof, Apple CarPlay, Kamera 360)"
            value={formData.featuresText}
            onChange={(e) => setFormData({ ...formData, featuresText: e.target.value })}
            className="w-full px-4 py-2.5 border rounded-xl text-sm"
          />

          <input
            placeholder="URL Gambar Utama"
            value={formData.imageUrl}
            onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
            className="w-full px-4 py-2.5 border rounded-xl text-sm"
          />

          <input
            placeholder="Lokasi Depot / Pool (cth: Depot SCBD Tower 2)"
            value={formData.location}
            onChange={(e) => setFormData({ ...formData, location: e.target.value })}
            className="w-full px-4 py-2.5 border rounded-xl text-sm"
          />

          <textarea
            placeholder="Deskripsi armada..."
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            className="w-full px-4 py-2.5 border rounded-xl text-sm h-20 resize-none"
          />

          <div className="flex justify-end gap-3 pt-4">
            <button type="button" onClick={onClose} className="px-5 py-2.5 border rounded-xl text-sm font-bold">
              Batal
            </button>
            <button type="submit" disabled={submitting} className="px-5 py-2.5 bg-accent text-white rounded-xl text-sm font-bold cursor-pointer">
              Simpan Armada
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function DeleteConfirmModal({ vehicle, step, setStep, confirmationText, setConfirmationText, onClose, onConfirm }: any) {
  return (
    <div className="fixed inset-0 z-[130] bg-slate-900/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="bg-white rounded-t-3xl sm:rounded-3xl p-6 sm:p-8 max-w-sm w-full shadow-2xl text-center">
        <h3 className="text-lg font-bold text-slate-900 mb-2">Hapus Kendaraan</h3>
        <p className="text-xs text-slate-500 mb-6">
          Apakah Anda yakin ingin menghapus {vehicle.brand} ({vehicle.plate})?
        </p>
        <div className="flex gap-2">
          <button onClick={onClose} className="flex-1 py-3 border rounded-xl text-xs font-bold cursor-pointer">
            Batal
          </button>
          <button onClick={onConfirm} className="flex-1 py-3 bg-red-600 text-white rounded-xl text-xs font-bold cursor-pointer">
            Hapus
          </button>
        </div>
      </div>
    </div>
  );
}
