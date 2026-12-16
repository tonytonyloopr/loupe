<script lang="ts">
	// Ranked list: label, bar relative to the largest, value. Rows can open something.
	import Meter from './Meter.svelte';
	import { fmtNum } from '#lib/format.ts';
	interface B { key: string; label: string; value: number; sub?: string; tone?: string }
	let { rows, fmt = fmtNum, onopen, limit = 8, empty = 'Nothing in this range.' }: { rows: B[]; fmt?: (n: number) => string; onopen?: (b: B) => void; limit?: number; empty?: string } = $props();
	let all = $state(false);
	const max = $derived(Math.max(1, ...rows.map((r) => r.value)));
	const shown = $derived(all ? rows : rows.slice(0, limit));
</script>

<div class="bd">
	{#each shown as r (r.key)}
		{#if onopen}
			<button class="bi" onclick={() => onopen(r)}><span class="bl"><b title={r.label}>{r.label}</b>{#if r.sub}<small>{r.sub}</small>{/if}</span><Meter value={r.value} {max} tone={r.tone} /><span class="bv">{fmt(r.value)}</span></button>
		{:else}
			<div class="bi"><span class="bl"><b title={r.label}>{r.label}</b>{#if r.sub}<small>{r.sub}</small>{/if}</span><Meter value={r.value} {max} tone={r.tone} /><span class="bv">{fmt(r.value)}</span></div>
		{/if}
	{:else}
		<div class="none">{empty}</div>
	{/each}
	{#if rows.length > limit}<button class="more" onclick={() => (all = !all)}>{all ? 'Show fewer' : `Show all ${rows.length}`}</button>{/if}
</div>

<style>
	.bd { display: flex; flex-direction: column; }
	.bi { display: grid; grid-template-columns: minmax(0, 1fr) minmax(60px, 34%) 64px; gap: 12px; align-items: center; padding: 7px 8px; margin: 0 -8px; border-radius: 8px; text-align: left; }
	button.bi { transition: background-color 0.15s; }
	@media (hover: hover) and (pointer: fine) { button.bi:hover { background: #f6f9ff; } }
	.bl { min-width: 0; display: flex; flex-direction: column; }
	.bl b { font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
	.bl small { color: var(--faint); font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
	.bv { text-align: right; font-variant-numeric: tabular-nums; font-weight: 600; }
	.none { color: var(--faint); font-size: 12px; padding: 8px 0; }
	.more { align-self: flex-start; color: var(--accent); font-size: 11.5px; font-weight: 600; margin-top: 6px; }
</style>
