<script lang="ts">
	// Two-part share of one total (for example people vs machines). Both parts are labelled in text.
	import { fmtNum, fmtPct } from '#lib/format.ts';
	let { a, b, aLabel, bLabel }: { a: number; b: number; aLabel: string; bLabel: string } = $props();
	const t = $derived(a + b);
</script>

<div class="split">
	<div class="bar" role="img" aria-label="{aLabel} {fmtNum(a)}, {bLabel} {fmtNum(b)}">
		{#if t}<i class="pa" style:flex-grow={a}></i><i class="pb" style:flex-grow={b}></i>{:else}<i class="empty"></i>{/if}
	</div>
	<div class="lg">
		<span><i class="sw pa"></i>{aLabel} <b>{fmtNum(a)}</b> {t ? fmtPct(a / t) : ''}</span>
		<span><i class="sw pb"></i>{bLabel} <b>{fmtNum(b)}</b> {t ? fmtPct(b / t) : ''}</span>
	</div>
</div>

<style>
	.bar { display: flex; gap: 2px; height: 14px; border-radius: 7px; overflow: hidden; }
	.bar i { display: block; min-width: 2px; }
	.pa { background: var(--accent); }
	.pb { background: #b8b8c0; }
	.empty { flex: 1; background: rgba(0, 0, 0, 0.05); }
	.lg { display: flex; flex-wrap: wrap; gap: 6px 20px; margin-top: 8px; font-size: 11.5px; color: var(--muted); }
	.lg b { color: var(--text); font-variant-numeric: tabular-nums; }
	.sw { display: inline-block; width: 8px; height: 8px; border-radius: 2px; margin-right: 6px; vertical-align: 0; }
</style>
