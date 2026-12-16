<script lang="ts">
	import Icon from '../Icon.svelte';
	import { strip, type Col } from '#lib/strip.svelte.ts';
	import { onMount } from 'svelte';

	// Application API 2.0 opens contacts by ID only (its contact list call is a POST of ids).
	// Browsing and searching all contacts arrives with Bulk exports.
	let { level }: { col: Col; level: number } = $props();
	let id = $state('');
	let recent = $state<string[]>([]);
	let input: HTMLInputElement;
	const KEY = 'loupe.recentContacts';

	onMount(() => {
		try { recent = JSON.parse(sessionStorage.getItem(KEY) ?? '[]'); } catch { recent = []; }
		input?.focus();
	});
	function open(v = id) {
		v = v.trim();
		if (!/^\d+$/.test(v)) return;
		recent = [v, ...recent.filter((r) => r !== v)].slice(0, 8);
		sessionStorage.setItem(KEY, JSON.stringify(recent));
		strip.open(level + 1, { kind: 'contactDetail', title: `Contact #${v}`, path: `REST/2.0/data/contact/${v}`, method: 'GET', width: 620, props: { id: v } });
	}
</script>

<div class="scroll">
	<form class="lookup" onsubmit={(e) => { e.preventDefault(); open(); }}>
		<label class="opt" for="cid">Contact ID</label>
		<div class="line">
			<input id="cid" class="inp" bind:this={input} bind:value={id} inputmode="numeric" autocomplete="off" placeholder="e.g. 10463" />
			<button class="btn blue" disabled={!/^\d+$/.test(id.trim())}>Open</button>
		</div>
		{#if id && !/^\d+$/.test(id.trim())}<p class="hint warn">Contact IDs are numbers.</p>{/if}
	</form>
	{#if recent.length}
		<div class="sect">Recent</div>
		<div class="chips">{#each recent as r (r)}<button class="btn sm" onclick={() => open(r)}><Icon name="user" size={12} />{r}</button>{/each}</div>
	{/if}
	<div class="sect">Where to find IDs</div>
	<div class="note">Any record with a <b>contactId</b>, such as a custom object record or a form submission, shows a Contact button that opens it here. You can also paste an ID from Eloqua's contact page.</div>
	<div class="note">Browsing and searching every contact needs a Bulk export. That arrives with the Export Builder.</div>
</div>

<style>
	.lookup { padding: 20px 20px 4px; display: flex; flex-direction: column; gap: 8px; }
	.line { display: flex; gap: 8px; }
	.line .inp { flex: 1; min-width: 0; }
	.hint { font-size: 12px; color: var(--muted); }
	.hint.warn { color: var(--err, #d70015); }
	.chips { display: flex; flex-wrap: wrap; gap: 8px; padding: 0 20px; }
	.note { margin: 0 20px 12px; }
	.sect { padding: 0 20px; }
</style>
