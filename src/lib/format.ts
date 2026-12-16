// Eloqua returns dates as epoch-second strings. Format with Intl, never by hand.
const DATE = new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
const SHORT = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
const NUM = new Intl.NumberFormat();

export function toDate(v: unknown): Date | null {
	if (v == null || v === '') return null;
	const n = typeof v === 'number' ? v : Number(v);
	if (Number.isFinite(n)) return new Date(n < 1e12 ? n * 1000 : n);
	const d = new Date(String(v));
	return isNaN(+d) ? null : d;
}
export const fmtDate = (v: unknown) => { const d = toDate(v); return d ? DATE.format(d) : ''; };
export const fmtShort = (v: unknown) => { const d = toDate(v); return d ? SHORT.format(d) : ''; };
export const fmtNum = (n: number) => NUM.format(n);

/** Field names that hold epoch dates in Eloqua payloads. */
export const isDateKey = (k: string) => /(^|[a-z])(At|Date)$|^(createdAt|updatedAt|scheduledFor)$/.test(k);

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
