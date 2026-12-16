import { untrack } from 'svelte';

// Browser-side client. Everything goes through the SvelteKit proxy at /api/eloqua/.
export interface Page<T = Record<string, unknown>> { elements: T[]; page: number; pageSize: number; total: number }
export interface SessionInfo { connected: boolean; demo?: boolean; company?: string; user?: string; pod?: string; host?: string }

export class ApiError extends Error {
	constructor(public status: number, message: string) { super(message); }
}

const calls = $state({ n: 0 });
export const apiCalls = () => calls.n;

export async function eq<T = unknown>(path: string, params: Record<string, string | number | undefined> = {}): Promise<T> {
	const q = new URLSearchParams();
	for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') q.set(k, String(v));
	untrack(() => calls.n++);
	// OData options keep their literal "$" (Eloqua's Reporting API expects $filter, not %24filter).
	// Spaces go as %20, not "+", which not every OData server decodes.
	const qs = q.toString().replace(/(^|&)%24/g, '$1$').replace(/\+/g, '%20');
	const res = await fetch(`/api/eloqua/${path}${qs ? '?' + qs : ''}`);
	const body = await res.json().catch(() => ({}));
	if (!res.ok) throw new ApiError(res.status, (body as { message?: string }).message ?? `Request failed (${res.status})`);
	return body as T;
}

/** The full request line, for showing (and copying) exactly what was asked. */
export function requestLine(path: string, params: Record<string, string | number | undefined>): string {
	const q = Object.entries(params).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => `${k}=${v}`).join('&');
	return `/${path}${q ? '?' + q : ''}`;
}

export async function session(): Promise<SessionInfo> {
	return (await fetch('/api/session')).json();
}
export async function connect(body: { company: string; user: string; password: string } | { demo: true }): Promise<SessionInfo> {
	const res = await fetch('/api/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
	const data = await res.json().catch(() => ({}));
	if (!res.ok) throw new ApiError(res.status, data.message ?? 'Could not connect.');
	return data;
}
export async function disconnect() {
	await fetch('/api/session', { method: 'DELETE' });
}

/** One page of any list, whatever envelope the endpoint uses. */
export interface Listing<T = Record<string, unknown>> { rows: T[]; total: number | null; more: boolean; raw: unknown }

export type EnvelopeKind = 'rest' | 'bulk' | 'odata';

/** Reporting API (OData): bare `{ value: [] }`, up to 20,000 rows per call. */
export interface ODataQuery { filter?: string; select?: string; orderby?: string; top?: number; skip?: number; count?: boolean }
export async function odata<T = Record<string, unknown>>(path: string, o: ODataQuery = {}): Promise<{ rows: T[]; count: number | null }> {
	const r = await eq<{ value?: T[]; '@odata.count'?: number }>(path, {
		$filter: o.filter, $select: o.select, $orderby: o.orderby, $top: o.top ?? 1000, $skip: o.skip || undefined, $count: o.count ? 'true' : undefined
	});
	return { rows: r.value ?? [], count: typeof r['@odata.count'] === 'number' ? r['@odata.count'] : null };
}
/** ISO date (YYYY-MM-DD) for N days ago, the literal form the Reporting docs use in $filter. */
export const daysBack = (n: number) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);

export async function listPage<T = Record<string, unknown>>(
	src: { list: string; envelope: EnvelopeKind; order?: string; search?: boolean; filter?: string },
	o: { page: number; size: number; search?: string; depth?: string }
): Promise<Listing<T>> {
	if (src.envelope === 'odata') {
		const r = await odata<T>(src.list, { top: o.size, skip: (o.page - 1) * o.size, orderby: src.order, filter: src.filter, count: true });
		const total = r.count;
		return { rows: r.rows, total, more: total != null ? o.page * o.size < total : r.rows.length === o.size, raw: r.rows };
	}
	if (src.envelope === 'bulk') {
		const b = await eq<{ items?: T[]; totalResults?: number; hasMore?: boolean }>(src.list, { limit: o.size, offset: (o.page - 1) * o.size });
		return { rows: b.items ?? [], total: b.totalResults ?? null, more: !!b.hasMore, raw: b };
	}
	const r = await eq<{ elements?: T[]; total?: number } | T[]>(src.list, {
		depth: o.depth ?? 'minimal', count: o.size, page: o.page, orderBy: src.order,
		search: src.search && o.search ? `*${o.search}*` : undefined
	});
	if (Array.isArray(r)) return { rows: r, total: r.length, more: false, raw: r };
	const rows = r.elements ?? [];
	const total = r.total ?? null;
	return { rows, total, more: total != null ? o.page * o.size < total : rows.length === o.size, raw: r };
}
