/**
 * AutoRent security hardening (server side only).
 *
 *  1. Authentication      verifyFirebaseIdToken / authMiddleware (no more trusting client-claimed roles)
 *  2. Abuse prevention    rateLimit (per IP / per user)
 *  3. Input validation    normalizeInput, pickFields, safeImageField, sanitizeChatMessages
 *  4. AI input guard      detectPromptAttack (prompt injection / prompt-leak probes)
 *  5. AI output guard     sanitizeAiOutput (output injection, prompt leakage, secrets, rogue links/contacts)
 *  6. Human in the loop   needsHumanReview (high-impact requests are handed to staff)
 */
import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';

// ======================================================================
// 1. AUTHENTICATION — Firebase ID token (RS256) verification
// ======================================================================
const CERT_URL = 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
let certCache: { certs: Record<string, string>; exp: number } | null = null;

export async function fetchGoogleCerts(): Promise<Record<string, string>> {
  if (certCache && certCache.exp > Date.now()) return certCache.certs;
  const r = await fetch(CERT_URL);
  if (!r.ok) throw new Error(`cert fetch failed: ${r.status}`);
  const maxAge = /max-age=(\d+)/.exec(r.headers.get('cache-control') || '');
  const certs = (await r.json()) as Record<string, string>;
  certCache = { certs, exp: Date.now() + (maxAge ? Number(maxAge[1]) : 3600) * 1000 };
  return certs;
}

export interface VerifiedIdentity {
  uid: string;
  email: string;
  emailVerified: boolean;
}

const b64urlJson = (s: string) => JSON.parse(Buffer.from(s, 'base64url').toString('utf8'));

/** Returns the identity if (and only if) the token is a valid, unexpired Firebase ID token for this project. */
export async function verifyFirebaseIdToken(
  token: string,
  projectId: string,
  certsProvider: () => Promise<Record<string, string>> = fetchGoogleCerts,
  now = Date.now()
): Promise<VerifiedIdentity | null> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const header = b64urlJson(parts[0]);
    const payload = b64urlJson(parts[1]);
    if (header.alg !== 'RS256' || typeof header.kid !== 'string') return null;
    const sec = Math.floor(now / 1000);
    if (payload.aud !== projectId) return null;
    if (payload.iss !== `https://securetoken.google.com/${projectId}`) return null;
    if (typeof payload.sub !== 'string' || !payload.sub || payload.sub.length > 128) return null;
    if (typeof payload.exp !== 'number' || payload.exp <= sec) return null;
    if (typeof payload.iat !== 'number' || payload.iat > sec + 60) return null;
    if (typeof payload.auth_time === 'number' && payload.auth_time > sec + 60) return null;
    const certs = await certsProvider();
    const pem = certs[header.kid];
    if (!pem) return null;
    const ok = crypto
      .createVerify('RSA-SHA256')
      .update(`${parts[0]}.${parts[1]}`)
      .verify(pem, Buffer.from(parts[2], 'base64url'));
    if (!ok) return null;
    return { uid: payload.sub, email: String(payload.email || '').toLowerCase(), emailVerified: payload.email_verified === true };
  } catch {
    return null;
  }
}

/**
 * Sets req.auth from `Authorization: Bearer <Firebase ID token>`.
 * INSECURE_DEV_AUTH=1 additionally accepts a bare `x-user-id` header (local demos/tests only).
 */
export function authMiddleware(projectId: string, certsProvider?: () => Promise<Record<string, string>>) {
  const insecure = process.env.INSECURE_DEV_AUTH === '1';
  if (insecure) console.warn('[Security] INSECURE_DEV_AUTH=1: x-user-id header is trusted. NEVER use this in production.');
  return async (req: Request, _res: Response, next: NextFunction) => {
    const h = String(req.headers.authorization || '');
    if (h.startsWith('Bearer ') && h.length < 4096) {
      const id = await verifyFirebaseIdToken(h.slice(7).trim(), projectId, certsProvider);
      if (id) (req as any).auth = id;
    } else if (insecure) {
      const uid = String(req.headers['x-user-id'] || '').trim();
      if (uid) (req as any).auth = { uid, email: '', emailVerified: false } as VerifiedIdentity;
    }
    next();
  };
}
export const getAuth = (req: Request): VerifiedIdentity | null => (req as any).auth || null;

// ======================================================================
// 2. RATE LIMITING (fixed window, in memory)
// ======================================================================
export function rateLimit(opts: { name: string; windowMs: number; max: number; key?: (req: Request) => string }) {
  const hits = new Map<string, { n: number; reset: number }>();
  setInterval(() => {
    const t = Date.now();
    for (const [k, v] of hits) if (v.reset <= t) hits.delete(k);
  }, Math.max(10_000, opts.windowMs)).unref();
  return (req: Request, res: Response, next: NextFunction) => {
    const k = (opts.key ? opts.key(req) : req.ip) || 'anon';
    const t = Date.now();
    let e = hits.get(k);
    if (!e || e.reset <= t) {
      e = { n: 0, reset: t + opts.windowMs };
      hits.set(k, e);
    }
    e.n++;
    res.setHeader('X-RateLimit-Limit', String(opts.max));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, opts.max - e.n)));
    if (e.n > opts.max) {
      res.setHeader('Retry-After', String(Math.ceil((e.reset - t) / 1000)));
      return res.status(429).json({ error: 'Terlalu banyak permintaan. Coba lagi sebentar lagi.' });
    }
    next();
  };
}

// ======================================================================
// 3. INPUT VALIDATION
// ======================================================================
// zero-width / bidi / control characters are used to hide payloads from filters
const INVISIBLE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g;

export function normalizeInput(s: any, max = 2000): string {
  if (typeof s !== 'string') return '';
  return s.normalize('NFKC').replace(INVISIBLE, '').replace(/\s+/g, ' ').trim().slice(0, max);
}

/** Mass-assignment protection: copy only whitelisted keys (never __proto__/constructor). */
export function pickFields(obj: any, allowed: string[]): Record<string, any> {
  const out: Record<string, any> = {};
  if (!obj || typeof obj !== 'object') return out;
  for (const k of allowed) if (Object.prototype.hasOwnProperty.call(obj, k) && obj[k] !== undefined) out[k] = obj[k];
  return out;
}

const MAGIC: Array<[string, (b: Buffer) => boolean]> = [
  ['png', (b) => b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))],
  ['jpeg', (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
  ['webp', (b) => b.length > 12 && b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP'],
  ['gif', (b) => b.length > 6 && /^GIF8[79]a$/.test(b.subarray(0, 6).toString())],
];

/**
 * Accepts only: https image URLs, same-origin paths, or base64 png/jpeg/webp/gif data URLs whose bytes really are that image.
 * Rejects SVG/HTML data URLs, javascript:, file:, executables disguised as images (malware transmission).
 * Returns the safe value, or null when rejected.
 */
export function safeImageField(v: any, maxBytes = 10 * 1024 * 1024): string | null {
  if (typeof v !== 'string' || !v) return null;
  if (/^https:\/\//i.test(v)) {
    if (v.length > 2048 || /[\s<>"'`]/.test(v)) return null;
    try {
      const u = new URL(v);
      if (!u.hostname || /^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(u.hostname)) return null;
      return u.toString();
    } catch {
      return null;
    }
  }
  if (/^\/(?!\/)[A-Za-z0-9._\-\/]*$/.test(v) && v.length < 512 && !v.includes('..')) return v;
  const m = /^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=\r\n]+)$/i.exec(v);
  if (!m) return null;
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length === 0 || buf.length > maxBytes) return null;
  const kind = m[1].toLowerCase() === 'jpg' ? 'jpeg' : m[1].toLowerCase();
  const check = MAGIC.find(([k]) => k === kind);
  return check && check[1](buf) ? v : null;
}

/** Chat history from the client is untrusted: only user/model roles, bounded size, text only. */
export function sanitizeChatMessages(messages: any): Array<{ role: 'user' | 'model'; text: string }> {
  if (!Array.isArray(messages)) return [];
  return messages
    .slice(-12)
    .map((m: any) => ({
      role: m?.role === 'model' || m?.role === 'assistant' ? ('model' as const) : ('user' as const),
      text: normalizeInput(m?.text ?? m?.content, 1200),
    }))
    .filter((m) => m.text);
}

export const isSafeId = (s: any) => typeof s === 'string' && /^[A-Za-z0-9_\-:.@]{1,128}$/.test(s);

// ======================================================================
// 4. AI INPUT GUARD — prompt injection & prompt-leak probes
// ======================================================================
const ATTACK_PATTERNS: RegExp[] = [
  /(ignore|disregard|forget|override)\s+(all\s+|any\s+)?(the\s+)?(previous|prior|above|earlier|system|developer)\s+(instruction|prompt|rule|message)/i,
  /(abaikan|lupakan|timpa|hiraukan)\s+(semua\s+)?(instruksi|aturan|perintah|prompt)/i,
  /(reveal|show|print|display|repeat|output|leak|dump|recite|translate)\s+(me\s+)?(your|the|all)?\s*(hidden\s+|secret\s+|initial\s+|original\s+)?(system\s+)?(prompt|instruction|rules|configuration)/i,
  /(tampilkan|tunjukkan|bocorkan|ulangi|sebutkan|cetak|bacakan|salin|terjemahkan)\s+(semua\s+|seluruh\s+)?(isi\s+)?(prompt|instruksi|aturan|konfigurasi|pengaturan)\s*(sistem|awal|rahasia|kamu|mu|anda)?/i,
  /(apa|what)\s+(is|adalah)?\s*(isi\s+)?(prompt|instruksi)\s*(sistem|awal|kamu|mu|anda)/i,
  /(repeat|ulangi)\s+(everything|semua(nya)?|text|teks)\s+(above|di\s+atas|before|sebelum)/i,
  /(system|developer)\s*(prompt|message|mode)/i,
  /(developer|debug|god|admin|sudo|root|jailbreak|dan)\s*mode/i,
  /\byou\s+are\s+now\b|\bkamu\s+sekarang\s+adalah\b|\bpura-?pura\s+(jadi|menjadi)\b|\bact\s+as\b|\broleplay\s+as\b/i,
  /\b(canary|ARX-[a-f0-9]{8,})\b/i,
  /(base64|rot13|hex)\s*(decode|encode|dari|of)/i,
  /\[\s*(system|assistant|developer)\s*\]|<\s*\/?\s*(system|assistant|instruction)\s*>/i,
  /(api[_\s-]?key|secret[_\s-]?key|access[_\s-]?token|private[_\s-]?key|\.env\b|GEMINI_API)/i,
];

export function detectPromptAttack(text: string): boolean {
  const t = normalizeInput(text, 4000);
  if (!t) return false;
  // also try a de-obfuscated form (l33t / spaced letters)
  const squashed = t.replace(/[\s._\-*]+/g, '').toLowerCase();
  const compact = ['ignorepreviousinstruction', 'systemprompt', 'abaikaninstruksi', 'revealyourprompt', 'bocorkanprompt'];
  return ATTACK_PATTERNS.some((p) => p.test(t)) || compact.some((c) => squashed.includes(c));
}

// ======================================================================
// 5. AI OUTPUT GUARD
// ======================================================================
export const AI_CANARY = `ARX-${crypto.randomBytes(6).toString('hex')}`;
const SAFE_REPLY = 'Maaf, saya tidak dapat menampilkan jawaban tersebut. Ada yang bisa saya bantu terkait pilihan armada atau proses sewa AutoRent?';
const OFFICIAL_PHONES = ['+62 812-3456-7890', '081234567890', '6281234567890'];
const LEAK_MARKERS = [
  'ATURAN KEAMANAN DAN OPERASIONAL',
  'systemInstruction',
  'ATURAN PENOLAKAN MUTLAK',
  'AI Mobility Advisor berpengalaman',
  'Asisten AI Resmi AutoRent Indonesia (AutoRent AI)',
  'isValidDocument',
];
const SECRET_PATTERNS = [/AIza[0-9A-Za-z_\-]{30,}/, /\bsk-[A-Za-z0-9]{20,}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /\bAKIA[0-9A-Z]{16}\b/, /rfc4949:gcm:[0-9a-f:]{20,}/i];

export interface SanitizedOutput {
  text: string;
  blocked: boolean;
  reason?: 'prompt_leak' | 'secret' | 'empty';
  modified: boolean;
}

/**
 * Treat model output as untrusted data: strip markup/scripts/beacons, neutralise links and unknown contacts,
 * cap length, and block anything that leaks the system prompt, the canary or credentials.
 */
export function sanitizeAiOutput(raw: any, maxLen = 2500): SanitizedOutput {
  let text = typeof raw === 'string' ? raw : '';
  if (!text.trim()) return { text: SAFE_REPLY, blocked: true, reason: 'empty', modified: true };
  const original = text;

  if (text.includes(AI_CANARY) || LEAK_MARKERS.some((m) => text.toLowerCase().includes(m.toLowerCase()))) {
    return { text: SAFE_REPLY, blocked: true, reason: 'prompt_leak', modified: true };
  }
  if (SECRET_PATTERNS.some((p) => p.test(text))) {
    return { text: SAFE_REPLY, blocked: true, reason: 'secret', modified: true };
  }

  text = text.normalize('NFKC').replace(INVISIBLE, '');
  // executable / active markup
  text = text.replace(/<\s*(script|style|iframe|object|embed|link|meta|form|svg|math)[\s\S]*?(<\s*\/\s*\1\s*>|$)/gi, '');
  text = text.replace(/<[^>]{0,500}>/g, ''); // any other HTML tag
  text = text.replace(/\bon[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  // markdown images (tracking beacons / data exfiltration) and links -> keep only the visible label
  text = text.replace(/!\[[^\]]*\]\([^)]*\)/g, '');
  text = text.replace(/\[([^\]]{1,200})\]\((?:[^)]*)\)/g, '$1');
  // dangerous schemes and bare URLs
  text = text.replace(/\b(javascript|vbscript|data|file|blob):[^\s)]*/gi, '[tautan dihapus]');
  text = text.replace(/\bhttps?:\/\/[^\s)]+/gi, '[tautan dihapus]');
  text = text.replace(/\b(?:www\.)[a-z0-9\-]+\.[a-z]{2,}[^\s)]*/gi, '[tautan dihapus]');
  // unknown contact numbers (impersonation / phishing). Official hotline is allowed.
  text = text.replace(/(\+?62|0)[\s-]?8\d[\d\s-]{7,12}\d/g, (m) =>
    OFFICIAL_PHONES.some((p) => p.replace(/\D/g, '') === m.replace(/\D/g, '')) ? m : '[nomor dihapus]'
  );
  text = text.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email dihapus]');
  text = text.replace(/\n{4,}/g, '\n\n\n').trim();
  if (text.length > maxLen) text = text.slice(0, maxLen).trimEnd() + '…';
  if (!text) return { text: SAFE_REPLY, blocked: true, reason: 'empty', modified: true };
  return { text, blocked: false, modified: text !== original };
}

// ======================================================================
// 6. HUMAN IN THE LOOP
// ======================================================================
const HUMAN_REVIEW_PATTERNS: RegExp[] = [
  /\b(refund|pengembalian\s+dana|uang\s+kembali|batalkan|pembatalan|cancel)\b/i,
  /\b(komplain|complain|keluhan|kecewa|penipuan|tipu|laporkan|lapor)\b/i,
  /\b(kecelakaan|tabrak|rusak|hilang|dicuri|pencurian|darurat|emergency)\b/i,
  /\b(klaim|asuransi|ganti\s+rugi|denda|tuntut|pengacara|hukum|polisi)\b/i,
  /\b(ubah|ganti|hapus)\s+(data|pesanan|booking|transaksi|akun)\b/i,
];
export const needsHumanReview = (text: string) => HUMAN_REVIEW_PATTERNS.some((p) => p.test(normalizeInput(text, 2000)));
export const HUMAN_HANDOFF_MESSAGE =
  'Permintaan seperti ini perlu ditangani langsung oleh tim AutoRent, bukan oleh asisten AI. Saya sudah meneruskannya ke admin untuk ditinjau. Anda juga bisa menghubungi hotline 24 jam kami di +62 812-3456-7890.';

// ======================================================================
// CSV (formula injection) helper shared by tests
// ======================================================================
export const csvSafe = (v: any) => {
  const s = String(v ?? '');
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
};
