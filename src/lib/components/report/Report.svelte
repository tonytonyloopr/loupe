<script lang="ts">
	import EmailReport from './EmailReport.svelte';
	import FormsReport from './FormsReport.svelte';
	import LandingReport from './LandingReport.svelte';
	import MachineReport from './MachineReport.svelte';
	import BouncesReport from './BouncesReport.svelte';
	import AccountsReport from './AccountsReport.svelte';
	import PipelineReport from './PipelineReport.svelte';
	import ActivityReport from './ActivityReport.svelte';
	import BulkHealth from './BulkHealth.svelte';
	import type { Endpoint } from '#lib/registry.ts';
	import type { Col } from '#lib/strip.svelte.ts';
	import type { Component } from 'svelte';

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const REPORTS: Record<string, Component<any>> = { email: EmailReport, forms: FormsReport, landing: LandingReport, machine: MachineReport, bounces: BouncesReport, accounts: AccountsReport, pipeline: PipelineReport, activity: ActivityReport, bulkHealth: BulkHealth };
	let { col, level, ep }: { col: Col; level: number; ep: Endpoint } = $props();
	const R = $derived(REPORTS[ep.report ?? '']);
</script>

{#if R}<R {col} {level} />{:else}<div class="empty-note">This report is not built yet.</div>{/if}
