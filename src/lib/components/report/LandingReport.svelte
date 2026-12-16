<script lang="ts">
	// Landing page performance from LandingPageAnalysis/LandingPageActivity.
	import { untrack } from 'svelte';
	import Loading from '../Loading.svelte';
	import ReportError from './ReportError.svelte';
	import Range from './Range.svelte';
	import Stats from '../view/Stats.svelte';
	import Trend from '../view/Trend.svelte';
	import DataTable from '../view/DataTable.svelte';
	import Icon from '../Icon.svelte';
	import { daily, facts, groupBy, names, num, openAsset, sum, type Row } from '#lib/reporting.ts';
	import { fmtDuration, fmtNum } from '#lib/format.ts';
	import { strip, type Col } from '#lib/strip.svelte.ts';
	import { download, autoCSV } from '#lib/download.ts';

	let { col, level }: { col: Col; level: number } = $props();
	let days = $state(30);
	let rows = $state<Row[] | null>(null);
	let capped = $state(false);
	let pages = $state<Map<string, Row>>(new Map());
	let error = $state<unknown>(null);

	async function load() {
		error = null; rows = null;
		try {
			const r = await facts('OData/LandingPageAnalysis/1/LandingPageActivity', 'webClickDateHour', days, 'landingPageID,landingPageViews,totalVisitors,totalVisits,landingPageTime,webClickDateHour');
			rows = r.rows; capped = r.capped;
			pages = await names('OData/LandingPageAnalysis/1/LandingPageAsset', 'landingPageID', r.rows.map((x) => String(x.landingPageID)), 'landingPageID,landingPageName,relativePath,isDeleted');
			strip.setCount(col.key, `${fmtNum(sum(r.rows, 'landingPageViews'))} views`);
		} catch (e) { error = e; }
	}
	$effect(() => { days; untrack(load); });

	const byPage = $derived([...groupBy(rows ?? [], (x) => String(x.landingPageID))].map(([id, R]) => {
		const views = sum(R, 'landingPageViews'), time = sum(R, 'landingPageTime');
		const p = pages.get(id);
		return { landingPageID: id, page: String(p?.landingPageName ?? `Page ${id}`), path: String(p?.relativePath ?? ''), landingPageViews: views,
			totalVisitors: sum(R, 'totalVisitors'), totalVisits: sum(R, 'totalVisits'), avgTime: views ? time / views : 0 };
	}).sort((a, b) => b.landingPageViews - a.landingPageViews));
	const views = $derived(sum(rows ?? [], 'landingPageViews'));
	const visitors = $derived(sum(rows ?? [], 'totalVisitors'));
	const time = $derived(sum(rows ?? [], 'landingPageTime'));
	const series = $derived(daily(rows ?? [], 'webClickDateHour', (r) => num(r.landingPageViews), days));
</script>

<div class="repbar"><Range bind:days /><span class="sp"></span>{#if rows}<button class="btn sm" onclick={() => download(`landing-pages-${days}d.csv`, autoCSV(byPage))}><Icon name="download" size={13} />CSV</button>{/if}</div>
{#if error}<ReportError {error} retry={load} />
{:else if !rows}<Loading />
{:else if !rows.length}<div class="empty-note">No landing page views in the last {days} days.</div>
{:else}
	<div class="scroll"><div class="repbody">
		{#if capped}<p class="note">More than 20,000 rows in this range. Totals cover the most recent 20,000.</p>{/if}
		<Stats items={[
			{ label: 'Page views', value: fmtNum(views), sub: `${byPage.length} pages` },
			{ label: 'Visitors', value: fmtNum(visitors), sub: visitors ? `${(views / visitors).toFixed(1)} views each` : undefined },
			{ label: 'Time on page', value: fmtDuration(views ? time / views : 0) || '0s', sub: 'average per view' },
			{ label: 'Most viewed', value: byPage[0] ? fmtNum(byPage[0].landingPageViews) : '0', sub: byPage[0]?.page }
		]} />
		<div class="card"><h5>Views per day</h5><Trend points={series} label="Views" /></div>
		<div class="card flush"><h5>By page <small>click to open the page</small></h5><div class="tablebox"><DataTable rows={byPage} rowKey={(r) => String(r.landingPageID)}
			onrow={(r) => openAsset(level, 'landingPages', String(r.landingPageID), String(r.page))}
			columns={[{ key: 'page', label: 'Page', kind: 'text' }, { key: 'path', label: 'Path', kind: 'mono' }, { key: 'landingPageViews', label: 'Views', kind: 'bar' },
				{ key: 'totalVisitors', label: 'Visitors', kind: 'num' }, { key: 'totalVisits', label: 'Visits', kind: 'num' }, { key: 'avgTime', label: 'Avg seconds', kind: 'num', get: (r) => Math.round(Number(r.avgTime)) }]} /></div></div>
	</div></div>
{/if}

