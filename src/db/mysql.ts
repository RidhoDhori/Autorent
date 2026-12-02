/**
 * AutoRent - MySQL persistence layer (ERD v8)
 *
 * Backend menyimpan state di memori dan memproyeksikannya ke tabel ERD lewat
 * `projectToErd()` (src/db/erd.ts). Modul ini hanya memindahkan hasil proyeksi
 * itu ke / dari MySQL, sehingga logika bisnis di server.ts tidak berubah.
 *
 *  - Aktif jika env DB_HOST di-set. Jika tidak, aplikasi memakai data/store.json seperti semula.
 *  - Simpan : snapshot penuh dalam satu transaksi (DELETE anak->induk, INSERT induk->anak),
 *             digabung (coalesced) agar banyak save beruntun hanya menulis snapshot terbaru.
 *  - Muat   : SELECT semua tabel lalu dikonversi kembali ke bentuk JSON ERD.
 *  - Waktu  : DATETIME disimpan sebagai UTC, dikembalikan sebagai ISO-8601 (...Z).
 */
import fs from 'fs';
import path from 'path';
import mysql from 'mysql2/promise';
import type { Pool, PoolConnection } from 'mysql2/promise';
import { ERD_SCHEMA_VERSION, type ErdTables, type StoreFile } from './erd';

type Any = Record<string, any>;
type Kind = 'bool' | 'datetime' | 'date' | 'num' | 'other';
interface Col { name: string; kind: Kind; nullable: boolean }

// Urutan induk -> anak (dipakai untuk INSERT; DELETE memakai urutan terbalik)
const TABLE_ORDER: (keyof ErdTables)[] = [
  'user', 'admin', 'customer',
  'vehicle', 'passenger_vehicle',
  'service_log',
  'rental_transaction', 'daily_rental', 'weekly_rental', 'monthly_rental',
  'payment', 'payment_receipt', 'history_record',
  'kyc_verification', 'id_document_scan', 'face_scan',
  'report', 'daily_revenue_report', 'monthly_utilization_report', 'report_transaction',
  'notification',
  'ai_recommendation', 'ai_recommended_vehicle', 'ai_chat_session', 'ai_chat_message', 'ai_chat_suggested_vehicle',
  'security_audit',
];
const SQL_NAME: Partial<Record<keyof ErdTables, string>> = { user: 'user' };
const sqlName = (t: keyof ErdTables) => SQL_NAME[t] || t;
const q = (id: string) => '`' + id.replace(/`/g, '') + '`';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const mysqlEnabled = (): boolean => Boolean(process.env.DB_HOST);

let pool: Pool | null = null;
const columns = new Map<string, Col[]>();
const warnedUnknown = new Set<string>();

function connConfig() {
  return {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'autorent_user',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'autorent',
    charset: 'utf8mb4',
  };
}

// ----------------------------------------------------------------- init
export async function initMysql(): Promise<void> {
  const cfg = connConfig();
  pool = mysql.createPool({
    ...cfg,
    waitForConnections: true,
    connectionLimit: 5,
    dateStrings: true,     // DATETIME/DATE sebagai string, dikonversi manual (bebas zona waktu)
    decimalNumbers: true,  // DECIMAL sebagai number, bukan string
  });

  for (let i = 1; ; i++) {
    try { await pool.query('SELECT 1'); break; }
    catch (err: any) {
      if (i >= 30) throw new Error(`[MySQL] Tidak bisa terhubung ke ${cfg.host}:${cfg.port}/${cfg.database}: ${err.message}`);
      console.log(`[MySQL] Menunggu database ${cfg.host}:${cfg.port} (${i}/30): ${err.code || err.message}`);
      await sleep(2000);
    }
  }

  await ensureSchema();
  await ensureVehicleTelemetryColumns();
  await ensureRentalSubtypeColumns();
  await migrateCommercialVehicles();
  await migrateCustomerColumns();
  await migrateRentalHandlerColumn();
  await loadColumnMeta();
  console.log(`[MySQL] Terhubung ke ${cfg.host}:${cfg.port}/${cfg.database}`);
}

async function ensureSchema(): Promise<void> {
  const expected = TABLE_ORDER.map((t) => sqlName(t));
  const placeholders = expected.map(() => '?').join(',');
  const [rows] = await pool!.query<any[]>(
    `SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name IN (${placeholders})`,
    expected,
  );
  const [legacy] = await pool!.query<any[]>("SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name IN ('commercial_vehicle','pickup_truck','medium_bus','sedan','suv')");
  if (Number(rows[0].n) === expected.length && Number(legacy[0].n) === 0) return;
  if (Number(rows[0].n) > 0) return; // existing installation: forward migrations below handle legacy schema safely
  const [existing] = await pool!.query<any[]>("SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema=DATABASE()");
  if (Number(existing[0].n) > 0) throw new Error('[MySQL] Existing database is incomplete. Refusing destructive schema initialization.');

  const file = path.join(process.cwd(), 'db', 'init', '01-schema.sql');
  if (process.env.DB_AUTO_MIGRATE === '0' || !fs.existsSync(file)) {
    throw new Error(`[MySQL] Schema belum ada. Jalankan ${file} terlebih dahulu.`);
  }
  console.log('[MySQL] Tabel belum ada, menjalankan db/init/01-schema.sql ...');
  const sql = fs.readFileSync(file, 'utf8')
    .replace(/^\s*CREATE DATABASE[^;]*;/im, '')   // database sudah dipilih lewat DB_NAME
    .replace(/^\s*USE\s+\w+\s*;/im, '');
  const conn = await mysql.createConnection({ ...connConfig(), multipleStatements: true });
  try { await conn.query(sql); } finally { await conn.end(); }
}
async function migrateCommercialVehicles(): Promise<void> {
  const [legacy] = await pool!.query<any[]>("SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name IN ('commercial_vehicle','sedan','suv','pickup_truck','medium_bus')");
  if (Number(legacy[0].n) === 0) return;

  const defs: Record<string,string> = {
    vehicleType: "VARCHAR(30) NOT NULL DEFAULT 'Sedan'",
    trunkSize: 'DECIMAL(10,2) NULL', awdMode: 'BOOLEAN NULL', groundClearance: 'INT NULL',
    bedLength: 'DECIMAL(8,2) NULL', payloadTon: 'DECIMAL(8,2) NULL',
    passengerCapacity: 'INT NULL', routeType: 'VARCHAR(50) NULL',
    luggageCapacity: 'DECIMAL(10,2) NOT NULL DEFAULT 0',
  };
  for (const [column,type] of Object.entries(defs)) {
    const [found] = await pool!.query<any[]>(
      'SELECT COUNT(*) AS n FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name=? AND column_name=?',
      ['passenger_vehicle',column],
    );
    if (Number(found[0].n) === 0) await pool!.query(`ALTER TABLE passenger_vehicle ADD COLUMN \`${column}\` ${type}`);
  }

  const updates: Record<string,string> = {
    sedan: "UPDATE passenger_vehicle p JOIN sedan x ON x.vehicleId=p.vehicleId SET p.vehicleType='Sedan',p.trunkSize=x.trunkSize,p.luggageCapacity=GREATEST(p.luggageCapacity,x.trunkSize)",
    suv: "UPDATE passenger_vehicle p JOIN suv x ON x.vehicleId=p.vehicleId SET p.vehicleType='SUV',p.awdMode=x.awdMode,p.groundClearance=x.groundClearance",
    pickup_truck: "UPDATE passenger_vehicle p JOIN pickup_truck x ON x.vehicleId=p.vehicleId SET p.vehicleType='PickupTruck',p.bedLength=x.bedLength,p.payloadTon=x.payloadTon",
    medium_bus: "UPDATE passenger_vehicle p JOIN medium_bus x ON x.vehicleId=p.vehicleId SET p.vehicleType='MediumBus',p.passengerCapacity=x.passengerCapacity,p.routeType=x.routeType,p.seatCapacity=GREATEST(p.seatCapacity,x.passengerCapacity)",
  };
  for (const [table,sql] of Object.entries(updates)) {
    const [found] = await pool!.query<any[]>('SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name=?',[table]);
    if (Number(found[0].n)) await pool!.query(sql);
  }
  await pool!.query("UPDATE passenger_vehicle p JOIN vehicle v ON v.vehicleId=p.vehicleId SET p.vehicleType=COALESCE(p.vehicleType,v.vehicleType,'Sedan')");
  await pool!.query('SET FOREIGN_KEY_CHECKS=0');
  for (const table of ['medium_bus','pickup_truck','commercial_vehicle','sedan','suv']) {
    const [found] = await pool!.query<any[]>('SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name=?',[table]);
    if (Number(found[0].n)) await pool!.query('DROP TABLE ' + table);
  }
  await pool!.query('SET FOREIGN_KEY_CHECKS=1');
}


async function migrateCustomerColumns(): Promise<void> {
  const [cols] = await pool!.query<any[]>("SELECT COLUMN_NAME FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='customer'");
  const names = new Set(cols.map((x) => x.COLUMN_NAME));
  if (names.has('licenseExpiry')) await pool!.query('ALTER TABLE customer DROP COLUMN licenseExpiry');
  if (names.has('depositPaid')) await pool!.query('ALTER TABLE customer DROP COLUMN depositPaid');
  const [nullable] = await pool!.query<any[]>("SELECT IS_NULLABLE FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='customer' AND column_name='userId'");
  if (nullable.length && nullable[0].IS_NULLABLE === 'NO') await pool!.query('ALTER TABLE customer MODIFY userId VARCHAR(100) NULL');
}

async function migrateRentalHandlerColumn(): Promise<void> {
  const [cols] = await pool!.query<any[]>("SELECT IS_NULLABLE FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='rental_transaction' AND column_name='handledBy'");
  if (!cols.length || cols[0].IS_NULLABLE === 'NO') return;
  const [admins] = await pool!.query<any[]>('SELECT adminId FROM admin ORDER BY adminId LIMIT 1');
  if (!admins.length) {
    console.warn('[MySQL] handledBy still contains NULL; add an admin record before enforcing NOT NULL.');
    return;
  }
  await pool!.query('UPDATE rental_transaction SET handledBy=? WHERE handledBy IS NULL', [admins[0].adminId]);
  const [fkRows] = await pool!.query<any[]>("SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='rental_transaction' AND COLUMN_NAME='handledBy' AND REFERENCED_TABLE_NAME IS NOT NULL");
  for (const fk of fkRows) await pool!.query(`ALTER TABLE rental_transaction DROP FOREIGN KEY ${fk.CONSTRAINT_NAME}`);
  await pool!.query('ALTER TABLE rental_transaction MODIFY handledBy VARCHAR(100) NOT NULL');
  await pool!.query('ALTER TABLE rental_transaction ADD CONSTRAINT fk_rental_handled_admin FOREIGN KEY (handledBy) REFERENCES admin(adminId)');
}

async function ensureRentalSubtypeColumns(): Promise<void> {
  const definitions: Record<string, Record<string,string>> = {
    weekly_rental: { discountRate:'DECIMAL(6,4) NULL', actualKmUsed:'DECIMAL(12,2) NULL' },
    monthly_rental: { discountRate:'DECIMAL(6,4) NULL', actualKmUsed:'DECIMAL(12,2) NULL' },
  };
  const removed = ['freeKmPerDay','excessKmRate'];
  for (const [table, fields] of Object.entries(definitions)) {
    for (const [column,type] of Object.entries(fields)) {
      const [rows] = await pool!.query<any[]>('SELECT COUNT(*) AS n FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name=? AND column_name=?', [table,column]);
      if (Number(rows[0].n) === 0) await pool!.query('ALTER TABLE ' + q(table) + ' ADD COLUMN ' + q(column) + ' ' + type);
    }
    for (const column of removed) {
      const [rows] = await pool!.query<any[]>('SELECT COUNT(*) AS n FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name=? AND column_name=?', [table,column]);
      if (Number(rows[0].n) > 0) await pool!.query('ALTER TABLE ' + q(table) + ' DROP COLUMN ' + q(column));
    }
  }
}

async function ensureVehicleTelemetryColumns(): Promise<void> {
  const defs: Record<string, string> = {
    brakePadCondition: 'VARCHAR(100)',
    tirePressure: 'VARCHAR(100)',
    fuelLevel: 'DECIMAL(5,2)',
    batteryHealth: 'VARCHAR(100)',
  };
  for (const [name, type] of Object.entries(defs)) {
    const [rows] = await pool!.query<any[]>(
      'SELECT COUNT(*) AS n FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = ? AND column_name = ?',
      ['service_log', name],
    );
    if (Number(rows[0].n) === 0) await pool!.query(`ALTER TABLE service_log ADD COLUMN \`${name}\` ${type}`);
  }

}
async function loadColumnMeta(): Promise<void> {
  const [rows] = await pool!.query<any[]>(
    `SELECT TABLE_NAME AS t, COLUMN_NAME AS c, DATA_TYPE AS d, COLUMN_TYPE AS ct, IS_NULLABLE AS n
       FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() ORDER BY ORDINAL_POSITION`
  );
  columns.clear();
  for (const r of rows) {
    const d = String(r.d).toLowerCase();
    const kind: Kind =
      d === 'tinyint' && String(r.ct).toLowerCase() === 'tinyint(1)' ? 'bool'
      : d === 'datetime' || d === 'timestamp' ? 'datetime'
      : d === 'date' ? 'date'
      : ['tinyint', 'smallint', 'mediumint', 'int', 'bigint', 'decimal', 'double', 'float'].includes(d) ? 'num'
      : 'other';
    const list = columns.get(r.t) || [];
    list.push({ name: r.c, kind, nullable: r.n === 'YES' });
    columns.set(r.t, list);
  }
  for (const t of TABLE_ORDER) {
    if (!columns.has(sqlName(t))) throw new Error(`[MySQL] Tabel '${sqlName(t)}' tidak ditemukan di database.`);
  }

}
// ----------------------------------------------------------------- value conversion
function toDb(col: Col, v: any): any {
  if (v === undefined || v === null || (v === '' && (col.kind === 'datetime' || col.kind === 'date' || col.kind === 'num'))) {
    if (col.nullable) return null;
    switch (col.kind) {
      case 'bool': case 'num': return 0;
      case 'datetime': return new Date().toISOString().slice(0, 23).replace('T', ' ');
      case 'date': return new Date().toISOString().slice(0, 10);
      default: return '';
    }
  }
  switch (col.kind) {
    case 'bool': return v ? 1 : 0;
    case 'datetime': {
      const d = new Date(v);
      if (Number.isNaN(d.getTime())) { console.warn(`[MySQL] Nilai waktu tidak valid di kolom ${col.name}:`, v); return col.nullable ? null : new Date().toISOString().slice(0, 23).replace('T', ' '); }
      return d.toISOString().slice(0, 23).replace('T', ' ');
    }
    case 'date': {
      if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
      // hasil OCR sering berformat dd/mm/yyyy (atau dd-mm-yyyy) -> ubah ke yyyy-mm-dd
      const dmy = typeof v === 'string' ? v.trim().match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/) : null;
      if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
      const d = new Date(v);
      if (Number.isNaN(d.getTime())) { console.warn(`[MySQL] Nilai tanggal tidak valid di kolom ${col.name}:`, v); return col.nullable ? null : new Date().toISOString().slice(0, 10); }
      return d.toISOString().slice(0, 10);
    }
    case 'num': {
      if (typeof v === 'boolean') return v ? 1 : 0;
      const n = Number(v);
      return Number.isFinite(n) ? n : (col.nullable ? null : 0);
    }
    default:
      if (typeof v === 'object') return JSON.stringify(v);
      return v;
  }
}

function fromDb(col: Col, v: any): any {
  if (v === null || v === undefined) return null;
  switch (col.kind) {
    case 'bool': return Boolean(v);
    case 'datetime': {
      const s = String(v).replace(' ', 'T');
      const withMs = /\.\d+$/.test(s) ? s.padEnd(23, '0').slice(0, 23) : `${s}.000`;
      return `${withMs}Z`;
    }
    default: return v;
  }
}

// ----------------------------------------------------------------- load
/** Mengembalikan null bila database masih kosong (belum ada data sama sekali). */
export async function loadStoreFromMysql(): Promise<StoreFile | null> {
  if (!pool) throw new Error('[MySQL] initMysql() belum dipanggil');
  const tables: Any = {};
  let total = 0;
  for (const t of TABLE_ORDER) {
    const name = sqlName(t);
    const cols = columns.get(name)!;
    const [rows] = await pool.query<any[]>(`SELECT * FROM ${q(name)}`);
    tables[t] = rows.map((r) => {
      const out: Any = {};
      for (const c of cols) out[c.name] = fromDb(c, r[c.name]);
      return out;
    });
    total += rows.length;
  }
  if (total === 0) return null;

  return { schema: ERD_SCHEMA_VERSION, tables: tables as ErdTables, uiCache: {} };
}

// ----------------------------------------------------------------- save
async function insertRows(conn: PoolConnection, t: keyof ErdTables, rows: Any[]): Promise<void> {
  const name = sqlName(t);
  const meta = columns.get(name)!;
  const byName = new Map(meta.map((c) => [c.name, c]));

  // kolom yang dipakai = gabungan key semua baris yang ada di tabel
  const keys = new Set<string>();
  for (const r of rows) for (const k of Object.keys(r)) keys.add(k);
  const used: Col[] = [];
  for (const k of keys) {
    const c = byName.get(k);
    if (c) used.push(c);
    else if (!c && !warnedUnknown.has(`${name}.${k}`)) {
      warnedUnknown.add(`${name}.${k}`);
      console.warn(`[MySQL] Kolom '${k}' tidak ada di tabel '${name}' dan tidak disimpan. Tambahkan kolom ini di db/init/01-schema.sql.`);
    }
  }
  if (!used.length) return;

  const colSql = used.map((c) => q(c.name)).join(', ');
  const toArr = (r: Any, _i: number) => used.map((c) => toDb(c, r[c.name]));

  const CHUNK = 50;
  for (let i = 0; i < rows.length; i += CHUNK) {
    const slice = rows.slice(i, i + CHUNK);
    try {
      await conn.query(`INSERT INTO ${q(name)} (${colSql}) VALUES ?`, [slice.map((r, j) => toArr(r, i + j))]);
    } catch {
      // Batch gagal (mis. satu baris melanggar FK/unique): coba baris per baris agar yang valid tetap tersimpan
      for (let j = 0; j < slice.length; j++) {
        try {
          await conn.query(`INSERT INTO ${q(name)} (${colSql}) VALUES (?)`, [toArr(slice[j], i + j)]);
        } catch (err: any) {
          const id = slice[j][used[0].name];
          console.warn(`[MySQL] Baris dilewati di '${name}' (${id}): ${err.code} ${err.sqlMessage || err.message}`);
        }
      }
    }
  }
}

async function writeSnapshot(store: StoreFile): Promise<void> {
  if (!pool) throw new Error('[MySQL] initMysql() belum dipanggil');
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    for (const t of [...TABLE_ORDER].reverse()) await conn.query(`DELETE FROM ${q(sqlName(t))}`);
    for (const t of TABLE_ORDER) {
      const rows = (store.tables as Any)[t] as Any[] | undefined;
      if (rows && rows.length) await insertRows(conn, t, rows);
    }
    await conn.commit();
  } catch (err) {
    try { await conn.rollback(); } catch { /* ignore */ }
    throw err;
  } finally {
    conn.release();
  }
}

// Antrian: banyak save beruntun digabung, hanya snapshot terbaru yang ditulis.
let pending: StoreFile | null = null;
let running: Promise<void> | null = null;

async function drain(): Promise<void> {
  while (pending) {
    const snap = pending;
    pending = null;
    try {
      await writeSnapshot(snap);
    } catch (err: any) {
      console.error('[MySQL] Gagal menyimpan, akan dicoba lagi 5 detik lagi:', err.code || '', err.message);
      if (!pending) pending = snap;
      await sleep(5000);
    }
  }
}
function kick() {
  if (running) return;
  running = drain().finally(() => { running = null; if (pending) kick(); });
}

export function queueSaveToMysql(store: StoreFile): void {
  if (!pool) return;
  pending = store;
  kick();
}

/** Tunggu antrian kosong (maks. timeoutMs). Dipakai saat startup dan shutdown. */
export async function flushMysql(timeoutMs = 15000): Promise<void> {
  const waitIdle = (async () => { while (running) await running; })();
  await Promise.race([waitIdle, sleep(timeoutMs)]);
}

export async function closeMysql(): Promise<void> {
  await flushMysql();
  if (pool) { await pool.end(); pool = null; }
}
