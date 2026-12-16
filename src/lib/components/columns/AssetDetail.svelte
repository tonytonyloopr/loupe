<script lang="ts">
	import Loading from '../Loading.svelte';
	import ErrorNote from '../ErrorNote.svelte';
	import Fields from '../Fields.svelte';
	import Icon from '../Icon.svelte';
	import { eq } from '#lib/api.svelte.ts';
	import { itemPath, type Endpoint } from '#lib/registry.ts';
	import { reveal } from '#lib/motion.ts';
	import { download } from '#lib/download.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import { tick, untrack } from 'svelte';

	type Row = Record<string, unknown>;
	let { ep, id }: { ep: Endpoint; id: string } = $props();
	let data = $state<Row | null>(null);
	let error = $state<unknown>(null);
	let view = $state<'Fields' | 'JSON'>('Fields');
	let box = $state<HTMLElement>();

	async function load() {
		error = null; data = null;
		try { data = await eq<Row>(itemPath(ep, id), { depth: 'complete' }); await tick(); reveal(box); } catch (e) { error = e; }
	}
	$effect(() => { id; untrack(load); });
	const copyId = async () => { await navigator.clipboard.writeText(id); toast('Copied', `ID ${id} is on your clipboard.`); };
</script>

{#if error}
	<ErrorNote {error} retry={load} />
{:else if !data}
	<Loading />
{:else}
	<div class="scroll" bind:this={box}>
		<div class="dhead" data-anim>
			<div class="big"><Icon name={ep.icon} size={22} /></div>
			<div><h4>{data.name ?? `#${id}`}</h4><p>{data.type ?? ep.name} · #{id}</p></div>
		</div>
		<div class="tabs">
			<div class="seg" role="tablist" aria-label="View">
				{#each ['Fields', 'JSON'] as v}<button role="tab" aria-selected={view === v} class:on={view === v} onclick={() => (view = v as typeof view)}>{v}</button>{/each}
			</div>
		</div>
		<div class="pane">
			{#if view === 'Fields'}<Fields data={data} skip={['name']} />{:else}<pre class="codebox">{JSON.stringify(data, null, 2)}</pre>{/if}
		</div>
	</div>
	<div class="colfoot">
		<button class="btn sm blue" title="Download JSON" onclick={() => download(`${ep.id}-${id}.json`, JSON.stringify(data, null, 2), 'application/json')}><Icon name="download" size={13} />JSON</button>
		<button class="btn sm" title="Copy ID" onclick={copyId}><Icon name="copy" size={13} />{id}</button>
	</div>
{/if}
