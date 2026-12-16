<script lang="ts">
	import Loading from '../Loading.svelte';
	import ErrorNote from '../ErrorNote.svelte';
	import Fields from '../Fields.svelte';
	import Canvas from '../Canvas.svelte';
	import FormView from '../rich/FormView.svelte';
	import LandingPageView from '../rich/LandingPageView.svelte';
	import SegmentView from '../rich/SegmentView.svelte';
	import CampaignView from '../rich/CampaignView.svelte';
	import UserView from '../rich/UserView.svelte';
	import CustomObjectView from '../rich/CustomObjectView.svelte';
	import RecordView from '../rich/RecordView.svelte';
	import VisitorView from '../rich/VisitorView.svelte';
	import SyncView from '../rich/SyncView.svelte';
	import DefView from '../rich/DefView.svelte';
	import BulkDefView from '../rich/BulkDefView.svelte';
	import CampaignReport from '../report/CampaignReport.svelte';
	import Icon from '../Icon.svelte';
	import { eq } from '#lib/api.svelte.ts';
	import { childSource, itemPath, rowTitle, type Source } from '#lib/registry.ts';
	import { strip, type Col } from '#lib/strip.svelte.ts';
	import { settle } from '#lib/motion.ts';
	import { download } from '#lib/download.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import { tick, untrack } from 'svelte';
	import { openList, openContact as openContactCol } from '#lib/flows.ts';

	type Row = Record<string, unknown>;
	let { col, level, src, id, data: given, path }: { col: Col; level: number; src: Source; id: string; data?: Row; path?: string } = $props();
	let data = $state<Row | null>(null);
	let error = $state<unknown>(null);
	let view = $state('Fields');
	// The purpose-built tab each kind of record opens on.
	const RICH_LABEL: Record<string, string> = {
		form: 'Form', landingPage: 'Preview', segment: 'Composition', campaign: 'Overview', user: 'Profile', customObject: 'Schema',
		record: 'Record', visitor: 'Visitor', sync: 'Sync', exportDef: 'Definition', importDef: 'Definition', bulkDef: 'Overview',
		bulkField: 'Overview', scoring: 'Model', syncAction: 'Overview', campaignReport: 'Performance'
	};
	let box = $state<HTMLElement>();

	async function load() {
		error = null; data = null;
		try {
			// Rows without a detail endpoint (Bulk definitions, countries, visitors) open the data we already have.
			data = given ?? (await eq<Row>(path ?? itemPath(src, id), { depth: 'complete' }));
			await tick(); settle(box);
		} catch (e) { error = e; }
	}
	$effect(() => { id; untrack(load); });

	const isCanvas = $derived(Array.isArray(data?.elements) && (data!.elements as Row[]).some((e) => e && typeof e === 'object' && 'position' in e));
	const richLabel = $derived(src.rich ? RICH_LABEL[src.rich] : null);
	const views = $derived([...(richLabel ? [richLabel] : []), ...(isCanvas ? ['Canvas'] : []), 'Fields', 'JSON']);
	$effect(() => { if (data) untrack(() => (view = views[0])); });
	const title = $derived(data ? rowTitle(data) : '');

	function openChild(c: NonNullable<Source['children']>[number]) {
		openList(level + 1, childSource(src, c, id), `${c.label} · ${title}`, c.label);
	}
	const contactId = $derived(data?.contactId != null && String(data.contactId) !== '' && String(data.contactId) !== '0' ? String(data.contactId) : null);
	const openContact = () => contactId && openContactCol(level, contactId);
	const copyId = async () => { await navigator.clipboard.writeText(id); toast('Copied', `ID ${id} is on your clipboard.`); };
</script>

{#if error}
	<ErrorNote {error} retry={load} />
{:else if !data}
	<Loading />
{:else}
	<div class="scroll" bind:this={box}>
		<div class="dhead">
			<div class="big"><Icon name={src.icon} size={22} /></div>
			<div><h4>{title}</h4><p>{[data.type ?? src.name, id ? `#${id}` : ''].filter(Boolean).join(' · ')}</p></div>
		</div>
		{#if (src.children?.length && id) || contactId}
			<div class="related">
				{#each id ? (src.children ?? []) : [] as c (c.label)}
					<button class="btn sm" onclick={() => openChild(c)}><Icon name={c.icon} size={13} />{c.label}<Icon name="chev" size={11} /></button>
				{/each}
				{#if contactId}<button class="btn sm" onclick={openContact}><Icon name="user" size={13} />Contact {contactId}<Icon name="chev" size={11} /></button>{/if}
			</div>
		{/if}
		<div class="tabs">
			<div class="seg" role="tablist" aria-label="View">
				{#each views as v}<button role="tab" aria-selected={view === v} class:on={view === v} onclick={() => (view = v)}>{v}</button>{/each}
			</div>
		</div>
		<div class="pane">
			{#if view === richLabel}
				{#if src.rich === 'form'}<FormView {data} />
				{:else if src.rich === 'landingPage'}<LandingPageView {data} />
				{:else if src.rich === 'segment'}<SegmentView {data} />
				{:else if src.rich === 'campaign'}<CampaignView {data} {id} {level} />
				{:else if src.rich === 'user'}<UserView {data} />
				{:else if src.rich === 'customObject'}<CustomObjectView {data} />
				{:else if src.rich === 'record'}<RecordView {data} {src} />
				{:else if src.rich === 'visitor'}<VisitorView {data} />
				{:else if src.rich === 'sync'}<SyncView {data} {level} />
				{:else if src.rich === 'exportDef'}<DefView {data} {level} mode="export" />
				{:else if src.rich === 'importDef'}<DefView {data} {level} mode="import" />
				{:else if src.rich === 'campaignReport'}<CampaignReport id={String(data.eloquaCampaignId ?? id)} row={data} {level} embedded />
				{:else}<BulkDefView {data} rich={src.rich ?? ''} />{/if}
			{:else if view === 'Canvas'}<Canvas steps={data.elements as Row[]} />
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
