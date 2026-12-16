<script lang="ts">
	// Export and import definitions: the column mapping, the filter, and how long data is kept.
	import Copyable from './Copyable.svelte';
	import Icon from '../Icon.svelte';
	import { fmtIsoDuration, fmtNum, fmtStamp, label, toneOf, truthy } from '#lib/format.ts';
	import { openList } from '#lib/flows.ts';
	type Row = Record<string, unknown>;
	let { data, level, mode }: { data: Row; level: number; mode: 'export' | 'import' } = $props();
	const fields = $derived(Object.entries((data.fields as Record<string, string> | undefined) ?? {}));
	const actions = $derived((data.syncActions as Row[] | undefined) ?? []);
	const uri = $derived(String(data.uri ?? ''));
	const what = $derived(uri.split('/').filter(Boolean).slice(0, -2).join(' · ') || 'definition');
	const openRows = () => openList(level + 1, { id: `rows-${uri}`, name: 'Rows', icon: 'table', list: `Bulk/2.0${uri}/data`, envelope: 'bulk', search: false, table: true }, `Rows · ${data.name}`, 'Rows');
</script>

<div class="pills-row">
	<span class="chip">{label(what)}</span>
	<span class="chip">{fields.length} columns</span>
	{#if data.maxRecords}<span class="chip">Up to {fmtNum(Number(data.maxRecords))} rows</span>{/if}
	{#if data.dataRetentionDuration}<span class="chip">Keeps data {fmtIsoDuration(data.dataRetentionDuration)}</span>{/if}
	{#if data.autoDeleteDuration}<span class="chip">Deletes itself after {fmtIsoDuration(data.autoDeleteDuration)}</span>{/if}
	{#if data.kbUsed != null}<span class="chip">{fmtNum(Number(data.kbUsed))} KB stored</span>{/if}
	{#if mode === 'import' && data.updateRule}<span class="pill info nodot">Update rule · {label(String(data.updateRule))}</span>{/if}
	{#if mode === 'import' && data.identifierFieldName}<span class="pill nodot">Matches on {data.identifierFieldName}</span>{/if}
	{#if truthy(data.isSyncTriggeredOnImport)}<span class="pill nodot">Syncs on upload</span>{/if}
	{#if mode === 'export' && uri}<button class="btn sm rows" onclick={openRows}><Icon name="table" size={13} />Rows already exported<Icon name="chev" size={11} /></button>{/if}
</div>

{#if data.filter}<div class="sect">Filter</div><Copyable text={String(data.filter)} what="Filter" />{/if}

<div class="sect">{mode === 'export' ? 'Columns' : 'Field mapping'}</div>
<div class="subtable tall">
	<table>
		<thead><tr><th>{mode === 'export' ? 'Column' : 'File column'}</th><th>{mode === 'export' ? 'Eloqua statement' : 'Eloqua field'}</th></tr></thead>
		<tbody>{#each fields as [k, v] (k)}<tr><td><b class="k">{k}</b></td><td class="mono">{v}</td></tr>{/each}</tbody>
	</table>
</div>

{#if actions.length}
	<div class="sect">Sync actions</div>
	{#each actions as a, i (i)}
		<div class="act"><span class="pill {toneOf(a.status)}">{a.status ?? 'set'}</span><span>{label(String(a.action ?? 'action'))}</span><code class="mono">{a.destination}</code></div>
	{/each}
{/if}
{#if data.createdAt}<p class="lede foot">Created {fmtStamp(data.createdAt)}{data.createdBy ? ` by ${data.createdBy}` : ''}.</p>{/if}

<style>
	.pills-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
	.rows { margin-left: auto; }
	.tall { max-height: 460px; }
	.k { font-weight: 550; }
	.act { display: flex; gap: 10px; align-items: center; padding: 8px 0; font-size: 12px; border-bottom: 1px solid var(--line); }
	.act code { color: var(--muted); overflow-wrap: anywhere; }
	.foot { margin-top: 16px; }
</style>
