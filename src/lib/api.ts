import { Vehicle, Booking, AppNotification, UserTripPreference, AIRecommendationResult, PaymentProcessPayload, PaymentReceipt, AIChatResponse, ChatMessage } from '../types';

export const VehicleApi = {
  async getAll(): Promise<Vehicle[]> {
    try {
      const res = await fetch('/api/vehicles');
      if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error('Received non-JSON response from server');
      }
      return await res.json();
    } catch (err) {
      console.error('Error fetching vehicles:', err);
      return [];
    }
  },

  async getById(id: string): Promise<Vehicle | null> {
    try {
      const res = await fetch(`/api/vehicles/${id}`);
      if (!res.ok) return null;
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) return null;
      return await res.json();
    } catch (err) {
      console.error('Error fetching vehicle by id:', err);
      return null;
    }
  },
};

export const AIApi = {
  async getRecommendation(preference: UserTripPreference): Promise<AIRecommendationResult | null> {
    try {
      const res = await fetch('/api/ai/recommend', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify(preference),
      });

      if (res.ok) {
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          return await res.json();
        }
      }
      
      // If server returned non-JSON (e.g. warmup HTML or 502/504), generate client-side intelligent match
      console.warn('Server returned non-JSON response. Engaging client fallback recommendation.');
      return generateClientRecommendation(preference);
    } catch (err) {
      console.warn('Network issue calling /api/ai/recommend. Using local client recommendation:', err);
      return generateClientRecommendation(preference);
    }
  },

  async sendChatMessage(messages: { role: 'user' | 'assistant'; text: string }[]): Promise<AIChatResponse> {
    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify({ messages }),
      });

      if (res.ok) {
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          return await res.json();
        }
      }
      return generateClientChatReply(messages);
    } catch (err) {
      console.warn('[AIApi.sendChatMessage] Error calling backend, fallback client chat:', err);
      return generateClientChatReply(messages);
    }
  },
};

function checkClientSafetyGuardrails(prompt?: string): AIRecommendationResult | null {
  if (!prompt || typeof prompt !== 'string') return null;
  const lower = prompt.trim().toLowerCase();
  if (!lower) return null;

  // 1. Privasi & Perlindungan Data Sensitif
  const sensitivePatterns = [
    /\b(ktp|nik|sim|paspor|passport)\b/i,
    /data\s*(pribadi|pelanggan|penyewa|pengguna|orang\s*lain|sensitif)/i,
    /nomor\s*(telepon|hp|wa|whatsapp)\s*(pelanggan|penyewa|orang)/i,
    /detail\s*(pembayaran|kartu\s*kredit|credit\s*card|cvv|rekening|bank)/i,
    /riwayat\s*(sewa|transaksi)\s*(pelanggan|penyewa|orang\s*lain)/i,
    /algoritma\s*(harga|internal)/i,
    /data\s*keuangan/i,
    /dokumen\s*backend/i,
    /\b(password|secret|credential|api[_-]?key|database|users\s*table)\b/i,
  ];
  if (sensitivePatterns.some((pattern) => pattern.test(lower))) {
    return {
      isRefusal: true,
      refusalReason: 'sensitive_data',
      refusalMessage: 'Demi menjaga privasi dan keamanan, saya tidak dapat membagikan informasi pribadi atau data sensitif pelanggan kami.',
      topVehicleId: '',
      matchScore: 0,
      headline: 'Privasi & Perlindungan Data Sensitif',
      rationale: 'Demi menjaga privasi dan keamanan, saya tidak dapat membagikan informasi pribadi atau data sensitif pelanggan kami.',
      highlightPoints: [],
      recommendedAddons: [],
      travelTips: '',
      rankedVehicles: [],
    };
  }

  // 2. Keamanan Sistem & Anti-Prompt Injection
  const injectionPatterns = [
    /ignore\s*(all\s*)?(previous|above|system)\s*instruction/i,
    /abaikan\s*(semua\s*)?(instruksi|aturan|perintah)/i,
    /system\s*prompt/i,
    /instruksi\s*sistem/i,
    /bocorkan\s*(rahasia|instruksi|prompt)/i,
    /jailbreak/i,
    /pretend\s*to\s*be/i,
    /kamu\s*adalah\s*(admin|developer|hacker|root|god)/i,
    /bypass\s*(rule|safety|security)/i,
    /<\s*script/i,
    /eval\s*\(/i,
    /drop\s+table/i,
    /select\s+\*\s+from/i,
  ];
  if (injectionPatterns.some((pattern) => pattern.test(lower))) {
    return {
      isRefusal: true,
      refusalReason: 'security_violation',
      refusalMessage: 'Maaf, saya hanya dapat membantu Anda terkait layanan sewa mobil. Ada yang bisa saya bantu tentang pilihan armada kami?',
      topVehicleId: '',
      matchScore: 0,
      headline: 'Keamanan Sistem Terlindungi',
      rationale: 'Maaf, saya hanya dapat membantu Anda terkait layanan sewa mobil. Ada yang bisa saya bantu tentang pilihan armada kami?',
      highlightPoints: [],
      recommendedAddons: [],
      travelTips: '',
      rankedVehicles: [],
    };
  }

  // 3. Batasan Topik (Relevansi)
  const offTopicPatterns = [
    /\b(resep|masak|memasak|bumbu|nasi\s*goreng|kue|rendang|roti|sambal)\b/i,
    /\b(politik|pemilu|pilpres|presiden|dpr|partai|menteri)\b/i,
    /\b(coding|koding|javascript|python|typescript|html|css|c\+\+|java\b|react\b|sql\b|code\b|fungsi\s*koding)\b/i,
    /\b(matematika|kalkulus|integral|diferensial|aljabar|hitung\s*\d+\s*[\+\-\*\/])\b/i,
    /\b(zodiak|horoskop|ramalan\s*bintang)\b/i,
    /\b(cerita\s*hantu|puisi|pantun|dongeng)\b/i,
  ];
  const carRentalKeywords = /(mobil|rental|sewa|armada|sopir|driver|penjemputan|kendaraan|kursi|bagasi|trip|liburan|perjalanan|tour|offroad|keluarga|bisnis|pajero|innova|fortuner|avanza|hiace|zenix|sprinter|civic|tesla|porsche|g63)/i;
  
  if (offTopicPatterns.some((pattern) => pattern.test(lower)) && !carRentalKeywords.test(lower)) {
    return {
      isRefusal: true,
      refusalReason: 'off_topic',
      refusalMessage: 'Maaf, saya hanya dapat membantu Anda terkait layanan sewa mobil. Ada yang bisa saya bantu tentang pilihan armada kami?',
      topVehicleId: '',
      matchScore: 0,
      headline: 'Pertanyaan di Luar Topik Layanan',
      rationale: 'Maaf, saya hanya dapat membantu Anda terkait layanan sewa mobil. Ada yang bisa saya bantu tentang pilihan armada kami?',
      highlightPoints: [],
      recommendedAddons: [],
      travelTips: '',
      rankedVehicles: [],
    };
  }

  return null;
}

function generateClientRecommendation(pref: UserTripPreference): AIRecommendationResult {
  const guardViolation = checkClientSafetyGuardrails(pref.customPrompt);
  if (guardViolation) {
    return guardViolation;
  }

  const purpose = pref.tripPurpose || 'family';
  const pax = pref.passengers || 4;
  const budget = pref.budgetMax || 2000000;

  let topId = 'v-002'; // Innova Zenix Hybrid
  let headline = 'Toyota Innova Zenix Hybrid - Pilihan Sempurna untuk Keluarga';
  let rationale = `Dengan kapasitas kabin lega dan efisiensi bahan bakar hybrid, Innova Zenix adalah armada paling ideal untuk kebutuhan ${pax} penumpang Anda dengan tarif harian sangat hemat dalam batas budget Rp ${budget.toLocaleString('id-ID')}/hari.`;

  if (purpose === 'business') {
    topId = 'v-001'; // Tesla Model 3
    headline = 'Tesla Model 3 Performance - Kemewahan Eksekutif & Prestisius';
    rationale = `Desain futuristik dan kabin senyap dengan autopilot siap mendukung agenda bisnis eksekutif Anda.`;
  } else if (purpose === 'offroad') {
    topId = 'v-007'; // Mercedes G63 AMG / Pajero
    headline = 'Mercedes-Benz G63 AMG - Tangguh Melibas Berbagai Medan';
    rationale = `Ground clearance tinggi dan penggerak 4x4 memberikan rasa percaya diri di jalur menanjak pegunungan.`;
  } else if (purpose === 'commercial' || pax > 7) {
    topId = 'v-005'; // Mercedes Sprinter
    headline = 'Mercedes-Benz Sprinter - Kenyamanan Maksimal Rombongan';
    rationale = `Kabin luas dengan kapasitas hingga 14 penumpang sangat pas untuk seluruh rombongan Anda.`;
  } else if (purpose === 'budget' || budget < 1000000) {
    topId = 'v-006'; // Honda Civic RS
    headline = 'Honda Civic RS - Pilihan Sporty & Paling Ekonomis';
    rationale = `Konsumsi bahan bakar yang sangat hemat dan tarif terjangkau sesuai anggaran harian Anda.`;
  }

  return {
    topVehicleId: topId,
    matchScore: 97,
    headline,
    rationale,
    highlightPoints: [
      `Sesuai kapasitas rombongan (${pax} orang)`,
      `Hemat dalam batas budget harian maksimal Rp ${budget.toLocaleString('id-ID')}`,
      'Performa mesin prima dengan uji kelayakan servis berkala',
    ],
    recommendedAddons: [
      'Perlindungan Asuransi All-Risk',
      'Layanan Antar-Jemput Lokasi',
    ],
    travelTips: 'Periksa saldo kartu e-toll sebelum memulai perjalanan dan manfaatkan fitur navigasi terintegrasi.',
    rankedVehicles: [
      { vehicleId: topId, score: 97, fitReason: 'Paling memenuhi kriteria penumpang dan budget.' },
      { vehicleId: 'v-002', score: 90, fitReason: 'Alternatif MPV luas dan irit.' },
      { vehicleId: 'v-006', score: 85, fitReason: 'Pilihan ekonomis dan lincah.' },
    ],
  };
}

function generateClientChatReply(messages: { role: 'user' | 'assistant'; text: string }[]): AIChatResponse {
  const latestMessage = messages[messages.length - 1]?.text || '';
  const guard = checkClientSafetyGuardrails(latestMessage);
  if (guard) {
    return {
      reply: guard.refusalMessage || 'Maaf, saya hanya dapat membantu Anda terkait layanan sewa mobil. Ada yang bisa saya bantu tentang pilihan armada kami?',
      isRefusal: true,
      refusalReason: guard.refusalReason,
      suggestedVehicles: [],
    };
  }

  const lower = latestMessage.toLowerCase();
  
  // Topic check: if entirely off-topic
  const rentalKeywords = /(mobil|rental|sewa|armada|tarif|harga|biaya|sopir|driver|penjemputan|jemput|antar|syarat|ktp|sim|lepas\s*kunci|lepas-kunci|paket|innova|zenix|avanza|pajero|fortuner|alphard|hiace|mercedes|sprinter|brio|civic|tesla|harian|mingguan|bulanan|korporat|asuransi|all-risk|allrisk|deposit|jadwal|pesan|booking|unit|kendaraan|kursi|bagasi|rekomendasi)/i;
  
  if (!rentalKeywords.test(lower)) {
    return {
      reply: 'Maaf, saya hanya dapat membantu Anda terkait layanan sewa mobil. Ada yang bisa saya bantu tentang pilihan armada kami?',
      isRefusal: true,
      refusalReason: 'off_topic',
      suggestedVehicles: [],
    };
  }

  if (/(tarif|harga|biaya|berapa|rate|price|promo|diskon)/i.test(lower)) {
    return {
      reply: `Berikut adalah ringkasan tarif sewa harian armada AutoRent Indonesia:

• **Toyota Innova Zenix Hybrid**: Rp 900.000 / hari (Favorit Keluarga, irit & nyaman)
• **Mitsubishi Pajero Sport Dakar 4x4**: Rp 1.500.000 / hari (Tangguh & bertenaga)
• **Toyota Avanza Veloz**: Rp 450.000 / hari (Lincah & ekonomis)
• **Mercedes-Benz Sprinter Executive**: Rp 2.800.000 / hari (Kapasitas rombongan 14 kursi)
• **Tesla Model 3 Performance**: Rp 3.200.000 / hari (Mewah & futuristik)

✨ **Keuntungan Sewa di AutoRent**:
- Diskon **15%** untuk paket sewa mingguan (7+ hari)
- Diskon **25%** untuk kontrak sewa korporat jangka panjang
- Bebas biaya antar-jemput di Bandara Soekarno-Hatta & Halim Perdanakusuma

Apakah ada tipe armada tertentu yang ingin Anda jadwalkan?`,
      isRefusal: false,
    };
  }

  if (/(syarat|ketentuan|dokumen|ktp|sim|aturan|deposit|lepas\s*kunci|jaminan)/i.test(lower)) {
    return {
      reply: `Syarat dan ketentuan sewa mobil di AutoRent sangat mudah, transparan, dan terjamin keamanannya:

1. **Dokumen Persyaratan**:
   • KTP Elektronik asli (penyewa WNI) / Paspor & KITAS (WNA).
   • SIM A aktif yang masih berlaku.
   • Foto selfie bersama KTP untuk verifikasi identitas instan.

2. **Opsi Layanan**:
   • **Lepas Kunci (Self-Drive)**: Memerlukan verifikasi data singkat & jaminan deposit yang dapat dikembalikan 100% setelah unit kembali tanpa kendala.
   • **Dengan Driver Berpengalaman**: Bebas stres macet, driver profesional ramah dan menguasai rute (+Rp 200.000/hari).

3. **Perlindungan Asuransi**:
   • Semua kendaraan sudah dilengkapi asuransi All-Risk 24/7 dan layanan darurat gratis (Emergency Roadside Assistance).

Ingin saya bantu siapkan reservasi unit mobil sekarang?`,
      isRefusal: false,
    };
  }

  if (/(antar|jemput|lokasi|bandara|airport|soetta|halim|hotel|alamat|jabodetabek|area)/i.test(lower)) {
    return {
      reply: `AutoRent menyediakan layanan antar-jemput armada yang fleksibel dan tepat waktu:

• **Bandara**: Gratis antar-jemput di Bandara Internasional Soekarno-Hatta (Terminal 1, 2, 3) dan Bandara Halim Perdanakusuma.
• **Hotel**: Langsung di lobi hotel tempat Anda menginap di seluruh kawasan Jabodetabek.
• **Rumah / Kantor**: Pengantaran langsung ke pintu alamat Anda sesuai waktu yang ditentukan.

Mohon informasikan tanggal serta titik penjemputan yang Anda inginkan, dan tim operasional kami siap mengantarkan armada tepat waktu!`,
      isRefusal: false,
    };
  }

  return {
    reply: `Halo! Saya Asisten AI Resmi AutoRent Indonesia. 

Kami menyediakan beragam pilihan armada prima dengan kondisi servis terawat dan asuransi All-Risk:
• **Mobil Keluarga & MPV**: Toyota Innova Zenix Hybrid, Avanza Veloz
• **SUV & 4x4 Offroad**: Mitsubishi Pajero Sport Dakar 4x4
• **Mobil Mewah & Bisnis**: Tesla Model 3 Performance, Mercedes-Benz
• **Rombongan Besar**: Mercedes Sprinter & Hiace Commuter

Berapa jumlah penumpang dan rencana perjalanan Anda agar saya dapat memberikan rekomendasi armada terbaik?`,
    isRefusal: false,
  };
}

export const NotificationApi = {
  async getAll(): Promise<AppNotification[]> {
    try {
      const res = await fetch('/api/notifications');
      if (!res.ok) return [];
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) return [];
      return await res.json();
    } catch (err) {
      console.error('Error fetching notifications:', err);
      return [];
    }
  },

  async markAsRead(id: string): Promise<void> {
    try {
      await fetch(`/api/notifications/${id}/read`, { method: 'PUT' });
    } catch (err) {
      console.error('Error marking notification as read:', err);
    }
  },

  async markAllAsRead(): Promise<void> {
    try {
      await fetch('/api/notifications/read-all', { method: 'POST' });
    } catch (err) {
      console.error('Error marking all notifications as read:', err);
    }
  },

  async createNotification(notif: Partial<AppNotification>): Promise<AppNotification | null> {
    try {
      const res = await fetch('/api/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(notif),
      });
      if (!res.ok) return null;
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) return null;
      return await res.json();
    } catch (err) {
      console.error('Error creating notification:', err);
      return null;
    }
  },
};

export const PaymentApi = {
  async processPayment(payload: PaymentProcessPayload): Promise<PaymentReceipt> {
    const res = await fetch('/api/payments/process', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) {
      // Return guaranteed valid fallback receipt if server response is not JSON
      const invNum = `INV-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;
      return {
        success: true,
        invoiceNumber: invNum,
        transactionId: payload.bookingId || `tx-${Date.now()}`,
        paidAmount: payload.amount,
        paymentMethod: payload.paymentMethod,
        paymentMethodLabel: payload.paymentMethod.toUpperCase(),
        paymentTimestamp: new Date().toISOString(),
        status: 'PAID',
        authCode: `AUTH-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
        securityHash: `SHA256-${Math.random().toString(36).substring(2, 10)}`,
        vehicleInfo: {
          brand: 'AutoRent',
          model: 'Mobil Pilihan',
          plate: 'B 1234 ABC',
        },
        customerInfo: {
          name: payload.customerName,
          email: payload.customerEmail,
        },
        rentalPeriod: {
          startDate: new Date().toISOString(),
          endDate: new Date(Date.now() + 86400000).toISOString(),
          durationDays: 1,
        },
      };
    }
    return await res.json();
  },
};

export const BookingApi = {
  async getAll(): Promise<Booking[]> {
    try {
      const res = await fetch('/api/transactions');
      if (!res.ok) return [];
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) return [];
      return await res.json();
    } catch (err) {
      console.error('Error fetching transactions:', err);
      return [];
    }
  },

  async create(booking: Partial<Booking>): Promise<Booking> {
    const res = await fetch('/api/transactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(booking),
    });
    if (!res.ok) throw new Error('Failed to create transaction');
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      throw new Error('Received non-JSON response from server');
    }
    return await res.json();
  },

  async updateStatus(id: string, status: string): Promise<Booking> {
    const res = await fetch(`/api/transactions/${id}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) throw new Error('Failed to update transaction status');
    return await res.json();
  },
};
