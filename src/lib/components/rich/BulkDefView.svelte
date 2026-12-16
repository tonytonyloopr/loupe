<script lang="ts">
	// Bulk lists, filters, segments, groups, objects, fields, scoring models, sync actions:
	// the size when there is one, the statement you paste into an export, and the constraints.
	import Copyable from './Copyable.svelte';
	import { fmtNum, fmtStamp, label, toneOf, truthy } from '#lib/format.ts';
	type Row = Record<string, unknown>;
	let { data, rich }: { data: Row; rich: string } = $props();
	const flags = $derived([
		['hasReadOnlyConstraint', 'Read only'], ['hasNotNullConstraint', 'Required'], ['hasUniquenessConstraint', 'Unique']
	].filter(([k]) => truthy(data[k])).map(([, v]) => v));
	const types = $derived((data.activityTypes as string[] | undefined) ?? []);
	const mfields = $derived((data.fields as Row[] | undefined) ?? []);
	const actions = $derived((data.syncActions as Row[] | undefined) ?? []);
</script>

{#if data.count != null}
	<div class="size"><b>{fmtNum(Number(data.count))}</b><span>{rich === 'bulkDef' && String(data.uri ?? '').includes('accounts') ? 'accounts' : 'contacts'}</span></div>
{/if}
<div class="pills-row">
	{#if data.dataType}<span class="pill info nodot">{label(String(data.dataType))}</span>{/if}
	{#each flags as f}<span class="pill nodot">{f}</span>{/each}
	{#if data.status}<span class="pill {toneOf(data.status)}">{data.status}</span>{/if}
	{#if data.internalName}<span class="chip mono">{data.internalName}</span>{/if}
	{#if data.updatedAt}<span class="chip">Updated {fmtStamp(data.updatedAt)}</span>{/if}
</div>
{#if data.statement}<div class="sect">Statement</div><Copyable text={String(data.statement)} />{/if}
{#if types.length}<div class="sect">On activity types</div><div class="chips">{#each types as t}<span class="chip">{label(t)}</span>{/each}</div>{/if}
{#if rich === 'scoring'}
	<div class="sect">Fields this model writes</div>
	<div class="subtable"><table><thead><tr><th>Field</th><th>Type</th><th>Statement</th></tr></thead>
		<tbody>{#each mfields as f, i (i)}<tr><td><b>{f.name}</b></td><td class="dim">{label(String(f.dataType ?? ''))}</td><td class="mono">{f.statement}</td></tr>{/each}</tbody></table></div>
{/if}
{#if actions.length}
	<div class="sect">Actions</div>
	{#each actions as a, i (i)}<div class="act"><span class="pill {toneOf(a.status)}">{a.status ?? 'set'}</span><span>{label(String(a.action ?? ''))}</span><code class="mono">{a.destination}</code></div>{/each}
{/if}
{#if data.displayNameFieldUri || data.emailAddressFieldUri || data.uniqueFieldUri}
	<div class="sect">Key fields</div>
	<div class="chips">
		{#if data.displayNameFieldUri}<span class="chip">Display name · <span class="mono">{data.displayNameFieldUri}</span></span>{/if}
		{#if data.emailAddressFieldUri}<span class="chip">Email · <span class="mono">{data.emailAddressFieldUri}</span></span>{/if}
		{#if data.uniqueFieldUri}<span class="chip">Unique · <span class="mono">{data.uniqueFieldUri}</span></span>{/if}
	</div>
{/if}

<style>
	.size { display: flex; align-items: baseline; gap: 8px; margin-bottom: 12px; }
	.size b { font-size: 28px; font-weight: 650; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
	.size span { color: var(--muted); }
	.pills-row { display: flex; flex-wrap: wrap; gap: 6px; }
	.act { display: flex; gap: 10px; align-items: center; padding: 8px 0; font-size: 12px; border-bottom: 1px solid var(--line); }
	.act code { color: var(--muted); overflow-wrap: anywhere; }
</style>
