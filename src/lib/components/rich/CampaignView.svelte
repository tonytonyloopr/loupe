<script lang="ts">
	// Campaign or program at a glance: when it runs, what it costs, who is on the canvas and where.
	import Stats from '../view/Stats.svelte';
	import Breakdown from '../view/Breakdown.svelte';
	import Meter from '../view/Meter.svelte';
	import Icon from '../Icon.svelte';
	import { fmtDate, fmtMoney, fmtNum, label, toneOf, truthy } from '#lib/format.ts';
	import { strip } from '#lib/strip.svelte.ts';
	type Row = Record<string, unknown>;
	let { data, id, level }: { data: Row; id: string; level: number } = $props();

	const els = $derived(((data.elements as Row[] | undefined) ?? []).filter((e) => e && typeof e === 'object'));
	const kind = (t: unknown) => label(String(t ?? 'Step').replace(/^(Campaign|Program|Canvas)/, '').replace(/(Action|Rule)$/, ''));
	const members = $derived(els.reduce((n, e) => n + (Number(e.memberCount) || 0), 0));
	const errors = $derived(els.reduce((n, e) => n + (Number(e.memberErrorCount) || 0), 0));
	const byType = $derived(Object.entries(els.reduce<Record<string, number>>((a, e) => ((a[kind(e.type)] = (a[kind(e.type)] ?? 0) + 1), a), {}))
		.map(([k, v]) => ({ key: k, label: k, value: v })).sort((a, b) => b.value - a.value));
	const busiest = $derived([...els].filter((e) => Number(e.memberCount) > 0).sort((a, b) => Number(b.memberCount) - Number(a.memberCount)).slice(0, 6)
		.map((e) => ({ key: String(e.id), label: String(e.name || kind(e.type)), sub: kind(e.type), value: Number(e.memberCount), tone: Number(e.memberErrorCount) ? 'bad' : '' })));
	const budget = $derived(Number(data.budgetedCost) || 0);
	const cost = $derived(Number(data.actualCost) || 0);
	const isCampaign = $derived(data.type === 'Campaign');
	const openPerf = () => strip.open(level + 1, { kind: 'campaignReport', title: `Performance · ${data.name}`, crumb: 'Performance', path: 'OData/CampaignAnalysis/1/EmailActivities', method: 'GET', width: 760, props: { id } });
</script>

<div class="pills-row">
	{#if data.currentStatus}<span class="pill {toneOf(data.currentStatus)}">{data.currentStatus}</span>{/if}
	{#if data.campaignType}<span class="chip">{data.campaignType}</span>{/if}
	{#if data.region}<span class="chip">{data.region}</span>{/if}
	{#if data.product}<span class="chip">{data.product}</span>{/if}
	{#if truthy(data.isMemberAllowedReEntry)}<span class="pill nodot">Re-entry allowed</span>{/if}
	{#if truthy(data.isSyncedWithCRM)}<span class="pill nodot">Synced to CRM</span>{/if}
	{#if isCampaign && id}<button class="btn sm perf" onclick={openPerf}><Icon name="chart" size={13} />Performance<Icon name="chev" size={11} /></button>{/if}
</div>

<Stats items={[
	{ label: 'On the canvas now', value: fmtNum(members), sub: errors ? `${fmtNum(errors)} with errors` : 'No errors', trend: errors ? 'down' : undefined },
	{ label: 'Steps', value: fmtNum(els.length), sub: `${byType.length} kinds` },
	...(isCampaign ? [{ label: 'Runs', value: data.startAt ? fmtDate(data.startAt) : 'Not set', sub: data.endAt ? `until ${fmtDate(data.endAt)}` : 'No end date' }] : []),
	...(budget || cost ? [{ label: 'Actual cost', value: fmtMoney(cost), sub: budget ? `of ${fmtMoney(budget)} budget` : 'No budget' }] : [])
]} />

{#if budget}
	<div class="budget"><Meter value={cost} max={budget} tone={cost > budget ? 'bad' : 'ok'} /><span>{cost > budget ? 'Over budget' : `${Math.round((cost / budget) * 100)}% of budget spent`}</span></div>
{/if}

<div class="grid2 below">
	<div class="card"><h5>Where members are <small>by step</small></h5><Breakdown rows={busiest} empty="Nobody is on the canvas right now." /></div>
	<div class="card"><h5>Steps by kind</h5><Breakdown rows={byType} /></div>
</div>

<style>
	.pills-row { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 12px; align-items: center; }
	.perf { margin-left: auto; }
	.budget { display: flex; align-items: center; gap: 12px; margin-top: 12px; font-size: 11.5px; color: var(--muted); }
	.budget :global(.meter) { flex: 1; height: 8px; }
	.below { margin-top: 12px; }
</style>
