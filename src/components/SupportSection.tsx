import React from 'react';
import { motion } from 'motion/react';
import { Phone, Mail, MapPin, ChevronDown } from 'lucide-react';

export default function SupportSection() {
  const [messageSent, setMessageSent] = React.useState(false);
  const faqs = [
    {
      q: "How do I extend my rental period?",
      a: "You can extend your rental via the 'My Rentals' section in your profile or by contacting our support team at least 4 hours before the return time."
    },
    {
      q: "What insurance coverage is included?",
      a: "All basic rentals include Standard Collision Damage Waiver (CDW). Our Weekly and Monthly plans include Premium protection."
    },
    {
      q: "Can I return the vehicle outside business hours?",
      a: "Yes, we have 24/7 key drop boxes available at all our airport and downtown locations."
    }
  ];

  return (
    <section className="max-w-7xl mx-auto px-6 py-24">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-24">
        <div>
          <motion.span
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            className="text-accent text-[10px] font-bold uppercase tracking-[0.4em] block mb-3"
          >
            Support Center
          </motion.span>
          <h2 className="text-5xl font-display font-bold leading-tight mb-8">
            How can we <span className="text-slate-400">help you?</span>
          </h2>
          <p className="text-slate-500 text-lg mb-12 leading-relaxed">
            Our expert team is available 24/7 to assist with your rental needs, billing inquiries, or technical support.
          </p>

          <div className="space-y-6">
            <div className="flex items-center gap-6 p-6 rounded-3xl bg-white border border-slate-100">
              <div className="w-12 h-12 rounded-2xl bg-slate-50 flex items-center justify-center">
                <Phone className="w-5 h-5 text-accent" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">Emergency Hotline</p>
                <p className="font-bold text-slate-900">+62 21 555 0192</p>
              </div>
            </div>

            <div className="flex items-center gap-6 p-6 rounded-3xl bg-white border border-slate-100">
              <div className="w-12 h-12 rounded-2xl bg-slate-50 flex items-center justify-center">
                <Mail className="w-5 h-5 text-accent" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">Email Support</p>
                <p className="font-bold text-slate-900">support@autorent.io</p>
              </div>
            </div>

            <div className="flex items-center gap-6 p-6 rounded-3xl bg-white border border-slate-100">
              <div className="w-12 h-12 rounded-2xl bg-slate-50 flex items-center justify-center">
                <MapPin className="w-5 h-5 text-accent" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">Headquarters</p>
                <p className="font-bold text-slate-900">SCBD, District 8, Jakarta</p>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-12">
          <div>
            <h3 className="text-2xl font-bold mb-8">Frequently Asked Questions</h3>
            <div className="space-y-4">
              {faqs.map((faq, idx) => (
                <div key={`faq-item-${idx}-${faq.q.substring(0, 10)}`} className="p-6 rounded-2xl bg-slate-50 border border-slate-100">
                  <div className="w-full flex justify-between items-center text-left mb-2">
                    <span className="font-bold text-slate-900">{faq.q}</span>
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  </div>
                  <p className="text-sm text-slate-500 leading-relaxed">{faq.a}</p>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-2xl font-bold mb-8">Send us a Message</h3>
            {messageSent ? (
              <div className="p-6 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-center space-y-2">
                <p className="font-bold text-sm">Pesan Berhasil Terkirim!</p>
                <p className="text-xs text-emerald-600">Tim AutoRent Support akan segera menghubungi Anda dalam 15 menit.</p>
                <button
                  type="button"
                  onClick={() => setMessageSent(false)}
                  className="mt-3 text-xs font-semibold text-emerald-700 underline cursor-pointer"
                >
                  Kirim pesan lain
                </button>
              </div>
            ) : (
              <form onSubmit={(e) => { e.preventDefault(); setMessageSent(true); }} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <input placeholder="Full Name" required className="p-4 rounded-xl bg-white border border-slate-200 outline-none focus:border-accent text-sm" />
                  <input placeholder="Email Address" type="email" required className="p-4 rounded-xl bg-white border border-slate-200 outline-none focus:border-accent text-sm" />
                </div>
                <textarea placeholder="Your Message" required className="p-4 rounded-xl bg-white border border-slate-200 outline-none focus:border-accent text-sm h-32 w-full resize-none" />
                <button type="submit" className="w-full py-4 bg-slate-900 text-white font-bold rounded-xl hover:bg-slate-800 transition-all cursor-pointer">
                  Submit Inquiry
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
