<script lang="ts">
	// Everything one contact did, from the Reporting API, merged into a single timeline.
	import { untrack } from 'svelte';
	import Loading from '../Loading.svelte';
	import ReportError from '../report/ReportError.svelte';
	import Icon from '../Icon.svelte';
	import { odata } from '#lib/api.svelte.ts';
	import { names, openEmail, openAsset, type Row } from '#lib/reporting.ts';
	import { dayKey, fmtStamp, truthy } from '#lib/format.ts';

	let { id, level }: { id: string; level: number } = $props();
	const A = 'OData/ActivityDetails/1/';
	// entity, date field, icon, verb
	const KINDS = [
		['EmailSend', 'sentDateHour', 'mail', 'Was sent'], ['EmailOpen', 'openDateHour', 'eye', 'Opened'], ['EmailClickthrough', 'clickDateHour', 'chev', 'Clicked'],
		['EmailBounceback', 'bounceBackDateHour', 'inbox', 'Bounced'], ['EmailUnsubscribe', 'unsubscribedDateHour', 'shield', 'Unsubscribed from'],
		['FormSubmission', 'formSubmitDateHour', 'form', 'Submitted'], ['LandingPageVisit', 'landingPageViewDateHour', 'page', 'Visited']
	] as const;
	interface Ev { when: string; icon: string; verb: string; emailID?: string; formID?: string; pageID?: string; detail: string; tone?: string }
	let events = $state<Ev[] | null>(null);
	let error = $state<unknown>(null);
	let emails = $state<Map<string, Row>>(new Map());
	let forms = $state<Map<string, Row>>(new Map());
	let pages = $state<Map<string, Row>>(new Map());
	let failed = $state(0);

	async function load() {
		error = null; events = null; failed = 0;
		try {
			const res = await Promise.allSettled(KINDS.map(([e, d]) => odata<Row>(`${A}${e}`, { filter: `contactID eq ${id}`, orderby: `${d} desc`, top: 50 })));
			if (res.every((r) => r.status === 'rejected')) throw (res[0] as PromiseRejectedResult).reason;
			const out: Ev[] = [];
			res.forEach((r, i) => {
				if (r.status === 'rejected') { failed++; return; }
				const [entity, d, icon, verb] = KINDS[i];
				for (const x of r.value.rows) {
					const ev: Ev = { when: String(x[d] ?? ''), icon, verb, emailID: x.emailID != null && Number(x.emailID) > 0 ? String(x.emailID) : undefined, detail: '' };
					if (entity === 'EmailClickthrough') ev.detail = String(x.clickThroughLink ?? '');
					if (entity === 'EmailBounceback') { ev.detail = `${truthy(x.isHardBounceback) ? 'Hard' : 'Soft'} bounce${x.smtpErrorCode ? `, ${x.smtpErrorCode}` : ''}`; ev.tone = 'bad'; }
					if (entity === 'EmailUnsubscribe') ev.tone = 'bad';
					if (entity === 'FormSubmission') ev.formID = String(x.formId);
					if (entity === 'LandingPageVisit') { ev.pageID = String(x.landingPageID); ev.detail = x.landingPageTime ? `${x.landingPageTime} seconds on page` : ''; }
					if (entity === 'EmailOpen' && truthy(x.firstOpen)) ev.detail = 'First open';
					out.push(ev);
				}
			});
			out.sort((a, b) => (a.when < b.when ? 1 : -1));
			events = out;
			const ids = (k: 'emailID' | 'formID' | 'pageID') => out.map((e) => e[k] ?? '').filter(Boolean);
			[emails, forms, pages] = await Promise.all([
				names(`${A}EmailAsset`, 'emailID', ids('emailID'), 'emailID,emailName,subjectLine'),
				names('OData/FormSubmission/1/FormAsset', 'formID', ids('formID'), 'formID,formName').catch(() => new Map()),
				names('OData/LandingPageAnalysis/1/LandingPageAsset', 'landingPageID', ids('pageID'), 'landingPageID,landingPageName').catch(() => new Map())
			]);
		} catch (e) { error = e; }
	}
	$effect(() => { id; untrack(load); });

	const days = $derived.by(() => {
		const m = new Map<string, Ev[]>();
		for (const e of events ?? []) { const k = dayKey(e.when); const a = m.get(k); if (a) a.push(e); else m.set(k, [e]); }
		return [...m];
	});
	const DAY = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
	const TIME = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
</script>

{#if error}<ReportError {error} retry={load} />
{:else if !events}<Loading rows={5} />
{:else if !events.length}<div class="note">The Reporting API has no activity for this contact in the last 25 months.</div>
{:else}
	<p class="lede">{events.length} activities, newest first, from the Reporting API. Up to 50 of each kind.{failed ? ` ${failed} kinds could not be read.` : ''}</p>
	{#each days as [k, evs] (k)}
		<div class="tl-day">{DAY.format(new Date(`${k}T12:00:00`))}</div>
		{#each evs as e, i (i)}
			{@const em = e.emailID ? emails.get(e.emailID) : undefined}
			<div class="tl-item">
				<span class="dot" class:bad={e.tone === 'bad'}><Icon name={e.icon} size={13} /></span>
				<div class="tx">
					<b>{e.verb}</b>
					{#if e.formID}<button class="link" onclick={() => openAsset(level, 'forms', e.formID!, String(forms.get(e.formID!)?.formName ?? `Form ${e.formID}`))}>{forms.get(e.formID)?.formName ?? `form ${e.formID}`}</button>{/if}
					{#if e.pageID}<button class="link" onclick={() => openAsset(level, 'landingPages', e.pageID!, String(pages.get(e.pageID!)?.landingPageName ?? `Page ${e.pageID}`))}>{pages.get(e.pageID)?.landingPageName ?? `page ${e.pageID}`}</button>{/if}
					{#if e.emailID}<button class="link" onclick={() => openEmail(level, e.emailID!, String(em?.emailName ?? `Email ${e.emailID}`))}>{em?.emailName ?? `email ${e.emailID}`}</button>{/if}
					{#if e.detail || em?.subjectLine}<small>{[em?.subjectLine, e.detail].filter(Boolean).join(' · ')}</small>{/if}
				</div>
				<time>{TIME.format(new Date(e.when))}</time>
			</div>
		{/each}
	{/each}
	<p class="lede end">Shown in your time zone. {fmtStamp(events[events.length - 1].when) ? `Oldest shown: ${fmtStamp(events[events.length - 1].when)}.` : ''}</p>
{/if}

<style>
	.link { color: var(--accent-ink); font-weight: 500; text-align: left; }
	@media (hover: hover) and (pointer: fine) { .link:hover { text-decoration: underline; } }
	.dot.bad { background: #ffeceb; color: #c4271d; border-color: #ffd5d2; }
	.end { margin-top: 16px; }
</style>
