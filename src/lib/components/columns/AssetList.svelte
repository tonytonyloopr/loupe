<script lang="ts">
	import { untrack } from 'svelte';
	import Loading from '../Loading.svelte';
	import ErrorNote from '../ErrorNote.svelte';
	import RowList from '../RowList.svelte';
	import Icon from '../Icon.svelte';
	import { eq, type Page } from '#lib/api.svelte.ts';
	import { fmtDate, fmtNum } from '#lib/format.ts';
	import { itemPath, type Endpoint } from '#lib/registry.ts';
	import { strip, type Col } from '#lib/strip.svelte.ts';
	import { download, autoCSV } from '#lib/download.ts';

	type Row = Record<string, unknown>;
	let { col, level, ep }: { col: Col; level: number; ep: Endpoint } = $props();
	const SIZE = 100;
	let page = $state(1);
	let search = $state('');
	let applied = $state('');
	let data = $state<Page<Row> | null>(null);
	let error = $state<unknown>(null);
	let loading = $state(true);
	let timer: ReturnType<typeof setTimeout>;

	async function load() {
		loading = true; error = null;
		try {
			data = await eq<Page<Row>>(ep.list!, { depth: 'minimal', count: SIZE, page, orderBy: 'updatedAt DESC', search: applied ? `*${applied}*` : undefined });
			strip.setCount(col.key, fmtNum(data.total));
		} catch (e) { error = e; } finally { loading = false; }
	}
	$effect(() => { page; applied; untrack(load); });
	const onSearch = () => { clearTimeout(timer); timer = setTimeout(() => { page = 1; applied = search.trim(); }, 350); };

	const sub = (x: Row) => String(x.subject ?? x.emailAddress ?? x.loginName ?? x.internalName ?? x.currentStatus ?? x.type ?? '');
	const items = $derived((data?.elements ?? []).map((x) => ({
		key: String(x.id), title: String(x.name ?? `#${x.id}`), sub: sub(x),
		meta: [x.updatedAt ? `Updated ${fmtDate(x.updatedAt)}` : '', `#${x.id}`].filter(Boolean).join(' · '),
		icon: ep.icon, raw: x
	})));
	const pages = $derived(data ? Math.max(1, Math.ceil(data.total / SIZE)) : 1);
	const open = (it: { raw: Row; title: string }) =>
		strip.open(level + 1, { kind: 'assetDetail', title: it.title, path: itemPath(ep, String(it.raw.id)), method: 'GET', width: 560, props: { ep, id: String(it.raw.id) } });
</script>

<div class="colfilter">
	<label><Icon name="search" /><span class="sr-only">Search {ep.name}</span><input bind:value={search} oninput={onSearch} placeholder="Search {ep.searchHint ? 'by ' + ep.searchHint.split(' (')[0] : ep.name.toLowerCase()}" /></label>
</div>
{#if loading && !data}
	<Loading />
{:else if error}
	<ErrorNote {error} retry={load} />
{:else}
	<div class="scroll" style:opacity={loading ? 0.5 : 1}>
		<RowList {items} onopen={open} empty={applied ? `Nothing matches “${applied}”.` : 'Nothing here. Suspiciously tidy.'} />
	</div>
	<div class="colfoot">
		<button class="btn sm icon" disabled={page <= 1} onclick={() => page--} aria-label="Previous page"><Icon name="back" size={13} /></button>
		<span class="txt">Page {page} of {pages}</span>
		<button class="btn sm icon" disabled={page >= pages} onclick={() => page++} aria-label="Next page"><Icon name="chev" size={13} /></button>
		<span class="sp"></span>
		<button class="btn sm" title="Download this page as CSV" onclick={() => download(`${ep.id}-page${page}.csv`, autoCSV(data?.elements ?? []))}><Icon name="download" size={13} />CSV</button>
	</div>
{/if}
