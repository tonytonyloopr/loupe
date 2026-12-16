<script lang="ts">
	// A custom object record or event registrant: field values under their real names.
	import Loading from '../Loading.svelte';
	import { eq } from '#lib/api.svelte.ts';
	import { fmtDate, toneOf } from '#lib/format.ts';
	import type { Source } from '#lib/registry.ts';
	import { untrack } from 'svelte';
	type Row = Record<string, unknown>;
	let { data, src }: { data: Row; src: Source } = $props();
	let names = $state<Record<string, { name: string; type: string }> | null>(null);

	// The record only carries field ids; the parent asset has their names and types.
	const parent = $derived(src.pid ? (src.list.includes('eventRegistration') ? `REST/2.0/assets/eventRegistration/${src.pid}` : `REST/2.0/assets/customObject/${src.pid}`) : '');
	$effect(() => {
		parent;
		untrack(async () => {
			if (!parent) { names = {}; return; }
			try {
				const p = await eq<Row>(parent, { depth: 'complete' });
				names = Object.fromEntries(((p.fields as Row[] | undefined) ?? []).map((f) => [String(f.id), { name: String(f.name), type: String(f.dataType ?? '') }]));
			} catch { names = {}; }
		});
	});
	const values = $derived(((data.fieldValues as Row[] | undefined) ?? []).map((v) => {
		const n = names?.[String(v.id)];
		const raw = v.value == null ? '' : String(v.value);
		return { id: String(v.id), name: n?.name ?? String(v.name ?? `Field ${v.id}`), value: n?.type === 'date' && /^\d{9,13}$/.test(raw) ? fmtDate(raw) : raw };
	}));
	const filled = $derived(values.filter((v) => v.value !== '').length);
</script>

<div class="pills-row">
	{#if data.customObjectRecordStatus}<span class="pill {toneOf(data.customObjectRecordStatus)}">{data.customObjectRecordStatus}</span>{/if}
	{#if data.isMapped != null}<span class="pill {String(data.isMapped) === 'Yes' || String(data.isMapped) === 'true' ? 'ok' : 'warn'}">{String(data.isMapped) === 'Yes' || String(data.isMapped) === 'true' ? 'Linked to a contact' : 'Not linked'}</span>{/if}
	{#if data.uniqueCode}<span class="chip mono">{data.uniqueCode}</span>{/if}
	<span class="chip">{filled} of {values.length} fields filled</span>
</div>
{#if names === null}
	<Loading />
{:else}
	<div class="kv">
		{#each values as v (v.id)}
			<div class="f"><span class="l">{v.name}</span><span class="v" class:empty={!v.value}>{v.value || 'empty'}</span></div>
		{/each}
	</div>
{/if}

<style>
	.pills-row { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 12px; }
	.v.empty { color: var(--faint); font-weight: 400; }
</style>
