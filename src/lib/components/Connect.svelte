<script lang="ts">
	import Loupy from './Loupy.svelte';
	import Icon from './Icon.svelte';
	import { connect, type SessionInfo } from '#lib/api.svelte.ts';
	import { quote } from '#lib/quotes.ts';
	import { scrambled } from '#lib/scramble.ts';
	import { gsap } from 'gsap';
	import { onMount } from 'svelte';

	let { onconnected }: { onconnected: (s: SessionInfo) => void } = $props();
	let company = $state('');
	let user = $state('');
	let password = $state('');
	let busy = $state(false);
	let error = $state('');
	let steps = $state<{ t: string; done: boolean }[]>([]);
	let root: HTMLElement;
	const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

	onMount(() => {
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		gsap.from(root.querySelectorAll('.lg, h1, .tag, .card'), { y: 18, opacity: 0, stagger: 0.07, duration: 0.6, ease: 'power3.out' });
	});

	async function go(demo = false) {
		if (busy) return;
		busy = true; error = ''; steps = [];
		const step = async (t: string, ms: number) => { steps = [...steps, { t, done: false }]; await sleep(ms); steps[steps.length - 1].done = true; };
		try {
			const req = demo ? connect({ demo: true }) : connect({ company, user, password });
			await step(demo ? 'Loading demo data, no Eloqua needed' : 'GET login.eloqua.com/id', 450);
			const s = await req;
			password = '';
			await step(`Found your pod: ${s.pod} · ${s.host}`, 400);
			await step(`Hello, ${s.user}. Loading endpoints`, 350);
			if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
				await gsap.to(root, { clipPath: 'circle(0% at 70% 50%)', duration: 0.7, ease: 'expo.inOut' });
			}
			onconnected(s);
		} catch (e) {
			error = e instanceof Error ? e.message : 'Could not connect.';
			steps = [];
			busy = false;
		}
	}
</script>

<section class="connect" bind:this={root}>
	<div class="blob b1"></div><div class="blob b2"></div><div class="blob b3"></div>
	<div class="wrap">
		<div class="brand">
			<div class="lg"><Loupy size={104} /></div>
			<h1>Loupe</h1>
			<p class="tag">Look closely at everything in your Eloqua instance. No scripts, no JSON, no squinting.</p>
			<p class="quote" use:scrambled={quote()}></p>
		</div>
		<form class="card" onsubmit={(e) => { e.preventDefault(); go(); }} autocomplete="off">
			<h2>Connect to Eloqua</h2>
			<p class="sub">We find your pod automatically.</p>
			<div class="field"><label for="c">Company</label><input id="c" bind:value={company} placeholder="YourCompany" required spellcheck="false" /></div>
			<div class="field"><label for="u">Username</label><input id="u" bind:value={user} placeholder="first.last" required spellcheck="false" /></div>
			<div class="field"><label for="p">Password</label><input id="p" type="password" bind:value={password} required /></div>
			{#if error}<div class="err" role="alert">{error}</div>{/if}
			<button class="primary" type="submit" disabled={busy}>{busy ? 'Connecting…' : 'Connect'}</button>
			<button class="demo" type="button" disabled={busy} onclick={() => go(true)}>Or look around with demo data</button>
			<div class="steps" aria-live="polite">
				{#each steps as s, i (i)}<div><span class:ok={s.done}>{#if s.done}<Icon name="check" size={13} />{:else}<span class="orbit"></span>{/if}</span><span use:scrambled={s.t}></span></div>{/each}
			</div>
			<p class="secure"><Icon name="lock" size={13} />Your password stays in this computer's memory and is never saved.</p>
		</form>
	</div>
</section>

<style>
	.connect { position: fixed; inset: 0; display: grid; place-items: center; background: #f6f6f9; z-index: 20; overflow: auto; clip-path: circle(150% at 70% 50%); }
	.blob { position: absolute; border-radius: 50%; filter: blur(70px); opacity: 0.55; pointer-events: none; }
	.b1 { width: 520px; height: 520px; background: #bcd7ff; left: -120px; top: -140px; }
	.b2 { width: 460px; height: 460px; background: #e7cfff; right: -120px; bottom: -140px; }
	.b3 { width: 300px; height: 300px; background: #ffe2b8; left: 45%; top: 55%; }
	.wrap { position: relative; display: grid; grid-template-columns: 1.15fr 1fr; gap: 64px; align-items: center; width: min(1000px, 92vw); padding: 32px 0; }
	.lg { margin-bottom: 20px; }
	h1 { font-size: clamp(64px, 10vw, 124px); letter-spacing: -0.05em; font-weight: 750; line-height: 0.9; padding-bottom: 6px; }
	.tag { font-size: 19px; color: var(--muted); margin-top: 16px; max-width: 26ch; line-height: 1.35; }
	.quote { margin-top: 32px; font: 12px var(--mono); color: var(--faint); min-height: 1.4em; }
	.card { background: rgba(255, 255, 255, 0.66); backdrop-filter: blur(26px) saturate(1.7); border: 1px solid rgba(255, 255, 255, 0.85); box-shadow: 0 1px 0 rgba(0, 0, 0, 0.03), 0 40px 80px -30px rgba(30, 40, 90, 0.3); border-radius: 22px; padding: 32px; }
	h2 { font-size: 20px; letter-spacing: -0.02em; margin-bottom: 4px; }
	.sub { color: var(--muted); margin-bottom: 24px; }
	.field { margin-bottom: 16px; }
	label { display: block; font-size: 11px; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 6px; }
	input { width: 100%; height: 40px; border-radius: 10px; border: 1px solid var(--line-2); background: rgba(255, 255, 255, 0.92); padding: 0 12px; outline: none; transition: border-color 0.2s; }
	input:focus-visible { border-color: var(--accent); box-shadow: 0 0 0 4px var(--accent-soft); }
	.err { font-size: 12px; color: #a32116; background: #fff3f2; border: 1px solid #ffd5d1; border-radius: 9px; padding: 10px 12px; margin-bottom: 16px; }
	.primary { width: 100%; height: 42px; border-radius: 11px; background: linear-gradient(180deg, #2a95ff, #0a7cf0); color: #fff; font-weight: 600; box-shadow: 0 8px 20px -8px rgba(10, 132, 255, 0.7), inset 0 1px 0 rgba(255, 255, 255, 0.25); transition: transform 0.15s; }
	.primary:active { transform: scale(0.98); }
	.primary:disabled, .demo:disabled { opacity: 0.6; cursor: default; }
	.demo { width: 100%; margin-top: 12px; font-size: 12.5px; color: var(--accent-ink); padding: 6px; border-radius: 8px; }
	@media (hover: hover) and (pointer: fine) { .demo:hover:not(:disabled) { background: var(--accent-soft); } }
	.steps { margin-top: 16px; font: 11.5px var(--mono); color: var(--muted); min-height: 54px; }
	.steps div { display: flex; gap: 8px; align-items: center; margin: 4px 0; }
	.ok { color: var(--ok); display: grid; }
	.orbit { display: block; width: 13px; height: 13px; border-radius: 50%; border: 2px solid var(--accent-soft); border-top-color: var(--accent); animation: spin 0.7s linear infinite; }
	@keyframes spin { to { transform: rotate(360deg); } }
	.secure { display: flex; gap: 6px; align-items: center; color: var(--faint); font-size: 11.5px; margin-top: 12px; }
	@media (max-width: 900px) { .wrap { grid-template-columns: 1fr; gap: 28px; } .tag, .quote { display: none; } }
</style>
