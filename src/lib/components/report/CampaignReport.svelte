<script lang="ts">
	// One campaign's results from CampaignAnalysis: email, forms, pages, web, members, cost.
	import { untrack } from 'svelte';
	import Loading from '../Loading.svelte';
	import ReportError from './ReportError.svelte';
	import Range from './Range.svelte';
	import Stats from '../view/Stats.svelte';
	import Funnel from '../view/Funnel.svelte';
	import Trend from '../view/Trend.svelte';
	import Breakdown from '../view/Breakdown.svelte';
	import Meter from '../view/Meter.svelte';
	import Icon from '../Icon.svelte';
	import { odata, daysBack } from '#lib/api.svelte.ts';
	import { daily, groupBy, names, num, openAsset, openEmail, sum, type Row } from '#lib/reporting.ts';
	import { fmtDate, fmtMoney, fmtNum, fmtPct, toneOf } from '#lib/format.ts';

	let { id, row = null, level, embedded = false }: { id: string; row?: Row | null; level: number; embedded?: boolean } = $props();
	let days = $state(90);
	let info = $state<Row | null>(null);
	let em = $state<Row[] | null>(null);
	let forms = $state<Row[]>([]);
	let pages = $state<Row[]>([]);
	let web = $state<Row[]>([]);
	let mk = $state<Row[]>([]);
	let emailNames = $state<Map<string, Row>>(new Map());
	let error = $state<unknown>(null);
	const C = 'OData/CampaignAnalysis/1/';

	async function load() {
		error = null; em = null;
		const d = daysBack(days);
		try {
			const [c, e, f, l, w, m] = await Promise.all([
				row ? Promise.resolve({ rows: [row] }) : odata<Row>(`${C}Campaign`, { filter: `eloquaCampaignId eq ${id}`, top: 1 }),
				odata<Row>(`${C}EmailActivities`, { filter: `eloquaCampaignId eq ${id} and dateHour gt ${d}`, top: 20000, select: 'emailId,dateHour,totalSends,totalDelivered,totalOpens,totalClickthroughs,totalUnsubscribesbyEmail,totalBouncebacks' }),
				odata<Row>(`${C}FormActivities`, { filter: `eloquaCampaignID eq ${id} and dateHour gt ${d}`, top: 20000 }).catch(() => ({ rows: [] })),
				odata<Row>(`${C}LandingPageActivities`, { filter: `eloquaCampaignId eq ${id} and dateHour gt ${d}`, top: 20000 }).catch(() => ({ rows: [] })),
				odata<Row>(`${C}WebActivities`, { filter: `eloquaCampaignId eq ${id} and dateHour gt ${d}`, top: 20000 }).catch(() => ({ rows: [] })),
				odata<Row>(`${C}MarketingActivities`, { filter: `eloquaCampaignId eq ${id}`, top: 5000 }).catch(() => ({ rows: [] }))
			]);
			info = c.rows[0] ?? null; em = e.rows; forms = f.rows; pages = l.rows; web = w.rows; mk = m.rows;
			emailNames = await names(`${C}EmailAsset`, 'emailID', e.rows.map((x) => String(x.emailId)), 'emailID,emailName');
		} catch (err) { error = err; }
	}
	$effect(() => { id; days; untrack(load); });

	const t = $derived({ sends: sum(em ?? [], 'totalSends'), del: sum(em ?? [], 'totalDelivered'), opens: sum(em ?? [], 'totalOpens'), clicks: sum(em ?? [], 'totalClickthroughs') });
	const subs = $derived(sum(forms, 'totalFormSubmissions'));
	const views = $derived(sum(pages, 'landingPageViews'));
	const visitors = $derived(sum(web, 'totalVisitors'));
	const members = $derived(Math.max(0, ...mk.map((r) => num(r.campaignMembers))));
	const byEmail = $derived([...groupBy(em ?? [], (r) => String(r.emailId))].map(([k, R]) => ({ key: k, label: String(emailNames.get(k)?.emailName ?? `Email ${k}`), value: sum(R, 'totalSends'), sub: `${fmtPct(sum(R, 'totalDelivered') ? sum(R, 'totalOpens') / sum(R, 'totalDelivered') : 0)} opened` })).sort((a, b) => b.value - a.value));
	const series = $derived(daily(em ?? [], 'dateHour', (r) => num(r.totalSends), days));
	const budget = $derived(num(info?.budgetedCost));
	const cost = $derived(num(info?.actualCost));
	const rate = (a: number, b: number) => (b ? a / b : 0);
</script>

<div class:col-scroll={!embedded}>
	<div class="repbar" class:inset={embedded}>
		<Range bind:days />
		<span class="sp"></span>
		{#if !embedded}<button class="btn sm" onclick={() => openAsset(level, 'campaigns', id, String(info?.campaignName ?? `Campaign ${id}`))}><Icon name="flag" size={13} />Canvas<Icon name="chev" size={11} /></button>{/if}
	</div>
	{#if error}<ReportError {error} retry={load} />
	{:else if !em}<Loading />
	{:else}
		<div class:repbody={!embedded} class="cr">
			{#if info}
				<div class="pills-row">
					{#if info.campaignStatus}<span class="pill {toneOf(info.campaignStatus)}">{info.campaignStatus}</span>{/if}
					{#if info.campaignType}<span class="chip">{info.campaignType}</span>{/if}
					{#if info.campaignRegion}<span class="chip">{info.campaignRegion}</span>{/if}
					{#if info.campaignProduct}<span class="chip">{info.campaignProduct}</span>{/if}
					{#if fmtDate(info.campaignStartDate)}<span class="chip">{fmtDate(info.campaignStartDate)} to {fmtDate(info.campaignEndDate) || 'open'}</span>{/if}
					{#if embedded}<button class="btn sm canvas" onclick={() => openAsset(level, 'campaigns', id, String(info?.campaignName ?? `Campaign ${id}`))}><Icon name="flag" size={13} />Canvas<Icon name="chev" size={11} /></button>{/if}
				</div>
			{/if}
			<Stats items={[
				{ label: 'Emails sent', value: fmtNum(t.sends), sub: `${byEmail.length} emails` },
				{ label: 'Open rate', value: fmtPct(rate(t.opens, t.del)), sub: `${fmtPct(rate(t.clicks, t.del))} clicked` },
				{ label: 'Form submissions', value: fmtNum(subs) },
				{ label: 'Page views', value: fmtNum(views), sub: visitors ? `${fmtNum(visitors)} web visitors` : undefined },
				...(members ? [{ label: 'Members', value: fmtNum(members), sub: 'peak' }] : [])
			]} />
			{#if budget || cost}
				<div class="card"><h5>Budget <small>{fmtMoney(cost)} spent of {fmtMoney(budget)}</small></h5><Meter value={cost} max={budget || cost} tone={budget && cost > budget ? 'bad' : 'ok'} /></div>
			{/if}
			{#if t.sends}
				<div class="grid2">
					<div class="card"><h5>Sends per day</h5><Trend points={series} label="Sends" height={96} /></div>
					<div class="card"><h5>Funnel</h5><Funnel steps={[{ label: 'Sent', value: t.sends }, { label: 'Delivered', value: t.del }, { label: 'Opened', value: t.opens }, { label: 'Clicked', value: t.clicks }]} /></div>
				</div>
				<div class="card"><h5>Emails in this campaign</h5><Breakdown rows={byEmail} onopen={(b) => openEmail(level, b.key, b.label)} limit={6} /></div>
			{:else}
				<p class="lede">This campaign sent no email in the last {days} days.</p>
			{/if}
		</div>
	{/if}
</div>

<style>
	.col-scroll { flex: 1; min-height: 0; overflow: auto; }
	.inset { padding: 0 0 12px; border: 0; }
	.cr { display: flex; flex-direction: column; gap: 12px; }
	.pills-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
	.canvas { margin-left: auto; }
	.card :global(.meter) { height: 8px; }
</style>
