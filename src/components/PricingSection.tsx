import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Check, Shield, Clock, Building2 } from 'lucide-react';

export default function PricingSection() {
  const [selectedPlan, setSelectedPlan] = useState<string>("Paket Mingguan");
  const plans = [
    {
      title: "Sewa Harian",
      desc: "Pilihan fleksibel untuk perjalanan singkat dan mobilitas harian.",
      features: ["Mulai dari 1 hari, tanpa komitmen", "Tarif harian normal (tanpa diskon)", "Asuransi Standar", "Bantuan Darurat 24/7", "Titik pengambilan fleksibel"],
      icon: <Clock className="w-6 h-6 text-accent" />,
    },
    {
      title: "Paket Mingguan",
      desc: "Solusi hemat untuk liburan keluarga atau agenda bisnis seminggu.",
      features: ["Durasi sewa 7–29 hari", "Diskon 15% dari tarif harian", "Gratis 150 KM/hari", "Asuransi Utama All-Risk", "Layanan Prioritas 24 Jam"],
      icon: <Shield className="w-6 h-6 text-accent" />,
    },
    {
      title: "Sewa Bulanan",
      desc: "Paket jangka panjang minimal 30 hari dengan diskon terbesar.",
      features: ["Durasi sewa minimal 30 hari", "Diskon 25% dari tarif harian", "Gratis 150 KM/hari", "Asuransi Utama All-Risk", "Perawatan Armada Termasuk"],
      icon: <Building2 className="w-6 h-6 text-accent" />,
    }
  ];

  return (
    <section className="max-w-7xl mx-auto px-6 py-24">
      <div className="text-center mb-16">
        <motion.span
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          className="text-accent text-[10px] font-bold uppercase tracking-[0.4em] block mb-3"
        >
          Transparansi Harga
        </motion.span>
        <h2 className="text-5xl font-display font-bold leading-tight mb-6">
          Paket fleksibel <span className="text-slate-400">sesuai kebutuhan Anda.</span>
        </h2>
        <p className="text-slate-500 max-w-2xl mx-auto">
          Pilih skema sewa yang pas dengan jadwal Anda. Tanpa biaya tersembunyi, tanpa klausul berbelit.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {plans.map((plan, pIdx) => {
          const isSelected = selectedPlan === plan.title;
          return (
            <motion.div
              key={`pricing-plan-${plan.title}-${pIdx}`}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              whileHover={{
                y: -8,
                boxShadow: isSelected
                  ? "0 25px 50px -12px rgba(56, 189, 248, 0.3)"
                  : "0 20px 25px -5px rgba(0, 0, 0, 0.05)"
              }}
              onClick={() => setSelectedPlan(plan.title)}
              transition={{
                type: "spring",
                stiffness: 400,
                damping: 17
              }}
              className={`p-10 rounded-[32px] border transition-all cursor-pointer ${
                isSelected
                  ? "bg-accent text-white border-accent shadow-2xl shadow-accent/30 scale-105 z-10"
                  : "bg-white text-slate-900 border-slate-100 hover:border-slate-200"
              }`}
            >
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-8 ${
                isSelected ? "bg-white/20" : "bg-slate-50"
              }`}>
                {plan.icon && React.cloneElement(plan.icon as React.ReactElement<any>, { className: isSelected ? "w-6 h-6 text-white" : "w-6 h-6 text-accent" })}
              </div>

              <h3 className="text-xl font-bold mb-2">{plan.title}</h3>
              <p className={`text-sm mb-8 ${isSelected ? "text-indigo-100" : "text-slate-500"}`}>
                {plan.desc}
              </p>
              <ul className="space-y-4 mb-10">
                {plan.features.map((f, fIdx) => (
                  <li key={`feat-${plan.title}-${fIdx}`} className="flex items-center gap-3 text-sm font-medium">
                    <div className={`w-5 h-5 rounded-full flex items-center justify-center ${
                      isSelected ? "bg-white/20 text-white" : "bg-green-50 text-green-500"
                    }`}>
                      <Check className="w-3 h-3" />
                    </div>
                    {f}
                  </li>
                ))}
              </ul>
              <button className={`w-full py-4 rounded-xl font-bold transition-all ${
                isSelected
                  ? "bg-white text-accent hover:bg-slate-50 shadow-lg shadow-white/20"
                  : "bg-slate-100 text-slate-900 hover:bg-slate-200"
              }`}>
                Pilih Paket
              </button>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}
