/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './lib/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import CarCard from './components/CarCard';
import BookingModal from './components/BookingModal';
import MyBookingsOverlay from './components/MyBookingsOverlay';
import ProfileEditModal from './components/ProfileEditModal';
import { Vehicle } from './lib/models';
import { VehicleService } from './lib/services';
import { FleetCatalog, FilterCriteria, FilterService } from './lib/filters';
import { motion, AnimatePresence } from 'motion/react';
import { Filter, Search, Car } from 'lucide-react';
import AdminDashboard from './components/AdminDashboard';
import PricingSection from './components/PricingSection';
import SupportSection from './components/SupportSection';
import { FloatingAIAdvisor } from './components/FloatingAIAdvisor';
import FirebaseLoginModal from './components/FirebaseLoginModal';

function AppContent() {
  const { profile, loading: authLoading, logout } = useAuth();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  const [showMyBookings, setShowMyBookings] = useState(false);
  const [showProfileEdit, setShowProfileEdit] = useState(false);
  const [filter, setFilter] = useState('All');
  const [minPrice, setMinPrice] = useState<number>(0);
  const [maxPrice, setMaxPrice] = useState<number>(15000000);
  const [isAdminView, setIsAdminView] = useState(false);
  const [activeSection, setActiveSection] = useState<'home' | 'fleet' | 'pricing' | 'support'>('home');

  // AI matched vehicle IDs
  const [aiMatchedIds, setAiMatchedIds] = useState<string[]>([]);
  const [isAIChatOpen, setIsAIChatOpen] = useState(false);

  useEffect(() => {
    const init = async () => {
      await VehicleService.seedVehicles();
      const list = await VehicleService.getAllVehicles();
      setVehicles(list);
      setLoading(false);
    };
    init();

    // Keep the catalog in sync: a car returns to the list as soon as it is AVAILABLE again
    const timer = setInterval(async () => {
      const fresh = await VehicleService.getAllVehicles();
      setVehicles(fresh);
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  if (authLoading) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-50">
        <div className="w-12 h-12 border-4 border-slate-200 border-t-accent rounded-full animate-spin" />
      </div>
    );
  }

  // If role is admin and admin view is toggled, show the Admin Dashboard
  if (profile?.role === 'admin' && isAdminView) {
    return <AdminDashboard onLogout={logout} onToggleView={() => setIsAdminView(false)} />;
  }

  const handleNavigate = (section: 'home' | 'fleet' | 'pricing' | 'support') => {
    setActiveSection(section);
    if (section === 'fleet') {
      setTimeout(() => {
        const el = document.getElementById('catalog');
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Use the standard FleetCatalog and FilterService designed according to the UML spec
  // Customers only see vehicles that can actually be rented (rented / maintenance units are hidden)
  const availableVehicles = vehicles.filter((v) => v.status === 'AVAILABLE');
  const catalog = new FleetCatalog(availableVehicles);
  const filterService = new FilterService(catalog);
  const criteria = new FilterCriteria({
    type: filter === 'All' ? null : filter,
    minRate: minPrice,
    maxRate: maxPrice,
  });
  let filteredVehicles = filterService.applyFilters(criteria);

  // If AI filter is active, sort matching vehicles to the top
  if (aiMatchedIds.length > 0) {
    filteredVehicles = [...filteredVehicles].sort((a, b) => {
      const aMatch = aiMatchedIds.includes(a.id || '');
      const bMatch = aiMatchedIds.includes(b.id || '');
      if (aMatch && !bMatch) return -1;
      if (!aMatch && bMatch) return 1;
      return 0;
    });
  }

  const categories = ['All', 'Sedan', 'SUV', 'PickupTruck', 'MediumBus'];

  return (
    <div className="min-h-screen relative bg-surface">
      <Navbar
        onShowBookings={() => setShowMyBookings(true)}
        onToggleAdmin={() => setIsAdminView(true)}
        onNavigate={handleNavigate}
        activeSection={activeSection}
        onEditProfile={() => setShowProfileEdit(true)}
        onToggleAI={() => setIsAIChatOpen((prev) => !prev)}
      />

      <main className="pt-20">
        {activeSection === 'home' || activeSection === 'fleet' ? (
          <>
            <Hero 
              onExploreFleet={() => handleNavigate('fleet')} 
              onOpenAI={() => setIsAIChatOpen(true)}
              vehicles={availableVehicles}
              onSelectVehicle={(v) => setSelectedVehicle(v)}
            />

            {/* Catalog Section */}
            <section id="catalog" className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20 lg:py-24">
              <div className="mb-10 sm:mb-16">
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 mb-8">
                  <div className="max-w-lg">
                    <motion.span
                      initial={{ opacity: 0 }}
                      whileInView={{ opacity: 1 }}
                      className="text-accent text-[10px] font-bold uppercase tracking-[0.4em] block mb-3"
                    >
                      Armada Tersedia
                    </motion.span>
                    <h2 className="text-3xl sm:text-5xl font-display font-bold leading-tight">
                      Pilih Mobil <span className="text-slate-400">Impian Anda.</span>
                    </h2>
                  </div>

                  <div className="flex max-w-full overflow-x-auto items-center gap-1.5 sm:gap-2 bg-slate-100 p-1.5 rounded-2xl">
                    {categories.map((cat, catIdx) => (
                      <button
                        key={`cat-pill-${cat}-${catIdx}`}
                        onClick={() => setFilter(cat)}
                        className={`px-3 sm:px-6 py-2.5 text-[10px] sm:text-xs whitespace-nowrap font-bold uppercase tracking-widest transition-all rounded-xl cursor-pointer ${ 
                          filter === cat
                            ? 'bg-white text-primary shadow-sm'
                            : 'text-slate-500 hover:text-primary'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Elegant Price Filter Panel */}
                <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-between gap-4 sm:gap-6 p-4 sm:p-6 rounded-3xl border border-slate-100 bg-slate-50/50">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-white shadow-sm rounded-2xl flex items-center justify-center">
                      <Filter className="w-5 h-5 text-slate-500" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-800">Filter Tarif Harian</h4>
                      <p className="text-xs text-slate-400 mt-0.5">Sesuaikan armada dengan batas anggaran sewa Anda</p>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-4 sm:gap-8 w-full lg:w-auto">
                    {/* Minimum Price */}
                    <div className="flex flex-col gap-1 w-full sm:w-[190px]">
                      <div className="flex justify-between text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                        <span>Tarif Minimal</span>
                        <span className="text-primary font-mono">Rp {minPrice.toLocaleString('id-ID')}</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="10000000"
                        step="250000"
                        value={minPrice}
                        onChange={(e) => setMinPrice(Number(e.target.value))}
                        className="w-full accent-accent h-1.5 bg-slate-200 rounded-lg cursor-pointer"
                      />
                    </div>

                    {/* Maximum Price */}
                    <div className="flex flex-col gap-1 w-full sm:w-[190px]">
                      <div className="flex justify-between text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                        <span>Tarif Maksimal</span>
                        <span className="text-primary font-mono">Rp {maxPrice.toLocaleString('id-ID')}</span>
                      </div>
                      <input
                        type="range"
                        min="500000"
                        max="15000000"
                        step="250000"
                        value={maxPrice}
                        onChange={(e) => setMaxPrice(Number(e.target.value))}
                        className="w-full accent-accent h-1.5 bg-slate-200 rounded-lg cursor-pointer"
                      />
                    </div>

                    {/* Reset Button */}
                    <button
                      onClick={() => {
                        setMinPrice(0);
                        setMaxPrice(15000000);
                        setFilter('All');
                        setAiMatchedIds([]);
                      }}
                      className="w-full sm:w-auto px-5 py-2.5 text-xs font-bold uppercase tracking-wider hover:bg-slate-100 rounded-xl text-slate-500 hover:text-slate-800 transition-all border border-slate-200/60 cursor-pointer"
                    >
                      Reset Filter
                    </button>
                  </div>
                </div>
              </div>

              {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-8">
                  {[1, 2, 3].map((i) => (
                    <div key={`veh-skeleton-${i}`} className="h-[450px] bg-slate-100 animate-pulse rounded-3xl" />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-8 lg:gap-12">
                  {filteredVehicles.map((vehicle, idx) => (
                    <CarCard
                      key={`veh-${vehicle.id || vehicle.vehicleId || idx}-${idx}`}
                      car={vehicle}
                      index={idx}
                      aiMatchScore={aiMatchedIds.includes(vehicle.id || '') ? 97 : undefined}
                      onBook={(v) => setSelectedVehicle(v)}
                    />
                  ))}
                </div>
              )}
            </section>
          </>
        ) : activeSection === 'pricing' ? (
          <PricingSection />
        ) : (
          <SupportSection />
        )}
      </main>

      <footer className="bg-slate-900 text-white pt-14 sm:pt-20 lg:pt-24 pb-10 sm:pb-12 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-8 sm:gap-12 lg:gap-16">
          <div className="col-span-1 md:col-span-2">
            <div className="flex items-center gap-3 mb-8">
              <div className="w-10 h-10 accent-gradient flex items-center justify-center rounded-xl">
                <Car className="text-white w-5 h-5" />
              </div>
              <span className="text-2xl font-display font-bold tracking-tight">
                AUTO<span className="text-accent underline decoration-accent/30 underline-offset-4">RENT</span>
              </span>
            </div>
            <p className="text-slate-400 text-sm max-w-sm leading-relaxed mb-10">
              Menghadirkan revolusi pengalaman rental mobil modern. Efisiensi, kenyamanan prima, dan keandalan armada tak tertandingi.
            </p>
            <div className="flex gap-4">
              {['Twitter', 'Instagram', 'LinkedIn'].map((social, sIdx) => (
                <button
                  key={`footer-social-${social}-${sIdx}`}
                  className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center hover:bg-accent transition-colors text-xs font-bold cursor-pointer"
                >
                  {social[0]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <h4 className="text-sm font-bold uppercase tracking-widest mb-8 text-slate-500">Navigasi Cepat</h4>
            <ul className="space-y-4 text-sm font-medium text-slate-400">
              <li onClick={() => handleNavigate('fleet')} className="hover:text-white cursor-pointer transition-colors">
                Armada Kami
              </li>
              <li onClick={() => handleNavigate('pricing')} className="hover:text-white cursor-pointer transition-colors">
                Paket Tarif
              </li>
              <li className="hover:text-white cursor-pointer transition-colors">Panduan Keamanan</li>
              <li onClick={() => handleNavigate('support')} className="hover:text-white cursor-pointer transition-colors">
                Pusat Bantuan
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-bold uppercase tracking-widest mb-8 text-slate-500">Kontak Kami</h4>
            <ul className="space-y-4 text-sm font-medium text-slate-400">
              <li>Jakarta, Indonesia</li>
              <li>info@autorent.io</li>
              <li>+62 21 555 0192</li>
            </ul>
          </div>
        </div>

        <div className="max-w-7xl mx-auto pt-10 sm:pt-16 lg:pt-24 mt-10 sm:mt-16 lg:mt-24 border-t border-white/5 flex flex-col md:flex-row justify-between items-center gap-4 text-center md:text-left">
          <p className="text-[10px] font-bold text-slate-600 uppercase tracking-[0.4em]">
            AutoRent Tech &copy; 2024. Hak Cipta Dilindungi.
          </p>
          <div className="flex flex-wrap justify-center gap-4 sm:gap-8 text-[10px] font-bold text-slate-600 uppercase tracking-widest">
            <span>Kebijakan Privasi</span>
            <span>Syarat & Ketentuan</span>
          </div>
        </div>
      </footer>

      {/* Floating AI Advisor Button at Bottom-Right (AutoRent AI Chatbot) */}
      <FloatingAIAdvisor
        vehicles={availableVehicles}
        onSelectVehicleForBooking={(v) => setSelectedVehicle(v)}
        onHighlightVehicleInCatalog={(id) => {
          setAiMatchedIds([id]);
          const el = document.getElementById('catalog');
          el?.scrollIntoView({ behavior: 'smooth' });
        }}
        isOpenExternal={isAIChatOpen}
        onToggleExternal={(open) => setIsAIChatOpen(open)}
      />

      {/* Booking Modal with Integrated Secure Payment Gateway */}
      <BookingModal
        car={selectedVehicle}
        onClose={() => setSelectedVehicle(null)}
        onSuccess={() => {
          setSelectedVehicle(null);
          setShowMyBookings(true);
          VehicleService.getAllVehicles().then((fresh) => fresh.length && setVehicles(fresh));
        }}
      />

      <AnimatePresence>
        {showMyBookings && (
          <MyBookingsOverlay
            onClose={() => setShowMyBookings(false)}
            onEditProfile={() => {
              setShowMyBookings(false);
              setShowProfileEdit(true);
            }}
          />
        )}
      </AnimatePresence>

      <ProfileEditModal
        isOpen={showProfileEdit}
        onClose={() => setShowProfileEdit(false)}
      />

      {/* Firebase Authentication Modal */}
      <FirebaseLoginModal />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <NotificationProvider>
        <AppContent />
      </NotificationProvider>
    </AuthProvider>
  );
}
