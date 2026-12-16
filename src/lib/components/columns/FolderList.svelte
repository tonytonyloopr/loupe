<script lang="ts">
	import Loading from '../Loading.svelte';
	import ErrorNote from '../ErrorNote.svelte';
	import RowList from '../RowList.svelte';
	import Icon from '../Icon.svelte';
	import { listPage, type Listing } from '#lib/api.svelte.ts';
	import { fmtDate, fmtNum } from '#lib/format.ts';
	import { EP, TYPE_TO_EP, itemPath, rowId, rowTitle, sourceOf, type Endpoint } from '#lib/registry.ts';
	import { strip, type Col } from '#lib/strip.svelte.ts';

	// One Finder column of a folder tree. Folder contents mix subfolders and assets.
	type Row = Record<string, unknown>;
	let { col, level, ep, folderId = null }: { col: Col; level: number; ep: Endpoint; folderId?: string | null } = $props();
	const SIZE = 500;
	let data = $state<Listing<Row> | null>(null);
	let error = $state<unknown>(null);
	let q = $state('');
	const path = $derived(`REST/2.0/assets/${ep.folders}/folder/${folderId ?? 'root'}/contents`);

	async function load() {
		error = null;
		try {
			data = await listPage<Row>({ list: path, envelope: 'rest' }, { page: 1, size: SIZE, depth: 'minimal' });
			const f = data.rows.filter((x) => x.type === 'Folder').length;
			strip.setCount(col.key, [f ? `${f} folders` : '', data.rows.length - f ? `${fmtNum(data.rows.length - f)} items` : ''].filter(Boolean).join(', ') || 'empty');
		} catch (e) { error = e; }
	}
	load();

	const isFolder = (x: Row) => x.type === 'Folder';
	const sorted = $derived([...(data?.rows ?? [])].sort((a, b) => Number(isFolder(b)) - Number(isFolder(a)) || rowTitle(a).localeCompare(rowTitle(b))));
	const items = $derived([
		...(!folderId && ep.list && ep.flow === 'folders' && ep.item ? [{ key: 'all', title: `All ${ep.name.toLowerCase()}`, sub: 'Every one, newest first', icon: ep.icon, raw: null as Row | null }] : []),
		...sorted
			.filter((x) => !q || rowTitle(x).toLowerCase().includes(q.toLowerCase()))
			.map((x) => ({
				key: rowId(x), title: rowTitle(x), folder: isFolder(x),
				sub: isFolder(x) ? (x.isSystem === 'true' ? 'System folder' : 'Folder') : String(x.type ?? ''),
				meta: x.updatedAt ? `Updated ${fmtDate(x.updatedAt)}` : undefined,
				icon: isFolder(x) ? 'folder' : (EP[TYPE_TO_EP[String(x.type)]]?.icon ?? ep.icon), raw: x as Row | null
			}))
	]);

	function open(it: { key: string; title: string; raw: Row | null }) {
		const next = level + 1;
		if (!it.raw) {
			const s = sourceOf({ ...ep, flow: 'assets' });
			return strip.open(next, { kind: 'assetList', title: it.title, crumb: 'All', path: s.list, method: 'GET', width: 340, props: { src: s } });
		}
		if (isFolder(it.raw)) {
			return strip.open(next, { kind: 'folderList', title: it.title, path: `REST/2.0/assets/${ep.folders}/folder/${it.key}/contents`, method: 'GET', width: 320, props: { ep, folderId: it.key } });
		}
		const target = EP[TYPE_TO_EP[String(it.raw.type)]];
		if (target?.id === 'emails') {
			return strip.open(next, { kind: 'emailDetail', title: it.title, path: itemPath(target, it.key), method: 'GET', width: 600, props: { id: it.key } });
		}
		if (target?.item) {
			return strip.open(next, { kind: 'assetDetail', title: it.title, path: itemPath(target, it.key), method: 'GET', width: 560, props: { src: sourceOf(target), id: it.key } });
		}
		// Lists, filters, images and links have no 2.0 detail call: show what the folder returned.
		strip.open(next, { kind: 'assetDetail', title: it.title, path, method: 'GET', width: 520, props: { src: { ...sourceOf({ ...ep, list: path }), item: undefined, children: undefined }, id: it.key, data: it.raw } });
	}
</script>

<div class="colfilter"><label><Icon name="search" /><span class="sr-only">Filter this folder</span><input bind:value={q} placeholder="Filter this folder" /></label></div>
{#if error}<ErrorNote {error} retry={load} />{:else if !data}<Loading rows={6} />{:else}<div class="scroll"><RowList {items} onopen={open} empty={q ? `Nothing here matches “${q}”.` : 'This folder is empty.'} /></div>{/if}
