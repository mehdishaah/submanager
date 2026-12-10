import initSqlJs, { type Database, type SqlValue } from 'sql.js';
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import { loadDbBytes, saveDbBytes } from './platform';
import { setLogSink, type LogEntry } from './logger';

// ───────────────────────── انواع ─────────────────────────
export interface Svc {
  username: string;
  status: string;
  source: string | null;
  is_test: number;
  unlimited: number;
  sub_link: string | null;
  links: string | null;
  expire: number;
  data_limit: number;
  used_traffic: number;
  remaining: number | null;
  online_at: number | null;
  last_client: string | null;
  created_at: number | null;
  fresh_at: number | null;
  synced_at: number | null;
  remote_missing: number;
  customer: string;
  note: string;
  plan_id: number | null;
  plan_name: string | null;
  sale_price: number | null;
  cost: number | null;
  cost_src: string | null;
  fin_gig: number | null;
  fin_day: number | null;
  fin_at: number | null;
  deleted: number;
  deleted_at: number | null;
  refund: number | null;
}
export interface Plan {
  id: number;
  name: string;
  gig: number;
  day: number;
  price: number;
  note: string;
}
export interface LedgerRow {
  id: number;
  username: string | null;
  type: string;
  status: 'success' | 'failed' | 'unknown';
  cost: number | null;
  sale: number | null;
  refund: number | null;
  detail: string;
  created_at: number;
}
export interface PendingCreate {
  id: number;
  started_at: number;
  is_test: number;
  gig: number;
  day: number;
  known: string; // JSON آرایه username های شناخته‌شده پیش از درخواست
  balance_before: number | null;
  customer: string;
  note: string;
  plan_id: number | null;
  plan_name: string | null;
  sale_price: number | null;
  est_cost: number | null;
  status: 'unknown' | 'failed';
}

// ───────────────────────── پایگاه داده ─────────────────────────
const SCHEMA = `
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS plans (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, gig REAL NOT NULL, day INTEGER NOT NULL,
  price INTEGER NOT NULL DEFAULT 0, note TEXT DEFAULT '', created_at INTEGER);
CREATE TABLE IF NOT EXISTS services (
  username TEXT PRIMARY KEY, status TEXT, source TEXT, is_test INTEGER DEFAULT 0, unlimited INTEGER DEFAULT 0,
  sub_link TEXT, links TEXT, expire INTEGER DEFAULT 0, data_limit INTEGER DEFAULT 0, used_traffic INTEGER DEFAULT 0,
  remaining INTEGER, online_at INTEGER, last_client TEXT, created_at INTEGER, fresh_at INTEGER, synced_at INTEGER,
  remote_missing INTEGER DEFAULT 0, customer TEXT DEFAULT '', note TEXT DEFAULT '',
  plan_id INTEGER, plan_name TEXT, sale_price INTEGER, cost INTEGER, cost_src TEXT,
  fin_gig REAL, fin_day INTEGER, fin_at INTEGER, deleted INTEGER DEFAULT 0, deleted_at INTEGER, refund INTEGER);
CREATE INDEX IF NOT EXISTS idx_services_created ON services(created_at);
CREATE TABLE IF NOT EXISTS ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT, type TEXT NOT NULL, status TEXT NOT NULL,
  cost INTEGER, sale INTEGER, refund INTEGER, detail TEXT DEFAULT '', created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_ledger_user ON ledger(username);
CREATE TABLE IF NOT EXISTS pending_creates (
  id INTEGER PRIMARY KEY AUTOINCREMENT, started_at INTEGER, is_test INTEGER, gig REAL, day INTEGER, known TEXT,
  balance_before INTEGER, customer TEXT DEFAULT '', note TEXT DEFAULT '', plan_id INTEGER, plan_name TEXT,
  sale_price INTEGER, est_cost INTEGER, status TEXT DEFAULT 'unknown');
CREATE TABLE IF NOT EXISTS logs (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, level TEXT, msg TEXT);
`;

let SQL: Awaited<ReturnType<typeof initSqlJs>> | null = null;
let db: Database | null = null;
let persistTimer: ReturnType<typeof setTimeout> | null = null;
let persistChain: Promise<void> = Promise.resolve();
const listeners = new Set<() => void>();

export const subscribeDb = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const notify = () => listeners.forEach((f) => f());

function D(): Database {
  if (!db) throw new Error('پایگاه داده آماده نیست');
  return db;
}

async function getSql() {
  if (!SQL) SQL = await initSqlJs({ locateFile: () => wasmUrl });
  return SQL;
}

export async function openDb(): Promise<void> {
  const sql = await getSql();
  const bytes = await loadDbBytes();
  try {
    db = bytes && bytes.length > 0 ? new sql.Database(bytes) : new sql.Database();
    db.exec(SCHEMA);
  } catch (e) {
    // فایل خراب: نسخه خراب را نگه می‌داریم و پایگاه تازه می‌سازیم
    console.error(e);
    db = new sql.Database();
    db.exec(SCHEMA);
  }
  let logCount = 0;
  setLogSink((e: LogEntry) => {
    if (!db) return;
    db.run('INSERT INTO logs (ts, level, msg) VALUES (?,?,?)', [e.ts, e.level, e.msg]);
    if (++logCount % 100 === 0) db.run('DELETE FROM logs WHERE id <= (SELECT MAX(id) FROM logs) - 800');
    schedulePersist(true);
  });
  schedulePersist(true);
}

function schedulePersist(silent = false) {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => flushPersist(), 500);
  if (!silent) notify();
}
export function flushPersist(): Promise<void> {
  if (persistTimer) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }
  persistChain = persistChain.then(async () => {
    if (!db) return;
    try {
      await saveDbBytes(db.export());
    } catch (e) {
      console.error('persist failed', e);
    }
  });
  return persistChain;
}
window.addEventListener('beforeunload', () => {
  void flushPersist();
});

function rows<T>(sql: string, params: SqlValue[] = []): T[] {
  const stmt = D().prepare(sql);
  try {
    stmt.bind(params);
    const out: T[] = [];
    while (stmt.step()) out.push(stmt.getAsObject() as T);
    return out;
  } finally {
    stmt.free();
  }
}
function run(sql: string, params: SqlValue[] = []) {
  D().run(sql, params);
  schedulePersist();
}
function tx(fn: () => void) {
  const d = D();
  d.run('BEGIN');
  try {
    fn();
    d.run('COMMIT');
  } catch (e) {
    d.run('ROLLBACK');
    throw e;
  }
  schedulePersist();
}
const lastId = () => Number(rows<{ id: number }>('SELECT last_insert_rowid() AS id')[0].id);

export function exportDb(): Uint8Array {
  return D().export();
}
export async function restoreDb(bytes: Uint8Array): Promise<void> {
  const sql = await getSql();
  const test = new sql.Database(bytes);
  try {
    const res = test.exec("SELECT name FROM sqlite_master WHERE type='table'");
    const names = (res[0]?.values ?? []).map((v) => String(v[0]));
    if (!names.includes('services') || !names.includes('plans')) throw new Error('این فایل، پشتیبان معتبر این نرم‌افزار نیست.');
    test.exec(SCHEMA);
  } catch (e) {
    test.close();
    throw e;
  }
  const old = db;
  db = test;
  old?.close();
  await flushPersist();
  notify();
}

// ───────────────────────── تنظیمات ─────────────────────────
export function getSetting(key: string, def = ''): string {
  const r = rows<{ value: string }>('SELECT value FROM settings WHERE key=?', [key]);
  return r.length ? r[0].value : def;
}
export function setSetting(key: string, value: string) {
  run('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', [key, value]);
}

// ───────────────────────── پلن‌ها ─────────────────────────
export const listPlans = () => rows<Plan>('SELECT id,name,gig,day,price,note FROM plans ORDER BY id DESC');
export function savePlan(p: Omit<Plan, 'id'> & { id?: number }) {
  if (p.id) run('UPDATE plans SET name=?,gig=?,day=?,price=?,note=? WHERE id=?', [p.name, p.gig, p.day, p.price, p.note, p.id]);
  else run('INSERT INTO plans (name,gig,day,price,note,created_at) VALUES (?,?,?,?,?,?)', [p.name, p.gig, p.day, p.price, p.note, Math.floor(Date.now() / 1000)]);
}
// حذف پلن، اشتراک‌های قبلی را تغییر نمی‌دهد (نام پلن روی هر اشتراک ذخیره شده است)
export const deletePlan = (id: number) => run('DELETE FROM plans WHERE id=?', [id]);

// ───────────────────────── اشتراک‌ها ─────────────────────────
export const allServices = (includeDeleted = false) =>
  rows<Svc>(`SELECT * FROM services ${includeDeleted ? '' : 'WHERE deleted=0'} ORDER BY COALESCE(created_at,0) DESC, rowid DESC`);
export const getService = (u: string) => rows<Svc>('SELECT * FROM services WHERE username=?', [u])[0] ?? null;

type Remote = Record<string, unknown>;
const n = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v !== '' && Number.isFinite(Number(v)) ? Number(v) : null);

/** تبدیل شیء سرویس API (info/create/clients) به ستون‌های محلی. فیلدهای ناموجود باعث خطا نمی‌شوند. */
export function upsertRemote(items: Remote[], opts: { fresh: boolean; now: number }) {
  tx(() => {
    for (const s of items) {
      const username = typeof s.username === 'string' ? s.username : null;
      if (!username) continue;
      const links = Array.isArray(s.links) ? s.links : Array.isArray(s.tak_links) ? s.tak_links : null;
      const dl = n(s.data_limit) ?? n(s.package_size) ?? 0;
      const used = n(s.used_traffic) ?? n(s.usage) ?? 0;
      const unl = s.unlimited === true || s.unlimited === 1 ? 1 : 0;
      const remaining = unl ? null : n(s.remaining_traffic) ?? (dl > 0 ? Math.max(0, dl - used) : null);
      const fresh = opts.fresh && s.source !== 'cache';
      // داده کش‌شده فهرست (clients) نباید اطلاعات زنده‌ای را که چند دقیقه پیش با info گرفته‌ایم بازنویسی کند
      if (!fresh) {
        const cur = rows<{ fresh_at: number | null }>('SELECT fresh_at FROM services WHERE username=?', [username])[0];
        if (cur && cur.fresh_at && opts.now - cur.fresh_at < 300) {
          D().run('UPDATE services SET synced_at=?, remote_missing=0, created_at=COALESCE(created_at, ?) WHERE username=?', [opts.now, n(s.created_at), username]);
          continue;
        }
      }
      D().run(
        `INSERT INTO services (username,status,source,is_test,unlimited,sub_link,links,expire,data_limit,used_traffic,remaining,online_at,last_client,created_at,fresh_at,synced_at,remote_missing,deleted)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,0)
         ON CONFLICT(username) DO UPDATE SET
          status=excluded.status, source=excluded.source, is_test=excluded.is_test, unlimited=excluded.unlimited,
          sub_link=COALESCE(excluded.sub_link, sub_link),
          links=COALESCE(excluded.links, links),
          expire=excluded.expire, data_limit=excluded.data_limit, used_traffic=excluded.used_traffic, remaining=excluded.remaining,
          online_at=COALESCE(excluded.online_at, online_at), last_client=COALESCE(excluded.last_client, last_client),
          created_at=COALESCE(excluded.created_at, created_at),
          fresh_at=COALESCE(excluded.fresh_at, fresh_at), synced_at=excluded.synced_at, remote_missing=0,
          deleted=CASE WHEN ? THEN 0 ELSE deleted END`,
        [
          username,
          typeof s.status === 'string' ? s.status : 'unknown',
          typeof s.source === 'string' ? s.source : null,
          s.test === true || s.test === 1 ? 1 : 0,
          unl,
          typeof s.sub_link === 'string' && s.sub_link ? s.sub_link : null,
          links && links.length ? JSON.stringify(links) : null,
          n(s.expire) ?? n(s.expiration_time) ?? n(s.expiryTime) ?? 0,
          dl,
          used,
          remaining,
          n(s.online_at),
          typeof s.last_client === 'string' ? s.last_client : null,
          n(s.created_at),
          fresh ? opts.now : null,
          opts.now,
          fresh ? 1 : 0,
        ],
      );
    }
  });
}

export function markMissing(usernames: string[], missing: boolean) {
  if (!usernames.length) return;
  tx(() => {
    for (const u of usernames) D().run('UPDATE services SET remote_missing=? WHERE username=?', [missing ? 1 : 0, u]);
  });
}

export type ServicePatch = Partial<Pick<Svc, 'customer' | 'note' | 'plan_id' | 'plan_name' | 'sale_price' | 'cost' | 'cost_src' | 'fin_gig' | 'fin_day' | 'fin_at' | 'deleted' | 'deleted_at' | 'refund' | 'status'>>;
export function patchService(username: string, patch: ServicePatch) {
  const keys = Object.keys(patch) as (keyof ServicePatch)[];
  if (!keys.length) return;
  run(`UPDATE services SET ${keys.map((k) => `${k}=?`).join(',')} WHERE username=?`, [...keys.map((k) => (patch[k] ?? null) as SqlValue), username]);
}

// ───────────────────────── دفتر عملیات ─────────────────────────
export function addLedger(r: Omit<LedgerRow, 'id' | 'created_at'> & { created_at?: number }): number {
  run('INSERT INTO ledger (username,type,status,cost,sale,refund,detail,created_at) VALUES (?,?,?,?,?,?,?,?)', [
    r.username, r.type, r.status, r.cost, r.sale, r.refund, r.detail, r.created_at ?? Math.floor(Date.now() / 1000),
  ]);
  return lastId();
}
export const updateLedgerStatus = (id: number, status: LedgerRow['status'], detail: string) => run('UPDATE ledger SET status=?, detail=? WHERE id=?', [status, detail, id]);
export const resolveUnknownLedger = (createdAt: number, status: LedgerRow['status'], detail: string, username: string | null, cost: number | null) =>
  run("UPDATE ledger SET status=?, detail=?, username=COALESCE(?,username), cost=COALESCE(?,cost) WHERE type='create' AND status='unknown' AND created_at=?", [status, detail, username, cost, createdAt]);
export const listLedger = (username?: string, limit = 200) =>
  username
    ? rows<LedgerRow>('SELECT * FROM ledger WHERE username=? ORDER BY id DESC LIMIT ?', [username, limit])
    : rows<LedgerRow>('SELECT * FROM ledger ORDER BY id DESC LIMIT ?', [limit]);

// ───────────────────────── ساخت‌های نامشخص ─────────────────────────
export function addPending(p: Omit<PendingCreate, 'id'>): number {
  run('INSERT INTO pending_creates (started_at,is_test,gig,day,known,balance_before,customer,note,plan_id,plan_name,sale_price,est_cost,status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)', [
    p.started_at, p.is_test, p.gig, p.day, p.known, p.balance_before, p.customer, p.note, p.plan_id, p.plan_name, p.sale_price, p.est_cost, p.status,
  ]);
  return lastId();
}
export const listPending = () => rows<PendingCreate>("SELECT * FROM pending_creates WHERE status='unknown' ORDER BY id DESC");
export const deletePending = (id: number) => run('DELETE FROM pending_creates WHERE id=?', [id]);

// ───────────────────────── لاگ‌ها ─────────────────────────
export const listLogs = (limit = 300) => rows<{ id: number; ts: number; level: string; msg: string }>('SELECT * FROM logs ORDER BY id DESC LIMIT ?', [limit]);
export const clearLogs = () => run('DELETE FROM logs');
