<script lang="ts">
	// A person, not a record: who they are, what they can do, what they belong to.
	import { colorFor, fmtDate, initials, label, truthy } from '#lib/format.ts';
	type Row = Record<string, unknown>;
	let { data }: { data: Row } = $props();
	let q = $state('');
	const name = $derived(String(data.name ?? ([data.firstName, data.lastName].filter(Boolean).join(' ') || data.loginName || 'User')));
	const groups = $derived((data.securityGroups as Row[] | undefined) ?? []);
	const caps = $derived(((data.capabilities as unknown[] | undefined) ?? []).map((c) => (typeof c === 'string' ? c : String((c as Row).name ?? (c as Row).type ?? JSON.stringify(c)))));
	const beta = $derived(((data.betaAccess as unknown[] | undefined) ?? []).length);
	const perms = $derived(['interfacePermissions', 'productPermissions', 'typePermissions'].map((k) => [k, data[k]] as const)
		.filter(([, v]) => v != null).map(([k, v]) => ({ k: label(k.replace('Permissions', '')), n: Array.isArray(v) ? v.length : typeof v === 'object' ? Object.keys(v as Row).length : 0 })));
	const shown = $derived(q ? caps.filter((c) => c.toLowerCase().includes(q.toLowerCase())) : caps);
	const contact = $derived([data.emailAddress, data.phone ?? data.cellPhone].filter(Boolean).map(String));
	const place = $derived([data.city, data.country].filter(Boolean).join(', '));
</script>

<div class="who">
	<span class="ava" style:background={colorFor(name)}>{initials(name)}</span>
	<div class="wt">
		<b>{name}</b>
		<span>{[data.jobTitle, data.department].filter(Boolean).join(' · ') || 'No title'}</span>
		<div class="pills-row">
			{#if truthy(data.isDisabled)}<span class="pill bad">Disabled</span>{:else}<span class="pill ok">Active</span>{/if}
			{#if truthy(data.ssoOnly)}<span class="pill nodot">SSO only</span>{/if}
			{#if truthy(data.isAssetManager)}<span class="pill nodot">Asset manager</span>{/if}
			{#if data.loginName}<span class="chip mono">{data.loginName}</span>{/if}
		</div>
	</div>
</div>

<div class="grid2">
	<div class="card">
		<h5>Contact</h5>
		{#each contact as c}<div class="line">{c}</div>{/each}
		{#if place}<div class="line dim">{place}</div>{/if}
		{#if data.senderDisplayName || data.senderEmailAddress}<div class="line dim">Sends as {data.senderDisplayName ?? ''} {data.senderEmailAddress ? `<${data.senderEmailAddress}>` : ''}</div>{/if}
		{#if data.createdAt}<div class="line dim">User since {fmtDate(data.createdAt)}</div>{/if}
		{#if !contact.length && !place}<p class="lede">No contact details.</p>{/if}
	</div>
	<div class="card">
		<h5>Security groups <small>{groups.length}</small></h5>
		<div class="chips">{#each groups as g, i (i)}<span class="chip">{g.name ?? `Group ${g.id}`}</span>{:else}<span class="lede">None.</span>{/each}</div>
		{#if perms.length || beta}
			<div class="sect">Permissions</div>
			<div class="chips">{#each perms as p}<span class="chip">{p.k} · {p.n}</span>{/each}{#if beta}<span class="chip">Beta features · {beta}</span>{/if}</div>
		{/if}
	</div>
</div>

{#if caps.length}
	<div class="card caps">
		<h5>Capabilities <small>{caps.length}</small><span class="sp"></span><input class="inp sm" bind:value={q} placeholder="Filter" aria-label="Filter capabilities" /></h5>
		<div class="chips">{#each shown as c (c)}<span class="chip">{label(c)}</span>{/each}</div>
	</div>
{/if}

<style>
	.who { display: flex; gap: 16px; align-items: center; margin-bottom: 16px; }
	.ava { width: 56px; height: 56px; border-radius: 50%; display: grid; place-items: center; color: #fff; font-weight: 700; font-size: 19px; flex: 0 0 auto; }
	.wt { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
	.wt b { font-size: 16px; font-weight: 650; letter-spacing: -0.01em; }
	.wt > span { color: var(--muted); font-size: 12px; }
	.pills-row { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
	.line { font-size: 12.5px; padding: 3px 0; overflow-wrap: anywhere; }
	.line.dim { color: var(--muted); font-size: 12px; }
	.caps { margin-top: 12px; }
	.inp.sm { height: 26px; width: 140px; font-size: 11.5px; }
	.card .sect { margin: 16px 0 8px; }
</style>
