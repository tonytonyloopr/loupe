<script lang="ts">
	// Bulk API at a glance: how much staging storage exports and imports use, and how syncs are going.
	import { untrack } from 'svelte';
	import Loading from '../Loading.svelte';
	import ReportError from './ReportError.svelte';
	import Stats from '../view/Stats.svelte';
	import Meter from '../view/Meter.svelte';
	import Breakdown from '../view/Breakdown.svelte';
	import DataTable from '../view/DataTable.svelte';
	import { eq, listPage } from '#lib/api.svelte.ts';
	import { groupBy, type Row } from '#lib/reporting.ts';
	import { fmtDuration, fmtNum, fmtPct, toDate, toneOf } from '#lib/format.ts';
	import { EP, sourceOf } from '#lib/registry.ts';
	import { strip, type Col } from '#lib/strip.svelte.ts';

	let { col, level }: { col: Col; level: number } = $props();
	let ex = $state<{ kbUsed: number; kbAllowed: number } | null>(null);
	let im = $state<{ kbUsed: number; kbAllowed: number } | null>(null);
	let syncs = $state<Row[] | null>(null);
	let error = $state<unknown>(null);

	async function load() {
		error = null; syncs = null;
		try {
			const [e, i, s] = await Promise.all([
				eq<{ kbUsed: number; kbAllowed: number }>('Bulk/2.0/exports/data').catch(() => null),
				eq<{ kbUsed: number; kbAllowed: number }>('Bulk/2.0/imports/data').catch(() => null),
				listPage<Row>({ list: 'Bulk/2.0/syncs', envelope: 'bulk' }, { page: 1, size: 500 })
			]);
			ex = e; im = i; syncs = s.rows;
			strip.setCount(col.key, `${fmtNum(s.total ?? s.rows.length)} syncs`);
		} catch (err) { error = err; }
	}
	$effect(() => { untrack(load); });

	const dur = (r: Row) => { const a = toDate(r.syncStartedAt), b = toDate(r.syncEndedAt); return a && b ? (+b - +a) / 1000 : null; };
	const kind = (r: Row) => { const u = String(r.syncedInstanceUri ?? ''); return /exports/.test(u) ? 'Export' : /imports/.test(u) ? 'Import' : 'Other'; };
	const byStatus = $derived([...groupBy(syncs ?? [], (r) => String(r.status ?? 'unknown'))].map(([k, R]) => ({ key: k, label: k, value: R.length, tone: toneOf(k) === 'bad' ? 'bad' : toneOf(k) === 'warn' ? 'warn' : toneOf(k) === 'ok' ? 'ok' : '' })).sort((a, b) => b.value - a.value));
	const failed = $derived((syncs ?? []).filter((r) => toneOf(r.status) === 'bad').length);
	const times = $derived((syncs ?? []).map(dur).filter((x): x is number => x != null).sort((a, b) => a - b));
	const median = $derived(times.length ? times[Math.floor(times.length / 2)] : 0);
	const recent = $derived((syncs ?? []).slice(0, 200).map((r) => ({ ...r, kind: kind(r), duration: dur(r) != null ? Math.round(dur(r)!) : null })));
	const openSync = (r: Row) => { const src = sourceOf(EP.bSyncs); strip.open(level + 1, { kind: 'assetDetail', title: `Sync ${String(r.uri).split('/').pop()}`, path: `Bulk/2.0${r.uri}`, method: 'GET', width: 600, props: { src, id: String(r.uri).split('/').pop(), data: r } }); };
</script>

{#if error}<ReportError {error} retry={load} />
{:else if !syncs}<Loading />
{:else}
	<div class="scroll"><div class="repbody">
		<Stats items={[
			{ label: 'Syncs listed', value: fmtNum(syncs.length) },
			{ label: 'Failed', value: fmtNum(failed), sub: syncs.length ? fmtPct(failed / syncs.length) : undefined, trend: failed ? 'down' : undefined },
			{ label: 'Typical run', value: fmtDuration(median) || 'n/a', sub: 'median duration' },
			{ label: 'Exports vs imports', value: `${recent.filter((r) => r.kind === 'Export').length} / ${recent.filter((r) => r.kind === 'Import').length}` }
		]} />
		<div class="grid2">
			{#each [['Export staging', ex], ['Import staging', im]] as [t, s]}
				{@const v = s as { kbUsed: number; kbAllowed: number } | null}
				<div class="card"><h5>{t}</h5>
					{#if v}<div class="store"><b>{fmtNum(Math.round(v.kbUsed / 1024))} MB</b><span>of {fmtNum(Math.round(v.kbAllowed / 1024))} MB</span></div>
						<Meter value={v.kbUsed} max={v.kbAllowed} tone={v.kbUsed / v.kbAllowed > 0.8 ? 'bad' : v.kbUsed / v.kbAllowed > 0.5 ? 'warn' : 'ok'} />
					{:else}<p class="lede">Eloqua did not report storage.</p>{/if}
				</div>
			{/each}
		</div>
		<div class="card"><h5>Syncs by status</h5><Breakdown rows={byStatus} /></div>
		<div class="card flush"><h5>Recent syncs <small>click one for its log</small></h5><div class="tablebox"><DataTable rows={recent} onrow={openSync}
			columns={[{ key: 'status', label: 'Status', kind: 'status' }, { key: 'kind', label: 'Kind', kind: 'text' }, { key: 'syncedInstanceUri', label: 'Definition', kind: 'mono' },
				{ key: 'syncStartedAt', label: 'Started', kind: 'stamp' }, { key: 'duration', label: 'Seconds', kind: 'num' }]} /></div></div>
	</div></div>
{/if}

<style>
	.store { display: flex; align-items: baseline; gap: 8px; margin-bottom: 10px; }
	.store b { font-size: 20px; font-weight: 650; font-variant-numeric: tabular-nums; }
	.store span { color: var(--muted); font-size: 12px; }
	.card :global(.meter) { height: 8px; }
</style>
