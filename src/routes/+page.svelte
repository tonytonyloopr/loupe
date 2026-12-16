<script lang="ts">
	import Connect from '#lib/components/Connect.svelte';
	import Strip from '#lib/components/Strip.svelte';
	import Toast from '#lib/components/Toast.svelte';
	import Loupy from '#lib/components/Loupy.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { session, disconnect, apiCalls, type SessionInfo } from '#lib/api.svelte.ts';
	import { strip } from '#lib/strip.svelte.ts';
	import { openInfo } from '#lib/flows.ts';
	import { startMascot } from '#lib/mascot.ts';
	import { quote } from '#lib/quotes.ts';
	import { scramble } from '#lib/scramble.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import { onMount } from 'svelte';

	let info = $state<SessionInfo | null>(null);
	let ready = $state(false);
	let quoteEl = $state<HTMLElement>();

	function enter(s: SessionInfo) {
		info = s;
		strip.reset();
		strip.open(0, { kind: 'home', title: 'Endpoints', crumb: 'Home', width: 290, count: '' });
	}

	onMount(() => {
		const stop = startMascot();
		session().then((s) => { if (s.connected) enter(s); ready = true; });
		const t = setInterval(() => quoteEl && scramble(quoteEl, quote(), 700), 9000);
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape' && !/INPUT|SELECT|TEXTAREA/.test((document.activeElement as HTMLElement)?.tagName ?? '')) strip.back();
		};
		addEventListener('keydown', onKey);
		return () => { stop(); clearInterval(t); removeEventListener('keydown', onKey); };
	});

	async function leave() {
		await disconnect();
		info = null;
		strip.reset();
		toast('Disconnected', 'Credentials wiped from memory. Poof.');
	}
	const initials = $derived((info?.company ?? '').slice(0, 2).toUpperCase());
</script>

{#if ready && !info}
	<Connect onconnected={enter} />
{:else if info}
	<div class="app">
		<header class="toolbar">
			<div class="brand"><Loupy size={26} />Loupe</div>
			{#if info.demo}<span class="demo-pill">Demo data</span>{/if}
			<div class="sp"></div>
			<button class="btn" class:on={strip.infoAt() > 0} aria-pressed={strip.infoAt() > 0} disabled={!strip.current} onclick={() => strip.current && openInfo(strip.current)}><Icon name="code" size={13} />Endpoint info</button>
			<div class="me">
				<span class="av">{initials}</span>
				<span class="who"><b>{info.company}\{info.user}</b><span>{info.host}</span></span>
				<button class="icon-btn" onclick={leave} title="Disconnect" aria-label="Disconnect"><Icon name="logout" /></button>
			</div>
		</header>

		<Strip />

		<footer class="statusbar">
			<span class="conn"><span class="dot"></span>Connected · {info.pod}</span>
			<span class="div"></span>
			<button class="icon-btn" disabled={strip.cols.length < 2} onclick={() => strip.back()} title="Back (Esc)" aria-label="Back"><Icon name="back" /></button>
			<nav class="crumbs" aria-label="Breadcrumb">
				{#each strip.cols as c, i (c.key)}
					{#if i > 0}<span class="sep"><Icon name="chev" size={11} /></span>{/if}
					<button class="crumb" class:last={i === strip.cols.length - 1} aria-current={i === strip.cols.length - 1 ? 'page' : undefined} onclick={() => strip.truncate(i + 1)} title={c.crumb ?? c.title}>
						{#if i === 0}<Icon name="home" size={13} />{/if}
						{#if i === 1 && strip.current}<i style:background={strip.current.cat === 'bulk' ? 'var(--c-bulk)' : strip.current.cat === 'rep' ? 'var(--c-rep)' : 'var(--c-app)'}></i>{/if}
						<span>{c.crumb ?? c.title}</span>
					</button>
				{/each}
			</nav>
			<span class="q" bind:this={quoteEl}>{quote()}</span>
			<span class="calls">{apiCalls()} API call{apiCalls() === 1 ? '' : 's'}</span>
		</footer>
	</div>
{/if}
<Toast />

<style>
	.app { position: fixed; inset: 0; display: grid; grid-template-rows: 56px minmax(0, 1fr) 44px; background: var(--panel); }
	.toolbar { display: flex; align-items: center; gap: 12px; padding: 0 20px; border-bottom: 1px solid var(--line); }
	.brand { display: flex; align-items: center; gap: 8px; font-weight: 700; font-size: 14px; letter-spacing: -0.02em; }
	.demo-pill { font: 600 10.5px var(--mono); color: #b86e00; background: #fff4e0; padding: 3px 8px; border-radius: 7px; }
	.sp { flex: 1; }
	.me { display: flex; align-items: center; gap: 8px; padding-left: 12px; border-left: 1px solid var(--line); font-size: 12px; }
	.av { width: 28px; height: 28px; border-radius: 50%; background: linear-gradient(140deg, #34c759, #0a84ff); color: #fff; display: grid; place-items: center; font-weight: 700; font-size: 11px; }
	.who { display: flex; flex-direction: column; line-height: 1.3; min-width: 0; }
	.who b { font-weight: 600; max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.who span { color: var(--muted); font-size: 11px; }
	.icon-btn { width: 28px; height: 28px; border-radius: 7px; display: grid; place-items: center; color: var(--muted); flex: 0 0 auto; }
	.icon-btn:disabled { opacity: 0.35; cursor: default; }
	@media (hover: hover) and (pointer: fine) { .icon-btn:hover:not(:disabled) { background: rgba(0, 0, 0, 0.05); color: var(--text); } }
	.statusbar { display: flex; align-items: center; gap: 12px; padding: 0 20px; border-top: 1px solid var(--line); font-size: 11.5px; color: var(--muted); background: var(--panel-2); white-space: nowrap; overflow: hidden; }
	.conn { display: inline-flex; align-items: center; flex: 0 0 auto; }
	.dot { width: 7px; height: 7px; border-radius: 50%; background: var(--ok); margin-right: 8px; box-shadow: 0 0 0 3px rgba(52, 199, 89, 0.18); }
	.div { width: 1px; height: 18px; background: var(--line-2); flex: 0 0 auto; }
	.crumbs { display: flex; align-items: center; gap: 2px; min-width: 0; overflow: hidden; font-size: 12.5px; }
	.crumb { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 6px; font-weight: 500; color: var(--muted); min-width: 0; max-width: 220px; flex: 0 1 auto; }
	.crumb span { overflow: hidden; text-overflow: ellipsis; }
	.crumb i { width: 8px; height: 8px; border-radius: 50%; display: block; flex: 0 0 auto; }
	.crumb:first-child, .crumb.last { flex-shrink: 0; }
	.crumb.last { background: var(--accent-soft); color: var(--accent-ink); font-weight: 650; }
	@media (hover: hover) and (pointer: fine) { .crumb:not(.last):hover { background: rgba(0, 0, 0, 0.05); color: var(--text); } }
	.sep { color: var(--faint); display: grid; }
	.q { flex: 1 1 0; min-width: 0; text-align: right; font: 11px var(--mono); color: var(--faint); overflow: hidden; text-overflow: ellipsis; }
	.calls { flex: 0 0 auto; margin-left: auto; text-align: right; font-variant-numeric: tabular-nums; }
	@media (max-width: 960px) { .who, .q { display: none; } }
</style>
