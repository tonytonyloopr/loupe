<script lang="ts">
	// The schema of a custom object or event: every field, its type, and the special roles.
	import { label } from '#lib/format.ts';
	type Row = Record<string, unknown>;
	let { data }: { data: Row } = $props();
	const fields = $derived((data.fields as Row[] | undefined) ?? []);
	const role = (f: Row) => [
		String(f.id) === String(data.displayNameFieldId) ? 'Display name' : '',
		String(f.id) === String(data.emailAddressFieldId) ? 'Email key' : '',
		String(f.id) === String(data.uniqueCodeFieldId) ? 'Unique code' : ''
	].filter(Boolean);
	const types = $derived(Object.entries(fields.reduce<Record<string, number>>((a, f) => ((a[String(f.dataType ?? 'text')] = (a[String(f.dataType ?? 'text')] ?? 0) + 1), a), {})));
	const sessions = $derived((data.sessions as Row[] | undefined) ?? []);
</script>

<div class="chips summary">
	<span class="chip">{fields.length} fields</span>
	{#each types as [t, n]}<span class="chip">{label(t)} · {n}</span>{/each}
	{#if sessions.length}<span class="chip">{sessions.length} sessions</span>{/if}
</div>
<div class="subtable tall">
	<table>
		<thead><tr><th>Field</th><th>Type</th><th>Shown as</th><th>Internal name</th></tr></thead>
		<tbody>
			{#each fields as f (String(f.id))}
				<tr>
					<td><b class="fname">{f.name}</b>{#each role(f) as r}<span class="pill info nodot role">{r}</span>{/each}</td>
					<td><span class="typ t-{String(f.dataType ?? 'text').toLowerCase()}">{label(String(f.dataType ?? 'text'))}</span></td>
					<td class="dim">{label(String(f.displayType ?? ''))}</td>
					<td class="mono">{f.internalName}</td>
				</tr>
			{:else}<tr><td colspan="4" class="dim">No fields.</td></tr>{/each}
		</tbody>
	</table>
</div>
{#if sessions.length}
	<div class="sect">Sessions</div>
	<div class="chips">{#each sessions as s, i (i)}<span class="chip">{s.name}</span>{/each}</div>
{/if}

<style>
	.summary { margin-bottom: 12px; }
	.tall { max-height: 520px; }
	.fname { font-weight: 550; }
	.role { margin-left: 8px; height: 18px; font-size: 10.5px; }
	.typ { font: 600 10.5px var(--mono); padding: 2px 6px; border-radius: 4px; background: rgba(0, 0, 0, 0.055); color: var(--muted); }
	.t-date { background: #fff4e0; color: #a35f00; }
	.t-number, .t-numeric, .t-largetext { background: #f3ebfb; color: #7a2fa8; }
	.t-text, .t-string { background: var(--accent-soft); color: var(--accent-ink); }
</style>
