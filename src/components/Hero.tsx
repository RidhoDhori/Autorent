import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowRight, Gauge, Shield, Zap, Car, Sparkles, Users } from 'lucide-react';
import { Vehicle } from '../lib/models';

interface HeroProps {
  onExploreFleet?: () => void;
  onOpenAI?: () => void;
  vehicles?: Vehicle[];
  onSelectVehicle?: (vehicle: Vehicle) => void;
}

export default function Hero({ onExploreFleet, onOpenAI, vehicles = [], onSelectVehicle }: HeroProps) {
  const availableVehicles = vehicles.filter((vehicle) => vehicle.status === 'AVAILABLE');
  const [featuredIndex, setFeaturedIndex] = useState(0);
  useEffect(() => {
    setFeaturedIndex((index) => availableVehicles.length ? index % availableVehicles.length : 0);
    if (availableVehicles.length < 2) return;
    const timer = window.setInterval(() => {
      setFeaturedIndex((index) => (index + 1) % availableVehicles.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [availableVehicles.length]);
  const currentCar = availableVehicles[featuredIndex] || null;

  const handleRentCurrent = () => {
    if (currentCar && onSelectVehicle) onSelectVehicle(currentCar);
    else onExploreFleet?.();
  };
  const handleScroll = () => onExploreFleet?.();

  return (
    <section className="relative min-h-[auto] lg:min-h-[90vh] flex items-center pt-16 sm:pt-20 overflow-hidden bg-white tech-grid">
      <div className="absolute inset-0 z-0 overflow-hidden">
        <div className="absolute top-1/4 -right-20 w-96 h-96 bg-accent/10 rounded-full blur-[100px]" />
        <div className="absolute -bottom-20 -left-20 w-96 h-96 bg-indigo-500/5 rounded-full blur-[100px]" />
      </div>
      <div className="container mx-auto px-4 sm:px-6 relative z-10 py-8 sm:py-10 lg:py-8">
        <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-7 text-left">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/10 border border-accent/20 mb-6">
                <Zap className="w-3 h-3 text-accent" />
                <span className="text-[10px] font-bold text-accent uppercase tracking-widest">Armada Premium Tersedia</span>
              </div>
              <h1 className="text-5xl sm:text-6xl md:text-8xl font-display font-bold leading-[0.95] md:leading-[0.9] mb-6 sm:mb-8 text-primary">Masa Depan <br /><span className="text-accent">Rental Mobil.</span></h1>
              <p className="text-base sm:text-lg md:text-xl text-slate-500 max-w-xl mb-7 sm:mb-10 leading-relaxed">Nikmati pengalaman sewa mobil terbaik tanpa ribet. Penjadwalan cerdas, pelacakan armada real-time, dan kenyamanan tanpa batas.</p>
              <div className="flex flex-col xs:flex-row flex-wrap gap-3 sm:gap-4 mb-10 sm:mb-16">
                <button onClick={handleScroll} className="w-full sm:w-auto justify-center px-5 sm:px-8 py-3.5 sm:py-4 bg-primary text-white rounded-xl font-bold flex items-center gap-3 hover:bg-slate-800 transition-all active:scale-95 group shadow-xl shadow-primary/20 cursor-pointer">Jelajahi Armada<ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" /></button>
                <button onClick={() => onOpenAI ? onOpenAI() : document.getElementById('ai-section')?.scrollIntoView({ behavior: 'smooth' })} className="w-full sm:w-auto justify-center px-5 sm:px-8 py-3.5 sm:py-4 bg-white border border-slate-200 text-slate-700 rounded-xl font-bold hover:bg-slate-50 transition-all cursor-pointer">Rekomendasi AI</button>
              </div>
              <div className="grid grid-cols-3 gap-3 sm:gap-8 border-t border-slate-100 pt-7 sm:pt-10">
                <div className="space-y-1"><div className="flex items-center gap-2 text-accent"><Gauge className="w-4 h-4" /><span className="text-xl font-bold">{vehicles.length}</span></div><p className="text-xs text-slate-400 font-medium uppercase tracking-wider">Armada Tersedia</p></div>
                <div className="space-y-1"><div className="flex items-center gap-2 text-accent"><Shield className="w-4 h-4" /><span className="text-xl font-bold">100%</span></div><p className="text-xs text-slate-400 font-medium uppercase tracking-wider">Terlindungi</p></div>
                <div className="space-y-1"><div className="flex items-center gap-2 text-accent"><Zap className="w-4 h-4" /><span className="text-xl font-bold">24/7</span></div><p className="text-xs text-slate-400 font-medium uppercase tracking-wider">Bantuan Cepat</p></div>
              </div>
            </motion.div>
          </div>
          <div className="lg:col-span-5 relative">
            {!currentCar ? (
              <div className="min-h-[320px] sm:min-h-[420px] rounded-3xl border border-slate-200 bg-slate-50 flex flex-col items-center justify-center text-center p-10">
                <Car className="w-10 h-10 text-slate-300 mb-4" />
                <h3 className="font-bold text-slate-700">Belum ada armada tersedia</h3>
                <p className="text-sm text-slate-500 mt-2">Kendaraan tersedia dari database akan muncul di kartu ini.</p>
              </div>
            ) : (
              <motion.div initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.8, delay: 0.2 }} className="relative group/herocard">
                <div className="absolute -inset-1 bg-gradient-to-r from-accent to-indigo-400 rounded-3xl blur opacity-25 group-hover/herocard:opacity-35 transition-opacity" />
                <div className="relative bg-white p-2.5 sm:p-3 rounded-3xl shadow-2xl overflow-hidden aspect-[4/4.8] sm:aspect-[4/5] lg:aspect-[3/4] flex flex-col justify-between">
                  <div className="absolute inset-0 z-0 overflow-hidden bg-slate-900 rounded-2xl">
                    <AnimatePresence mode="wait"><motion.img key={`hero-img-${currentCar.id || currentCar.vehicleId}`} src={currentCar.imageUrl || ''} alt={currentCar.model || 'Kendaraan tersedia'} initial={{ opacity: 0, scale: 1.05 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }} transition={{ duration: 0.45, ease: 'easeOut' }} className="w-full h-full object-cover rounded-2xl" /></AnimatePresence>
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/25 to-slate-950/50 pointer-events-none" />
                  </div>
                  <div className="relative z-10 flex items-center justify-between p-3"><div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 backdrop-blur-md shadow-xs border border-white/30"><Sparkles className="w-3.5 h-3.5 text-accent" /><span className="text-[10px] font-bold text-slate-800 uppercase tracking-wider">Armada Unggulan</span></div></div>
                  <div className="relative z-10 p-3.5 sm:p-5 bg-white/95 backdrop-blur-md rounded-2xl border border-white/40 shadow-xl space-y-3">
                    <div className="flex items-start justify-between gap-3"><div className="min-w-0"><div className="flex items-center gap-2 mb-1"><span className="text-[10px] font-bold text-accent uppercase tracking-widest bg-accent/10 px-2 py-0.5 rounded-md truncate">{currentCar.brand}</span>{(currentCar as any).seatCapacity && <span className="text-[10px] text-slate-500 font-medium flex items-center gap-1"><Users className="w-3 h-3 text-slate-400" />{(currentCar as any).seatCapacity} Kursi</span>}</div><h3 className="text-base sm:text-xl font-display font-bold text-slate-900 truncate">{currentCar.brand} {currentCar.model}</h3><p className="text-xs text-slate-500 line-clamp-1 mt-0.5">{currentCar.description || 'Armada tersedia untuk disewa.'}</p></div><div className="text-right shrink-0"><p className="text-[10px] text-slate-400 uppercase tracking-widest font-semibold mb-0.5">Mulai Dari</p><p className="text-lg sm:text-xl font-bold text-slate-900">Rp {Number(currentCar.dailyRate).toLocaleString('id-ID')}<span className="text-xs font-normal text-slate-400">/hari</span></p></div></div>
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-end"><button type="button" onClick={handleRentCurrent} className="w-full sm:w-auto min-h-11 px-5 sm:px-6 py-2.5 bg-primary hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all active:scale-95 flex items-center justify-center gap-2 shadow-md shadow-primary/20 cursor-pointer"><Car className="w-3.5 h-3.5 text-accent" /><span>Sewa Mobil Ini</span></button></div>
                  </div>
                </div>
              </motion.div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
