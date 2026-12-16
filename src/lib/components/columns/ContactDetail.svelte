<script lang="ts">
	import Loading from '../Loading.svelte';
	import ErrorNote from '../ErrorNote.svelte';
	import Fields from '../Fields.svelte';
	import Icon from '../Icon.svelte';
	import { eq, type Page } from '#lib/api.svelte.ts';
	import { colorFor, initials } from '#lib/format.ts';
	import { download } from '#lib/download.ts';
	import { reveal } from '#lib/motion.ts';
	import { tick, untrack } from 'svelte';

	type Row = Record<string, unknown>;
	let { id }: { id: string } = $props();
	let data = $state<Row | null>(null);
	let fieldNames = $state<Record<string, string>>({});
	let error = $state<unknown>(null);
	let box = $state<HTMLElement>();

	async function load() {
		error = null; data = null;
		try {
			const [c, f] = await Promise.all([
				eq<Row>(`REST/1.0/data/contact/${id}`, { depth: 'complete' }),
				eq<Page<Row>>('REST/1.0/assets/contact/fields', { depth: 'minimal', count: 1000 }).catch(() => null)
			]);
			data = c;
			if (f) fieldNames = Object.fromEntries(f.elements.map((x) => [String(x.id), String(x.name)]));
			await tick(); reveal(box);
		} catch (e) { error = e; }
	}
	$effect(() => { id; untrack(load); });

	const name = $derived(data ? [data.firstName, data.lastName].filter(Boolean).join(' ') || String(data.emailAddress ?? `#${id}`) : '');
	// REST 1.0 returns custom fields as fieldValues [{id, value}]; show them with their real names.
	const fieldValues = $derived(((data?.fieldValues as Row[] | undefined) ?? []).filter((v) => v.value != null && v.value !== '').map((v) => ({ field: fieldNames[String(v.id)] ?? `Field ${v.id}`, id: String(v.id), value: String(v.value) })));
</script>

{#if error}
	<ErrorNote {error} retry={load} />
{:else if !data}
	<Loading />
{:else}
	<div class="scroll" bind:this={box}>
		<div class="dhead" data-anim>
			<div class="big" style:background={colorFor(id)} style:border-radius="50%">{initials(name)}</div>
			<div><h4>{name}</h4><p>{[data.title, data.accountName].filter(Boolean).join(' · ')}</p></div>
		</div>
		<div class="pane">
			<Fields data={data} skip={['fieldValues', 'firstName', 'lastName']} />
			{#if fieldValues.length}
				<div class="sect">All field values · {fieldValues.length}</div>
				<div class="subtable" data-anim>
					<table><thead><tr><th>Field</th><th>Value</th></tr></thead>
						<tbody>{#each fieldValues as v (v.id)}<tr><td>{v.field}</td><td>{v.value}</td></tr>{/each}</tbody></table>
				</div>
			{/if}
		</div>
	</div>
	<div class="colfoot">
		<button class="btn sm blue" title="Download JSON" onclick={() => download(`contact-${id}.json`, JSON.stringify(data, null, 2), 'application/json')}><Icon name="download" size={13} />JSON</button>
	</div>
{/if}
