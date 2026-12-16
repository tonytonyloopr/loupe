<script lang="ts">
	import { untrack } from 'svelte';
	import Loading from '../Loading.svelte';
	import ErrorNote from '../ErrorNote.svelte';
	import RowList from '../RowList.svelte';
	import Icon from '../Icon.svelte';
	import { listPage, type Listing } from '#lib/api.svelte.ts';
	import { fmtDate, fmtNum } from '#lib/format.ts';
	import { itemPath, rowId, rowSub, rowTitle, type Source } from '#lib/registry.ts';
	import { strip, type Col } from '#lib/strip.svelte.ts';
	import { download, autoCSV } from '#lib/download.ts';

	type Row = Record<string, unknown>;
	let { col, level, src }: { col: Col; level: number; src: Source } = $props();
	const SIZE = 100;
	let page = $state(1);
	let search = $state('');
	let applied = $state('');
	let data = $state<Listing<Row> | null>(null);
	let error = $state<unknown>(null);
	let loading = $state(true);
	let timer: ReturnType<typeof setTimeout>;

	async function load() {
		loading = true; error = null;
		try {
			data = await listPage<Row>(src, { page, size: SIZE, search: applied });
			strip.setCount(col.key, data.total != null ? fmtNum(data.total) : `${data.rows.length}${data.more ? '+' : ''}`);
		} catch (e) { error = e; } finally { loading = false; }
	}
	// Server-side search only where the API supports it; elsewhere filter the loaded page.
	$effect(() => { page; if (src.search) applied; untrack(load); });
	const onSearch = () => { clearTimeout(timer); timer = setTimeout(() => { if (src.search) page = 1; applied = search.trim(); }, 300); };

	const visible = $derived((data?.rows ?? []).filter((x) => src.search || !applied || JSON.stringify(x).toLowerCase().includes(applied.toLowerCase())));
	const items = $derived(visible.map((x, i) => {
		const id = rowId(x);
		const when = x.updatedAt ?? x.createdAt ?? x.syncEndedAt;
		return {
			key: id ? `${id}-${i}` : String(i), title: rowTitle(x), sub: rowSub(x),
			meta: [when ? `${x.updatedAt ? 'Updated' : 'Created'} ${fmtDate(when)}` : '', id ? `#${id}` : ''].filter(Boolean).join(' · '),
			icon: src.icon, raw: x
		};
	}));
	const pages = $derived(data?.total != null ? Math.max(1, Math.ceil(data.total / SIZE)) : null);

	function open(it: { raw: Row; title: string }) {
		const id = rowId(it.raw);
		if (src.id === 'emails' && id) return strip.open(level + 1, { kind: 'emailDetail', title: it.title, path: itemPath(src, id), method: 'GET', width: 600, props: { id } });
		const base = { kind: 'assetDetail', title: it.title, method: 'GET' as const, width: 560 };
		if (src.item && id) strip.open(level + 1, { ...base, path: itemPath(src, id), props: { src, id } });
		else strip.open(level + 1, { ...base, path: src.list, props: { src, id, data: it.raw } });
	}
</script>

<div class="colfilter">
	<label><Icon name="search" /><span class="sr-only">Search {src.name}</span><input bind:value={search} oninput={onSearch} placeholder={src.search ? `Search ${src.name.toLowerCase()} by name` : `Filter this page`} /></label>
</div>
{#if loading && !data}
	<Loading />
{:else if error}
	<ErrorNote {error} retry={load} />
{:else}
	<div class="scroll" style:opacity={loading ? 0.5 : 1}>
		<RowList {items} onopen={open} empty={applied ? `Nothing matches “${applied}”.` : `No ${src.name.toLowerCase()} on this instance.`} />
	</div>
	<div class="colfoot">
		<button class="btn sm icon" disabled={page <= 1} onclick={() => page--} aria-label="Previous page"><Icon name="back" size={13} /></button>
		<span class="txt">Page {page}{pages ? ` of ${pages}` : ''}</span>
		<button class="btn sm icon" disabled={!data?.more} onclick={() => page++} aria-label="Next page"><Icon name="chev" size={13} /></button>
		<span class="sp"></span>
		<button class="btn sm" title="Download this page as CSV" disabled={!visible.length} onclick={() => download(`${src.id}-page${page}.csv`, autoCSV(visible))}><Icon name="download" size={13} />CSV</button>
	</div>
{/if}
