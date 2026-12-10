// لاگ‌گیری امن: کلید API و لینک اشتراک هرگز ثبت نمی‌شوند.
export type LogLevel = 'info' | 'warn' | 'error';
export interface LogEntry {
  ts: number;
  level: LogLevel;
  msg: string;
}

let secrets: string[] = [];
export function setLogSecrets(list: string[]) {
  secrets = list.filter((s) => s && s.length >= 6);
}

export function redact(text: string): string {
  let t = String(text ?? '');
  for (const s of secrets) t = t.split(s).join('***');
  t = t.replace(/(Bearer\s+)[A-Za-z0-9_-]+/gi, '$1***');
  t = t.replace(/(\/sub\/)[A-Za-z0-9]+/g, '$1***');
  t = t.replace(/\b[0-9a-f]{32}\b/gi, '***');
  t = t.replace(/(vless|vmess|trojan|ss):\/\/[^\s"']+/gi, '$1://***');
  return t;
}

type Sink = (e: LogEntry) => void;
let sink: Sink | null = null;
export const setLogSink = (s: Sink) => {
  sink = s;
};

export function log(level: LogLevel, msg: string) {
  const entry = { ts: Math.floor(Date.now() / 1000), level, msg: redact(msg).slice(0, 600) };
  if (level === 'error') console.error('[subman]', entry.msg);
  sink?.(entry);
}
export const logInfo = (m: string) => log('info', m);
export const logWarn = (m: string) => log('warn', m);
export const logError = (m: string) => log('error', m);
