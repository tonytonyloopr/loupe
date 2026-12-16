<script lang="ts">
	// Email performance from CampaignAnalysis/EmailActivities: hourly rows summed into days and per email.
	import { untrack } from 'svelte';
	import Loading from '../Loading.svelte';
	import ReportError from './ReportError.svelte';
	import Range from './Range.svelte';
	import Stats from '../view/Stats.svelte';
	import Funnel from '../view/Funnel.svelte';
	import Trend from '../view/Trend.svelte';
	import DataTable from '../view/DataTable.svelte';
	import Icon from '../Icon.svelte';
	import { daily, facts, groupBy, names, num, openEmail, sum, type Row } from '#lib/reporting.ts';
	import { fmtNum, fmtPct } from '#lib/format.ts';
	import { strip, type Col } from '#lib/strip.svelte.ts';
	import { download, autoCSV } from '#lib/download.ts';

	let { col, level, filter }: { col?: Col; level: number; filter?: string } = $props();
	let days = $state(30);
	let rows = $state<Row[] | null>(null);
	let capped = $state(false);
	let emails = $state<Map<string, Row>>(new Map());
	let error = $state<unknown>(null);
	let metric = $state<'totalSends' | 'totalOpens' | 'totalClickthroughs'>('totalSends');
	const SELECT = 'emailId,eloquaCampaignId,dateHour,totalSends,totalDelivered,totalOpens,totalClickthroughs,totalBouncebacks,totalHardBouncebacks,totalUnsubscribesbyEmail,totalSpamUnsubscribersByEmail';

	async function load() {
		error = null; rows = null;
		try {
			const r = await facts('OData/CampaignAnalysis/1/EmailActivities', 'dateHour', days, SELECT, filter);
			rows = r.rows; capped = r.capped;
			const top = [...groupBy(r.rows, (x) => String(x.emailId))].sort((a, b) => sum(b[1], 'totalSends') - sum(a[1], 'totalSends')).slice(0, 180).map(([k]) => k);
			emails = await names('OData/CampaignAnalysis/1/EmailAsset', 'emailID', top, 'emailID,emailName,subjectLine');
			if (col) strip.setCount(col.key, `${fmtNum(sum(r.rows, 'totalSends'))} sends`);
		} catch (e) { error = e; }
	}
	$effect(() => { days; filter; untrack(load); });

	const t = $derived.by(() => {
		const R = rows ?? [];
		return { sends: sum(R, 'totalSends'), delivered: sum(R, 'totalDelivered'), opens: sum(R, 'totalOpens'), clicks: sum(R, 'totalClickthroughs'),
			bounces: sum(R, 'totalBouncebacks'), hard: sum(R, 'totalHardBouncebacks'), unsubs: sum(R, 'totalUnsubscribesbyEmail'), spam: sum(R, 'totalSpamUnsubscribersByEmail') };
	});
	const rate = (a: number, b: number) => (b ? a / b : 0);
	const series = $derived(daily(rows ?? [], 'dateHour', (r) => num(r[metric]), days));
	const byEmail = $derived([...groupBy(rows ?? [], (x) => String(x.emailId))].map(([id, R]) => {
		const sends = sum(R, 'totalSends'), del = sum(R, 'totalDelivered'), op = sum(R, 'totalOpens'), cl = sum(R, 'totalClickthroughs');
		const e = emails.get(id);
		return { emailId: id, email: String(e?.emailName ?? `Email ${id}`), subject: String(e?.subjectLine ?? ''), totalSends: sends,
			deliveryRate: rate(del, sends), openRate: rate(op, del), clickRate: rate(cl, del), clickToOpenRate: rate(cl, op),
			unsubscribes: sum(R, 'totalUnsubscribesbyEmail'), bounces: sum(R, 'totalBouncebacks') };
	}).sort((a, b) => b.totalSends - a.totalSends));
	const METRICS = [['totalSends', 'Sends'], ['totalOpens', 'Opens'], ['totalClickthroughs', 'Clicks']] as const;
</script>

<div class="repbar">
	<Range bind:days />
	<span class="sp"></span>
	{#if rows}<button class="btn sm" onclick={() => download(`email-performance-${days}d.csv`, autoCSV(byEmail))}><Icon name="download" size={13} />CSV</button>{/if}
</div>
{#if error}
	<ReportError {error} retry={load} />
{:else if !rows}
	<Loading />
{:else if !rows.length}
	<div class="empty-note">No email sends in the last {days} days.</div>
{:else}
	<div class="scroll"><div class="repbody">
		{#if capped}<p class="note">This range has more than 20,000 hourly rows, so these totals cover the most recent 20,000. Pick a shorter range for exact numbers.</p>{/if}
		<Stats items={[
			{ label: 'Sent', value: fmtNum(t.sends), sub: `${byEmail.length} emails` },
			{ label: 'Delivered', value: fmtPct(rate(t.delivered, t.sends)), sub: `${fmtNum(t.bounces)} bounced, ${fmtNum(t.hard)} hard` },
			{ label: 'Open rate', value: fmtPct(rate(t.opens, t.delivered)), sub: `${fmtNum(t.opens)} opens` },
			{ label: 'Click rate', value: fmtPct(rate(t.clicks, t.delivered)), sub: `${fmtNum(t.clicks)} clicks` },
			{ label: 'Click to open', value: fmtPct(rate(t.clicks, t.opens)) },
			{ label: 'Unsubscribed', value: fmtNum(t.unsubs), sub: t.spam ? `${fmtNum(t.spam)} marked spam` : 'No spam complaints', trend: t.spam ? 'down' : undefined }
		]} />
		<div class="grid2">
			<div class="card">
				<h5>Per day<span class="sp"></span>
					<span class="seg mini" role="tablist" aria-label="Metric">{#each METRICS as [k, l]}<button role="tab" aria-selected={metric === k} class:on={metric === k} onclick={() => (metric = k)}>{l}</button>{/each}</span>
				</h5>
				<Trend points={series} label={METRICS.find((m) => m[0] === metric)![1]} />
			</div>
			<div class="card"><h5>Funnel <small>opens include machine opens</small></h5>
				<Funnel steps={[{ label: 'Sent', value: t.sends }, { label: 'Delivered', value: t.delivered }, { label: 'Opened', value: t.opens }, { label: 'Clicked', value: t.clicks }]} />
			</div>
		</div>
		<div class="card flush">
			<h5>By email <small>click a row to preview it</small></h5>
			<div class="tablebox"><DataTable rows={byEmail} rowKey={(r) => String(r.emailId)} onrow={(r) => openEmail(level, String(r.emailId), String(r.email))}
				columns={[{ key: 'email', label: 'Email', kind: 'text' }, { key: 'totalSends', label: 'Sent', kind: 'bar' }, { key: 'deliveryRate', label: 'Delivered', kind: 'rate' },
					{ key: 'openRate', label: 'Open rate', kind: 'rate' }, { key: 'clickRate', label: 'Click rate', kind: 'rate' }, { key: 'clickToOpenRate', label: 'Click to open', kind: 'rate' },
					{ key: 'unsubscribes', label: 'Unsubs', kind: 'num' }, { key: 'bounces', label: 'Bounces', kind: 'num' }]} /></div>
		</div>
	</div></div>
{/if}

<style>
	.mini button { height: 22px; font-size: 11px; padding: 0 8px; }
</style>
