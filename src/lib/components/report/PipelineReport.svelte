<script lang="ts">
	// Opportunities from OpportunityAnalysis/Opportunity: pipeline by stage and the deals behind it.
	import { untrack } from 'svelte';
	import Loading from '../Loading.svelte';
	import ReportError from './ReportError.svelte';
	import Stats from '../view/Stats.svelte';
	import Breakdown from '../view/Breakdown.svelte';
	import DataTable from '../view/DataTable.svelte';
	import Icon from '../Icon.svelte';
	import { groupBy, num, sum, type Row } from '#lib/reporting.ts';
	import { odata } from '#lib/api.svelte.ts';
	import { fmtMoney, fmtNum } from '#lib/format.ts';
	import { openContact } from '#lib/flows.ts';
	import { strip, type Col } from '#lib/strip.svelte.ts';
	import { download, autoCSV } from '#lib/download.ts';

	let { col, level }: { col: Col; level: number } = $props();
	let rows = $state<Row[] | null>(null);
	let total = $state<number | null>(null);
	let error = $state<unknown>(null);

	async function load() {
		error = null; rows = null;
		try {
			const r = await odata<Row>('OData/OpportunityAnalysis/1/Opportunity', { orderby: 'createdDate desc', top: 5000, count: true,
				select: 'opportunityID,opportunityName,stage,stageStatus,totalOpportunityAmount,territory,createdDate,opportunityClosedDateHour,primaryContactID,crmCampaignID' });
			rows = r.rows; total = r.count;
			strip.setCount(col.key, `${fmtNum(r.count ?? r.rows.length)} opportunities`);
		} catch (e) { error = e; }
	}
	$effect(() => { untrack(load); });

	const amount = $derived(sum(rows ?? [], 'totalOpportunityAmount'));
	const byStage = $derived([...groupBy(rows ?? [], (r) => String(r.stage || 'No stage'))].map(([k, R]) => ({ key: k, label: k, value: sum(R, 'totalOpportunityAmount'), sub: `${R.length} deals` })).sort((a, b) => b.value - a.value));
	const byStatus = $derived([...groupBy(rows ?? [], (r) => String(r.stageStatus || 'Unknown'))].map(([k, R]) => ({ key: k, label: k, value: R.length, sub: fmtMoney(sum(R, 'totalOpportunityAmount')) })).sort((a, b) => b.value - a.value));
	const byTerritory = $derived([...groupBy(rows ?? [], (r) => String(r.territory || 'No territory'))].map(([k, R]) => ({ key: k, label: k, value: sum(R, 'totalOpportunityAmount'), sub: `${R.length} deals` })).sort((a, b) => b.value - a.value));
	const biggest = $derived(Math.max(0, ...(rows ?? []).map((r) => num(r.totalOpportunityAmount))));
</script>

<div class="repbar"><span class="lede">Opportunities reach Eloqua from your CRM integration.</span><span class="sp"></span>{#if rows}<button class="btn sm" onclick={() => download('opportunities.csv', autoCSV(rows ?? []))}><Icon name="download" size={13} />CSV</button>{/if}</div>
{#if error}<ReportError {error} retry={load} />
{:else if !rows}<Loading />
{:else if !rows.length}<div class="empty-note">No opportunities. Connect a CRM integration to bring them in.</div>
{:else}
	<div class="scroll"><div class="repbody">
		{#if total != null && total > rows.length}<p class="note">Showing the newest {fmtNum(rows.length)} of {fmtNum(total)} opportunities.</p>{/if}
		<Stats items={[
			{ label: 'Pipeline', value: fmtMoney(amount), sub: `${fmtNum(rows.length)} deals` },
			{ label: 'Average deal', value: fmtMoney(rows.length ? amount / rows.length : 0) },
			{ label: 'Largest deal', value: fmtMoney(biggest) },
			{ label: 'Stages', value: fmtNum(byStage.length) }
		]} />
		<div class="grid2">
			<div class="card"><h5>Amount by stage</h5><Breakdown rows={byStage} fmt={fmtMoney} /></div>
			<div class="card"><h5>Deals by status</h5><Breakdown rows={byStatus} /></div>
		</div>
		<div class="card"><h5>Amount by territory</h5><Breakdown rows={byTerritory} fmt={fmtMoney} limit={6} /></div>
		<div class="card flush"><h5>Opportunities <small>click to open the primary contact</small></h5><div class="tablebox"><DataTable {rows} rowKey={(r) => String(r.opportunityID)}
			onrow={(r) => r.primaryContactID && openContact(level, String(r.primaryContactID))}
			columns={[{ key: 'opportunityName', label: 'Opportunity', kind: 'text' }, { key: 'stage', label: 'Stage', kind: 'text' }, { key: 'stageStatus', label: 'Status', kind: 'status' },
				{ key: 'totalOpportunityAmount', label: 'Amount', kind: 'bar' }, { key: 'territory', label: 'Territory', kind: 'text' }, { key: 'createdDate', label: 'Created', kind: 'date' }, { key: 'opportunityClosedDateHour', label: 'Closed', kind: 'date' }]} /></div></div>
	</div></div>
{/if}
