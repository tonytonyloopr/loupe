<script lang="ts">
	import Icon from '../Icon.svelte';
	import type { Endpoint } from '#lib/registry.ts';
	let { ep }: { ep: Endpoint } = $props();
	const method = $derived(ep.method ?? (ep.cat === 'rep' ? 'LOCAL' : 'GET'));
	const path = $derived(ep.path ?? ep.list ?? 'Computed locally from Bulk exports');
</script>

<div class="scroll">
	<div class="info">
		<div class="sect" style="margin-top:0">Endpoint</div>
		<div class="pathline"><span class="method" class:post={method !== 'GET'}>{method}</span>/API/{path}</div>
		{#if ep.item && ep.item !== path}<div class="pathline"><span class="method">GET</span>/API/{ep.item}</div>{/if}
		{#if ep.folders}<div class="pathline"><span class="method">GET</span>/API/REST/2.0/assets/{ep.folders}/folder/&#123;id&#125;/contents</div>{/if}
		{#each ep.children ?? [] as c (c.label)}<div class="pathline"><span class="method">GET</span>/API/{c.list}</div>{/each}
		<div class="sect">What Loupe shows</div>
		<div class="viewcard"><Icon name="eye" /><span>{ep.view}</span></div>
		<div class="sect">Search</div>
		<div class="note">{ep.search ? "Searches by name on Eloqua's side, with wildcards." : ep.flow === 'folders' ? 'Filters the open folder.' : 'Filters the loaded page. This endpoint has no server-side search.'}</div>
		{#if ep.milestone !== 'M1'}
			<div class="sect">Status</div>
			<span class="msbadge"><Icon name="calendar" size={13} />Coming in {ep.milestone}</span>
		{/if}

	</div>
</div>
