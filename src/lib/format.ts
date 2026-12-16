// Eloqua returns dates as epoch-second strings. Format with Intl, never by hand.
const DATE = new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
const SHORT = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
const NUM = new Intl.NumberFormat();

const STAMP = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const PCT = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 });
const COMPACT = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 });
const MONEY = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1, style: 'currency', currency: 'USD' });

export function toDate(v: unknown): Date | null {
	if (v == null || v === '') return null;
	const n = typeof v === 'number' ? v : Number(v);
	if (Number.isFinite(n)) return new Date(n < 1e12 ? n * 1000 : n);
	const d = new Date(String(v));
	// Eloqua's Reporting API uses 1900-01-01 (and earlier) to mean "no date".
	return isNaN(+d) || d.getFullYear() < 1901 ? null : d;
}
export const fmtDate = (v: unknown) => { const d = toDate(v); return d ? DATE.format(d) : ''; };
export const fmtStamp = (v: unknown) => { const d = toDate(v); return d ? STAMP.format(d) : ''; };
export const fmtPct = (n: number) => (Number.isFinite(n) ? PCT.format(n) : '');
export const fmtCompact = (n: number) => COMPACT.format(n);
export const fmtMoney = (n: number) => MONEY.format(n);
/** Seconds as "2h 5m", "4m 10s" or "12s". */
export function fmtDuration(sec: number) {
	if (!Number.isFinite(sec) || sec < 0) return '';
	const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = Math.round(sec % 60);
	return h ? `${h}h ${m}m` : m ? `${m}m ${s}s` : `${s}s`;
}
/** ISO 8601 durations as Bulk uses them: "PT1H" -> "1 hour", "P7D" -> "7 days". */
export function fmtIsoDuration(v: unknown) {
	const m = String(v ?? '').match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/);
	if (!m) return String(v ?? '');
	const parts = [[m[1], 'day'], [m[2], 'hour'], [m[3], 'minute'], [m[4], 'second']].filter(([n]) => n && n !== '0').map(([n, u]) => `${n} ${u}${n === '1' ? '' : 's'}`);
	return parts.join(' ') || '0 seconds';
}
/** Day key (YYYY-MM-DD, local time) for bucketing. */
export const dayKey = (v: unknown) => { const d = toDate(v); return d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : ''; };
/** camelCase / snake_Case keys as readable labels: "totalSends" -> "Total sends", "C_FirstName" -> "First name". */
export const label = (k: string) => {
	const s = k.replace(/^[CMV]_/, '').replace(/_+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2').trim();
	return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase().replace(/\b(id|url|ip|sms|crm|sfdc|smtp|html|css|uri|isp|utc|kb)\b/g, (w) => w.toUpperCase());
};
/** Eloqua 2.0 sends booleans as strings. */
export const truthy = (v: unknown) => v === true || v === 'true' || v === 'True' || v === 1 || v === '1';
/** Semantic tone for a status word, so a badge can carry it with a label, never color alone. */
export function toneOf(v: unknown): 'ok' | 'warn' | 'bad' | 'info' | 'plain' {
	const s = String(v ?? '').toLowerCase();
	if (/^(active|success|completed?|activated|deployed|enabled|subscribed|won|closed won|information)$/.test(s)) return 'ok';
	if (/(warn|pending|draft|scheduled|active ?\(?paused|paused|awaiting|stale|queued)/.test(s)) return 'warn';
	if (/(error|errored|fail|lost|bounced|disabled|unsubscribed|expired|blocked)/.test(s)) return 'bad';
	if (/(running|syncing|processing|in progress)/.test(s)) return 'info';
	return 'plain';
}
export const fmtShort = (v: unknown) => { const d = toDate(v); return d ? SHORT.format(d) : ''; };
export const fmtNum = (n: number) => NUM.format(n);

/** Field names that hold epoch dates in Eloqua payloads. */
export const isDateKey = (k: string) => /(^|[a-z])(At|Date|DateHour|DateTime|DateAndTime)$|^(createdAt|updatedAt|scheduledFor|dateHour)$/.test(k);

export function initials(name: string) {
	const p = name.trim().split(/\s+/);
	return ((p[0]?.[0] ?? '') + (p[1]?.[0] ?? '')).toUpperCase() || '?';
}
const PALETTE = ['#0a84ff', '#34c759', '#ff9500', '#af52de', '#ff2d55', '#5ac8fa', '#5856d6', '#ff6b3d'];
export const colorFor = (seed: string | number) => {
	const s = String(seed);
	let h = 0;
	for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
	return PALETTE[h % PALETTE.length];
};

/** Last path part only: "/api/REST/2.0/assets/emails" -> "/emails", "/assets/email/42" -> "/email/42". */
export function shortPath(path: string): string {
	const seg = path.split('?')[0].split('/').filter(Boolean);
	if (!seg.length) return '/';
	const last = seg[seg.length - 1];
	return (/^\{.*\}$|^\d+$/.test(last) && seg.length > 1) ? `/${seg[seg.length - 2]}/${last}` : `/${last}`;
}
