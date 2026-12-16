<script lang="ts" generics="T">
	import Icon from './Icon.svelte';
	import { reveal } from '#lib/motion.ts';
	import { tick } from 'svelte';

	interface Item { key: string; title: string; sub?: string; meta?: string; icon?: string; folder?: boolean; raw: T }
	let { items, onopen, empty = 'Nothing here. Suspiciously tidy.' }: { items: Item[]; onopen: (item: Item) => void; empty?: string } = $props();
	let active = $state<string | null>(null);
	let box: HTMLElement;

	$effect(() => {
		items;
		tick().then(() => reveal(box));
	});
</script>

<div class="rows" bind:this={box}>
	{#each items as it (it.key)}
		<button class="row" class:active={active === it.key} data-anim onclick={() => { active = it.key; onopen(it); }}>
			<span class="ri" class:folder={it.folder}><Icon name={it.icon ?? 'file'} size={16} /></span>
			<span class="rl">
				<span class="rt">{it.title}</span>
				{#if it.sub}<span class="rs">{it.sub}</span>{/if}
				{#if it.meta}<span class="rm">{it.meta}</span>{/if}
			</span>
			<span class="arrow"><Icon name="chev" size={11} /></span>
		</button>
	{:else}
		<div class="empty-note">{empty}</div>
	{/each}
</div>
