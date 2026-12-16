<script lang="ts">
	// Bounces from ActivityDetails/EmailBounceback: hard vs soft, the SMTP codes and the emails behind them.
	import { untrack } from 'svelte';
	import Loading from '../Loading.svelte';
	import ReportError from './ReportError.svelte';
	import Range from './Range.svelte';
	import Stats from '../view/Stats.svelte';
	import Trend from '../view/Trend.svelte';
	import Split from '../view/Split.svelte';
	import Breakdown from '../view/Breakdown.svelte';
	import DataTable from '../view/DataTable.svelte';
	import Icon from '../Icon.svelte';
	import { daily, facts, groupBy, names, openEmail, type Row } from '#lib/reporting.ts';
	import { fmtNum, fmtPct, truthy } from '#lib/format.ts';
	import { openContact } from '#lib/flows.ts';
	import { strip, type Col } from '#lib/strip.svelte.ts';
	import { download, autoCSV } from '#lib/download.ts';

	let { col, level }: { col: Col; level: number } = $props();
	let days = $state(30);
	let rows = $state<Row[] | null>(null);
	let capped = $state(false);
	let emails = $state<Map<string, Row>>(new Map());
	let error = $state<unknown>(null);

	async function load() {
		error = null; rows = null;
		try {
			const r = await facts('OData/ActivityDetails/1/EmailBounceback', 'bounceBackDateHour', days,
				'emailBouncebackId,contactID,emailID,bounceBackDateHour,isHardBounceback,smtpErrorCode,smtpReplyCode,bounceBackMessage,firstBounceback');
			rows = r.rows; capped = r.capped;
			const top = [...groupBy(r.rows, (x) => String(x.emailID))].sort((a, b) => b[1].length - a[1].length).slice(0, 90).map(([k]) => k);
			emails = await names('OData/ActivityDetails/1/EmailAsset', 'emailID', top, 'emailID,emailName');
			strip.setCount(col.key, `${fmtNum(r.rows.length)}${r.capped ? '+' : ''} bounces`);
		} catch (e) { error = e; }
	}
	$effect(() => { days; untrack(load); });

	const hard = $derived((rows ?? []).filter((r) => truthy(r.isHardBounceback)).length);
	const soft = $derived((rows ?? []).length - hard);
	const contacts = $derived(new Set((rows ?? []).map((r) => r.contactID)).size);
	const code = (r: Row) => String(r.smtpErrorCode || r.smtpReplyCode || 'No code');
	const byCode = $derived([...groupBy(rows ?? [], code)].map(([k, R]) => ({ key: k, label: k, value: R.length, sub: String(R[0].bounceBackMessage ?? '').slice(0, 90), tone: R.some((x) => truthy(x.isHardBounceback)) ? 'bad' : 'warn' })).sort((a, b) => b.value - a.value));
	const byEmail = $derived([...groupBy(rows ?? [], (r) => String(r.emailID))].map(([k, R]) => ({ key: k, label: String(emails.get(k)?.emailName ?? `Email ${k}`), value: R.length, sub: `${R.filter((x) => truthy(x.isHardBounceback)).length} hard` })).sort((a, b) => b.value - a.value));
	const series = $derived(daily(rows ?? [], 'bounceBackDateHour', () => 1, days));
	const recent = $derived((rows ?? []).slice(0, 300).map((r) => ({ when: r.bounceBackDateHour, kind: truthy(r.isHardBounceback) ? 'Hard' : 'Soft', code: code(r), message: r.bounceBackMessage, email: emails.get(String(r.emailID))?.emailName ?? `Email ${r.emailID}`, contactID: r.contactID })));
</script>

<div class="repbar"><Range bind:days /><span class="sp"></span>{#if rows}<button class="btn sm" onclick={() => download(`bounces-${days}d.csv`, autoCSV(rows ?? []))}><Icon name="download" size={13} />CSV</button>{/if}</div>
{#if error}<ReportError {error} retry={load} />
{:else if !rows}<Loading />
{:else if !rows.length}<div class="empty-note">No bounces in the last {days} days. Your list is in good shape.</div>
{:else}
	<div class="scroll"><div class="repbody">
		{#if capped}<p class="note">More than 20,000 bounces in this range. Showing the most recent 20,000.</p>{/if}
		<Stats items={[
			{ label: 'Bounces', value: fmtNum(rows.length), sub: `${fmtNum(contacts)} contacts` },
			{ label: 'Hard', value: fmtNum(hard), sub: fmtPct(hard / rows.length), trend: hard ? 'down' : undefined },
			{ label: 'Soft', value: fmtNum(soft), sub: fmtPct(soft / rows.length) },
			{ label: 'Distinct codes', value: fmtNum(byCode.length) }
		]} />
		<div class="card"><h5>Hard vs soft</h5><Split a={soft} b={hard} aLabel="Soft (retry later)" bLabel="Hard (address is dead)" /></div>
		<div class="grid2">
			<div class="card"><h5>Per day</h5><Trend points={series} label="Bounces" /></div>
			<div class="card"><h5>SMTP codes</h5><Breakdown rows={byCode} limit={6} /></div>
		</div>
		<div class="card"><h5>Emails that bounced most</h5><Breakdown rows={byEmail} limit={6} onopen={(b) => openEmail(level, b.key, b.label)} /></div>
		<div class="card flush"><h5>Recent bounces <small>click to open the contact</small></h5><div class="tablebox"><DataTable rows={recent} onrow={(r) => r.contactID && openContact(level, String(r.contactID))}
			columns={[{ key: 'when', label: 'When', kind: 'stamp' }, { key: 'kind', label: 'Type', kind: 'status' }, { key: 'code', label: 'Code', kind: 'mono' }, { key: 'email', label: 'Email', kind: 'text' }, { key: 'message', label: 'Message', kind: 'text' }, { key: 'contactID', label: 'Contact', kind: 'id' }]} /></div></div>
	</div></div>
{/if}
