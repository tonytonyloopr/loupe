<script lang="ts">
	import Loading from '../Loading.svelte';
	import ErrorNote from '../ErrorNote.svelte';
	import RowList from '../RowList.svelte';
	import { eq, type Page } from '#lib/api.svelte.ts';
	import { fmtNum } from '#lib/format.ts';
	import { strip, type Col } from '#lib/strip.svelte.ts';
	import type { Endpoint } from '#lib/registry.ts';

	type Row = Record<string, unknown>;
	let { col, level, ep }: { col: Col; level: number; ep: Endpoint } = $props();
	let data = $state<Page<Row> | null>(null);
	let error = $state<unknown>(null);

	async function load() {
		error = null;
		try { data = await eq<Page<Row>>('REST/2.0/assets/email/folders', { depth: 'minimal', count: 1000, orderBy: 'name ASC' }); strip.setCount(col.key, `${fmtNum(data.total)} folders`); }
		catch (e) { error = e; }
	}
	load();

	const items = $derived([
		{ key: 'all', title: 'All emails', sub: 'Every email, newest first', icon: 'mail', raw: null as Row | null },
		...(data?.elements ?? []).map((f) => ({ key: String(f.id), title: String(f.name), sub: f.count != null ? `${f.count} emails` : `Folder #${f.id}`, icon: 'folder', folder: true, raw: f as Row | null }))
	]);
	const open = (it: { key: string; title: string; raw: Row | null }) =>
		strip.open(level + 1, {
			kind: 'emailList', title: it.title, width: 340, method: 'GET',
			path: it.raw ? `REST/2.0/assets/email/folder/${it.key}/contents` : ep.list,
			props: { ep, folderId: it.raw ? it.key : null }
		});
</script>

{#if error}<ErrorNote {error} retry={load} />{:else if !data}<Loading rows={6} />{:else}<div class="scroll"><RowList {items} onopen={open} /></div>{/if}
