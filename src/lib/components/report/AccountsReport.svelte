<script lang="ts">
	// Account engagement: AccountActivity/AccountEngagement joined to account names.
	import { untrack } from 'svelte';
	import Loading from '../Loading.svelte';
	import ReportError from './ReportError.svelte';
	import Stats from '../view/Stats.svelte';
	import Breakdown from '../view/Breakdown.svelte';
	import DataTable from '../view/DataTable.svelte';
	import Icon from '../Icon.svelte';
	import { names, num, type Row } from '#lib/reporting.ts';
	import { odata } from '#lib/api.svelte.ts';
	import { fmtNum } from '#lib/format.ts';
	import { strip, type Col } from '#lib/strip.svelte.ts';
	import { download, autoCSV } from '#lib/download.ts';

	let { col }: { col: Col; level: number } = $props();
	let rows = $state<Row[] | null>(null);
	let error = $state<unknown>(null);
	let order = $state<'engagementScore desc' | 'engagedContacts desc'>('engagementScore desc');

	async function load() {
		error = null; rows = null;
		try {
			const r = await odata<Row>('OData/AccountActivity/1/AccountEngagement', { orderby: order, top: 500, count: true });
			const n = await names('OData/AccountActivity/1/Account', 'accountId', r.rows.map((x) => String(x.accountId)), 'accountId,accountName,accountSource');
			rows = r.rows.map((x) => {
				const score = num(x.engagementScore), prev = num(x.engagementScorePrev);
				return { accountId: x.accountId, account: String(n.get(String(x.accountId))?.accountName ?? `Account ${x.accountId}`), engagementScore: score,
					change: score - prev, engagedContacts: num(x.engagedContacts), reachableContacts: num(x.reachableContacts), accountContacts: num(x.accountContacts) };
			});
			strip.setCount(col.key, r.count != null ? `${fmtNum(r.count)} accounts` : `${r.rows.length} accounts`);
		} catch (e) { error = e; }
	}
	$effect(() => { order; untrack(load); });

	const rising = $derived((rows ?? []).filter((r) => Number(r.change) > 0).sort((a, b) => Number(b.change) - Number(a.change)));
	const cooling = $derived((rows ?? []).filter((r) => Number(r.change) < 0).sort((a, b) => Number(a.change) - Number(b.change)));
	const avg = $derived(rows?.length ? rows.reduce((a, r) => a + Number(r.engagementScore), 0) / rows.length : 0);
	const fmtScore = (n: number) => n.toFixed(1);
	const delta = (n: number) => `${n > 0 ? '+' : ''}${n.toFixed(1)}`;
</script>

<div class="repbar">
	<div class="seg" role="tablist" aria-label="Rank by">
		<button role="tab" aria-selected={order === 'engagementScore desc'} class:on={order === 'engagementScore desc'} onclick={() => (order = 'engagementScore desc')}>By score</button>
		<button role="tab" aria-selected={order === 'engagedContacts desc'} class:on={order === 'engagedContacts desc'} onclick={() => (order = 'engagedContacts desc')}>By engaged contacts</button>
	</div>
	<span class="sp"></span>{#if rows}<button class="btn sm" onclick={() => download('account-engagement.csv', autoCSV(rows ?? []))}><Icon name="download" size={13} />CSV</button>{/if}
</div>
{#if error}<ReportError {error} retry={load} />
{:else if !rows}<Loading />
{:else if !rows.length}<div class="empty-note">No account engagement scores yet. They appear once accounts are linked to contacts.</div>
{:else}
	<div class="scroll"><div class="repbody">
		<Stats items={[
			{ label: 'Accounts scored', value: fmtNum(rows.length) },
			{ label: 'Average score', value: fmtScore(avg) },
			{ label: 'Rising', value: fmtNum(rising.length), sub: 'score went up', trend: 'up' },
			{ label: 'Cooling off', value: fmtNum(cooling.length), sub: 'score went down', trend: cooling.length ? 'down' : undefined }
		]} />
		<div class="grid2">
			<div class="card"><h5>Rising</h5><Breakdown rows={rising.map((r) => ({ key: String(r.accountId), label: String(r.account), value: Number(r.change), sub: `score ${fmtScore(Number(r.engagementScore))}`, tone: 'ok' }))} fmt={delta} limit={6} empty="No account went up." /></div>
			<div class="card"><h5>Cooling off</h5><Breakdown rows={cooling.map((r) => ({ key: String(r.accountId), label: String(r.account), value: -Number(r.change), sub: `score ${fmtScore(Number(r.engagementScore))}`, tone: 'bad' }))} fmt={(n) => delta(-n)} limit={6} empty="No account went down." /></div>
		</div>
		<div class="card flush"><h5>All accounts</h5><div class="tablebox"><DataTable {rows} rowKey={(r) => String(r.accountId)}
			columns={[{ key: 'account', label: 'Account', kind: 'text' }, { key: 'engagementScore', label: 'Score', kind: 'bar' }, { key: 'change', label: 'Change', kind: 'num', get: (r) => Number(Number(r.change).toFixed(1)) },
				{ key: 'engagedContacts', label: 'Engaged', kind: 'num' }, { key: 'reachableContacts', label: 'Reachable', kind: 'num' }, { key: 'accountContacts', label: 'Contacts', kind: 'num' }]} /></div></div>
	</div></div>
{/if}
