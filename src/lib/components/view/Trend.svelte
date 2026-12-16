<script lang="ts">
	// One series over time: an area line with a crosshair readout on hover or keyboard focus.
	import { fmtNum } from '#lib/format.ts';
	let { points, label = 'Value', height = 120, fmt = fmtNum }: { points: { key: string; v: number }[]; label?: string; height?: number; fmt?: (n: number) => string } = $props();
	const W = 600;
	let hover = $state<number | null>(null);
	let svg = $state<SVGSVGElement>();
	const max = $derived(Math.max(1, ...points.map((p) => p.v)));
	const x = (i: number) => (points.length < 2 ? W / 2 : (i / (points.length - 1)) * W);
	const y = (v: number) => height - 4 - (v / max) * (height - 16);
	const line = $derived(points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(''));
	const area = $derived(points.length ? `${line}L${x(points.length - 1)},${height}L${x(0)},${height}Z` : '');
	const DAY = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
	const nice = (k: string) => { const d = new Date(`${k}T12:00:00`); return isNaN(+d) ? k : DAY.format(d); };
	function move(e: PointerEvent) {
		if (!svg || !points.length) return;
		const r = svg.getBoundingClientRect();
		hover = Math.round(((e.clientX - r.left) / r.width) * (points.length - 1));
		hover = Math.max(0, Math.min(points.length - 1, hover));
	}
	function key(e: KeyboardEvent) {
		if (!points.length) return;
		if (e.key === 'ArrowRight') hover = Math.min(points.length - 1, (hover ?? -1) + 1);
		else if (e.key === 'ArrowLeft') hover = Math.max(0, (hover ?? points.length) - 1);
	}
	const total = $derived(points.reduce((a, p) => a + p.v, 0));
</script>

<div class="trend">
	<div class="read">
		{#if hover != null && points[hover]}<b>{fmt(points[hover].v)}</b><span>{label} on {nice(points[hover].key)}</span>
		{:else}<b>{fmt(total)}</b><span>{label}, {points.length} days</span>{/if}
	</div>
 <svg bind:this={svg} viewBox="0 0 {W} {height}" preserveAspectRatio="none" style:height="{height}px" role="slider" tabindex="0"
		aria-label="{label} per day, {points.length} days, peak {fmt(max)}. Use the arrow keys to read each day." aria-valuemin={0} aria-valuemax={Math.max(0, points.length - 1)}
		aria-valuenow={hover ?? 0} aria-valuetext={hover != null && points[hover] ? `${nice(points[hover].key)}: ${fmt(points[hover].v)}` : `Total ${fmt(total)}`} onpointermove={move} onpointerleave={() => (hover = null)} onkeydown={key} onblur={() => (hover = null)}>
		<line x1="0" x2={W} y1={height - 0.5} y2={height - 0.5} class="base" />
		{#if points.length}
			<path d={area} class="area" />
			<path d={line} class="ln" vector-effect="non-scaling-stroke" />
			{#if hover != null}
				<line x1={x(hover)} x2={x(hover)} y1="0" y2={height} class="cross" vector-effect="non-scaling-stroke" />
			{/if}
		{/if}
	</svg>
	{#if hover != null && points[hover]}<span class="dot" style:left="{(x(hover) / W) * 100}%" style:top="{y(points[hover].v)}px"></span>{/if}
	<div class="ax"><span>{points[0] ? nice(points[0].key) : ''}</span><span>{points.length > 1 ? nice(points[points.length - 1].key) : ''}</span></div>
</div>

<style>
	.trend { position: relative; }
	.read { display: flex; align-items: baseline; gap: 8px; margin-bottom: 8px; min-height: 22px; }
	.read b { font-size: 17px; font-weight: 650; font-variant-numeric: tabular-nums; letter-spacing: -0.01em; }
	.read span { color: var(--muted); font-size: 11.5px; }
	svg { width: 100%; display: block; overflow: visible; outline: none; touch-action: none; }
	svg:focus-visible { box-shadow: 0 0 0 2px var(--accent); border-radius: 4px; }
	.base { stroke: var(--line-2); stroke-width: 1; }
	.area { fill: var(--accent-soft); }
	.ln { fill: none; stroke: var(--accent); stroke-width: 2; stroke-linejoin: round; }
	.cross { stroke: var(--faint); stroke-width: 1; stroke-dasharray: 3 3; }
	.dot { position: absolute; width: 9px; height: 9px; margin: 30px 0 0 -4.5px; border-radius: 50%; background: var(--accent); box-shadow: 0 0 0 2px #fff; transform: translateY(-50%); pointer-events: none; }
	.ax { display: flex; justify-content: space-between; font-size: 10.5px; color: var(--faint); margin-top: 6px; font-variant-numeric: tabular-nums; }
</style>
