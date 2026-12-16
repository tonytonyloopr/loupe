<script lang="ts">
	import Loading from '../Loading.svelte';
	import ErrorNote from '../ErrorNote.svelte';
	import Icon from '../Icon.svelte';
	import { eq, requestLine, type Page } from '#lib/api.svelte.ts';
	import { colorFor, fmtDate, fmtNum, initials } from '#lib/format.ts';
	import { strip, type Col } from '#lib/strip.svelte.ts';
	import { download, toCSV } from '#lib/download.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import { reveal } from '#lib/motion.ts';
	import { tick, untrack } from 'svelte';
	import type { Endpoint } from '#lib/registry.ts';

	type C = Record<string, string>;
	let { col, level, ep }: { col: Col; level: number; ep: Endpoint } = $props();
	let depth = $state<'minimal' | 'partial' | 'complete'>('partial');
	let count = $state(25);
	let orderBy = $state('updatedAt');
	let dir = $state<'DESC' | 'ASC'>('DESC');
	let page = $state(1);
	let search = $state('');
	let applied = $state('');
	let sel = $state<string | null>(null);
	let data = $state<Page<C> | null>(null);
	let error = $state<unknown>(null);
	let loading = $state(true);
	let body = $state<HTMLElement>();
	let timer: ReturnType<typeof setTimeout>;

	const params = $derived({ depth, count, page, search: applied || undefined, orderBy: `${orderBy} ${dir}` });
	const line = $derived(requestLine(ep.list!, params));

	async function load() {
		loading = true; error = null;
		try { data = await eq<Page<C>>(ep.list!, params); strip.setCount(col.key, `${fmtNum(data.total)} total`); await tick(); reveal(body); }
		catch (e) { error = e; } finally { loading = false; }
	}
	$effect(() => { params; untrack(load); });
	const onSearch = () => { clearTimeout(timer); timer = setTimeout(() => { page = 1; applied = search.trim(); }, 350); };
	const set = (fn: () => void) => { fn(); page = 1; };

	const name = (c: C) => [c.firstName, c.lastName].filter(Boolean).join(' ') || c.name || c.emailAddress || `#${c.id}`;
	const pages = $derived(data ? Math.max(1, Math.ceil(data.total / count)) : 1);
	const open = (c: C) => {
		sel = c.id;
		strip.open(level + 1, { kind: 'contactDetail', title: name(c), path: `REST/1.0/data/contact/${c.id}`, method: 'GET', width: 440, props: { id: c.id } });
	};
	const copy = async () => { await navigator.clipboard.writeText(line); toast('Request copied', 'Paste it into anything that speaks HTTP.'); };
	const csv = () => download(`contacts-page${page}.csv`, toCSV(data?.elements ?? [], [
		{ label: 'id', get: (c) => c.id }, { label: 'firstName', get: (c) => c.firstName }, { label: 'lastName', get: (c) => c.lastName },
		{ label: 'emailAddress', get: (c) => c.emailAddress }, { label: 'accountName', get: (c) => c.accountName }, { label: 'title', get: (c) => c.title },
		{ label: 'country', get: (c) => c.country }, { label: 'updatedAt', get: (c) => fmtDate(c.updatedAt) }
	]));
</script>

<div class="optbar">
	<div class="opt">depth
		<div class="seg" role="group" aria-label="Depth">{#each ['minimal', 'partial', 'complete'] as d}<button aria-pressed={depth === d} class:on={depth === d} onclick={() => set(() => (depth = d as typeof depth))}>{d}</button>{/each}</div>
	</div>
	<label class="opt">count
		<select value={count} onchange={(e) => set(() => (count = +e.currentTarget.value))}>{#each [10, 25, 50, 100, 1000] as n}<option value={n}>{n}</option>{/each}</select>
	</label>
	<label class="opt">orderBy
		<select value={orderBy} onchange={(e) => set(() => (orderBy = e.currentTarget.value))}>{#each ['updatedAt', 'createdAt', 'lastName', 'emailAddress'] as k}<option>{k}</option>{/each}</select>
	</label>
	<div class="opt">direction
		<div class="seg" role="group" aria-label="Sort direction">{#each ['DESC', 'ASC'] as d}<button aria-pressed={dir === d} class:on={dir === d} onclick={() => set(() => (dir = d as typeof dir))}>{d}</button>{/each}</div>
	</div>
	<label class="opt grow"><span>search <span class="hint">{ep.searchHint}</span></span>
		<input class="inp" bind:value={search} oninput={onSearch} placeholder="*@halcyon.io" />
	</label>
</div>
<div class="qpreview"><span class="m">GET</span><code>{line}</code><button class="btn sm icon" onclick={copy} aria-label="Copy request"><Icon name="copy" size={13} /></button></div>

{#if error}
	<ErrorNote {error} retry={load} />
{:else if !data}
	<Loading />
{:else}
	<div class="tbl-wrap" bind:this={body} style:opacity={loading ? 0.5 : 1}>
		<table>
			<thead><tr><th>ID</th><th>Contact</th>{#if depth !== 'minimal'}<th>Company</th><th>Title</th><th>Country</th>{/if}<th>Updated</th></tr></thead>
			<tbody>
				{#each data.elements as c (c.id)}
					<tr class:sel={sel === c.id} data-anim onclick={() => open(c)} tabindex="0" onkeydown={(e) => e.key === 'Enter' && open(c)}>
						<td class="id">{c.id}</td>
						<td><div class="who"><span class="av" style:background={colorFor(c.id)}>{initials(name(c))}</span><span class="stack"><b>{name(c)}</b><small>{c.emailAddress ?? ''}</small></span></div></td>
						{#if depth !== 'minimal'}<td>{c.accountName ?? ''}</td><td>{c.title ?? ''}</td><td>{c.country ?? ''}</td>{/if}
						<td>{fmtDate(c.updatedAt)}</td>
					</tr>
				{:else}
					<tr><td colspan="6" class="empty-note">No contacts match. Try a wildcard like *@domain.com.</td></tr>
				{/each}
			</tbody>
		</table>
	</div>
	<div class="colfoot">
		<span class="txt">{fmtNum((page - 1) * count + (data.elements.length ? 1 : 0))} to {fmtNum((page - 1) * count + data.elements.length)} of {fmtNum(data.total)} · page {page} of {pages}</span>
		<button class="btn sm icon" disabled={page <= 1} onclick={() => page--} aria-label="Previous page"><Icon name="back" size={13} /></button>
		<button class="btn sm icon" disabled={page >= pages} onclick={() => page++} aria-label="Next page"><Icon name="chev" size={13} /></button>
		<span class="sp"></span>
		<button class="btn sm blue" title="Download this page as CSV" onclick={csv}><Icon name="download" size={13} />CSV</button>
	</div>
{/if}

<style>
	.grow { flex: 1; min-width: 200px; }
	.grow .inp { width: 100%; }
	.hint { font-weight: 400; color: var(--faint); margin-left: 6px; }
	.stack { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
	.stack b { font-weight: 550; }
	.stack small { font-size: 11.5px; color: var(--muted); }
</style>
