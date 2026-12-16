<script lang="ts">
	import Loading from '../Loading.svelte';
	import ErrorNote from '../ErrorNote.svelte';
	import Fields from '../Fields.svelte';
	import Icon from '../Icon.svelte';
	import { eq } from '#lib/api.svelte.ts';
	import { download } from '#lib/download.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import { reveal } from '#lib/motion.ts';
	import { tick, untrack } from 'svelte';

	type Row = Record<string, unknown>;
	let { id }: { id: string } = $props();
	let depth = $state<'minimal' | 'partial' | 'complete'>('complete');
	let view = $state<'Preview' | 'Details' | 'JSON'>('Preview');
	let data = $state<Row | null>(null);
	let error = $state<unknown>(null);
	let loading = $state(true);
	let box = $state<HTMLElement>();

	async function load() {
		loading = true; error = null;
		try { data = await eq<Row>(`REST/2.0/assets/email/${id}`, { depth }); await tick(); reveal(box); } catch (e) { error = e; } finally { loading = false; }
	}
	$effect(() => { depth; untrack(load); });

	// Raw emails carry one `html` string. Responsive (design editor) emails come in parts.
	const html = $derived.by(() => {
		const h = data?.htmlContent as Row | undefined;
		if (!h) return '';
		if (typeof h.html === 'string') return h.html;
		if (typeof h.htmlBody !== 'string') return '';
		const meta = Array.isArray(h.metaTags) ? (h.metaTags as string[]).join('') : '';
		return `${h.docType ?? '<!doctype html>'}<html><head>${meta}${h.cssHeader ?? ''}</head><body>${h.htmlBody}</body></html>`;
	});
	const kind = $derived(String((data?.htmlContent as Row | undefined)?.type ?? '').replace('HtmlContent', ''));
	const copyId = async () => { await navigator.clipboard.writeText(id); toast('Copied', `Email ID ${id} is on your clipboard.`); };
</script>

{#if error}
	<ErrorNote {error} retry={load} />
{:else if !data}
	<Loading />
{:else}
	<div class="scroll" bind:this={box} style:opacity={loading ? 0.5 : 1}>
		<div class="dhead" data-anim>
			<div class="big"><Icon name="mail" size={22} /></div>
			<div><h4>{data.name}</h4><p>{data.subject ?? 'No subject at this depth'}{kind ? ` · ${kind}` : ''}</p></div>
		</div>
		<div class="tabs">
			<div class="opt">View
				<div class="seg" role="tablist" aria-label="View">{#each ['Preview', 'Details', 'JSON'] as v}<button role="tab" aria-selected={view === v} class:on={view === v} onclick={() => (view = v as typeof view)}>{v}</button>{/each}</div>
			</div>
			<div class="opt">Depth
				<div class="seg" role="group" aria-label="Depth">{#each ['minimal', 'partial', 'complete'] as d}<button aria-pressed={depth === d} class:on={depth === d} onclick={() => (depth = d as typeof depth)}>{d}</button>{/each}</div>
			</div>
		</div>
		<div class="pane">
			{#if view === 'Preview'}
				{#if html}
					<div class="frame" data-anim>
						<div class="bar"><i></i><i></i><i></i><span>{data.senderName ?? ''} {data.senderEmail ? `<${data.senderEmail}>` : ''}</span></div>
						<iframe title="Email preview" sandbox="" srcdoc={html}></iframe>
					</div>
				{:else}
					<div class="note" data-anim>The HTML only comes back at <b>depth=complete</b>. Switch depth to see the preview.</div>
				{/if}
			{:else if view === 'Details'}
				<Fields data={data} skip={['name', 'htmlContent', 'layout', 'style', 'plainText']} />
			{:else}
				<pre class="codebox">{JSON.stringify(data, null, 2)}</pre>
			{/if}
		</div>
	</div>
	<div class="colfoot">
		<button class="btn sm blue" title="Download HTML" disabled={!html} onclick={() => download(`${data?.name}.html`, html, 'text/html')}><Icon name="download" size={13} />HTML</button>
		<button class="btn sm" title="Download JSON" onclick={() => download(`email-${id}.json`, JSON.stringify(data, null, 2), 'application/json')}><Icon name="download" size={13} />JSON</button>
		<button class="btn sm" title="Copy ID" onclick={copyId}><Icon name="copy" size={13} />{id}</button>
	</div>
{/if}
