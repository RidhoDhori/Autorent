import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Send, 
  X, 
  RotateCcw, 
  Copy, 
  Check, 
  Maximize2, 
  Minimize2, 
  ExternalLink, 
  Volume2, 
  VolumeX, 
  Car, 
  ShieldCheck, 
  Users, 
  Gauge, 
  Sparkles,
  ArrowRight
} from 'lucide-react';
import { Vehicle } from '../lib/models';
import { AIApi } from '../lib/api';
import { useNotifications } from '../context/NotificationContext';

export interface ChatMessageItem {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  isRefusal?: boolean;
  suggestedVehicles?: any[];
}

interface FloatingAIAdvisorProps {
  vehicles: Vehicle[];
  onSelectVehicleForBooking: (vehicle: Vehicle) => void;
  onHighlightVehicleInCatalog?: (vehicleId: string) => void;
  isOpenExternal?: boolean;
  onToggleExternal?: (open: boolean) => void;
}

// Google Gemini 4-Pointed Sparkle Icon with Gradient Fill
export const GeminiSparkleIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
    <path
      d="M12 2C12 7.52285 7.52285 12 2 12C7.52285 12 12 16.4771 12 22C12 16.4771 16.4771 12 22 12C16.4771 12 12 7.52285 12 2Z"
      fill="url(#geminiGradient)"
    />
    <defs>
      <linearGradient id="geminiGradient" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#4285F4" />
        <stop offset="35%" stopColor="#9B72CF" />
        <stop offset="70%" stopColor="#D96570" />
        <stop offset="100%" stopColor="#24C1E0" />
      </linearGradient>
    </defs>
  </svg>
);

export const FloatingAIAdvisor: React.FC<FloatingAIAdvisorProps> = ({
  vehicles,
  onSelectVehicleForBooking,
  onHighlightVehicleInCatalog,
  isOpenExternal,
  onToggleExternal,
}) => {
  const { pushNotification } = useNotifications();
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = isOpenExternal !== undefined ? isOpenExternal : internalOpen;

  const setIsOpen = (val: boolean) => {
    setInternalOpen(val);
    if (onToggleExternal) onToggleExternal(val);
  };

  const [isExpanded, setIsExpanded] = useState(false);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Auto focus input on open
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 250);
    }
  }, [isOpen]);

  // Scroll to bottom on new message
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading, isOpen]);

  // Prompt starter cards (Classic Google Gemini style)
  const geminiSuggestions = [
    {
      title: 'Rekomendasi Mobil Keluarga',
      prompt: 'Saya mencari mobil keluarga kapasitas 5-7 orang yang irit BBM dan nyaman untuk mudik atau liburan.',
      icon: '🚗',
    },
    {
      title: 'Cek Tarif Sewa Harian (Rp)',
      prompt: 'Berapa daftar tarif sewa harian untuk mobil yang tersedia di AutoRent, dan apakah ada diskon?',
      icon: '💰',
    },
    {
      title: 'Syarat Sewa Lepas Kunci',
      prompt: 'Apa saja syarat dan ketentuan untuk sewa mobil lepas kunci (self-drive) di AutoRent?',
      icon: '📋',
    },
    {
      title: 'SUV Tangguh 4x4',
      prompt: 'Rekomendasikan mobil tangguh penggerak 4x4 untuk perjalanan wisata rute pegunungan menanjak.',
      icon: '⛰️',
    },
  ];

  const handleSendMessage = async (textToSend?: string) => {
    const prompt = (textToSend || inputText).trim();
    if (!prompt || isLoading) return;

    const userMessage: ChatMessageItem = {
      id: `user-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      role: 'user',
      text: prompt,
      timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
    };

    const newHistory = [...messages, userMessage];
    setMessages(newHistory);
    setInputText('');
    setIsLoading(true);

    try {
      const response = await AIApi.sendChatMessage(
        newHistory.map((m) => ({ role: m.role, text: m.text }))
      );

      const assistantMessage: ChatMessageItem = {
        id: `ai-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        role: 'assistant',
        text: response.reply,
        timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        isRefusal: response.isRefusal,
        suggestedVehicles: response.suggestedVehicles && response.suggestedVehicles.length > 0
          ? response.suggestedVehicles
          : undefined,
      };

      setMessages((prev) => [...prev, assistantMessage]);

      // If AI recommends a car, emit notification
      if (response.suggestedVehicles && response.suggestedVehicles.length > 0) {
        const topCar = response.suggestedVehicles[0];
        pushNotification({
          type: 'ai_recommendation',
          title: `Rekomendasi AutoRent AI: ${topCar.brand} ${topCar.model}`,
          message: `Tarif Rp ${Number(topCar.dailyRate).toLocaleString('id-ID')}/hari dengan perlindungan All-Risk.`,
          metadata: { vehicleId: topCar.id },
        });
      }
    } catch (err) {
      console.error('[Gemini Chat Error]', err);
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-err-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          role: 'assistant',
          text: 'Maaf, terjadi kendala saat memproses jawaban. Silakan coba ajukan kembali pertanyaan Anda.',
          timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleResetChat = () => {
    setMessages([]);
    setInputText('');
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSpeak = (text: string, id: string) => {
    if (!('speechSynthesis' in window)) return;

    if (speakingId === id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }

    window.speechSynthesis.cancel();
    const cleanText = text.replace(/[*_#•]/g, ' ');
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = 'id-ID';
    utterance.rate = 1.0;
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    window.speechSynthesis.speak(utterance);
    setSpeakingId(id);
  };

  // Simple formatting helper for markdown-like text
  const renderFormattedText = (rawText: string) => {
    const lines = rawText.split('\n');
    return lines.map((line, idx) => {
      if (!line.trim()) {
        return <div key={`empty-line-${idx}`} className="h-2" />;
      }

      // Check bullet point
      const isBullet = line.trim().startsWith('•') || line.trim().startsWith('-') || line.trim().startsWith('* ');
      const cleanLine = isBullet ? line.trim().replace(/^([•\-\*]\s*)/, '') : line;

      // Parse bold **text**
      const parts = cleanLine.split(/(\*\*[^*]+\*\*)/g);
      const parsedParts = parts.map((part, pIdx) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <strong key={`b-${idx}-${pIdx}`} className="font-bold text-slate-900">
              {part.slice(2, -2)}
            </strong>
          );
        }
        return <span key={`t-${idx}-${pIdx}`}>{part}</span>;
      });

      if (isBullet) {
        return (
          <div key={`bullet-line-${idx}`} className="flex items-start gap-2.5 my-1 text-slate-700 leading-relaxed pl-1">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-400 mt-2 shrink-0" />
            <div className="flex-1">{parsedParts}</div>
          </div>
        );
      }

      return (
        <p key={`para-line-${idx}`} className="text-slate-700 leading-relaxed my-1">
          {parsedParts}
        </p>
      );
    });
  };

  return (
    <div className="fixed bottom-6 right-6 z-50">
      <AnimatePresence>
        {!isOpen ? (
          /* ============================================================== */
          /* GOOGLE GEMINI LAUNCHER BUTTON                                  */
          /* ============================================================== */
          <motion.button
            key="gemini-launcher"
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setIsOpen(true)}
            className="group relative flex items-center gap-3 px-4 py-3 rounded-full bg-slate-950 text-white shadow-2xl hover:shadow-indigo-500/20 border border-slate-800 transition-all cursor-pointer"
            title="Buka AutoRent AI Assistant"
          >
            {/* Ambient subtle glow ring */}
            <div className="absolute -inset-0.5 bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 rounded-full blur opacity-30 group-hover:opacity-60 transition duration-500" />
            
            <div className="relative flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-full bg-slate-900 flex items-center justify-center shadow-inner">
                <GeminiSparkleIcon className="w-5 h-5 animate-pulse" />
              </div>
              <span className="text-xs font-bold tracking-wide pr-1">
                Tanya AutoRent AI
              </span>
            </div>
          </motion.button>
        ) : (
          /* ============================================================== */
          /* AUTORENT AI CHATBOT WINDOW                                     */
          /* ============================================================== */
          <motion.div
            key="autorent-chat-window"
            initial={{ opacity: 0, y: 30, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 25, scale: 0.95 }}
            transition={{ type: 'spring', damping: 26, stiffness: 300 }}
            className={`origin-bottom-right bg-white border border-slate-200/90 rounded-3xl shadow-2xl overflow-hidden flex flex-col transition-all duration-300 ${
              isExpanded 
                ? 'w-[min(94vw,760px)] h-[min(90vh,760px)]' 
                : 'w-[min(94vw,440px)] h-[min(85vh,620px)]'
            }`}
          >
            {/* Header: AutoRent AI Assistant */}
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 bg-white/80 backdrop-blur-md shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center shadow-xs">
                  <GeminiSparkleIcon className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 bg-clip-text text-transparent leading-none">
                      AutoRent AI
                    </h3>
                    <span className="text-[10px] font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded-md">
                      Smart Assistant
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Asisten Sewa Mobil Pintar
                  </p>
                </div>
              </div>

              {/* Window Controls */}
              <div className="flex items-center gap-1">
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={handleResetChat}
                    className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                    title="Mulai percakapan baru"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setIsExpanded(!isExpanded)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer hidden sm:block"
                  title={isExpanded ? "Perkecil ukuran" : "Perbesar ukuran"}
                >
                  {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                  title="Tutup chat"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Conversation Feed */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5 bg-slate-50/50 text-xs">
              {messages.length === 0 ? (
                /* Empty State: Google Gemini Welcome Card */
                <div className="h-full flex flex-col justify-center py-4 space-y-6">
                  <div className="text-center space-y-2 max-w-sm mx-auto">
                    <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-tr from-blue-500/10 via-purple-500/10 to-pink-500/10 flex items-center justify-center border border-purple-100">
                      <GeminiSparkleIcon className="w-7 h-7" />
                    </div>
                    <h2 className="text-base font-bold bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-800 bg-clip-text text-transparent">
                      Halo! Mau cari sewa mobil apa?
                    </h2>
                    <p className="text-[12px] text-slate-500 leading-relaxed">
                      Saya Asisten AI Resmi AutoRent. Tanyakan rekomendasi armada, cek tarif sewa (Rp), syarat sewa lepas kunci, atau rute perjalanan Anda.
                    </p>
                  </div>

                  {/* Gemini Prompt Suggestion Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {geminiSuggestions.map((item, idx) => (
                      <button
                        key={`sug-card-${item.title || idx}-${idx}`}
                        type="button"
                        onClick={() => handleSendMessage(item.prompt)}
                        className="text-left p-3 rounded-2xl bg-white hover:bg-slate-50 border border-slate-200/80 hover:border-indigo-200 transition-all shadow-2xs group cursor-pointer"
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-base">{item.icon}</span>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-indigo-600 transition-colors" />
                        </div>
                        <div className="font-bold text-slate-800 text-[11px]">
                          {item.title}
                        </div>
                        <p className="text-[10px] text-slate-400 line-clamp-2 mt-0.5">
                          {item.prompt}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                /* Message Stream */
                <>
                  {messages.map((msg, mIdx) => (
                    <div
                      key={`chat-msg-${msg.id || mIdx}-${mIdx}`}
                      className={`flex flex-col ${
                        msg.role === 'user' ? 'items-end' : 'items-start'
                      }`}
                    >
                      {msg.role === 'user' ? (
                        /* User Message Bubble */
                        <div className="max-w-[85%] bg-slate-900 text-white rounded-2xl rounded-tr-xs px-4 py-3 shadow-xs space-y-1">
                          <p className="text-xs leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                          <span className="text-[9px] text-slate-400 block text-right mt-1">
                            {msg.timestamp}
                          </span>
                        </div>
                      ) : (
                        /* Assistant / Gemini Message */
                        <div className="w-full space-y-3">
                          <div className="flex items-start gap-2.5">
                            {/* Gemini Avatar */}
                            <div className="w-6 h-6 rounded-lg bg-slate-100 flex items-center justify-center shrink-0 mt-0.5">
                              <GeminiSparkleIcon className="w-4 h-4" />
                            </div>

                            <div className="flex-1 bg-white rounded-2xl rounded-tl-xs p-4 border border-slate-200/70 shadow-xs space-y-2">
                              {/* Refusal Notice Badge if Safety Guardrail Active */}
                              {msg.isRefusal && (
                                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 text-[10px] font-semibold mb-1 border border-amber-200/50">
                                  <ShieldCheck className="w-3 h-3 text-amber-600" />
                                  <span>Kebijakan Layanan & Privasi</span>
                                </div>
                              )}

                              {/* Formatted Text Content */}
                              <div className="text-xs">
                                {renderFormattedText(msg.text)}
                              </div>

                              {/* Recommended Cars Cards (Interactive) */}
                              {msg.suggestedVehicles && msg.suggestedVehicles.length > 0 && (
                                <div className="pt-2 space-y-2 border-t border-slate-100">
                                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                                    Armada yang Direkomendasikan
                                  </span>

                                  <div className="grid grid-cols-1 gap-2">
                                    {msg.suggestedVehicles.map((car, cIdx) => (
                                      <div
                                        key={`rec-veh-${car.id || car.vehicleId || cIdx}-${cIdx}`}
                                        className="flex flex-col sm:flex-row items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200/80 gap-3"
                                      >
                                        <div className="flex items-center gap-3 w-full sm:w-auto">
                                          {car.imageUrl ? (
                                            <img
                                              src={car.imageUrl}
                                              alt={car.brand}
                                              className="w-16 h-12 object-cover rounded-lg bg-white shrink-0"
                                            />
                                          ) : (
                                            <div className="w-16 h-12 bg-slate-200 rounded-lg flex items-center justify-center shrink-0">
                                              <Car className="w-5 h-5 text-slate-400" />
                                            </div>
                                          )}

                                          <div>
                                            <h4 className="font-bold text-slate-900 text-xs">
                                              {car.brand} {car.model}
                                            </h4>
                                            <div className="flex items-center gap-2 text-[10px] text-slate-500 mt-0.5">
                                              <span>{car.seatCapacity || 5} Kursi</span>
                                              <span>&bull;</span>
                                              <span>{car.transmission || 'Automatic'}</span>
                                            </div>
                                            <p className="text-xs font-extrabold text-indigo-600 mt-0.5">
                                              Rp {Number(car.dailyRate).toLocaleString('id-ID')}
                                              <span className="text-[10px] font-normal text-slate-500">/hari</span>
                                            </p>
                                          </div>
                                        </div>

                                        <div className="flex items-center gap-2 w-full sm:w-auto shrink-0 justify-end">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              const fullCar = vehicles.find((v) => v.id === car.id) || (car as unknown as Vehicle);
                                              onSelectVehicleForBooking(fullCar);
                                              setIsOpen(false);
                                            }}
                                            className="flex-1 sm:flex-none px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px] transition-colors cursor-pointer"
                                          >
                                            Sewa Sekarang
                                          </button>
                                          {onHighlightVehicleInCatalog && car.id && (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                onHighlightVehicleInCatalog(car.id);
                                                const el = document.getElementById('catalog');
                                                el?.scrollIntoView({ behavior: 'smooth' });
                                                setIsOpen(false);
                                              }}
                                              className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                                              title="Lihat di Katalog"
                                            >
                                              <ExternalLink className="w-3.5 h-3.5" />
                                            </button>
                                          )}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {/* Action Footer: Copy & TTS */}
                              <div className="flex items-center justify-between pt-2 text-slate-400 border-t border-slate-50">
                                <span className="text-[9px] text-slate-400">{msg.timestamp}</span>

                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleSpeak(msg.text, msg.id)}
                                    className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-50 rounded transition-colors cursor-pointer"
                                    title={speakingId === msg.id ? "Hentikan suara" : "Dengarkan suara"}
                                  >
                                    {speakingId === msg.id ? (
                                      <VolumeX className="w-3.5 h-3.5 text-indigo-600 animate-pulse" />
                                    ) : (
                                      <Volume2 className="w-3.5 h-3.5" />
                                    )}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleCopy(msg.text, msg.id)}
                                    className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-50 rounded transition-colors cursor-pointer"
                                    title="Salin jawaban"
                                  >
                                    {copiedId === msg.id ? (
                                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                                    ) : (
                                      <Copy className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}

                  {/* AI Thinking / Loading State */}
                  {isLoading && (
                    <div className="flex items-start gap-2.5">
                      <div className="w-6 h-6 rounded-lg bg-slate-100 flex items-center justify-center shrink-0 mt-0.5">
                        <GeminiSparkleIcon className="w-4 h-4 animate-spin" />
                      </div>
                      <div className="bg-white rounded-2xl rounded-tl-xs px-4 py-3 border border-slate-200/70 shadow-xs flex items-center gap-2 text-slate-500">
                        <span className="text-xs font-medium">AI sedang berpikir...</span>
                        <div className="flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-bounce" />
                          <span className="w-1.5 h-1.5 rounded-full bg-purple-500 animate-bounce [animation-delay:0.2s]" />
                          <span className="w-1.5 h-1.5 rounded-full bg-pink-500 animate-bounce [animation-delay:0.4s]" />
                        </div>
                      </div>
                    </div>
                  )}

                  <div ref={messagesEndRef} />
                </>
              )}
            </div>

            {/* AI Input Bar */}
            <div className="p-4 bg-white border-t border-slate-100 shrink-0 space-y-2">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendMessage();
                }}
                className="relative flex items-center gap-2 bg-slate-50 border border-slate-200 focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-100 rounded-2xl p-1.5 transition-all shadow-inner"
              >
                <textarea
                  ref={inputRef}
                  rows={1}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Ketik pertanyaan seputar sewa mobil..."
                  className="flex-1 bg-transparent px-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none resize-none max-h-24 leading-relaxed"
                />

                <button
                  type="submit"
                  disabled={isLoading || !inputText.trim()}
                  className="w-8 h-8 rounded-xl bg-slate-950 hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed text-white flex items-center justify-center transition-all cursor-pointer shrink-0 shadow-xs"
                  title="Kirim pesan"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>

              {/* AI Disclaimer */}
              <p className="text-[10px] text-slate-400 text-center">
                AI dapat menampilkan informasi yang perlu diverifikasi. Periksa kembali detail tarif dan syarat sewa resmi.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
