<script lang="ts">
	// Draws a campaign or program canvas from the API's own data: every step at its
	// saved position, with arrows along outputTerminals -> connectedId.
	type Row = Record<string, unknown>;
	let { steps }: { steps: Row[] } = $props();

	const W = 168, H = 48;
	const kindOf = (t: string) =>
		/Segment|Feeder|Listener|Form|Entry/i.test(t) ? 'entry'
		: /Email/i.test(t) ? 'email'
		: /Wait/i.test(t) ? 'wait'
		: /Rule|Split|Decision|Compare|Check/i.test(t) ? 'decision'
		: 'action';
	const LABEL: Record<string, string> = { entry: 'Entry', email: 'Email', wait: 'Wait', decision: 'Decision', action: 'Action' };
	const pretty = (t: string) => t.replace(/^(Campaign|Canvas|Program)/, '').replace(/([a-z])([A-Z])/g, '$1 $2');

	const nodes = $derived(steps
		.filter((s) => s && typeof s === 'object' && s.position)
		.map((s) => {
			const p = s.position as Row;
			return { id: String(s.id), name: String(s.name ?? ''), type: String(s.type ?? ''), kind: kindOf(String(s.type ?? '')),
				x: Number(p.x) || 0, y: Number(p.y) || 0, members: s.memberCount != null ? Number(s.memberCount) : null,
				to: ((s.outputTerminals as Row[] | undefined) ?? []).map((o) => ({ id: String(o.connectedId), term: String(o.terminalType ?? '') })) };
		}));
	const byId = $derived(new Map(nodes.map((n) => [n.id, n])));
	const box = $derived.by(() => {
		if (!nodes.length) return { x: 0, y: 0, w: 1, h: 1 };
		const xs = nodes.map((n) => n.x), ys = nodes.map((n) => n.y);
		const x = Math.min(...xs) - 24, y = Math.min(...ys) - 24;
		return { x, y, w: Math.max(...xs) - x + W + 24, h: Math.max(...ys) - y + H + 24 };
	});
	const edges = $derived(nodes.flatMap((n) => n.to.map((t) => ({ from: n, to: byId.get(t.id), term: t.term })).filter((e) => e.to)));
	const path = (a: { x: number; y: number }, b: { x: number; y: number }) => {
		const x1 = a.x + W / 2, y1 = a.y + H, x2 = b.x + W / 2, y2 = b.y;
		const dy = Math.max(30, Math.abs(y2 - y1) / 2);
		return `M${x1},${y1} C${x1},${y1 + dy} ${x2},${y2 - dy} ${x2},${y2}`;
	};
	const kinds = $derived([...new Set(nodes.map((n) => n.kind))]);
	const clip = (s: string, n = 22) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
</script>

{#if nodes.length}
	<div class="legend" data-anim>
		{#each kinds as k}<span class="lg {k}"><i></i>{LABEL[k]}</span>{/each}
		<span class="cnt">{nodes.length} steps · {edges.length} connections</span>
	</div>
	<div class="canvas" data-anim>
		<svg viewBox="{box.x} {box.y} {box.w} {box.h}" style:min-width="{Math.min(box.w * 0.75, 1400)}px" role="img" aria-label="Canvas with {nodes.length} steps">
			<defs><marker id="arr" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#aeaeb2" /></marker></defs>
			{#each edges as e, i (i)}
				<path class="edge" class:no={/no/i.test(e.term)} d={path(e.from, e.to!)} marker-end="url(#arr)" />
			{/each}
			{#each nodes as n (n.id)}
				<g class="node {n.kind}" transform="translate({n.x},{n.y})">
					<title>{n.name || pretty(n.type)} ({pretty(n.type)}){n.members != null ? `, ${n.members} members` : ''}</title>
					<rect width={W} height={H} rx="10" />
					<rect class="band" width="5" height={H} rx="2.5" />
					<text x="16" y="20" class="nm">{clip(n.name || pretty(n.type))}</text>
					<text x="16" y="36" class="tp">{clip(pretty(n.type), 18)}{n.members != null ? ` · ${n.members}` : ''}</text>
				</g>
			{/each}
		</svg>
	</div>
{:else}
	<div class="note">This canvas has no steps with positions at this depth.</div>
{/if}

<style>
	.legend { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; font-size: 11.5px; color: var(--muted); margin-bottom: 12px; }
	.lg { display: inline-flex; align-items: center; gap: 6px; }
	.lg i { width: 9px; height: 9px; border-radius: 3px; background: var(--k); }
	.cnt { margin-left: auto; color: var(--faint); font-variant-numeric: tabular-nums; }
	.canvas { border: 1px solid var(--line); border-radius: 12px; background: var(--panel-2) radial-gradient(circle, #d8d8dc 1px, transparent 1px) 0 0 / 18px 18px; overflow: auto; padding: 8px; }
	svg { display: block; width: 100%; height: auto; }
	.edge { fill: none; stroke: #aeaeb2; stroke-width: 1.6; }
	.edge.no { stroke-dasharray: 5 4; }
	.node rect { fill: #fff; stroke: var(--line); }
	.node .band { fill: var(--k); stroke: none; }
	.nm { font: 600 12px var(--font, system-ui); fill: #1c1c1e; }
	.tp { font: 10.5px var(--font, system-ui); fill: #8e8e93; }
	.entry, .lg.entry { --k: #34c759; }
	.email, .lg.email { --k: #0a84ff; }
	.wait, .lg.wait { --k: #8e8e93; }
	.decision, .lg.decision { --k: #ff9500; }
	.action, .lg.action { --k: #af52de; }
</style>
