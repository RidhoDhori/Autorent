import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Vehicle } from '../lib/models';
import { ChevronRight, ChevronLeft, Users, Box, Sparkles, Fuel, Gauge, ShieldCheck } from 'lucide-react';
import { cn } from '../lib/utils';

interface VehicleCardProps {
  car: Vehicle;
  onBook: (vehicle: Vehicle) => void;
  index: number;
  aiMatchScore?: number;
}

const CarCard: React.FC<VehicleCardProps> = ({ car, onBook, index, aiMatchScore }) => {
  const isAvailable = car.status === 'AVAILABLE';
  const carImages = car.images && car.images.length > 0 
    ? car.images 
    : [car.imageUrl || 'https://images.unsplash.com/photo-1542281286-9e0a16bb7366?q=80&w=800'];
  const [photoIndex, setPhotoIndex] = useState(0);

  const handleNextPhoto = (e: React.MouseEvent) => {
    e.stopPropagation();
    setPhotoIndex((prev) => (prev + 1) % carImages.length);
  };

  const handlePrevPhoto = (e: React.MouseEvent) => {
    e.stopPropagation();
    setPhotoIndex((prev) => (prev - 1 + carImages.length) % carImages.length);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1 }}
      className={cn(
        "group bg-white rounded-3xl overflow-hidden shadow-sm hover:shadow-2xl hover:shadow-accent/10 transition-all duration-500 border border-slate-100 flex flex-col",
        aiMatchScore && aiMatchScore >= 85 ? "ring-2 ring-accent border-accent" : ""
      )}
    >
      <div className="relative h-52 sm:h-64 overflow-hidden p-2.5 sm:p-3 pb-0">
        <div className="w-full h-full rounded-2xl overflow-hidden relative bg-slate-900">
          <AnimatePresence mode="wait">
            <motion.img
              key={`card-img-${car.id || car.vehicleId || index}-${index}-${photoIndex}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              src={carImages[photoIndex]}
              alt={`${car.brand} ${car.model || ''}`}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
            />
          </AnimatePresence>

          {/* Top Badges */}
          <div className="absolute top-4 left-4 flex gap-2 z-10">
            <span className="px-3 py-1 bg-white/95 backdrop-blur-md text-primary text-[10px] font-bold uppercase tracking-widest rounded-lg border border-white/20 shadow-sm">
              {car.type}
            </span>
            {aiMatchScore && aiMatchScore >= 80 && (
              <span className="px-3 py-1 bg-slate-900/90 backdrop-blur-md text-amber-300 text-[10px] font-bold uppercase tracking-widest rounded-lg border border-white/20 shadow-sm flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-amber-300" />
                AI Match {aiMatchScore}%
              </span>
            )}
          </div>

          {/* Image Navigation Arrows if multi-image */}
          {carImages.length > 1 && (
            <>
              <button
                type="button"
                onClick={handlePrevPhoto}
                className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-black/40 hover:bg-black/70 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10 cursor-pointer"
                title="Foto sebelumnya"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleNextPhoto}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-black/40 hover:bg-black/70 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10 cursor-pointer"
                title="Foto selanjutnya"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              
              {/* Image Counter & Thumbnail Dots */}
              <div className="absolute bottom-2 inset-x-0 flex items-center justify-center gap-1.5 z-10">
                {carImages.map((_, i) => (
                  <button
                    key={`dot-${car.id || car.vehicleId || index}-${index}-${i}`}
                    type="button"
                    onClick={(e) => { e.stopPropagation(); setPhotoIndex(i); }}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      i === photoIndex ? 'w-4 bg-white' : 'w-1.5 bg-white/50 hover:bg-white/80'
                    }`}
                  />
                ))}
              </div>
            </>
          )}

          {!isAvailable && (
            <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center z-20">
              <span className="px-4 py-2 bg-red-500/90 text-white text-xs font-bold uppercase tracking-widest rounded-full shadow-lg">
                Tidak Tersedia
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="p-4 sm:p-6 flex-1 flex flex-col">
        <div className="mb-4 flex flex-col sm:flex-row sm:justify-between items-start gap-2 sm:gap-4">
          <div>
            <h3 className="text-lg sm:text-xl font-display font-bold text-primary leading-tight group-hover:text-accent transition-colors">
              {car.brand} <span className="font-medium text-slate-700">{car.model}</span>
            </h3>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">
              ID: {car.vehicleId} &bull; {car.plate}
            </p>
          </div>
          <div className="text-right">
            <p className="text-lg sm:text-xl font-display font-bold text-primary">Rp {Number(car.dailyRate).toLocaleString('id-ID')}</p>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest leading-none mt-1">per hari</p>
          </div>
        </div>

        {/* Specs highlights */}
        <div className="grid grid-cols-2 gap-2 mb-6 py-3 border-y border-slate-50 text-xs">
          <div className="flex items-center gap-2 text-slate-600">
            <Users className="w-3.5 h-3.5 text-accent shrink-0" />
            <span className="truncate text-[11px] font-medium">
              {(car as any).seatCapacity ? `${(car as any).seatCapacity} Kursi` : '5 Kursi'}
            </span>
          </div>
          <div className="flex items-center gap-2 text-slate-600">
            <Gauge className="w-3.5 h-3.5 text-accent shrink-0" />
            <span className="truncate text-[11px] font-medium">
              {(car as any).transmission || 'Automatic'}
            </span>
          </div>
          <div className="flex items-center gap-2 text-slate-600">
            <Fuel className="w-3.5 h-3.5 text-accent shrink-0" />
            <span className="truncate text-[11px] font-medium">
              {(car as any).fuelType || 'Bensin / Hybrid'}
            </span>
          </div>
          <div className="flex items-center gap-2 text-slate-600">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span className="truncate text-[11px] font-medium text-emerald-600">
              Asuransi All-Risk
            </span>
          </div>
        </div>

        <button
          onClick={() => isAvailable && onBook(car)}
          disabled={!isAvailable}
          className={cn(
            "mt-auto min-h-12 w-full py-3 sm:py-4 rounded-2xl flex items-center justify-center gap-2 text-xs font-bold tracking-widest uppercase transition-all duration-300 cursor-pointer shadow-md",
            isAvailable
              ? "bg-primary text-white hover:bg-accent hover:shadow-xl hover:shadow-accent/30"
              : "bg-slate-100 text-slate-400 cursor-not-allowed opacity-50 shadow-none"
          )}
        >
          {isAvailable ? 'Sewa Mobil Ini' : 'Sedang Disewa'}
          <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
        </button>
      </div>
    </motion.div>
  );
};

export default CarCard;
