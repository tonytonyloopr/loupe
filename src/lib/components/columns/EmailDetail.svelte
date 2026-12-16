<script lang="ts">
	import Loading from '../Loading.svelte';
	import ErrorNote from '../ErrorNote.svelte';
	import Fields from '../Fields.svelte';
	import Icon from '../Icon.svelte';
	import { eq } from '#lib/api.svelte.ts';
	import { download } from '#lib/download.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import { settle } from '#lib/motion.ts';
	import { tick, untrack } from 'svelte';

	type Row = Record<string, unknown>;
	let { id }: { id: string } = $props();
	let view = $state<'Preview' | 'Details' | 'JSON'>('Preview');
	let data = $state<Row | null>(null);
	let error = $state<unknown>(null);
	let box = $state<HTMLElement>();

	async function load() {
		error = null;
		// The HTML only comes back at depth=complete, so the preview always asks for it.
		try { data = await eq<Row>(`REST/2.0/assets/email/${id}`, { depth: 'complete' }); await tick(); settle(box); } catch (e) { error = e; }
	}
	$effect(() => { untrack(load); });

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
	<div class="scroll" bind:this={box}>
		<div class="dhead">
			<div class="big"><Icon name="mail" size={22} /></div>
			<div><h4>{data.name}</h4><p>{data.subject || 'No subject'}{kind ? ` · ${kind}` : ''}</p></div>
		</div>
		<div class="tabs">
			<div class="seg" role="tablist" aria-label="View">{#each ['Preview', 'Details', 'JSON'] as v}<button role="tab" aria-selected={view === v} class:on={view === v} onclick={() => (view = v as typeof view)}>{v}</button>{/each}</div>
		</div>
		<div class="pane">
			{#if view === 'Preview'}
				{#if html}
					<div class="frame">
						<div class="bar"><i></i><i></i><i></i><span>{data.senderName ?? ''} {data.senderEmail ? `<${data.senderEmail}>` : ''}</span></div>
						<iframe title="Email preview" sandbox="" srcdoc={html}></iframe>
					</div>
				{:else}
					{#if data.plainText}<pre class="codebox plain">{data.plainText}</pre>{:else}<div class="note">This email has no HTML content yet.</div>{/if}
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
