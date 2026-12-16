<script lang="ts">
	// A segment is a stack of lists and filters, each included or excluded. Show the stack.
	import Meter from '../view/Meter.svelte';
	import { fmtNum, fmtStamp, truthy } from '#lib/format.ts';
	type Row = Record<string, unknown>;
	let { data }: { data: Row } = $props();
	const parts = $derived(((data.elements as Row[] | undefined) ?? []).map((e) => {
		const inner = (e.list ?? e.filter ?? e.segment ?? {}) as Row;
		return {
			id: String(e.id), inc: truthy(e.isIncluded ?? 'true'), count: Number(e.count ?? inner.count ?? 0),
			name: String(inner.name ?? `Element ${e.id}`), kind: String(inner.type ?? e.type ?? '').replace(/^Contact/, '').replace(/SegmentElement$/, ''),
			calc: e.lastCalculatedAt, scope: inner.scope
		};
	}));
	const max = $derived(Math.max(1, ...parts.map((p) => p.count)));
	const inc = $derived(parts.filter((p) => p.inc));
	const exc = $derived(parts.filter((p) => !p.inc));
</script>

{#if truthy(data.isStale)}<p class="note stale">Counts are stale. Eloqua recalculates when someone opens the segment or a campaign uses it.</p>{/if}

{#snippet group(title: string, rows: typeof parts, tone: string)}
	<div class="sect">{title} · {rows.length}</div>
	{#each rows as p (p.id)}
		<div class="part {tone}">
			<span class="sign" aria-hidden="true">{tone === 'inc' ? '+' : '−'}</span>
			<div class="body">
				<div class="top"><b title={p.name}>{p.name}</b><span class="n">{fmtNum(p.count)}</span></div>
				<Meter value={p.count} {max} tone={tone === 'exc' ? 'bad' : ''} />
				<small>{p.kind || 'Element'}{p.scope ? ` · ${p.scope}` : ''}{p.calc ? ` · counted ${fmtStamp(p.calc)}` : ''}</small>
			</div>
		</div>
	{:else}
		<p class="lede">None.</p>
	{/each}
{/snippet}

{@render group('Included', inc, 'inc')}
{#if exc.length}{@render group('Excluded', exc, 'exc')}{/if}

<style>
	.stale { background: #fff8eb; border-color: #f6e1b8; margin-bottom: 4px; }
	.part { display: flex; gap: 12px; padding: 12px 14px; border: 1px solid var(--line); border-radius: 10px; margin-bottom: 8px; background: #fff; }
	.sign { width: 22px; height: 22px; border-radius: 6px; display: grid; place-items: center; font-weight: 700; flex: 0 0 auto; background: #e9f8ee; color: #1d7a3a; }
	.exc .sign { background: #ffeceb; color: #c4271d; }
	.body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
	.top { display: flex; gap: 12px; align-items: baseline; }
	.top b { flex: 1; min-width: 0; font-weight: 550; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
	.n { font-variant-numeric: tabular-nums; font-weight: 650; }
	small { color: var(--faint); font-size: 11px; }
</style>
