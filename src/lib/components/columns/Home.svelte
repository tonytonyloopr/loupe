<script lang="ts">
	import Icon from '../Icon.svelte';
	import { CATEGORIES, ENDPOINTS } from '#lib/registry.ts';
	import { shortPath } from '#lib/format.ts';
	import { openEndpoint } from '#lib/flows.ts';
	import { strip } from '#lib/strip.svelte.ts';
	import { onMount } from 'svelte';

	let q = $state('');
	let input: HTMLInputElement;
	const match = (e: (typeof ENDPOINTS)[number]) => !q || `${e.name} ${e.list ?? e.path ?? ''}`.toLowerCase().includes(q.toLowerCase());
	const sections = $derived(
		CATEGORIES.map((c) => {
			const eps = ENDPOINTS.filter((e) => e.cat === c.id && match(e));
			const groups = [...new Set(eps.map((e) => e.group))].map((g) => ({ name: g, items: eps.filter((e) => e.group === g) }));
			return { ...c, groups };
		}).filter((c) => c.groups.length)
	);

	onMount(() => {
		const onKey = (e: KeyboardEvent) => {
			if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
				e.preventDefault();
				strip.truncate(1);
				input?.focus();
			}
		};
		addEventListener('keydown', onKey);
		return () => removeEventListener('keydown', onKey);
	});
</script>

<div class="colfilter">
	<label><Icon name="search" /><span class="sr-only">Find an endpoint</span><input bind:this={input} bind:value={q} placeholder="Find an endpoint" /><kbd>⌘K</kbd></label>
</div>
<div class="scroll home-list">
	{#each sections as c (c.id)}
		<section class="hsec" style:--cat={c.color}>
			<div class="hcat"><i></i>{c.name}<span class="badge">{c.badge}</span></div>
			{#each c.groups as g (g.name)}
				<div class="grp-title">{g.name}</div>
				{#each g.items as e (e.id)}
					<button class="ep" class:active={strip.current?.id === e.id} onclick={() => openEndpoint(e)}>
						<span class="ico"><Icon name={e.icon} size={14} /></span>
						<span class="et"><span class="en">{e.name}</span><span class="ep-p">{shortPath(e.list ?? e.path ?? '/' + e.id)}</span></span>
						{#if e.milestone === 'M1'}<span class="live" title="Works in this milestone"></span>{:else}<span class="ms">{e.milestone}</span>{/if}
					</button>
				{/each}
			{/each}
		</section>
	{:else}
		<div class="empty-note">No endpoint matches “{q}”.</div>
	{/each}
</div>

<style>
	.home-list { padding: 4px 0 16px; }
	.hsec { padding: 4px 8px 8px; }
	.hsec + .hsec { border-top: 1px solid var(--line); margin-top: 8px; padding-top: 12px; }
	.hcat { display: flex; align-items: center; gap: 8px; padding: 8px 10px 4px; font-weight: 650; font-size: 12.5px; }
	.hcat i { width: 8px; height: 8px; border-radius: 50%; background: var(--cat); display: block; }
	.badge { margin-left: auto; font: 600 9.5px var(--mono); letter-spacing: 0.04em; color: var(--cat); background: color-mix(in srgb, var(--cat) 13%, transparent); padding: 2px 6px; border-radius: 4px; }
	.grp-title { font-size: 10.5px; color: var(--faint); font-weight: 650; text-transform: uppercase; letter-spacing: 0.07em; padding: 12px 10px 4px; }
	.ep { display: flex; align-items: center; gap: 12px; width: 100%; padding: 8px 10px; margin: 1px 0; border-radius: 9px; text-align: left; color: #2c2c2e; }
	.ico { width: 28px; height: 28px; border-radius: 8px; display: grid; place-items: center; background: color-mix(in srgb, var(--cat) 14%, transparent); color: var(--cat); flex: 0 0 auto; }
	.et { display: flex; flex-direction: column; gap: 1px; min-width: 0; flex: 1; }
	.en { font-size: 13px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
	.ep-p { font: 11px var(--mono); color: var(--faint); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
	.live { width: 6px; height: 6px; border-radius: 50%; background: var(--ok); flex: 0 0 auto; margin-left: 8px; }
	.ms { font: 10px var(--mono); color: var(--faint); flex: 0 0 auto; margin-left: 8px; }
	.ep.active { background: var(--cat); color: #fff; }
	.ep.active .ico { background: rgba(255, 255, 255, 0.22); color: #fff; }
	.ep.active .ep-p, .ep.active .ms { color: rgba(255, 255, 255, 0.75); }
	@media (hover: hover) and (pointer: fine) { .ep:not(.active):hover { background: rgba(0, 0, 0, 0.045); } }
</style>
