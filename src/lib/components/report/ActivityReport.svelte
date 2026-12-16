<script lang="ts">
	// Any ActivityDetails entity as a table, newest first. Rows open the contact.
	import { untrack } from 'svelte';
	import Loading from '../Loading.svelte';
	import ReportError from './ReportError.svelte';
	import Range from './Range.svelte';
	import DataTable from '../view/DataTable.svelte';
	import Icon from '../Icon.svelte';
	import { facts, type Row } from '#lib/reporting.ts';
	import { fmtNum } from '#lib/format.ts';
	import { openContact } from '#lib/flows.ts';
	import { strip, type Col } from '#lib/strip.svelte.ts';
	import { download, autoCSV } from '#lib/download.ts';

	let { col, level }: { col: Col; level: number } = $props();
	const TYPES = [
		['EmailSend', 'Sends', 'sentDateHour'], ['EmailOpen', 'Opens', 'openDateHour'], ['EmailClickthrough', 'Clicks', 'clickDateHour'],
		['EmailBounceback', 'Bounces', 'bounceBackDateHour'], ['EmailUnsubscribe', 'Unsubscribes', 'unsubscribedDateHour'],
		['SpamUnsubscribesByEmail', 'Spam complaints', 'spamUnsubscribedDateHour'], ['FormSubmission', 'Form submissions', 'formSubmitDateHour'],
		['LandingPageVisit', 'Page visits', 'landingPageViewDateHour'], ['EmailAutoOpen', 'Machine opens', 'openDateHour'], ['EmailAutoClick', 'Machine clicks', 'clickDateHour']
	] as const;
	let kind = $state<string>('EmailSend');
	let days = $state(7);
	let rows = $state<Row[] | null>(null);
	let capped = $state(false);
	let error = $state<unknown>(null);
	const def = $derived(TYPES.find((t) => t[0] === kind)!);

	async function load() {
		error = null; rows = null;
		try {
			const r = await facts(`OData/ActivityDetails/1/${def[0]}`, def[2], days);
			rows = r.rows; capped = r.capped;
			strip.setCount(col.key, `${fmtNum(r.rows.length)}${r.capped ? '+' : ''} ${def[1].toLowerCase()}`);
		} catch (e) { error = e; }
	}
	$effect(() => { kind; days; untrack(load); });
	const contactOf = (r: Row) => r.contactID ?? r.contactId;
</script>

<div class="repbar">
	<label class="sr-only" for="act-type">Activity type</label>
	<select id="act-type" bind:value={kind}>{#each TYPES as t}<option value={t[0]}>{t[1]}</option>{/each}</select>
	<Range bind:days />
	<span class="sp"></span>
	{#if rows?.length}<button class="btn sm" onclick={() => download(`${kind}-${days}d.csv`, autoCSV(rows ?? []))}><Icon name="download" size={13} />CSV</button>{/if}
</div>
{#if error}<ReportError {error} retry={load} />
{:else if !rows}<Loading />
{:else if !rows.length}<div class="empty-note">No {def[1].toLowerCase()} in the last {days} days.</div>
{:else}
	{#if capped}<p class="note capn">The 20,000 most recent rows. Pick a shorter range to see all of them.</p>{/if}
	<div class="tbl-wrap"><DataTable {rows} cap={1000} onrow={(r) => contactOf(r) && openContact(level, String(contactOf(r)))} /></div>
{/if}

<style>.capn { margin: 12px 20px 0; }</style>
