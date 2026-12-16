<script lang="ts">
	import Column from './Column.svelte';
	import Welcome from './Welcome.svelte';
	import { strip } from '#lib/strip.svelte.ts';
	import { tick } from 'svelte';

	let el: HTMLElement;
	// Finder behaviour: after a column opens or closes, bring the rightmost column into view.
	$effect(() => {
		strip.cols.length;
		tick().then(() => {
			const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
			el?.scrollTo({ left: el.scrollWidth, behavior: reduce ? 'auto' : 'smooth' });
		});
	});
</script>

<section class="browser" bind:this={el} aria-label="Columns">
	{#each strip.cols as col, i (col.key)}
		<Column {col} level={i} last={i === strip.cols.length - 1} />
	{/each}
	{#if strip.cols.length === 1}<Welcome />{/if}
</section>

<style>
	.browser { display: flex; overflow-x: auto; overflow-y: hidden; min-height: 0; background: var(--panel); }
	.browser::-webkit-scrollbar { height: 8px; }
	.browser::-webkit-scrollbar-thumb { background: rgba(0, 0, 0, 0.15); border-radius: 4px; }
</style>
