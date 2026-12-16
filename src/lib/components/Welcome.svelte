<script lang="ts">
	import Loupy from './Loupy.svelte';
	import Icon from './Icon.svelte';
	import { EP } from '#lib/registry.ts';
	import { openEndpoint } from '#lib/flows.ts';
	import { quote } from '#lib/quotes.ts';
	import { scrambled } from '#lib/scramble.ts';
	import { gsap } from 'gsap';
	import { onMount } from 'svelte';

	let root: HTMLElement;
	const tips = [
		{ id: 'emails', icon: 'mail', t: 'Emails', s: 'Folders, then a live preview' },
		{ id: 'campaigns', icon: 'canvas', t: 'Campaigns', s: 'The canvas, step by step' },
		{ id: 'customObjects', icon: 'cube', t: 'Custom Objects', s: 'Fields, records, contacts' },
		{ id: 'contact', icon: 'user', t: 'Contact', s: 'Profile, fields, activity' }
	];
	onMount(() => {
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		gsap.from(root.querySelector('.lg'), { scale: 0.6, rotate: -25, opacity: 0, duration: 0.8, ease: 'back.out(1.8)' });
		gsap.from(root.querySelectorAll('h2, p, .tip'), { y: 14, opacity: 0, stagger: 0.05, duration: 0.45, delay: 0.1, ease: 'power3.out' });
	});
</script>

<div class="welcome" bind:this={root}>
	<div>
		<div class="lg"><Loupy size={128} /></div>
		<h2>Pick an endpoint, any endpoint</h2>
		<p>Everything in the first column is browsable. Green dots work in this milestone.</p>
		<div class="tips">
			{#each tips as t (t.id)}
				<button class="tip" onclick={() => openEndpoint(EP[t.id])}><b><Icon name={t.icon} size={14} />{t.t}</b><span>{t.s}</span></button>
			{/each}
		</div>
		<p class="q" use:scrambled={quote()}></p>
	</div>
</div>

<style>
	.welcome { flex: 1 0 480px; display: grid; place-items: center; text-align: center; padding: 32px; }
	.lg { width: 128px; margin: 0 auto 20px; }
	h2 { font-size: 26px; letter-spacing: -0.03em; }
	p { color: var(--muted); margin-top: 8px; font-size: 14px; }
	.tips { display: flex; gap: 12px; justify-content: center; margin-top: 24px; flex-wrap: wrap; max-width: 470px; margin-inline: auto; }
	.tip { border: 1px solid var(--line); border-radius: 12px; padding: 16px; width: 210px; text-align: left; background: var(--panel-2); transition: transform 0.2s; }
	.tip b { display: flex; gap: 8px; align-items: center; font-size: 12.5px; margin-bottom: 4px; }
	.tip span { color: var(--muted); font-size: 12px; }
	@media (hover: hover) and (pointer: fine) { .tip:hover { transform: translateY(-2px); } }
	.q { margin-top: 24px; font: 11.5px var(--mono); color: var(--faint); min-height: 1.4em; }
</style>
