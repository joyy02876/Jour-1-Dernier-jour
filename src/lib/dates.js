import { DAY_MS } from './constants.js';

export { DAY_MS };

export function toDateStr(value) {
  const d = new Date(value);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function todayStr(nowMs = Date.now()) {
  return toDateStr(nowMs);
}

export function addDaysToDate(dateStr, days) {
  const d = new Date(`${dateStr}T12:00:00`);
  d.setDate(d.getDate() + days);
  return toDateStr(d);
}

export function addDaysIso(iso, days) {
  return new Date(new Date(iso).getTime() + days * DAY_MS).toISOString();
}

export function dateMidnight(dateStr) {
  return new Date(`${dateStr}T00:00:00`);
}

export function daysUntil(dateStr, nowIso) {
  if (!dateStr) return null;
  return Math.round((new Date(`${dateStr}T12:00:00`).getTime() - new Date(nowIso).getTime()) / DAY_MS);
}

export function fmtDate(dateStr, opts = {}) {
  if (!dateStr) return '—';
  const d = new Date(`${dateStr.slice(0, 10)}T12:00:00`);
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: opts.noYear ? undefined : 'numeric',
  }).format(d);
}

export function fmtDateTime(iso) {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(iso));
}

export function fmtTime(iso) {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(iso));
}

export function timeAgo(iso, nowIso) {
  if (!iso) return '—';
  const diff = new Date(nowIso).getTime() - new Date(iso).getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} d ago`;
  return fmtDate(toDateStr(iso), { noYear: true });
}

export function relativeDays(dateStr, nowIso) {
  const n = daysUntil(dateStr, nowIso);
  if (n === null) return '—';
  if (n === 0) return 'today';
  if (n === 1) return 'tomorrow';
  if (n === -1) return 'yesterday';
  if (n > 0) return `in ${n} days`;
  return `${Math.abs(n)} days ago`;
}

export function durationLabel(iso, nowIso) {
  if (!iso) return '—';
  const diff = Math.max(0, new Date(nowIso).getTime() - new Date(iso).getTime());
  const hours = Math.floor(diff / 3600000);
  if (hours < 1) return '< 1 hour';
  if (hours < 24) return `${hours} h`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? '' : 's'}`;
}

export function initials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

export function slugify(name) {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '');
}
