<script lang="ts">
	import Loading from '../Loading.svelte';
	import ErrorNote from '../ErrorNote.svelte';
	import Icon from '../Icon.svelte';
	import ContactHistory from '../rich/ContactHistory.svelte';
	import { eq, listPage } from '#lib/api.svelte.ts';
	import { colorFor, fmtDate, initials, truthy } from '#lib/format.ts';
	import { rowId } from '#lib/registry.ts';
	import { download, autoCSV } from '#lib/download.ts';
	import { settle } from '#lib/motion.ts';
	import { tick, untrack } from 'svelte';

	type Row = Record<string, unknown>;
	let { id, level = 1 }: { id: string; level?: number } = $props();
	let data = $state<Row | null>(null);
	let fieldNames = $state<Record<string, { name: string; internal: string }>>({});
	let lists = $state<Row[] | null>(null);
	let error = $state<unknown>(null);
	let view = $state<'Profile' | 'History' | 'Fields' | 'Lists' | 'Activity' | 'JSON'>('Profile');
	let box = $state<HTMLElement>();

	// Activity
	const TYPES = ['emailOpen', 'emailClickThrough', 'emailSend', 'formSubmit', 'webVisit', 'emailSubscribe', 'emailUnsubscribe', 'campaignMembership'];
	const RANGES = [30, 90, 365];
	let aType = $state('emailOpen');
	let aDays = $state(90);
	let acts = $state<Row[] | null>(null);
	let aError = $state<unknown>(null);
	let aLoading = $state(false);

	async function load() {
		error = null; data = null;
		try {
			const [c, f, m] = await Promise.all([
				eq<Row>(`REST/2.0/data/contact/${id}`, { depth: 'complete' }),
				listPage<Row>({ list: 'Bulk/2.0/contacts/fields', envelope: 'bulk' }, { page: 1, size: 1000 }).catch(() => null),
				eq<Row[]>(`REST/2.0/data/contact/${id}/membership`).catch(() => null)
			]);
			data = c;
			lists = Array.isArray(m) ? m : null;
			// fieldValues ids match the id at the end of each Bulk field's uri: /contacts/fields/100001
			if (f) fieldNames = Object.fromEntries(f.rows.map((x) => [rowId(x), { name: String(x.name), internal: String(x.internalName ?? '') }]));
			await tick(); settle(box);
		} catch (e) { error = e; }
	}
	$effect(() => { id; untrack(load); });

	// startAt/endAt are required by this endpoint; listPage does not know them, so call eq directly.
	async function fetchActs() {
		aLoading = true; aError = null;
		const end = Math.floor(Date.now() / 1000);
		try {
			const r = await eq<{ elements?: Row[] } | Row[]>(`REST/2.0/data/activities/contact/${id}/${aType}`, { startAt: end - aDays * 86400, endAt: end, count: 200, depth: 'complete' });
			acts = Array.isArray(r) ? r : (r.elements ?? []);
		} catch (e) { aError = e; acts = null; } finally { aLoading = false; }
	}
	$effect(() => { if (view === 'Activity') { aType; aDays; untrack(fetchActs); } });

	const name = $derived(data ? [data.firstName, data.lastName].filter(Boolean).join(' ') || String(data.emailAddress ?? data.name ?? `#${id}`) : '');
	const values = $derived(((data?.fieldValues as Row[] | undefined) ?? [])
		.filter((v) => v.value != null && v.value !== '')
		.map((v) => ({ id: String(v.id), field: fieldNames[String(v.id)]?.name ?? `Field ${v.id}`, internal: fieldNames[String(v.id)]?.internal ?? '', value: String(v.value) })));
	const empty = $derived(((data?.fieldValues as Row[] | undefined) ?? []).length - values.length);
	const actRows = $derived((acts ?? []).map((a) => {
		const fv = Array.isArray(a.fieldValues) ? (a.fieldValues as Row[]) : [];
		const extra = fv.map((x) => Object.entries(x).filter(([k]) => k !== 'type').map(([k, v]) => `${k}: ${v}`).join(', ')).filter(Boolean).join(' · ');
		return { when: fmtDate(a.createdAt), asset: String(a.assetName ?? ''), type: String(a.assetType ?? ''), extra, id: String(a.id ?? '') };
	}));
</script>

{#if error}
	<ErrorNote {error} retry={load} />
{:else if !data}
	<Loading />
{:else}
	<div class="scroll" bind:this={box}>
		<div class="dhead">
			<div class="big" style:background={colorFor(id)} style:border-radius="50%">{initials(name)}</div>
			<div><h4>{name}</h4><p>{[data.emailAddress, data.accountName].filter(Boolean).join(' · ')}</p></div>
		</div>
		<div class="tabs">
			<div class="seg" role="tablist" aria-label="View">
				{#each ['Profile', 'History', 'Fields', 'Lists', 'Activity', 'JSON'] as v}<button role="tab" aria-selected={view === v} class:on={view === v} onclick={() => (view = v as typeof view)}>{v}</button>{/each}
			</div>
		</div>
		<div class="pane">
			{#if view === 'Profile'}
				<div class="pills-row">
					{#if data.isSubscribed != null}{#if truthy(data.isSubscribed)}<span class="pill ok">Subscribed</span>{:else}<span class="pill bad">Unsubscribed</span>{/if}{/if}
					{#if truthy(data.isBounceback)}<span class="pill bad">Email bounces</span>{/if}
					{#if data.emailFormatPreference}<span class="chip">Prefers {data.emailFormatPreference}</span>{/if}
					{#if lists}<span class="chip">{lists.length} shared lists</span>{/if}
					<span class="chip">{values.length} fields filled</span>
				</div>
				<div class="grid2 prof">
					<div class="card"><h5>Who</h5>
						{#each [[data.title, ''], [data.accountName, 'Account'], [data.emailAddress, ''], [data.businessPhone ?? data.mobilePhone, '']].filter(([v]) => v) as [v, l]}<div class="pline">{#if l}<span>{l}</span>{/if}{v}</div>{/each}
					</div>
					<div class="card"><h5>Where</h5>
						{#each [data.address1, [data.city, data.province, data.postalCode].filter(Boolean).join(', '), data.country].filter(Boolean) as v}<div class="pline">{v}</div>{:else}<p class="lede">No address.</p>{/each}
					</div>
				</div>
				<div class="sect">Record</div>
				<div class="chips">
					{#if data.createdAt}<span class="chip">Created {fmtDate(data.createdAt)}{data.createdSourceType ? ` by ${data.createdSourceType}` : ''}</span>{/if}
					{#if data.updatedAt}<span class="chip">Updated {fmtDate(data.updatedAt)}{data.updatedSourceType ? ` by ${data.updatedSourceType}` : ''}</span>{/if}
					{#if data.subscriptionDate}<span class="chip">Subscribed {fmtDate(data.subscriptionDate)}</span>{/if}
					{#if data.currentStatus}<span class="chip">{data.currentStatus}</span>{/if}
				</div>
			{:else if view === 'History'}
				<ContactHistory {id} {level} />
			{:else if view === 'Fields'}
				{#if values.length}
					<div class="sect" style="margin-top:0">{values.length} fields with a value{empty ? `, ${empty} empty` : ''}</div>
					<div class="subtable">
						<table><thead><tr><th>Field</th><th>Value</th><th>Internal name</th></tr></thead>
							<tbody>{#each values as v (v.id)}<tr><td>{v.field}</td><td>{v.value}</td><td class="id">{v.internal || v.id}</td></tr>{/each}</tbody></table>
					</div>
				{:else}<div class="note">This contact has no field values.</div>{/if}
			{:else if view === 'Lists'}
				{#if lists?.length}
					<div class="sect" style="margin-top:0">Member of {lists.length} shared lists</div>
					<div class="subtable">
						<table><thead><tr><th>List</th><th>ID</th></tr></thead>
							<tbody>{#each lists as l (l.id)}<tr><td>{l.name}</td><td class="id">{l.id}</td></tr>{/each}</tbody></table>
					</div>
				{:else if lists}<div class="note">Not a member of any shared list.</div>
				{:else}<div class="note">List membership could not be loaded.</div>{/if}
			{:else if view === 'Activity'}
				<div class="tabs" style="padding:0 0 12px">
					<label class="opt">Type
						<select class="mini" bind:value={aType}>{#each TYPES as t}<option value={t}>{t}</option>{/each}</select>
					</label>
					<div class="opt">Last
						<div class="seg" role="group" aria-label="Date range">{#each RANGES as d}<button aria-pressed={aDays === d} class:on={aDays === d} onclick={() => (aDays = d)}>{d}d</button>{/each}</div>
					</div>
				</div>
				{#if aLoading}<Loading rows={4} />
				{:else if aError}<ErrorNote error={aError} retry={fetchActs} />
				{:else if actRows.length}
					<div class="subtable">
						<table><thead><tr><th>When</th><th>Asset</th><th>Type</th><th>Details</th></tr></thead>
							<tbody>{#each actRows as a, i (i)}<tr><td>{a.when}</td><td>{a.asset}</td><td>{a.type}</td><td>{a.extra}</td></tr>{/each}</tbody></table>
					</div>
				{:else}<div class="note">No {aType} activity in the last {aDays} days.</div>{/if}
			{:else}
				<pre class="codebox">{JSON.stringify(data, null, 2)}</pre>
			{/if}
		</div>
	</div>
	<div class="colfoot">
		<button class="btn sm blue" title="Download JSON" onclick={() => download(`contact-${id}.json`, JSON.stringify(data, null, 2), 'application/json')}><Icon name="download" size={13} />JSON</button>
		{#if view === 'Fields' && values.length}<button class="btn sm" title="Download fields as CSV" onclick={() => download(`contact-${id}-fields.csv`, autoCSV(values))}><Icon name="download" size={13} />CSV</button>{/if}
		{#if view === 'Activity' && acts?.length}<button class="btn sm" title="Download activity as CSV" onclick={() => download(`contact-${id}-${aType}.csv`, autoCSV(acts ?? []))}><Icon name="download" size={13} />CSV</button>{/if}
	</div>
{/if}

<style>
	.pills-row { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 12px; }
	.prof .pline { font-size: 12.5px; padding: 3px 0; overflow-wrap: anywhere; }
	.prof .pline span { color: var(--muted); font-size: 11.5px; margin-right: 8px; }
</style>
