<script lang="ts">
	// A table that reads its data: rates get a meter, counts align right, dates format,
	// statuses become labelled badges, ids go quiet. Click a header to sort.
	import Meter from './Meter.svelte';
	import { fmtDate, fmtNum, fmtPct, fmtStamp, isDateKey, label as niceLabel, toneOf, truthy } from '#lib/format.ts';

	type Row = Record<string, unknown>;
	export interface ColSpec { key: string; label?: string; kind?: Kind; get?: (r: Row) => unknown }
	type Kind = 'text' | 'num' | 'rate' | 'bar' | 'date' | 'stamp' | 'bool' | 'status' | 'id' | 'mono';
	let { rows, columns, onrow, skip = [], cap = 500, maxCols = 14, rowKey }: {
		rows: Row[]; columns?: ColSpec[]; onrow?: (r: Row) => void; skip?: string[]; cap?: number; maxCols?: number; rowKey?: (r: Row, i: number) => string;
	} = $props();

	const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
	function kindOf(k: string, vals: unknown[]): Kind {
		const v = vals.find((x) => x != null && x !== '');
		if (/status$|^severity$|^stage$/i.test(k)) return 'status';
		if (/Rate$/.test(k) && typeof v === 'number') return 'rate';
		if (/(^id$|Id$|ID$|^uri$|Uri$|Key$|AggKey$)/.test(k)) return 'id';
		if (typeof v === 'boolean' || (typeof v === 'string' && /^(true|false)$/.test(v) && /^(is|has|use|allow)/.test(k))) return 'bool';
		if (/(DateHour)$/.test(k) || (typeof v === 'string' && /T\d{2}:00:00/.test(v) && /Hour/.test(k))) return 'stamp';
		if (isDateKey(k) || (typeof v === 'string' && ISO.test(v))) return 'date';
		if (typeof v === 'number') return /^total|Count$|Views$|Visitors$|Visits$|Contacts$|[Aa]mount|[Ss]core$|Submissions$|Members$|Sends$|Opens$/.test(k) ? 'bar' : 'num';
		if (/statement$|^uri|Url$|^url$|html|Link$/i.test(k)) return 'mono';
		return 'text';
	}
	const NAMEISH = /(^name$|Name$|^title$|^subject|^segment$|^emailGroup$|^label$|^key$)/;
	const allCols = $derived.by((): (ColSpec & { kind: Kind })[] => {
		if (columns) return columns.map((c) => ({ ...c, kind: c.kind ?? kindOf(c.key, rows.slice(0, 50).map((r) => (c.get ? c.get(r) : r[c.key]))) }));
		const keys = [...new Set(rows.slice(0, 50).flatMap((r) => Object.keys(r).filter((k) => !skip.includes(k) && !k.startsWith('@') && (r[k] === null || typeof r[k] !== 'object'))))]
			.filter((k) => rows.some((r) => r[k] != null && r[k] !== ''));
		keys.sort((a, b) => Number(NAMEISH.test(b)) - Number(NAMEISH.test(a)));
		return keys.map((k) => ({ key: k, kind: kindOf(k, rows.slice(0, 50).map((r) => r[k])) }));
	});
	let wide = $state(false);
	const cols = $derived(wide ? allCols : allCols.slice(0, maxCols));
	const val = (c: ColSpec, r: Row) => (c.get ? c.get(r) : r[c.key]);
	const maxOf = $derived(Object.fromEntries(cols.filter((c) => c.kind === 'bar').map((c) => [c.key, Math.max(1, ...rows.map((r) => Number(val(c, r)) || 0))])));

	let sortKey = $state<string | null>(null);
	let dir = $state<1 | -1>(-1);
	function sortBy(k: string) { if (sortKey === k) dir = dir === 1 ? -1 : 1; else { sortKey = k; dir = -1; } }
	const sorted = $derived.by(() => {
		if (!sortKey) return rows.slice(0, cap);
		const c = cols.find((x) => x.key === sortKey);
		if (!c) return rows.slice(0, cap);
		const num = ['num', 'rate', 'bar'].includes(c.kind);
		return [...rows].sort((a, b) => {
			const x = val(c, a), y = val(c, b);
			if (num) return ((Number(x) || 0) - (Number(y) || 0)) * dir;
			return String(x ?? '').localeCompare(String(y ?? ''), undefined, { numeric: true }) * dir;
		}).slice(0, cap);
	});
	const text = (c: ColSpec & { kind: Kind }, v: unknown) => {
		if (v == null || v === '') return '';
		switch (c.kind) {
			case 'num': case 'bar': return Number.isFinite(Number(v)) ? fmtNum(Number(v)) : String(v);
			case 'rate': return fmtPct(Number(v));
			case 'date': return /^\d{9,13}$/.test(String(v)) || ISO.test(String(v)) ? fmtDate(v) : String(v);
			case 'stamp': return fmtStamp(v);
			default: return String(v);
		}
	};
</script>

<table>
	<thead><tr>
		{#each cols as c (c.key)}
			{@const num = ['num', 'rate', 'bar'].includes(c.kind)}
			<th class="sortable" class:num aria-sort={sortKey === c.key ? (dir === 1 ? 'ascending' : 'descending') : 'none'}>
				<button onclick={() => sortBy(c.key)}>{c.label ?? niceLabel(c.key)}{#if sortKey === c.key}<span class="dir">{dir === 1 ? '↑' : '↓'}</span>{/if}</button>
			</th>
		{/each}
		{#if allCols.length > maxCols}<th><button class="morecols" onclick={() => (wide = !wide)}>{wide ? 'Fewer columns' : `+${allCols.length - maxCols} columns`}</button></th>{/if}
	</tr></thead>
	<tbody>
		{#each sorted as r, i (rowKey ? rowKey(r, i) : i)}
			<tr class:clickrow={!!onrow} onclick={onrow ? () => onrow(r) : undefined}>
				{#each cols as c (c.key)}
					{@const v = val(c, r)}
					{#if c.kind === 'rate'}
						<td class="num"><span class="cell-meter"><Meter value={Number(v) || 0} max={1} /><span>{text(c, v)}</span></span></td>
					{:else if c.kind === 'bar'}
						<td class="num"><span class="cell-meter"><Meter value={Number(v) || 0} max={maxOf[c.key]} /><span>{text(c, v)}</span></span></td>
					{:else if c.kind === 'num'}
						<td class="num">{text(c, v)}</td>
					{:else if c.kind === 'status'}
						<td>{#if v != null && v !== ''}<span class="pill {toneOf(v)}">{v}</span>{/if}</td>
					{:else if c.kind === 'bool'}
						<td class:dim={!truthy(v)}>{v == null || v === '' ? '' : truthy(v) ? 'Yes' : 'No'}</td>
					{:else if c.kind === 'id' || c.kind === 'mono'}
						<td class="mono" title={String(v ?? '')}>{text(c, v)}</td>
					{:else}
						<td title={String(v ?? '')} class:name={NAMEISH.test(c.key)}>{text(c, v)}</td>
					{/if}
				{/each}
				{#if allCols.length > maxCols}<td></td>{/if}
			</tr>
		{/each}
	</tbody>
</table>
{#if rows.length > cap}<p class="capnote">Showing the first {fmtNum(cap)} of {fmtNum(rows.length)} rows. Sort or download to see the rest.</p>{/if}

<style>
	th button { font: inherit; color: inherit; display: inline-flex; align-items: center; }
	th.num button { justify-content: flex-end; width: 100%; }
	.morecols { color: var(--accent) !important; font-weight: 600; }
	td.name { font-weight: 500; }
	.capnote { padding: 12px 20px; color: var(--faint); font-size: 11.5px; }
</style>
