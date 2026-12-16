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
		{#if ep.item}<div class="pathline"><span class="method">GET</span>/API/{ep.item}</div>{/if}
		<div class="sect">What Loupe shows</div>
		<div class="viewcard"><Icon name="eye" /><span>{ep.view}</span></div>
		{#if ep.searchHint}<div class="sect">Search</div><div class="note">The API's search parameter covers {ep.searchHint}. Filtering on anything else needs a Bulk export.</div>{/if}
		{#if ep.milestone !== 'M1'}
			<div class="sect">Status</div>
			<span class="msbadge"><Icon name="calendar" size={13} />Coming in {ep.milestone}</span>
		{/if}
		{#if ep.verify}<div class="sect">Note</div><div class="note">This path still needs checking against a live Eloqua instance.</div>{/if}
	</div>
</div>
