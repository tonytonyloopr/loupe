<script lang="ts">
	import Loading from '../Loading.svelte';
	import ErrorNote from '../ErrorNote.svelte';
	import RowList from '../RowList.svelte';
	import Icon from '../Icon.svelte';
	import { eq, type Page } from '#lib/api.svelte.ts';
	import { fmtDate, fmtNum } from '#lib/format.ts';
	import { strip, type Col } from '#lib/strip.svelte.ts';
	import type { Endpoint } from '#lib/registry.ts';

	type Row = Record<string, unknown>;
	let { col, level, ep, folderId }: { col: Col; level: number; ep: Endpoint; folderId: string | null } = $props();
	let data = $state<Page<Row> | null>(null);
	let error = $state<unknown>(null);
	let q = $state('');

	async function load() {
		error = null;
		try {
			const path = folderId ? `REST/2.0/assets/email/folder/${folderId}/contents` : ep.list!;
			data = await eq<Page<Row>>(path, { depth: 'partial', count: 1000, orderBy: 'updatedAt DESC' });
			strip.setCount(col.key, fmtNum(data.total));
		} catch (e) { error = e; }
	}
	load();

	const items = $derived((data?.elements ?? [])
		.filter((e) => !q || `${e.name} ${e.subject ?? ''}`.toLowerCase().includes(q.toLowerCase()))
		.map((e) => ({ key: String(e.id), title: String(e.name), sub: e.subject ? String(e.subject) : undefined, meta: `Updated ${fmtDate(e.updatedAt)}${e.updatedByUserName ? ' by ' + e.updatedByUserName : ''}`, icon: 'mail', raw: e })));
	const open = (it: { key: string; title: string }) =>
		strip.open(level + 1, { kind: 'emailDetail', title: it.title, path: `REST/2.0/assets/email/${it.key}`, method: 'GET', width: 600, props: { ep, id: it.key } });
</script>

<div class="colfilter"><label><Icon name="search" /><span class="sr-only">Filter emails</span><input bind:value={q} placeholder="Filter {data?.elements.length ?? ''} emails" /></label></div>
{#if error}<ErrorNote {error} retry={load} />{:else if !data}<Loading />{:else}<div class="scroll"><RowList {items} onopen={open} empty={q ? `No email matches “${q}”.` : 'This folder is empty.'} /></div>{/if}
