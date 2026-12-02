/**
 * AutoRent persistence layer — ERD v8 (autorent-erd-v8.mermaid)
 *
 * The REST API and the React UI keep their existing JSON shapes. This module is
 * the only place that knows the normalized table layout:
 *
 *   projectToErd()   in-memory API state  ->  ERD v8 tables (what is written to disk)
 *   hydrateFromErd() ERD v8 tables        ->  in-memory API state (what routes serve)
 *
 * Table / column names follow the ERD exactly. Data the ERD has no column for
 * (gallery images, telematics, UI tier labels, notification metadata, ...) is kept
 * in `uiCache`, a presentation-only sidecar, so the tables stay ERD-pure while the
 * unchanged UI keeps rendering the same content.
 */
import crypto from 'crypto';
import { RFC4949CipherEngine } from '../security/rfc4949';

type Any = Record<string, any>;

export const ERD_SCHEMA_VERSION = 'autorent-erd-v8';
const DAY = 86400000;

// ---------------------------------------------------------------- helpers
const enc = (s: any) => (typeof s === 'string' && s ? RFC4949CipherEngine.encryptField(s) : s ?? null);
const dec = (s: any) => (typeof s === 'string' && s ? RFC4949CipherEngine.decryptField(s) : s ?? '');
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const sha = (s: string) => crypto.createHash('sha256').update(s).digest('hex');
const pick = (o: Any, keys: string[]) => Object.fromEntries(keys.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));
const omit = (o: Any, keys: string[]) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));
const num = (v: any, d = 0) => (Number.isFinite(Number(v)) && v !== '' && v !== null && v !== undefined ? Number(v) : d);

export type ErdRentalType = 'Daily' | 'Weekly' | 'Monthly';
export type ErdVehicleType = 'Sedan' | 'SUV' | 'PickupTruck' | 'MediumBus';

/** ERD v8 has no corporate customers: CorporateLease / Corporate are stored as Monthly. */
export function normalizeRentalType(t: any): ErdRentalType {
  const v = String(t?.rentalType ?? t?.rentalPlan ?? t ?? 'Daily');
  if (/^(monthly|corporate|corporatelease)$/i.test(v)) return 'Monthly';
  if (/^weekly$/i.test(v)) return 'Weekly';
  return 'Daily';
}

/** ERD VEHICLE.vehicleType is Sedan | SUV | PickupTruck | MediumBus only. */
export function normalizeVehicleType(v: Any): ErdVehicleType {
  const t = String(v.type || '');
  if (t === 'SUV' || t === 'Sedan' || t === 'PickupTruck' || t === 'MediumBus') return t;
  return 'Sedan';
}

const PASSENGER: ErdVehicleType[] = ['Sedan', 'SUV'];

// ---------------------------------------------------------------- types
export interface AiTables {
  ai_recommendation: Any[];
  ai_recommended_vehicle: Any[];
  ai_chat_session: Any[];
  ai_chat_message: Any[];
  ai_chat_suggested_vehicle: Any[];
}
export const emptyAiTables = (): AiTables => ({
  ai_recommendation: [],
  ai_recommended_vehicle: [],
  ai_chat_session: [],
  ai_chat_message: [],
  ai_chat_suggested_vehicle: [],
});

export interface ReportTables {
  report: Any[];
  daily_revenue_report: Any[];
  monthly_utilization_report: Any[];
  report_transaction: Any[];
}
export const emptyReportTables = (): ReportTables => ({
  report: [],
  daily_revenue_report: [],
  monthly_utilization_report: [],
  report_transaction: [],
});

export interface ApiState {
  vehicles: Any[];
  transactions: Any[];
  notifications: Any[];
  serviceLogs: Any[];
  users: Record<string, Any>;
  ai: AiTables;
  reports: ReportTables;
}

export interface ErdTables {
  user: Any[];
  admin: Any[];
  customer: Any[];
  kyc_verification: Any[];
  id_document_scan: Any[];
  face_scan: Any[];
  vehicle: Any[];
  passenger_vehicle: Any[];
  service_log: Any[];
  rental_transaction: Any[];
  daily_rental: Any[];
  weekly_rental: Any[];
  monthly_rental: Any[];
  payment: Any[];
  payment_receipt: Any[];
  history_record: Any[];
  report: Any[];
  daily_revenue_report: Any[];
  monthly_utilization_report: Any[];
  report_transaction: Any[];
  notification: Any[];
  ai_recommendation: Any[];
  ai_recommended_vehicle: Any[];
  ai_chat_session: Any[];
  ai_chat_message: Any[];
  ai_chat_suggested_vehicle: Any[];
  security_audit: Any[];
}

export interface StoreFile {
  schema: string;
  tables: ErdTables;
  uiCache: Any;
}

// Keys of a vehicle that live in ERD columns (everything else goes to uiCache.vehicles)
const VEHICLE_ERD_KEYS = [
  'id', 'plate', 'brand', 'model', 'dailyRate', 'status', 'currentKm', 'imageUrl',
  'description', 'fuelType', 'location', 'stnkExpiry', 'insurancePolicy', 'createdBy', 'type',
];
const SUBTYPE_KEYS = [
  'trunkSize', 'awdMode', 'groundClearance', 'luggageCapacity',
  'bedLength', 'payloadTon', 'passengerCapacity', 'routeType',
];

// ======================================================================
// STATE -> TABLES
// ======================================================================
export function projectToErd(state: ApiState, auditRecords: Any[] = []): StoreFile {
  const T: ErdTables = {
    user: [], admin: [], customer: [], kyc_verification: [], id_document_scan: [], face_scan: [],
    vehicle: [], passenger_vehicle: [],
    service_log: [], rental_transaction: [], daily_rental: [], weekly_rental: [], monthly_rental: [],
    payment: [], payment_receipt: [], history_record: [],
    ...state.reports,
    notification: [],
    ...state.ai,
    security_audit: [],
  };
  const ui: Any = { vehicles: {}, serviceLogs: {}, notificationMeta: {}, syntheticUserIds: [], vehicleCodes: {} };

  // ---------- USER / ADMIN / CUSTOMER
  const users: Record<string, Any> = { ...state.users };
  const userIdByEmail = new Map<string, string>();
  Object.values(users).forEach((u) => u.email && userIdByEmail.set(String(u.email).toLowerCase(), u.id));

  // Renters that exist only inside transactions still need a USER + CUSTOMER row.
  const txUser = (t: Any): string => {
    if (t.userId && users[t.userId]) return t.userId;
    const email = String(t.customerEmail || '').toLowerCase();
    if (email && userIdByEmail.has(email)) return userIdByEmail.get(email)!;
    const id = `usr-${slug(email || t.customerName || t.id || 'guest')}`;
    if (!users[id]) {
      users[id] = {
        id, email: t.customerEmail || `${id}@autorent.local`, displayName: t.customerName || 'Penyewa',
        photoURL: '', role: 'customer', phoneNumber: t.customerPhone || '',
      };
      ui.syntheticUserIds.push(id);
    }
    if (email) userIdByEmail.set(email, id);
    return id;
  };
  const txOwner: Record<string, string> = {};
  state.transactions.forEach((t) => (txOwner[t.id] = txUser(t)));

  const primaryAdmin = Object.values(users).find((u) => u.role === 'admin')?.id as string | undefined;

  for (const u of Object.values(users)) {
    T.user.push({ userId: u.id, email: u.email, displayName: u.displayName, photoURL: u.photoURL || '' });
    if (u.role === 'admin') {
      T.admin.push({ adminId: u.id });
    } else {
      const kyc = u.kycVerification;
      T.customer.push({
        customerId: `cust-${u.id}`,
        userId: u.id,
        name: kyc?.fullName || u.displayName || '',
        contact: enc(u.phoneNumber || ''),
      });
    }
  }
  const customerOf = (userId: string) => `cust-${userId}`;

  // ---------- KYC (profile-level, then per-transaction)
  const addKyc = (kycId: string, customerId: string, transactionId: string | null, k: Any) => {
    T.kyc_verification.push({
      kycId, customerId, transactionId,
      status: k.status || 'verified',
      antiFraudCertificate: k.antiFraudCertificate || null,
      verifiedAt: k.verifiedAt || null,
    });
    T.id_document_scan.push({
      scanId: `idscan-${kycId}`, kycId,
      documentType: k.documentType || 'KTP',
      documentNumber: enc(k.documentNumber || ''),
      fullName: k.fullName || '',
      birthDate: k.birthDate || null,
      address: k.address || null,
      idCardPhotoUrl: k.idCardPhotoUrl || '',
    });
    T.face_scan.push({
      scanId: `face-${kycId}`, kycId,
      facePhotoUrl: k.facePhotoUrl || '',
      matchScore: num(k.matchScore),
      livenessVerified: Boolean(k.livenessVerified),
    });
  };
  for (const u of Object.values(users)) {
    if (u.role !== 'admin' && u.kycVerification?.idCardPhotoUrl && u.kycVerification?.facePhotoUrl) {
      addKyc(`kyc-profile-${u.id}`, customerOf(u.id), null, u.kycVerification);
    }
  }

  // ---------- VEHICLES
  for (const v of state.vehicles) {
    const vt = normalizeVehicleType(v);
    const id = v.id;
    T.vehicle.push({
      vehicleId: id, plate: v.plate, brand: v.brand, model: v.model, dailyRate: num(v.dailyRate),
      status: v.status || 'AVAILABLE', vehicleType: vt, currentKm: num(v.currentKm),
      imageUrl: v.imageUrl || '', description: v.description || '', fuelType: v.fuelType || '',
      location: v.location || '', stnkExpiry: v.stnkExpiry || null, insurancePolicy: v.insurancePolicy || '',
      createdBy: v.createdBy ?? null,
    });
    const consumed = [...VEHICLE_ERD_KEYS];
    const capacity = Math.max(0, num(v.seatCapacity ?? v.passengerCapacity, 5));
    const luggage = Math.max(0, num(v.luggageCapacity ?? parseFloat(String(v.trunkSize)), 0));
    T.passenger_vehicle.push({
      vehicleId: id, vehicleType: vt, seatCapacity: capacity,
      transmission: v.transmission || 'Automatic', luggageCapacity: luggage,
      trunkSize: v.type === 'Sedan' && v.trunkSize ? Math.max(0, num(parseFloat(String(v.trunkSize)))) : null,
      awdMode: v.awdMode ?? null, groundClearance: v.groundClearance ?? null,
      bedLength: v.bedLength ?? null, payloadTon: v.payloadTon ?? null,
      passengerCapacity: v.passengerCapacity ?? null, routeType: v.routeType ?? null,
    });
    consumed.push('seatCapacity','passengerCapacity','transmission','luggageCapacity','trunkSize','awdMode','groundClearance','bedLength','payloadTon','routeType','cargoCapacity','requiresSpecialLicense','category');
    ui.vehicles[id] = omit(v, consumed);
  }

  // ---------- SERVICE LOG
  for (const l of state.serviceLogs) {
    T.service_log.push({
      logId: l.id, vehicleId: l.vehicleId, recordedBy: l.recordedBy ?? null, serviceDate: l.serviceDate,
      type: l.type || 'Servis Berkala', lastKm: num(l.lastKm), nextKm: num(l.nextKm),
      notes: l.notes || '', cost: num(l.cost), brakePadCondition: l.brakePadCondition || '', tirePressure: l.tirePressure || '', fuelLevel: num(l.fuelLevel), batteryHealth: l.batteryHealth || '',
    });
    ui.serviceLogs[l.id] = pick(l, ['status', 'createdAt']);
  }

  // ---------- RENTAL TRANSACTION (+ subtype, payment, receipt, history, kyc)
  for (const t of state.transactions) {
    const rt = normalizeRentalType(t);
    const userId = txOwner[t.id];
    const owner = users[userId];
    const customerId = owner?.role === 'admin' ? `cust-${t.id}` : customerOf(userId);
    if (owner?.role === 'admin') {
      T.customer.push({ customerId, userId: null, name: 'Admin Test', contact: null });
    }
    const start = new Date(t.startDate || t.createdAt || Date.now());
    const end = new Date(t.endDate || start);
    T.rental_transaction.push({
      transactionId: t.id, invoiceNumber: t.invoiceNumber, customerId, vehicleId: t.vehicleId,
      handledBy: t.handledBy || primaryAdmin,
      startDate: start.toISOString(), endDate: end.toISOString(), rentalType: rt,
      dailyRate: num(t.dailyRate), discountAmount: num(t.discountAmount), insuranceAmount: num(t.insuranceAmount),
      totalAmount: num(t.totalPrice ?? t.totalAmount), status: t.status || 'pending',
      createdAt: t.createdAt || start.toISOString(),
    });

    const rate = num(t.discountRate, rt === 'Weekly' ? 0.15 : rt === 'Monthly' ? 0.25 : 0);
    if (rt === 'Daily') {
      T.daily_rental.push({ transactionId: t.id, lateFeePerHour: num(t.lateFeePerHour, 25), actualReturnDateTime: t.returnedAt ?? null });
    } else {
      (rt === 'Weekly' ? T.weekly_rental : T.monthly_rental).push({
        transactionId: t.id,
        discountRate: rate,
        actualKmUsed: t.actualKmUsed ?? null,
      });
    }

    if (t.paymentMethod) {
      const processorId = t.paymentRef || `PAY-${t.id}`;
      T.payment.push({
        processorId, transactionId: t.id, paymentMethod: t.paymentMethod, vaBank: t.vaBank ?? null,
        totalAmount: num(t.totalPrice ?? t.totalAmount), processedAt: t.paidAt || t.createdAt || null,
      });
      T.payment_receipt.push({
        receiptId: `rcpt-${processorId}`, processorId,
        authCode: t.authCode || `AUTH-${sha(`auth:${t.id}`).slice(0, 6).toUpperCase()}`,
        securityHash: t.securityHash || `SHA256-${sha(`hash:${t.id}:${t.invoiceNumber}`).slice(0, 16)}`,
      });
    }

    if (t.returnDetails || t.returnedAt) {
      T.history_record.push({
        recordId: `hist-${t.id}`, transactionId: t.id,
        snapshot: JSON.stringify(t.returnDetails ?? {}),
        returnCondition: t.returnDetails?.condition ?? t.returnDetails?.returnCondition ?? null,
        finalAmountPaid: num(t.returnDetails?.finalAmountPaid, num(t.totalPrice ?? t.totalAmount)),
        returnedAt: t.returnedAt || null,
      });
    }

    if (t.kycVerification?.idCardPhotoUrl && t.kycVerification?.facePhotoUrl) {
      addKyc(`kyc-${t.id}`, customerId, t.id, t.kycVerification);
    }
  }

  // ---------- NOTIFICATION (API inbox is global; rows are owned by the related renter, else the primary admin)
  for (const n of state.notifications) {
    const txId = n.metadata?.transactionId ?? null;
    const owner = n.audience === 'admins'
      ? primaryAdmin || Object.keys(users)[0]
      : (n.userId && users[n.userId] && n.userId) || (txId && txOwner[txId]) || primaryAdmin || Object.keys(users)[0];
    if (!owner) continue;
    T.notification.push({
      notificationId: n.id, userId: owner, transactionId: txId && txOwner[txId] ? txId : null,
      type: n.type, title: n.title, message: n.message, isRead: Boolean(n.read), timestamp: n.timestamp,
    });
    if (n.metadata || n.actionUrl || n.audience) ui.notificationMeta[n.id] = pick(n, ['metadata', 'actionUrl', 'audience']);
  }

  // ---------- SECURITY_AUDIT (projected from the RFC 4949 audit trail)
  for (const a of auditRecords) {
    const isUser = a.subject?.isAuthenticated && users[String(a.subject?.subjectId)];
    T.security_audit.push({
      auditRecordId: a.auditRecordId,
      userId: isUser ? a.subject.subjectId : null,
      sessionId: a.metadata?.sessionId ?? null,
      category: a.category, threatSeverity: a.threatSeverity, ipAddress: a.subject?.ipAddress || '',
      resourceUri: a.object?.resourceUri || '', vulnerabilityClass: a.vulnerabilityClass || '',
      countermeasureApplied: a.countermeasureApplied || '', outcome: a.outcome, timestamp: a.timestamp,
    });
  }

  return { schema: ERD_SCHEMA_VERSION, tables: T, uiCache: ui };
}

// ======================================================================
// TABLES -> STATE
// ======================================================================
export function hydrateFromErd(file: StoreFile): ApiState {
  const T = file.tables;
  const ui = file.uiCache || {};
  const by = <K extends string>(rows: Any[] = [], key: K) => new Map(rows.map((r) => [r[key], r]));

  // ---------- users
  const adminIds = new Set((T.admin || []).map((a) => a.adminId));
  const customerByUser = by(T.customer, 'userId');
  const synthetic = new Set<string>(ui.syntheticUserIds || []);
  const idScanByKyc = by(T.id_document_scan, 'kycId');
  const faceByKyc = by(T.face_scan, 'kycId');

  const kycFor = (k: Any | undefined) => {
    if (!k) return undefined;
    const id = idScanByKyc.get(k.kycId) || {};
    const face = faceByKyc.get(k.kycId) || {};
    return {
      documentType: id.documentType, documentNumber: dec(id.documentNumber), fullName: id.fullName,
      birthDate: id.birthDate ?? undefined, address: id.address ?? undefined, idCardPhotoUrl: id.idCardPhotoUrl,
      facePhotoUrl: face.facePhotoUrl, matchScore: face.matchScore, livenessVerified: face.livenessVerified,
      verifiedAt: k.verifiedAt, status: k.status, antiFraudCertificate: k.antiFraudCertificate ?? undefined,
    };
  };

  const kycByCustomerProfile = new Map<string, Any>();
  const kycByTx = new Map<string, Any>();
  for (const k of T.kyc_verification || []) {
    if (k.transactionId) kycByTx.set(k.transactionId, k);
    else kycByCustomerProfile.set(k.customerId, k);
  }

  const users: Record<string, Any> = {};
  const allUsersById = new Map<string, Any>();
  for (const u of T.user || []) {
    const isAdmin = adminIds.has(u.userId);
    const cust = customerByUser.get(u.userId);
    const profileKyc = cust ? kycFor(kycByCustomerProfile.get(cust.customerId)) : undefined;
    const row: Any = {
      id: u.userId, email: u.email, displayName: u.displayName, photoURL: u.photoURL || '',
      role: isAdmin ? 'admin' : 'customer',
      phoneNumber: cust ? dec(cust.contact) : '',
      address: profileKyc?.address || '',
      identityNo: profileKyc?.documentNumber || '',
      isKycVerified: isAdmin ? true : profileKyc?.status === 'verified',
      kycVerification: profileKyc ?? null,
    };
    allUsersById.set(u.userId, row);
    if (!synthetic.has(u.userId)) users[u.userId] = row;
  }

  // ---------- vehicles
  const pax = by(T.passenger_vehicle, 'vehicleId');
  
  const vehicles = (T.vehicle || []).map((r) => {
    const extra = ui.vehicles?.[r.vehicleId] || {};
    const v: Any = {
      ...extra,
      id: r.vehicleId, plate: r.plate, brand: r.brand, model: r.model, dailyRate: r.dailyRate, status: r.status,
      currentKm: r.currentKm, imageUrl: r.imageUrl, description: r.description, fuelType: r.fuelType,
      location: r.location, stnkExpiry: r.stnkExpiry ?? undefined, insurancePolicy: r.insurancePolicy,
    };
    if (r.createdBy) v.createdBy = r.createdBy;
    v.type = pax.get(r.vehicleId)?.vehicleType || r.vehicleType;
    v.category = 'Passenger';
    if (pax.has(r.vehicleId)) Object.assign(v, pick(pax.get(r.vehicleId)!, ['seatCapacity','transmission','luggageCapacity','trunkSize','awdMode','groundClearance','bedLength','payloadTon','passengerCapacity','routeType']));
    return v;
  });

  // ---------- service logs (lastServiceKm / nextServiceKm on a vehicle follow its newest log when one exists)
  const serviceLogs = (T.service_log || []).map((l) => ({
    id: l.logId, vehicleId: l.vehicleId, serviceDate: l.serviceDate, type: l.type,
    lastKm: l.lastKm, nextKm: l.nextKm, notes: l.notes, cost: l.cost,
    brakePadCondition: l.brakePadCondition, tirePressure: l.tirePressure, fuelLevel: l.fuelLevel, batteryHealth: l.batteryHealth,
    ...(l.recordedBy ? { recordedBy: l.recordedBy } : {}),
    ...(ui.serviceLogs?.[l.logId] || {}),
  }));

  // ---------- transactions
  const dailyBy = by(T.daily_rental, 'transactionId');
  const weeklyBy = by(T.weekly_rental, 'transactionId');
  const monthlyBy = by(T.monthly_rental, 'transactionId');
  const payBy = by(T.payment, 'transactionId');
  const rcptBy = by(T.payment_receipt, 'processorId');
  const histBy = by(T.history_record, 'transactionId');
  const customerById = by(T.customer, 'customerId');

  const transactions = (T.rental_transaction || []).map((r) => {
    const cust = customerById.get(r.customerId);
    const user = cust?.userId ? allUsersById.get(cust.userId) : undefined;
    const kycRow = kycByTx.get(r.transactionId);
    const kyc = kycFor(kycRow);
    const durationDays = Math.max(1, Math.ceil((new Date(r.endDate).getTime() - new Date(r.startDate).getTime()) / DAY));
    const sub = r.rentalType === 'Weekly' ? weeklyBy.get(r.transactionId)
      : r.rentalType === 'Monthly' ? monthlyBy.get(r.transactionId) : dailyBy.get(r.transactionId);
    const subtotal = r.dailyRate * durationDays;
    const discountRate = sub?.discountRate ?? (subtotal ? +(r.discountAmount / subtotal).toFixed(4) : 0);
    const pay = payBy.get(r.transactionId);
    const rcpt = pay ? rcptBy.get(pay.processorId) : undefined;
    const hist = histBy.get(r.transactionId);

    const t: Any = {
      id: r.transactionId, invoiceNumber: r.invoiceNumber, vehicleId: r.vehicleId,
      userId: cust?.userId,
      customerName: cust?.name || user?.displayName || '', customerEmail: user?.email || '',
      customerPhone: cust ? dec(cust.contact) : '', customerIdentityNo: kyc?.documentNumber || '',
      startDate: r.startDate, endDate: r.endDate, durationDays,
      rentalType: r.rentalType, rentalPlan: r.rentalType,
      dailyRate: r.dailyRate, subtotal, discountRate, discountAmount: r.discountAmount,
      insuranceAmount: r.insuranceAmount, totalPrice: r.totalAmount, status: r.status, createdAt: r.createdAt,
      isKycVerified: kyc?.status === 'verified', kycVerification: kyc,
    };
    if (r.handledBy) t.handledBy = r.handledBy;
    if (r.rentalType === 'Daily' && sub) t.lateFeePerHour = sub.lateFeePerHour;
    if (r.rentalType !== 'Daily' && sub) Object.assign(t, pick(sub, ['discountRate','actualKmUsed']));
    if (pay) {
      t.paymentMethod = pay.paymentMethod; t.paymentRef = pay.processorId; t.paidAt = pay.processedAt;
      if (pay.vaBank) t.vaBank = pay.vaBank;
      if (rcpt) { t.authCode = rcpt.authCode; t.securityHash = rcpt.securityHash; }
    }
    if (hist) {
      try { t.returnDetails = JSON.parse(hist.snapshot || '{}'); } catch { t.returnDetails = {}; }
      if (hist.returnedAt) t.returnedAt = hist.returnedAt;
    }
    return t;
  });

  // ---------- notifications
  const notifications = (T.notification || []).map((n) => ({
    id: n.notificationId, type: n.type, title: n.title, message: n.message, timestamp: n.timestamp,
    read: n.isRead, userId: n.userId, ...(ui.notificationMeta?.[n.notificationId] || {}),
    ...(n.transactionId ? { metadata: { ...(ui.notificationMeta?.[n.notificationId]?.metadata || {}), transactionId: n.transactionId } } : {}),
  }));

  return {
    vehicles, transactions, notifications, serviceLogs, users,
    ai: {
      ai_recommendation: T.ai_recommendation || [], ai_recommended_vehicle: T.ai_recommended_vehicle || [],
      ai_chat_session: T.ai_chat_session || [], ai_chat_message: T.ai_chat_message || [],
      ai_chat_suggested_vehicle: T.ai_chat_suggested_vehicle || [],
    },
    reports: {
      report: T.report || [], daily_revenue_report: T.daily_revenue_report || [],
      monthly_utilization_report: T.monthly_utilization_report || [], report_transaction: T.report_transaction || [],
    },
  };
}

export const isErdStore = (parsed: any): parsed is StoreFile =>
  parsed && parsed.schema === ERD_SCHEMA_VERSION && parsed.tables && typeof parsed.tables === 'object';

/** Referential-integrity check used by the migration script / tests. Returns a list of problems. */
export function validateErd(T: ErdTables): string[] {
  const errs: string[] = [];
  const ids = (rows: Any[], k: string) => new Set(rows.map((r) => r[k]));
  const fk = (name: string, rows: Any[], col: string, target: Set<any>, nullable = false) => {
    for (const r of rows) {
      const v = r[col];
      if ((v === null || v === undefined) && nullable) continue;
      if (!target.has(v)) errs.push(`${name}.${col}=${v} has no parent`);
    }
  };
  const user = ids(T.user, 'userId'), admin = ids(T.admin, 'adminId'), cust = ids(T.customer, 'customerId');
  const veh = ids(T.vehicle, 'vehicleId'), tx = ids(T.rental_transaction, 'transactionId');
  const kyc = ids(T.kyc_verification, 'kycId'), pay = ids(T.payment, 'processorId');
  fk('admin', T.admin, 'adminId', user);
  fk('customer', T.customer, 'userId', user, true);
  fk('kyc_verification', T.kyc_verification, 'customerId', cust);
  fk('kyc_verification', T.kyc_verification, 'transactionId', tx, true);
  fk('id_document_scan', T.id_document_scan, 'kycId', kyc);
  fk('face_scan', T.face_scan, 'kycId', kyc);
  fk('vehicle', T.vehicle, 'createdBy', admin, true);
  fk('service_log', T.service_log, 'vehicleId', veh);
  fk('service_log', T.service_log, 'recordedBy', admin, true);
  fk('rental_transaction', T.rental_transaction, 'customerId', cust);
  fk('rental_transaction', T.rental_transaction, 'vehicleId', veh);
  fk('rental_transaction', T.rental_transaction, 'handledBy', admin);
  fk('payment', T.payment, 'transactionId', tx);
  fk('payment_receipt', T.payment_receipt, 'processorId', pay);
  fk('history_record', T.history_record, 'transactionId', tx);
  fk('notification', T.notification, 'userId', user);
  fk('notification', T.notification, 'transactionId', tx, true);
  fk('report', T.report, 'generatedBy', admin);
  fk('ai_recommendation', T.ai_recommendation, 'userId', user);
  fk('ai_recommended_vehicle', T.ai_recommended_vehicle, 'vehicleId', veh);
  fk('ai_chat_session', T.ai_chat_session, 'userId', user);
  fk('security_audit', T.security_audit, 'userId', user, true);
  return errs;
}
