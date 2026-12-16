<script lang="ts">
	import Home from './columns/Home.svelte';
	import AssetList from './columns/AssetList.svelte';
	import AssetDetail from './columns/AssetDetail.svelte';
	import FolderList from './columns/FolderList.svelte';
	import EmailDetail from './columns/EmailDetail.svelte';
	import ContactLookup from './columns/ContactLookup.svelte';
	import ContactDetail from './columns/ContactDetail.svelte';
	import Info from './columns/Info.svelte';
	import TableList from './columns/TableList.svelte';
	import Report from './report/Report.svelte';
	import CampaignReport from './report/CampaignReport.svelte';
	import { shortPath } from '#lib/format.ts';
	import { enter } from '#lib/motion.ts';
	import type { Col } from '#lib/strip.svelte.ts';
	import type { Component } from 'svelte';

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const KINDS: Record<string, Component<any>> = { home: Home, assetList: AssetList, assetDetail: AssetDetail, folderList: FolderList, emailDetail: EmailDetail, contactLookup: ContactLookup, contactDetail: ContactDetail, info: Info, tableList: TableList, report: Report, campaignReport: CampaignReport };
	let { col, level, last }: { col: Col; level: number; last: boolean } = $props();
	const Kind = $derived(KINDS[col.kind]);
</script>

<section class="col" class:last class:home={col.kind === 'home'} style:width="{col.width}px" use:enter={col.enter} aria-label={col.title}>
	<header class="col-head">
		<div class="ttl"><h3 title={col.title}>{col.title}</h3>{#if col.count}<span class="count">{col.count}</span>{/if}</div>
		{#if col.path}<span class="chip-ep" title="/API/{col.path}"><b class:post={col.method === 'POST'} class:local={col.method === 'LOCAL'}>{col.method ?? 'GET'}</b>{shortPath(col.path)}</span>{/if}
	</header>
	<div class="col-body"><Kind {col} {level} {...col.props} /></div>
</section>

<style>
	.col { flex: 0 0 auto; height: 100%; border-right: 1px solid var(--line); display: flex; flex-direction: column; min-height: 0; background: var(--panel); }
	.col.last:not(.home) { flex-grow: 1; }
	.col-head { min-height: 68px; padding: 12px 20px; border-bottom: 1px solid var(--line); display: flex; flex-direction: column; justify-content: center; gap: 6px; flex: 0 0 auto; }
	.ttl { display: flex; align-items: baseline; gap: 8px; min-width: 0; }
	h3 { font-size: 14px; font-weight: 650; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
	.count { color: var(--faint); font-size: 12px; font-variant-numeric: tabular-nums; flex: 0 0 auto; }
	.chip-ep { align-self: flex-start; max-width: 100%; font: 11px var(--mono); color: var(--muted); background: var(--panel-2); border: 1px solid var(--line); padding: 2px 7px; border-radius: 5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
	.chip-ep b { color: var(--ok); font-weight: 700; margin-right: 4px; }
	.chip-ep b.post { color: var(--c-rep); }
	.chip-ep b.local { color: var(--c-bulk); }
	.col-body { flex: 1; min-height: 0; display: flex; flex-direction: column; overflow: hidden; }
</style>
