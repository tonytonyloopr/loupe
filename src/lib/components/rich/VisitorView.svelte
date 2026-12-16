<script lang="ts">
	// A website visitor: where they are, how engaged they are, the path they took.
	import Stats from '../view/Stats.svelte';
	import { fmtDuration, fmtNum, fmtStamp } from '#lib/format.ts';
	type Row = Record<string, unknown>;
	let { data }: { data: Row } = $props();
	const place = $derived([data.V_CityFromIP, data.V_ProvinceFromIP, data.V_CountryFromIP ?? data.V_CountryName].filter(Boolean).join(', '));
	const company = $derived(String(data.V_CompanyNameFromIP1 || data.V_CompanyDNSName || ''));
	const visits = $derived(Number(data.V_Total_Visits) || 0);
	const pages = $derived(Number(data.V_Total_Pages) || 0);
	const time = $derived(Number(data.V_Total_Time) || 0);
	const path = (u: unknown) => { try { const x = new URL(String(u)); return x.host + x.pathname; } catch { return String(u ?? ''); } };
</script>

<div class="geo">
	<div class="pin" aria-hidden="true"><svg viewBox="0 0 24 24" class="i"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg></div>
	<div><b>{place || 'Location unknown'}</b><span>{[company, data.V_ISPFromIP && data.V_ISPFromIP !== company ? `via ${data.V_ISPFromIP}` : ''].filter(Boolean).join(' · ') || 'No company from IP'}</span></div>
	{#if data.externalId}<span class="pill info nodot linked">Known contact</span>{:else}<span class="pill nodot linked">Anonymous</span>{/if}
</div>

<Stats items={[
	{ label: 'Visits', value: fmtNum(visits), sub: data.V_FirstVisitDateAndTime ? `since ${fmtStamp(data.V_FirstVisitDateAndTime)}` : undefined },
	{ label: 'Pages read', value: fmtNum(pages), sub: visits ? `${(pages / visits).toFixed(1)} per visit` : undefined },
	{ label: 'Time on site', value: fmtDuration(time) || '0s', sub: visits ? `${fmtDuration(time / visits)} per visit` : undefined },
	{ label: 'Last seen', value: data.V_LastVisitDateAndTime ? fmtStamp(data.V_LastVisitDateAndTime) : 'Never' }
]} />

<div class="card trail">
	<h5>Last visit</h5>
	<ol>
		<li><span class="k">Entered on</span><span class="mono" title={String(data.V_FirstPageInVisit ?? '')}>{path(data.V_FirstPageInVisit) || 'unknown'}</span></li>
		<li><span class="k">Left from</span><span class="mono" title={String(data.V_LastPageInVisit ?? '')}>{path(data.V_LastPageInVisit) || 'unknown'}</span></li>
		<li><span class="k">Pages this visit</span><span>{fmtNum(Number(data.V_Current_Total_Pages) || 0)} in {fmtDuration(Number(data.V_Current_Visit_Length) || 0) || '0s'}</span></li>
	</ol>
	<div class="chips">
		{#if data.V_Browser_Type}<span class="chip">{data.V_Browser_Type}</span>{/if}
		{#if data.V_TimeZone}<span class="chip">{data.V_TimeZone}</span>{/if}
		{#if data.V_IPAddress}<span class="chip mono">{data.V_IPAddress}</span>{/if}
	</div>
</div>

<style>
	.geo { display: flex; gap: 14px; align-items: center; margin-bottom: 16px; }
	.pin { width: 44px; height: 44px; border-radius: 12px; background: #fff4e0; color: #b86e00; display: grid; place-items: center; flex: 0 0 auto; }
	.pin svg { width: 22px; height: 22px; }
	.geo b { display: block; font-size: 15px; font-weight: 650; }
	.geo span:not(.pill) { color: var(--muted); font-size: 12px; }
	.linked { margin-left: auto; }
	.trail { margin-top: 12px; }
	ol { list-style: none; margin-bottom: 12px; }
	li { display: flex; justify-content: space-between; gap: 16px; padding: 7px 0; border-bottom: 1px solid var(--line); font-size: 12px; }
	li .k { color: var(--muted); flex: 0 0 auto; }
	li > span:last-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
