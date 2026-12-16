<script lang="ts">
	// Opens and clicks made by privacy proxies and link scanners, set against the ones people made.
	// Eloqua counts these separately as EmailAutoOpen and EmailAutoClick.
	import { untrack } from 'svelte';
	import Loading from '../Loading.svelte';
	import ReportError from './ReportError.svelte';
	import Range from './Range.svelte';
	import Split from '../view/Split.svelte';
	import Stats from '../view/Stats.svelte';
	import { countOf } from '#lib/reporting.ts';
	import { daysBack } from '#lib/api.svelte.ts';
	import { fmtNum, fmtPct } from '#lib/format.ts';
	import { strip, type Col } from '#lib/strip.svelte.ts';

	let { col }: { col: Col; level: number } = $props();
	let days = $state(30);
	let c = $state<{ open: number; autoOpen: number; click: number; autoClick: number; atLeast: boolean } | null>(null);
	let error = $state<unknown>(null);
	const A = 'OData/ActivityDetails/1/';

	async function load() {
		error = null; c = null;
		const d = daysBack(days);
		try {
			const [o, ao, k, ak] = await Promise.all([
				countOf(`${A}EmailOpen`, `openDateHour gt ${d}`), countOf(`${A}EmailAutoOpen`, `openDateHour gt ${d}`),
				countOf(`${A}EmailClickthrough`, `clickDateHour gt ${d}`), countOf(`${A}EmailAutoClick`, `clickDateHour gt ${d}`)
			]);
			c = { open: o.n, autoOpen: ao.n, click: k.n, autoClick: ak.n, atLeast: [o, ao, k, ak].some((x) => x.atLeast) };
			strip.setCount(col.key, c.open + c.autoOpen ? `${fmtPct(c.autoOpen / (c.open + c.autoOpen))} machine opens` : '');
		} catch (e) { error = e; }
	}
	$effect(() => { days; untrack(load); });
	const share = (a: number, b: number) => (a + b ? b / (a + b) : 0);
</script>

<div class="repbar"><Range bind:days /></div>
{#if error}<ReportError {error} retry={load} />
{:else if !c}<Loading />
{:else}
	<div class="scroll"><div class="repbody">
		<p class="lede">Apple Mail Privacy Protection and corporate link scanners open and click emails before a person does. Eloqua records those as <b>auto opens</b> and <b>auto clicks</b>, apart from the activity people create. This is how much of your engagement in the last {days} days was machines.</p>
		<Stats items={[
			{ label: 'Machine share of opens', value: fmtPct(share(c.open, c.autoOpen)), sub: `${fmtNum(c.autoOpen)} auto opens` },
			{ label: 'Machine share of clicks', value: fmtPct(share(c.click, c.autoClick)), sub: `${fmtNum(c.autoClick)} auto clicks` },
			{ label: 'Opens by people', value: fmtNum(c.open) },
			{ label: 'Clicks by people', value: fmtNum(c.click) }
		]} />
		<div class="card"><h5>Opens</h5><Split a={c.open} b={c.autoOpen} aLabel="People" bLabel="Machines" /></div>
		<div class="card"><h5>Clicks</h5><Split a={c.click} b={c.autoClick} aLabel="People" bLabel="Machines" /></div>
		{#if c.atLeast}<p class="note">Some counts reached the 20,000-row page limit, so they are lower bounds. Pick a shorter range for exact numbers.</p>{/if}
	</div></div>
{/if}
