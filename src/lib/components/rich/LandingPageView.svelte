<script lang="ts">
	// A landing page: live sandboxed preview, where it lives, and what it links to.
	import { fmtDate, truthy, toneOf } from '#lib/format.ts';
	type Row = Record<string, unknown>;
	let { data }: { data: Row } = $props();
	let width = $state<'Desktop' | 'Mobile'>('Desktop');

	const html = $derived.by(() => {
		const h = data.htmlContent as Row | undefined;
		if (!h) return '';
		if (typeof h.html === 'string') return h.html;
		if (typeof h.htmlBody !== 'string') return '';
		const meta = Array.isArray(h.metaTags) ? (h.metaTags as string[]).join('') : '';
		return `${h.docType ?? '<!doctype html>'}<html><head>${meta}${h.cssHeader ?? ''}</head><body>${h.htmlBody}</body></html>`;
	});
	const links = $derived(((data.hyperlinks as Row[] | undefined) ?? []).map((l) => ({ name: String(l.name ?? ''), href: String(l.href ?? '') })));
	const forms = $derived((data.forms as Row[] | undefined) ?? []);
	const images = $derived((data.images as Row[] | undefined) ?? []);
	const host = (u: string) => { try { return new URL(u).host; } catch { return u; } };
</script>

<div class="pills-row">
	{#if data.currentStatus}<span class="pill {toneOf(data.currentStatus)}">{data.currentStatus}</span>{/if}
	{#if data.relativePath}<span class="chip mono">{data.relativePath}</span>{/if}
	{#if data.deployedAt}<span class="chip">Live since {fmtDate(data.deployedAt)}</span>{/if}
	{#if truthy(data.isExpiryEnabled) && data.expiresAt}<span class="pill warn">Expires {fmtDate(data.expiresAt)}</span>{/if}
	{#if truthy(data.isContentProtected)}<span class="pill nodot">Gated</span>{/if}
</div>

{#if html}
	<div class="frame lp" class:mobile={width === 'Mobile'}>
		<div class="bar"><i></i><i></i><i></i><span class="url">{data.relativePath || data.name}</span>
			<span class="seg sz" role="tablist" aria-label="Preview width">{#each ['Desktop', 'Mobile'] as w}<button role="tab" aria-selected={width === w} class:on={width === w} onclick={() => (width = w as typeof width)}>{w}</button>{/each}</span>
		</div>
		<iframe title="Landing page preview" sandbox="" srcdoc={html} loading="lazy"></iframe>
	</div>
{:else}
	<p class="lede">This page has no HTML yet.</p>
{/if}

<div class="grid2 below">
	<div class="card">
		<h5>Links <small>{links.length}</small></h5>
		{#each links.slice(0, 12) as l, i (i)}
			<div class="lk"><b title={l.name}>{l.name || host(l.href)}</b><span class="mono" title={l.href}>{host(l.href)}</span></div>
		{:else}<p class="lede">No tracked links.</p>{/each}
		{#if links.length > 12}<p class="lede">and {links.length - 12} more in Fields.</p>{/if}
	</div>
	<div class="card">
		<h5>On this page</h5>
		<div class="chips">
			{#each forms as f, i (i)}<span class="chip">Form · {f.name ?? f.id}</span>{/each}
			<span class="chip">{images.length} images</span>
			{#if data.micrositeId}<span class="chip">Microsite {data.micrositeId}</span>{/if}
			{#if data.layout}<span class="chip">Layout · {data.layout}</span>{/if}
		</div>
	</div>
</div>

<style>
	.pills-row { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 12px; }
	.url { flex: 1; min-width: 0; text-align: center; font: 11px var(--mono); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
	.sz button { height: 20px; font-size: 11px; padding: 0 8px; }
	.lp iframe { margin: 0 auto; transition: width 0.24s cubic-bezier(0.2, 0.8, 0.2, 1); width: 100%; }
	.lp.mobile iframe { width: 390px; max-width: 100%; }
	/* Width, not transform: the page inside must reflow at phone width. */
	@media (prefers-reduced-motion: reduce) { .lp iframe { transition: none; } }
	.below { margin-top: 12px; }
	.lk { display: flex; justify-content: space-between; gap: 12px; padding: 5px 0; font-size: 12px; border-bottom: 1px solid var(--line); }
	.lk:last-of-type { border-bottom: 0; }
	.lk b { font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
	.lk span { white-space: nowrap; flex: 0 0 auto; }
</style>
