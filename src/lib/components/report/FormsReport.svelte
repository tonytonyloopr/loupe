<script lang="ts">
	// Form performance from FormSubmission/FormSubmissionActivities.
	import { untrack } from 'svelte';
	import Loading from '../Loading.svelte';
	import ReportError from './ReportError.svelte';
	import Range from './Range.svelte';
	import Stats from '../view/Stats.svelte';
	import Trend from '../view/Trend.svelte';
	import Breakdown from '../view/Breakdown.svelte';
	import DataTable from '../view/DataTable.svelte';
	import Icon from '../Icon.svelte';
	import { daily, facts, groupBy, names, num, openAsset, sum, type Row } from '#lib/reporting.ts';
	import { fmtNum, fmtPct } from '#lib/format.ts';
	import { strip, type Col } from '#lib/strip.svelte.ts';
	import { download, autoCSV } from '#lib/download.ts';

	let { col, level }: { col: Col; level: number } = $props();
	let days = $state(30);
	let rows = $state<Row[] | null>(null);
	let capped = $state(false);
	let forms = $state<Map<string, Row>>(new Map());
	let error = $state<unknown>(null);

	async function load() {
		error = null; rows = null;
		try {
			const r = await facts('OData/FormSubmission/1/FormSubmissionActivities', 'formSubmissionDateHour', days,
				'formID,totalFormsSubmissions,fieldsCompletionRate,numberofFields,formCompletedFields,formSubmissionDateHour,landingPageID,eloquaCampaignID');
			rows = r.rows; capped = r.capped;
			forms = await names('OData/FormSubmission/1/FormAsset', 'formID', r.rows.map((x) => String(x.formID)), 'formID,formName,isArchived,formExpired');
			strip.setCount(col.key, `${fmtNum(sum(r.rows, 'totalFormsSubmissions'))} submissions`);
		} catch (e) { error = e; }
	}
	$effect(() => { days; untrack(load); });

	const byForm = $derived([...groupBy(rows ?? [], (x) => String(x.formID))].map(([id, R]) => {
		const subs = sum(R, 'totalFormsSubmissions');
		const weighted = R.reduce((a, r) => a + num(r.fieldsCompletionRate) * num(r.totalFormsSubmissions), 0);
		return { formID: id, form: String(forms.get(id)?.formName ?? `Form ${id}`), totalFormsSubmissions: subs, completionRate: subs ? weighted / subs : 0,
			pages: new Set(R.map((r) => r.landingPageID).filter((x) => x && x !== -1 && x !== 0)).size };
	}).sort((a, b) => b.totalFormsSubmissions - a.totalFormsSubmissions));
	const total = $derived(sum(rows ?? [], 'totalFormsSubmissions'));
	const avgCompletion = $derived(total ? byForm.reduce((a, f) => a + f.completionRate * f.totalFormsSubmissions, 0) / total : 0);
	const series = $derived(daily(rows ?? [], 'formSubmissionDateHour', (r) => num(r.totalFormsSubmissions), days));
	const busiest = $derived(series.reduce((a, p) => (p.v > a.v ? p : a), { key: '', v: 0 }));
	const open = (id: string, name: string) => openAsset(level, 'forms', id, name);
</script>

<div class="repbar"><Range bind:days /><span class="sp"></span>{#if rows}<button class="btn sm" onclick={() => download(`form-performance-${days}d.csv`, autoCSV(byForm))}><Icon name="download" size={13} />CSV</button>{/if}</div>
{#if error}<ReportError {error} retry={load} />
{:else if !rows}<Loading />
{:else if !rows.length}<div class="empty-note">No form submissions in the last {days} days.</div>
{:else}
	<div class="scroll"><div class="repbody">
		{#if capped}<p class="note">More than 20,000 rows in this range. Totals cover the most recent 20,000.</p>{/if}
		<Stats items={[
			{ label: 'Submissions', value: fmtNum(total), sub: `${fmtNum(total / days)} a day` },
			{ label: 'Forms submitted', value: fmtNum(byForm.length) },
			{ label: 'Fields completed', value: fmtPct(avgCompletion), sub: 'average per submission' },
			{ label: 'Busiest day', value: fmtNum(busiest.v), sub: busiest.key ? new Date(`${busiest.key}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '' }
		]} />
		<div class="grid2">
			<div class="card"><h5>Per day</h5><Trend points={series} label="Submissions" /></div>
			<div class="card"><h5>Top forms</h5><Breakdown rows={byForm.map((f) => ({ key: f.formID, label: f.form, value: f.totalFormsSubmissions, sub: `${fmtPct(f.completionRate)} of fields filled` }))} onopen={(b) => open(b.key, b.label)} limit={6} /></div>
		</div>
		<div class="card flush"><h5>All forms</h5><div class="tablebox"><DataTable rows={byForm} rowKey={(r) => String(r.formID)} onrow={(r) => open(String(r.formID), String(r.form))}
			columns={[{ key: 'form', label: 'Form', kind: 'text' }, { key: 'totalFormsSubmissions', label: 'Submissions', kind: 'bar' }, { key: 'completionRate', label: 'Fields completed', kind: 'rate' }, { key: 'pages', label: 'Landing pages', kind: 'num' }]} /></div></div>
	</div></div>
{/if}

