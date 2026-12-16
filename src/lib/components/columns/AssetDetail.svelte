<script lang="ts">
	import Loading from '../Loading.svelte';
	import ErrorNote from '../ErrorNote.svelte';
	import Fields from '../Fields.svelte';
	import Canvas from '../Canvas.svelte';
	import Icon from '../Icon.svelte';
	import { eq } from '#lib/api.svelte.ts';
	import { childSource, itemPath, rowTitle, type Source } from '#lib/registry.ts';
	import { strip, type Col } from '#lib/strip.svelte.ts';
	import { reveal } from '#lib/motion.ts';
	import { download } from '#lib/download.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import { tick, untrack } from 'svelte';

	type Row = Record<string, unknown>;
	let { col, level, src, id, data: given, path }: { col: Col; level: number; src: Source; id: string; data?: Row; path?: string } = $props();
	let data = $state<Row | null>(null);
	let error = $state<unknown>(null);
	let view = $state<'Fields' | 'Canvas' | 'JSON'>('Fields');
	let box = $state<HTMLElement>();

	async function load() {
		error = null; data = null;
		try {
			// Rows without a detail endpoint (Bulk definitions, countries, visitors) open the data we already have.
			data = given ?? (await eq<Row>(path ?? itemPath(src, id), { depth: 'complete' }));
			await tick(); reveal(box);
		} catch (e) { error = e; }
	}
	$effect(() => { id; untrack(load); });

	const isCanvas = $derived(Array.isArray(data?.elements) && (data!.elements as Row[]).some((e) => e && typeof e === 'object' && 'position' in e));
	$effect(() => { if (isCanvas) untrack(() => (view = 'Canvas')); });
	const views = $derived(isCanvas ? ['Canvas', 'Fields', 'JSON'] : ['Fields', 'JSON']);
	const title = $derived(data ? rowTitle(data) : '');

	function openChild(c: NonNullable<Source['children']>[number]) {
		const s = childSource(src, c, id);
		strip.open(level + 1, { kind: 'assetList', title: `${c.label} · ${title}`, crumb: c.label, path: s.list, method: 'GET', width: 340, props: { src: s } });
	}
	const contactId = $derived(data?.contactId != null && String(data.contactId) !== '' && String(data.contactId) !== '0' ? String(data.contactId) : null);
	const openContact = () => strip.open(level + 1, { kind: 'contactDetail', title: `Contact #${contactId}`, crumb: 'Contact', path: `REST/2.0/data/contact/${contactId}`, method: 'GET', width: 620, props: { id: contactId } });
	const copyId = async () => { await navigator.clipboard.writeText(id); toast('Copied', `ID ${id} is on your clipboard.`); };
</script>

{#if error}
	<ErrorNote {error} retry={load} />
{:else if !data}
	<Loading />
{:else}
	<div class="scroll" bind:this={box}>
		<div class="dhead" data-anim>
			<div class="big"><Icon name={src.icon} size={22} /></div>
			<div><h4>{title}</h4><p>{[data.type ?? src.name, id ? `#${id}` : ''].filter(Boolean).join(' · ')}</p></div>
		</div>
		{#if (src.children?.length && id) || contactId}
			<div class="related" data-anim>
				{#each id ? (src.children ?? []) : [] as c (c.label)}
					<button class="btn sm" onclick={() => openChild(c)}><Icon name={c.icon} size={13} />{c.label}<Icon name="chev" size={11} /></button>
				{/each}
				{#if contactId}<button class="btn sm" onclick={openContact}><Icon name="user" size={13} />Contact {contactId}<Icon name="chev" size={11} /></button>{/if}
			</div>
		{/if}
		<div class="tabs">
			<div class="seg" role="tablist" aria-label="View">
				{#each views as v}<button role="tab" aria-selected={view === v} class:on={view === v} onclick={() => (view = v as typeof view)}>{v}</button>{/each}
			</div>
		</div>
		<div class="pane">
			{#if view === 'Canvas'}<Canvas steps={data.elements as Row[]} />
			{:else if view === 'Fields'}<Fields data={data} skip={['name']} />
			{:else}<pre class="codebox">{JSON.stringify(data, null, 2)}</pre>{/if}
		</div>
	</div>
	<div class="colfoot">
		<button class="btn sm blue" title="Download JSON" onclick={() => download(`${src.id}-${id || 'row'}.json`, JSON.stringify(data, null, 2), 'application/json')}><Icon name="download" size={13} />JSON</button>
		{#if id}<button class="btn sm" title="Copy ID" onclick={copyId}><Icon name="copy" size={13} />{id}</button>{/if}
	</div>
{/if}

<style>
	.related { display: flex; flex-wrap: wrap; gap: 8px; padding: 0 20px 16px; }
</style>
