<script lang="ts">
	// Renders any Eloqua object as tables, never raw JSON:
	// scalars -> stacked label/value fields, arrays of objects -> a sub-table, nested objects -> their own section.
	import Fields from './Fields.svelte';
	import { fmtDate, isDateKey } from '#lib/format.ts';

	type Obj = Record<string, unknown>;
	let { data, skip = [], depth = 0 }: { data: Obj; skip?: string[]; depth?: number } = $props();

	const label = (k: string) => k.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());
	const show = (k: string, v: unknown) => {
		if (v === null || v === undefined || v === '') return '';
		if (isDateKey(k) && /^\d{9,13}$/.test(String(v))) return fmtDate(v);
		return String(v);
	};
	const entries = $derived(Object.entries(data).filter(([k]) => !skip.includes(k)));
	const scalars = $derived(entries.filter(([, v]) => v === null || typeof v !== 'object'));
	const arrays = $derived(entries.filter(([, v]) => Array.isArray(v) && v.length) as [string, unknown[]][]);
	const objects = $derived(entries.filter(([, v]) => v && typeof v === 'object' && !Array.isArray(v)) as [string, Obj][]);
	const colsOf = (rows: unknown[]) => [...new Set(rows.flatMap((r) => (r && typeof r === 'object' ? Object.keys(r as Obj).filter((k) => typeof (r as Obj)[k] !== 'object') : ['value'])))].slice(0, 8);
</script>

{#if scalars.length}
	<div class="kv" data-anim>
		{#each scalars as [k, v] (k)}
			<div class="f"><span class="l">{label(k)}</span><span class="v" class:mono={k === 'id' || /Id$|Url$|html|Name$/.test(k)}>{show(k, v) || 'empty'}</span></div>
		{/each}
	</div>
{/if}
{#each arrays as [k, rows] (k)}
	{@const cols = colsOf(rows)}
	<div class="sect">{label(k)} · {rows.length}</div>
	<div class="subtable" data-anim>
		<table>
			<thead><tr>{#each cols as c}<th>{label(c)}</th>{/each}</tr></thead>
			<tbody>
				{#each rows.slice(0, 200) as r, i (i)}
					<tr>{#each cols as c}<td class:id={c === 'id'}>{r && typeof r === 'object' ? show(c, (r as Obj)[c]) : String(r)}</td>{/each}</tr>
				{/each}
			</tbody>
		</table>
	</div>
{/each}
{#if depth < 2}
	{#each objects as [k, o] (k)}
		<div class="sect">{label(k)}</div>
		<Fields data={o} depth={depth + 1} />
	{/each}
{/if}
