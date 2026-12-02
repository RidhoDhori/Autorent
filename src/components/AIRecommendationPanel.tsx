import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Sparkles, 
  Users, 
  DollarSign, 
  Briefcase, 
  Compass, 
  ChevronRight, 
  CheckCircle2, 
  Lightbulb, 
  ShieldCheck, 
  Sliders, 
  ArrowRight,
  RefreshCw,
  Car,
  Zap,
  Info
} from 'lucide-react';
import { Vehicle, UserTripPreference, AIRecommendationResult } from '../types';
import { AIApi } from '../lib/api';
import { useNotifications } from '../context/NotificationContext';

interface AIRecommendationPanelProps {
  vehicles: Vehicle[];
  onSelectVehicleForBooking: (vehicle: Vehicle) => void;
  onFilterApplied?: (matchedVehicleIds: string[]) => void;
}

export const AIRecommendationPanel: React.FC<AIRecommendationPanelProps> = ({
  vehicles,
  onSelectVehicleForBooking,
  onFilterApplied,
}) => {
  const { pushNotification } = useNotifications();
  const [purpose, setPurpose] = useState<UserTripPreference['tripPurpose']>('family');
  const [budgetMax, setBudgetMax] = useState<number>(2000000);
  const [passengers, setPassengers] = useState<number>(5);
  const [luggage, setLuggage] = useState<UserTripPreference['luggage']>('medium');
  const [transmission, setTransmission] = useState<UserTripPreference['transmission']>('any');
  const [customPrompt, setCustomPrompt] = useState<string>('');
  
  const [loading, setLoading] = useState<boolean>(false);
  const [result, setResult] = useState<AIRecommendationResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const purposeOptions: Array<{ id: UserTripPreference['tripPurpose']; label: string; icon: string; desc: string }> = [
    { id: 'family', label: 'Wisata Keluarga', icon: '👨‍👩‍👧‍👦', desc: 'Kenyamanan kabin lega & suspensi empuk' },
    { id: 'business', label: 'Bisnis Eksekutif', icon: '💼', desc: 'Prestige, senyap & performa premium' },
    { id: 'offroad', label: 'Alam & Offroad', icon: '⛰️', desc: '4x4 tangguh & ground clearance tinggi' },
    { id: 'budget', label: 'Hemat & Harian', icon: '🎒', desc: 'Irit bahan bakar & tarif terjangkau' },
    { id: 'commercial', label: 'Rombongan & Kargo', icon: '🚐', desc: 'Kapasitas angkut besar & serbaguna' },
    { id: 'vacation', label: 'Liburan Santai', icon: '🏖️', desc: 'Gaya sporty & fitur hiburan lengkap' },
  ];

  const handleRunRecommendation = async () => {
    setLoading(true);
    setError(null);
    try {
      const pref: UserTripPreference = {
        tripPurpose: purpose,
        budgetMax,
        passengers,
        luggage,
        transmission,
        customPrompt,
      };

      const res = await AIApi.getRecommendation(pref);
      if (res) {
        setResult(res);
        if (!res.isRefusal) {
          if (onFilterApplied && res.rankedVehicles?.length > 0) {
            onFilterApplied(res.rankedVehicles.map((r) => r.vehicleId));
          }

          const topCar = vehicles.find((v) => v.id === res.topVehicleId);
          if (topCar) {
            pushNotification({
              type: 'ai_recommendation',
              title: `Rekomendasi AI: ${topCar.brand} ${topCar.model}`,
              message: `Kecocokan ${res.matchScore}% untuk perjalanan ${purpose}. Siap dipesan!`,
              metadata: { vehicleId: topCar.id },
            });
          }
        }
      } else {
        setError('Tidak dapat memproses rekomendasi saat ini. Silakan coba kembali.');
      }
    } catch (err: any) {
      console.error(err);
      setError('Terjadi kendala saat memproses AI. Mohon ulangi kembali.');
    } finally {
      setLoading(false);
    }
  };

  const topRecommendedVehicle = result ? vehicles.find((v) => v.id === result.topVehicleId) : null;

  return (
    <div id="ai-smart-match" className="relative bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 text-white rounded-[36px] p-6 sm:p-10 lg:p-12 shadow-2xl border border-indigo-900/50 overflow-hidden">
      {/* Background glow effects */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-accent/20 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute -bottom-20 -left-20 w-80 h-80 bg-blue-500/10 rounded-full blur-[90px] pointer-events-none" />

      {/* Header */}
      <div className="relative z-10 max-w-3xl mb-10">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/30 mb-4 backdrop-blur-md">
          <Sparkles className="w-4 h-4 text-accent" />
          <span className="text-[11px] font-bold text-indigo-300 uppercase tracking-widest">
            AutoRent AI &bull; Real-Time Matching Engine
          </span>
        </div>
        <h2 className="text-3xl sm:text-4xl lg:text-5xl font-display font-bold tracking-tight text-white leading-tight">
          AI Rekomendasi Armada <br className="hidden sm:inline" />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-accent to-indigo-300">
            Sesuai Kebutuhan Real-Time
          </span>
        </h2>
        <p className="text-slate-300 text-sm sm:text-base mt-3 leading-relaxed">
          Sesuaikan preferensi rencana perjalanan Anda di bawah ini. AI AutoRent secara langsung menganalisis kapasitas penumpang, efisiensi bahan bakar, estimasi budget, dan medan rute untuk menemukan armada terbaik bagi Anda.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start relative z-10">
        {/* Left Side: Interactive Preference Controller */}
        <div className="lg:col-span-6 bg-white/5 border border-white/10 rounded-3xl p-6 sm:p-8 backdrop-blur-md">
          <div className="flex items-center gap-2.5 pb-4 mb-6 border-b border-white/10">
            <Sliders className="w-5 h-5 text-accent" />
            <h3 className="text-base font-bold text-white">Sesuaikan Preferensi Perjalanan</h3>
          </div>

          <div className="space-y-6">
            {/* Tujuan Perjalanan */}
            <div>
              <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-2.5">
                Tujuan / Kategori Perjalanan
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {purposeOptions.map((opt, optIdx) => (
                  <button
                    key={`ai-purpose-${opt.id}-${optIdx}`}
                    type="button"
                    onClick={() => setPurpose(opt.id)}
                    className={`p-3 rounded-2xl text-left border transition-all flex flex-col justify-between cursor-pointer ${
                      purpose === opt.id
                        ? 'bg-accent/25 border-accent text-white shadow-lg shadow-accent/20 ring-1 ring-accent'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10 hover:border-white/20'
                    }`}
                  >
                    <span className="text-xl mb-1.5">{opt.icon}</span>
                    <span className="text-xs font-bold block leading-tight">{opt.label}</span>
                    <span className="text-[10px] text-slate-400 mt-1 line-clamp-1">{opt.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Sliders: Passengers & Budget */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
              {/* Jumlah Penumpang */}
              <div className="bg-white/5 p-4 rounded-2xl border border-white/10">
                <div className="flex justify-between items-center text-xs font-bold text-slate-300 mb-2">
                  <span className="flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-accent" />
                    Jumlah Penumpang
                  </span>
                  <span className="text-accent font-mono text-sm">{passengers} Orang</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="15"
                  step="1"
                  value={passengers}
                  onChange={(e) => setPassengers(Number(e.target.value))}
                  className="w-full accent-accent h-2 bg-slate-800 rounded-lg cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400 mt-1.5 font-medium">
                  <span>1 org</span>
                  <span>7 org</span>
                  <span>15 org</span>
                </div>
              </div>

              {/* Budget Harian */}
              <div className="bg-white/5 p-4 rounded-2xl border border-white/10">
                <div className="flex justify-between items-center text-xs font-bold text-slate-300 mb-2">
                  <span className="flex items-center gap-1.5">
                    <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                    Budget Harian Max
                  </span>
                  <span className="text-emerald-400 font-mono text-sm">Rp {budgetMax.toLocaleString('id-ID')}/hari</span>
                </div>
                <input
                  type="range"
                  min="500000"
                  max="10000000"
                  step="250000"
                  value={budgetMax}
                  onChange={(e) => setBudgetMax(Number(e.target.value))}
                  className="w-full accent-emerald-400 h-2 bg-slate-800 rounded-lg cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400 mt-1.5 font-medium">
                  <span>Rp 500rb</span>
                  <span>Rp 5jt</span>
                  <span>Rp 10jt</span>
                </div>
              </div>
            </div>

            {/* Bagasi & Transmisi */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-2">
                  Kebutuhan Bagasi
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['small', 'medium', 'large'] as const).map((l, lIdx) => (
                    <button
                      key={`ai-luggage-${l}-${lIdx}`}
                      type="button"
                      onClick={() => setLuggage(l)}
                      className={`py-2 px-2 text-center text-xs font-semibold rounded-xl border capitalize transition-all cursor-pointer ${
                        luggage === l
                          ? 'bg-accent/25 border-accent text-white font-bold'
                          : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {l === 'small' ? 'Ringan' : l === 'medium' ? 'Sedang' : 'Banyak'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-2">
                  Pilihan Transmisi
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['any', 'Automatic', 'Manual'] as const).map((t, tIdx) => (
                    <button
                      key={`ai-trans-${t}-${tIdx}`}
                      type="button"
                      onClick={() => setTransmission(t)}
                      className={`py-2 px-2 text-center text-xs font-semibold rounded-xl border transition-all cursor-pointer ${
                        transmission === t
                          ? 'bg-accent/25 border-accent text-white font-bold'
                          : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {t === 'any' ? 'Bebas' : t === 'Automatic' ? 'Matic' : 'Manual'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Prompt Bebas */}
            <div>
              <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-2">
                Catatan / Rencana Tambahan (Opsional)
              </label>
              <textarea
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                placeholder="Contoh: Butuh mobil senyap untuk jemput klien penting di bandara, bawa 3 koper besar..."
                rows={2}
                className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-2xl text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-all resize-none"
              />
            </div>

            {/* CTA Button */}
            <button
              onClick={handleRunRecommendation}
              disabled={loading}
              className="w-full py-4 bg-gradient-to-r from-accent to-indigo-600 hover:from-accent/90 hover:to-indigo-500 text-white rounded-2xl font-bold text-sm tracking-wide shadow-xl shadow-accent/25 flex items-center justify-center gap-2.5 transition-all cursor-pointer disabled:opacity-50"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin text-white" />
                  Menganalisis Armada Real-Time...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  Dapatkan Rekomendasi AI Real-Time
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right Side: AI Recommendation Output Showcase */}
        <div className="lg:col-span-6 flex flex-col h-full">
          {error && (
            <div className="p-4 mb-4 rounded-2xl bg-red-500/20 border border-red-500/40 text-red-200 text-xs flex items-center gap-2.5">
              <Info className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {result?.isRefusal ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.4 }}
              className="bg-amber-500/10 border-2 border-amber-500/40 rounded-3xl p-6 sm:p-8 backdrop-blur-md relative overflow-hidden shadow-2xl flex-1 flex flex-col justify-between"
            >
              <div className="flex items-center gap-2 mb-4">
                <span className="px-3.5 py-1.5 rounded-full bg-amber-500 text-slate-950 text-xs font-bold tracking-wider uppercase flex items-center gap-1.5 shadow-md">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {result.headline || 'Pemberitahuan Layanan'}
                </span>
              </div>
              <div className="bg-slate-950/60 p-6 rounded-2xl border border-white/10 space-y-4 my-auto">
                <p className="text-sm text-slate-200 leading-relaxed font-medium">
                  {result.refusalMessage || result.rationale}
                </p>
                <p className="text-xs text-slate-400">
                  AutoRent AI hanya melayani konsultasi seputar rekomendasi armada mobil, rincian tarif, durasi sewa, dan informasi fasilitas perjalanan sewa kami.
                </p>
              </div>
              <div className="pt-4">
                <button
                  type="button"
                  onClick={() => {
                    const el = document.getElementById('catalog');
                    el?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="w-full py-3.5 px-4 bg-white/10 hover:bg-white/20 text-white rounded-xl font-bold text-xs uppercase tracking-wider transition-all cursor-pointer text-center"
                >
                  Jelajahi Katalog Mobil Tersedia
                </button>
              </div>
            </motion.div>
          ) : result && topRecommendedVehicle ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.4 }}
              className="bg-white/10 border-2 border-accent/60 rounded-3xl p-6 sm:p-8 backdrop-blur-md relative overflow-hidden shadow-2xl flex-1 flex flex-col justify-between"
            >
              {/* Highlight Ribbon */}
              <div className="flex items-center justify-between gap-3 mb-6">
                <div className="flex items-center gap-2">
                  <span className="px-3.5 py-1.5 rounded-full bg-accent text-white text-xs font-bold tracking-wider uppercase flex items-center gap-1.5 shadow-md">
                    <Sparkles className="w-3.5 h-3.5" />
                    Rekomendasi Utama AI
                  </span>
                </div>
                <div className="flex items-center gap-2 bg-emerald-500/20 border border-emerald-500/40 px-3.5 py-1.5 rounded-full">
                  <span className="text-[10px] uppercase font-bold text-emerald-300">Skor Kecocokan</span>
                  <span className="text-base font-display font-bold text-emerald-400">{result.matchScore}%</span>
                </div>
              </div>

              {/* Vehicle Preview Card */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center mb-6 bg-slate-950/40 p-4 rounded-2xl border border-white/5">
                <div className="sm:col-span-5 h-36 rounded-xl overflow-hidden relative">
                  <img
                    src={topRecommendedVehicle.imageUrl}
                    alt={topRecommendedVehicle.brand}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-2 left-2 px-2 py-0.5 bg-black/70 backdrop-blur-md rounded text-[9px] font-bold text-white uppercase">
                    {topRecommendedVehicle.type}
                  </span>
                </div>
                <div className="sm:col-span-7">
                  <h3 className="text-xl font-display font-bold text-white">
                    {topRecommendedVehicle.brand} {topRecommendedVehicle.model}
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">{topRecommendedVehicle.plate} &bull; {topRecommendedVehicle.category} Class</p>
                  <div className="flex items-center gap-4 mt-3 text-xs text-slate-300">
                    <span className="flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-accent" />
                      {topRecommendedVehicle.seatCapacity} Kursi
                    </span>
                    <span>&bull;</span>
                    <span className="font-semibold">{topRecommendedVehicle.transmission}</span>
                    <span>&bull;</span>
                    <span className="text-emerald-400 font-bold">Rp {Number(topRecommendedVehicle.dailyRate).toLocaleString('id-ID')}/hari</span>
                  </div>
                </div>
              </div>

              {/* AI Headline & Rationale */}
              <div className="mb-6 space-y-3">
                <h4 className="text-lg font-bold text-indigo-200 leading-snug">
                  "{result.headline}"
                </h4>
                <p className="text-xs text-slate-300 leading-relaxed bg-white/5 p-3.5 rounded-xl border border-white/5">
                  {result.rationale}
                </p>

                {/* Key Points */}
                <div className="space-y-1.5 pt-1">
                  {result.highlightPoints?.map((pt, i) => (
                    <div key={`highlight-pt-${i}-${pt.substring(0, 10)}`} className="flex items-center gap-2 text-xs text-slate-200">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>{pt}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* AI Travel Tip */}
              {result.travelTips && (
                <div className="mb-6 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5 text-xs text-amber-200">
                  <Lightbulb className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold block text-[11px] uppercase tracking-wider text-amber-300">Tips Perjalanan Pintar:</span>
                    <span>{result.travelTips}</span>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-3 mt-auto">
                <button
                  onClick={() => onSelectVehicleForBooking(topRecommendedVehicle)}
                  className="flex-1 py-3.5 px-4 bg-accent hover:bg-accent/90 text-white rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-accent/25 transition-all cursor-pointer"
                >
                  <Car className="w-4 h-4" />
                  Sewa Mobil Ini Sekarang
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => {
                    const el = document.getElementById('catalog');
                    el?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="py-3.5 px-4 bg-white/10 hover:bg-white/20 text-white rounded-xl font-bold text-xs uppercase tracking-wider transition-all cursor-pointer text-center"
                >
                  Lihat di Katalog
                </button>
              </div>
            </motion.div>
          ) : (
            /* Idle Placeholder */
            <div className="bg-white/5 border border-dashed border-white/15 rounded-3xl p-8 backdrop-blur-md flex-1 flex flex-col items-center justify-center text-center">
              <div className="w-16 h-16 rounded-3xl bg-accent/20 border border-accent/40 flex items-center justify-center text-accent mb-4 shadow-inner">
                <Sparkles className="w-8 h-8 text-indigo-400" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">Belum Ada Rekomendasi Aktif</h3>
              <p className="text-xs text-slate-400 max-w-sm mb-6 leading-relaxed">
                Tentukan tujuan perjalanan, jumlah rombongan, dan estimasi budget Anda di panel sebelah kiri, lalu klik tombol analisis untuk mendapatkan rekomendasi instan.
              </p>
              <button
                onClick={handleRunRecommendation}
                disabled={loading}
                className="px-6 py-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold uppercase tracking-wider text-white transition-all cursor-pointer flex items-center gap-2"
              >
                <Zap className="w-3.5 h-3.5 text-amber-300" />
                Uji Coba Rekomendasi Instan
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
