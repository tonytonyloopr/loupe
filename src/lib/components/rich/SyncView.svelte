<script lang="ts">
	// One sync: did it work, how long it took, what Eloqua logged, and the rows it produced.
	import Copyable from './Copyable.svelte';
	import Icon from '../Icon.svelte';
	import { listPage } from '#lib/api.svelte.ts';
	import { fmtDuration, fmtNum, fmtStamp, toDate, toneOf } from '#lib/format.ts';
	import { openList } from '#lib/flows.ts';
	import { untrack } from 'svelte';
	type Row = Record<string, unknown>;
	let { data, level }: { data: Row; level: number } = $props();

	const uri = $derived(String(data.uri ?? ''));
	const sid = $derived(uri.split('/').filter(Boolean).pop() ?? '');
	const started = $derived(toDate(data.syncStartedAt ?? data.createdAt));
	const ended = $derived(toDate(data.syncEndedAt));
	const secs = $derived(started && ended ? (+ended - +started) / 1000 : null);
	const target = $derived(String(data.syncedInstanceUri ?? ''));
	const isExport = $derived(/\/exports\//.test(target));
	const what = $derived(target.replace(/^\//, '').replace(/\/(\d+)$/, ' #$1').replace(/\//g, ' · '));
	let logs = $state<Row[] | null>(null);
	let rejects = $state<number | null>(null);
	$effect(() => {
		sid;
		untrack(async () => {
			logs = null; rejects = null;
			if (!sid) return;
			const [l, r] = await Promise.all([
				listPage<Row>({ list: `Bulk/2.0/syncs/${sid}/logs`, envelope: 'bulk' }, { page: 1, size: 100 }).catch(() => null),
				isExport ? null : listPage<Row>({ list: `Bulk/2.0/syncs/${sid}/rejects`, envelope: 'bulk' }, { page: 1, size: 1 }).catch(() => null)
			]);
			logs = l?.rows ?? [];
			rejects = r ? (r.total ?? r.rows.length) : null;
		});
	});
	const openRows = () => openList(level + 1, { id: `sync-${sid}`, name: 'Rows', icon: 'table', list: `Bulk/2.0/syncs/${sid}/data`, envelope: 'bulk', search: false, table: true }, `Rows · sync ${sid}`, 'Rows');
	const sev = (s: unknown) => { const x = String(s ?? '').toLowerCase(); return x.startsWith('err') ? 'bad' : x.startsWith('warn') ? 'warn' : 'ok'; };
</script>

<div class="hero">
	<span class="pill {toneOf(data.status)} big">{data.status ?? 'unknown'}</span>
	<div class="ht"><b>{what || 'Sync'}</b><span>{isExport ? 'Export' : /imports/.test(target) ? 'Import' : 'Sync'} started {fmtStamp(started)}{secs != null ? `, took ${fmtDuration(secs)}` : ended ? '' : ', still running'}</span></div>
	{#if isExport && sid}<button class="btn sm" onclick={openRows}><Icon name="table" size={13} />Rows<Icon name="chev" size={11} /></button>{/if}
</div>

<div class="sect">Log</div>
{#if logs === null}
	<p class="lede">Reading the log…</p>
{:else if logs.length}
	<ol class="log">
		{#each logs as l, i (i)}
			<li><span class="pill {sev(l.severity)} nodot">{l.severity}</span><span class="msg">{l.message}{#if Number(l.count)}<b> · {fmtNum(Number(l.count))} rows</b>{/if}</span><span class="code mono">{l.statusCode}</span></li>
		{/each}
	</ol>
{:else}
	<p class="lede">Eloqua logged nothing for this sync.</p>
{/if}
{#if rejects != null}<p class="lede">{rejects ? `${fmtNum(rejects)} rows were rejected.` : 'No rows were rejected.'}</p>{/if}
{#if target}<div class="sect">Synced definition</div><Copyable text={target} what="Definition URI" />{/if}

<style>
	.hero { display: flex; gap: 14px; align-items: center; margin-bottom: 8px; }
	.big { height: 26px; font-size: 12px; padding: 0 10px; text-transform: capitalize; }
	.ht { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
	.ht b { font-weight: 600; text-transform: capitalize; }
	.ht span { color: var(--muted); font-size: 12px; }
	.log { list-style: none; border: 1px solid var(--line); border-radius: 12px; overflow: hidden; }
	.log li { display: flex; gap: 12px; align-items: flex-start; padding: 10px 14px; border-bottom: 1px solid var(--line); font-size: 12px; }
	.log li:last-child { border-bottom: 0; }
	.msg { flex: 1; min-width: 0; overflow-wrap: anywhere; }
	.code { color: var(--faint); flex: 0 0 auto; }
</style>
