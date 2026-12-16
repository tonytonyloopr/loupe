// Helpers for the Reporting API (OData). Reports aggregate in the browser: the API returns
// hourly fact rows (up to 20,000 per call) and Loupe sums them into days and per-asset totals.
import { odata, daysBack } from '#lib/api.svelte.ts';
import { dayKey } from '#lib/format.ts';
import { EP, sourceOf } from '#lib/registry.ts';
import { strip } from '#lib/strip.svelte.ts';

export type Row = Record<string, unknown>;
export const RANGES = [7, 30, 90] as const;
export const MAX_ROWS = 20000;

export const num = (v: unknown) => (typeof v === 'number' ? v : Number(v) || 0);
export const sum = (rows: Row[], key: string) => rows.reduce((a, r) => a + num(r[key]), 0);

export function groupBy<K>(rows: Row[], key: (r: Row) => K): Map<K, Row[]> {
	const m = new Map<K, Row[]>();
	for (const r of rows) { const k = key(r); const a = m.get(k); if (a) a.push(r); else m.set(k, [r]); }
	return m;
}

/** One point per calendar day in the range (zeros included), summed from `value`. */
export function daily(rows: Row[], dateKey: string, value: (r: Row) => number, days: number) {
	const totals = new Map<string, number>();
	for (const r of rows) { const k = dayKey(r[dateKey]); if (k) totals.set(k, (totals.get(k) ?? 0) + value(r)); }
	const out: { key: string; v: number }[] = [];
	for (let i = days - 1; i >= 0; i--) { const k = dayKey(new Date(Date.now() - i * 86400000)); out.push({ key: k, v: totals.get(k) ?? 0 }); }
	return out;
}

/** Fact rows since N days ago. `capped` is true when the 20,000-row page limit was hit. */
export async function facts(path: string, dateField: string, days: number, select?: string, extra?: string) {
	const filter = [`${dateField} gt ${daysBack(days - 1)}`, extra].filter(Boolean).join(' and ');
	const r = await odata<Row>(path, { filter, select, top: MAX_ROWS, orderby: `${dateField} desc` });
	return { rows: r.rows, capped: r.rows.length >= MAX_ROWS };
}

/** Names for a set of ids from a dimension entity, in chunks under the 100-expression $filter limit. */
export async function names(path: string, idKey: string, ids: (string | number)[], select?: string): Promise<Map<string, Row>> {
	const uniq = [...new Set(ids.map(String))].filter((x) => x && x !== '0' && x !== 'null');
	const out = new Map<string, Row>();
	for (let i = 0; i < uniq.length; i += 90) {
		const chunk = uniq.slice(i, i + 90);
		const r = await odata<Row>(path, { filter: chunk.map((x) => `${idKey} eq ${x}`).join(' or '), select, top: chunk.length }).catch(() => ({ rows: [] as Row[] }));
		for (const row of r.rows) out.set(String(row[idKey]), row);
	}
	return out;
}

/** Row count without fetching the rows, via $count. Falls back to counting one capped page. */
export async function countOf(path: string, filter: string): Promise<{ n: number; atLeast: boolean }> {
	const r = await odata<Row>(path, { filter, top: 1, count: true, select: undefined });
	if (r.count != null) return { n: r.count, atLeast: false };
	const all = await odata<Row>(path, { filter, top: MAX_ROWS });
	return { n: all.rows.length, atLeast: all.rows.length >= MAX_ROWS };
}

// ---- opening the asset behind a report row
export function openEmail(level: number, id: string | number, title: string) {
	strip.open(level + 1, { kind: 'emailDetail', title, path: `REST/2.0/assets/email/${id}`, method: 'GET', width: 600, props: { id: String(id) } });
}
export function openAsset(level: number, epId: 'forms' | 'landingPages' | 'campaigns', id: string | number, title: string) {
	const src = sourceOf(EP[epId]);
	strip.open(level + 1, { kind: 'assetDetail', title, path: src.item!.replace('{id}', String(id)), method: 'GET', width: 600, props: { src, id: String(id) } });
}
