<script lang="ts">
	import { fmtNum, fmtPct } from '#lib/format.ts';
	// Each step's bar is relative to the first step; the rate shown is step-to-step.
	let { steps }: { steps: { label: string; value: number }[] } = $props();
	const top = $derived(Math.max(1, steps[0]?.value ?? 1));
</script>

<div class="funnel" role="list">
	{#each steps as s, i (s.label)}
		<div class="fs" role="listitem">
			<div class="fl"><span>{s.label}</span><b>{fmtNum(s.value)}</b>{#if i > 0}<small>{fmtPct(steps[i - 1].value ? s.value / steps[i - 1].value : 0)} of {steps[i - 1].label.toLowerCase()}</small>{/if}</div>
			<div class="fb"><i style:width="{Math.max(0.5, (s.value / top) * 100)}%"></i></div>
		</div>
	{/each}
</div>

<style>
	.funnel { display: flex; flex-direction: column; gap: 12px; }
	.fl { display: flex; align-items: baseline; gap: 8px; font-size: 12px; margin-bottom: 5px; }
	.fl span { color: var(--muted); min-width: 72px; }
	.fl b { font-variant-numeric: tabular-nums; font-weight: 650; }
	.fl small { color: var(--faint); font-size: 11px; margin-left: auto; font-variant-numeric: tabular-nums; }
	.fb { height: 10px; border-radius: 5px; background: rgba(0, 0, 0, 0.05); overflow: hidden; }
	.fb i { display: block; height: 100%; border-radius: 5px; background: var(--accent); }
	.fs:nth-child(2) .fb i { background: color-mix(in srgb, var(--accent) 82%, #fff); }
	.fs:nth-child(3) .fb i { background: color-mix(in srgb, var(--accent) 66%, #fff); }
	.fs:nth-child(4) .fb i { background: color-mix(in srgb, var(--accent) 52%, #fff); }
</style>
