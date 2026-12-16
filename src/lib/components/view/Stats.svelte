<script lang="ts">
	export interface StatItem { label: string; value: string; sub?: string; trend?: 'up' | 'down' }
	let { items }: { items: StatItem[] } = $props();
</script>

<div class="stats">
	{#each items as s (s.label)}
		<div class="stat"><span class="sl">{s.label}</span><span class="sv">{s.value}</span>{#if s.sub}<span class="ss" class:up={s.trend === 'up'} class:down={s.trend === 'down'}>{s.sub}</span>{/if}</div>
	{/each}
</div>
