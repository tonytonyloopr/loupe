<script lang="ts">
	// Flat lists (fields, countries, submissions, entries, members) read better as one sortable table.
	import { untrack } from 'svelte';
	import Loading from '../Loading.svelte';
	import ErrorNote from '../ErrorNote.svelte';
	import DataTable from '../view/DataTable.svelte';
	import Icon from '../Icon.svelte';
	import { listPage, type Listing } from '#lib/api.svelte.ts';
	import { fmtNum } from '#lib/format.ts';
	import { itemPath, rowId, rowTitle, type Source } from '#lib/registry.ts';
	import { strip, type Col } from '#lib/strip.svelte.ts';
	import { openContact } from '#lib/flows.ts';
	import { download, autoCSV } from '#lib/download.ts';

	type Row = Record<string, unknown>;
	let { col, level, src }: { col: Col; level: number; src: Source } = $props();
	const SIZE = $derived(src.envelope === 'odata' ? 500 : src.envelope === 'bulk' ? 1000 : 100);
	let page = $state(1);
	let q = $state('');
	let data = $state<Listing<Row> | null>(null);
	let error = $state<unknown>(null);
	let loading = $state(true);

	async function load() {
		loading = true; error = null;
		try {
			data = await listPage<Row>(src, { page, size: SIZE, depth: 'complete' });
			strip.setCount(col.key, data.total != null ? fmtNum(data.total) : `${data.rows.length}${data.more ? '+' : ''}`);
		} catch (e) { error = e; } finally { loading = false; }
	}
	$effect(() => { page; untrack(load); });

	// Form submissions and records carry their answers in fieldValues; lift them into columns.
	const flat = $derived((data?.rows ?? []).map((r) => {
		const fv = Array.isArray(r.fieldValues) ? (r.fieldValues as Row[]) : null;
		if (!fv) return r;
		const out: Row = { ...r };
		delete out.fieldValues;
		for (const f of fv) out[String(f.name ?? f.internalName ?? `field ${f.id}`)] = f.value;
		return out;
	}));
	const rows = $derived(q ? flat.filter((r) => JSON.stringify(r).toLowerCase().includes(q.toLowerCase())) : flat);
	const pages = $derived(data?.total != null ? Math.max(1, Math.ceil(data.total / SIZE)) : null);
	const SKIP = ['type', 'depth'];

	function open(r: Row) {
		const id = rowId(r);
		const title = rowTitle(r);
		if (r.contactId && !src.rich && !src.item) return openContact(level, String(r.contactId));
		const base = { kind: 'assetDetail', title, method: 'GET' as const, width: 560 };
		if (src.item && id) strip.open(level + 1, { ...base, path: itemPath(src, id), props: { src, id } });
		else strip.open(level + 1, { ...base, path: src.list, props: { src, id, data: (data?.rows ?? [])[flat.indexOf(r)] ?? r } });
	}
</script>

<div class="colfilter">
	<label><Icon name="search" /><span class="sr-only">Filter {src.name}</span><input bind:value={q} placeholder="Filter these rows" /></label>
</div>
{#if loading && !data}
	<Loading />
{:else if error}
	<ErrorNote {error} retry={load} />
{:else}
	<div class="tbl-wrap" style:opacity={loading ? 0.5 : 1}>
		{#if rows.length}
			<DataTable {rows} skip={SKIP} onrow={open} />
		{:else}
			<div class="empty-note">{q ? `Nothing matches “${q}”.` : `No ${src.name.toLowerCase()} here.`}</div>
		{/if}
	</div>
	<div class="colfoot">
		<button class="btn sm icon" disabled={page <= 1} onclick={() => page--} aria-label="Previous page"><Icon name="back" size={13} /></button>
		<span class="txt">Page {page}{pages ? ` of ${pages}` : ''} · {fmtNum(rows.length)} rows</span>
		<button class="btn sm icon" disabled={!data?.more} onclick={() => page++} aria-label="Next page"><Icon name="chev" size={13} /></button>
		<span class="sp"></span>
		<button class="btn sm" disabled={!rows.length} onclick={() => download(`${src.id}-page${page}.csv`, autoCSV(rows))}><Icon name="download" size={13} />CSV</button>
	</div>
{/if}
