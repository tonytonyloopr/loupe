<script lang="ts">
	// The form as a visitor would see it (inert), then what happens after they press submit.
	import { label, truthy } from '#lib/format.ts';
	type Row = Record<string, unknown>;
	let { data }: { data: Row } = $props();

	const els = $derived((data.elements as Row[] | undefined) ?? []);
	const steps = $derived((data.processingSteps as Row[] | undefined) ?? []);
	const rules = (f: Row) => ((f.validations as Row[] | undefined) ?? [])
		.filter((v) => truthy(v.isEnabled ?? 'true'))
		.map((v) => String((v.condition as Row | undefined)?.type ?? v.name ?? '').replace(/^Is/, '').replace(/Condition$/, ''))
		.filter(Boolean);
	const required = (f: Row) => rules(f).includes('Required');
	const ruleName = (r: string) => ({ Required: 'Required', EmailAddress: 'Email address', TextLength: 'Length limit', NotUrl: 'No URLs', CleanHtml: 'No HTML', DateTime: 'Date' } as Record<string, string>)[r] ?? label(r);
	const stepName = (t: unknown) => label(String(t ?? '').replace(/^FormStep/, ''));
	const isChoice = (t: string) => /select|radio/i.test(t);
	const fieldsOf = (e: Row): Row[] => (Array.isArray(e.fields) ? (e.fields as Row[]) : Array.isArray(e.elements) ? (e.elements as Row[]) : []);
	const count = $derived(els.reduce((n, e) => n + (e.type === 'FormFieldGroup' ? fieldsOf(e).length : e.displayType === 'submit' ? 0 : 1), 0));
</script>

{#snippet field(f: Row)}
	{@const t = String(f.displayType ?? 'text')}
	{#if t === 'submit'}
		<div class="ff"><span class="submit">{f.name || 'Submit'}</span></div>
	{:else if t === 'hidden'}
		<div class="ff hidden"><span class="chip mono">hidden · {f.htmlName}</span></div>
	{:else if t === 'checkbox'}
		<div class="ff"><span class="cb"><span class="box" aria-hidden="true"></span>{f.name}{#if required(f)}<em>*</em>{/if}</span>{@render meta(f)}</div>
	{:else}
		<div class="ff">
			<span class="fl">{f.name}{#if required(f)}<em>*</em>{/if}</span>
			<span class="input" class:select={isChoice(t)} class:area={t === 'textArea'}>{isChoice(t) ? 'Choose one' : ''}</span>
			{@render meta(f)}
		</div>
	{/if}
{/snippet}
{#snippet meta(f: Row)}
	<span class="fm"><code>{f.htmlName}</code>{#each rules(f).filter((r) => r !== 'Required') as r}<span class="rule">{ruleName(r)}</span>{/each}{#if f.optionListId && f.optionListId !== '0'}<span class="rule">Option list {f.optionListId}</span>{/if}</span>
{/snippet}

<div class="formwrap">
	<div class="paper" aria-label="Form preview">
		<div class="ptitle">{data.name}</div>
		{#each els as e, i (String(e.id ?? i))}
			{#if e.type === 'FormFieldGroup'}
				<fieldset><legend>{e.name}</legend>{#each fieldsOf(e) as f, j (String(f.id ?? j))}{@render field(f)}{/each}</fieldset>
			{:else}
				{@render field(e)}
			{/if}
		{:else}
			<p class="lede">This form has no fields yet.</p>
		{/each}
	</div>
	<div class="side">
		<div class="pills-row">
			<span class="pill nodot">{count} fields</span>
			{#if truthy(data.isFormSpamProtectionEnabled)}<span class="pill ok">Spam protection on</span>{:else}<span class="pill warn">Spam protection off</span>{/if}
			{#if truthy(data.isResponsive)}<span class="pill nodot">Responsive</span>{/if}
			{#if truthy(data.isHidden)}<span class="pill nodot">Hidden</span>{/if}
		</div>
		<div class="sect">After submit</div>
		{#if steps.length}
			<ol class="flow">
				{#each steps as s, i (String(s.id ?? i))}
					<li><span class="n">{i + 1}</span><span class="tx"><b>{s.name || stepName(s.type)}</b><small>{stepName(s.type)}{s.execute && s.execute !== 'always' ? ` · runs ${label(String(s.execute)).toLowerCase()}` : ''}{Array.isArray(s.mappings) ? ` · ${(s.mappings as unknown[]).length} mapped fields` : ''}</small></span></li>
				{/each}
			</ol>
		{:else}
			<p class="lede">No processing steps. Submissions are stored and nothing else happens.</p>
		{/if}
	</div>
</div>

<style>
	.formwrap { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(200px, 1fr); gap: 20px; align-items: start; }
	@container (max-width: 560px) { .formwrap { grid-template-columns: 1fr; } }
	.paper { background: #fff; border: 1px solid var(--line); border-radius: 12px; padding: 20px; box-shadow: 0 1px 0 rgba(0, 0, 0, 0.02), 0 12px 32px -24px rgba(0, 0, 0, 0.25); }
	.ptitle { font-size: 15px; font-weight: 650; margin-bottom: 16px; letter-spacing: -0.01em; }
	.ff { margin-bottom: 14px; }
	.ff.hidden { margin-bottom: 8px; }
	.fl { display: block; font-size: 12px; font-weight: 550; margin-bottom: 5px; }
	em { color: var(--danger); font-style: normal; margin-left: 2px; }
	.input { display: block; height: 30px; border: 1px solid var(--line-2); border-radius: 7px; background: var(--panel-2); font-size: 12px; color: var(--faint); padding: 6px 10px; }
	.input.area { height: 60px; }
	.input.select { background: var(--panel-2) var(--chev) no-repeat right 10px center / 12px 12px; }
	.cb { display: flex; gap: 8px; align-items: center; font-size: 12.5px; }
	.box { width: 15px; height: 15px; border: 1px solid var(--line-2); border-radius: 4px; background: var(--panel-2); flex: 0 0 auto; }
	.submit { display: inline-flex; height: 32px; align-items: center; padding: 0 18px; border-radius: 8px; background: var(--accent); color: #fff; font-weight: 600; font-size: 12.5px; }
	.fm { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 5px; align-items: center; }
	.fm code { font: 10.5px var(--mono); color: var(--faint); }
	.rule { font-size: 10.5px; color: var(--accent-ink); background: var(--accent-soft); padding: 1px 6px; border-radius: 4px; }
	fieldset { border: 1px dashed var(--line-2); border-radius: 10px; padding: 12px 14px 2px; margin-bottom: 14px; }
	legend { font-size: 11px; font-weight: 650; color: var(--muted); padding: 0 6px; }
	.pills-row { display: flex; flex-wrap: wrap; gap: 6px; }
	.side .sect { margin-top: 20px; }
	.flow { list-style: none; display: flex; flex-direction: column; position: relative; }
	.flow li { display: flex; gap: 12px; padding-bottom: 14px; position: relative; }
	.flow li:not(:last-child)::after { content: ''; position: absolute; left: 11px; top: 26px; bottom: 2px; width: 1px; background: var(--line-2); }
	.n { width: 23px; height: 23px; border-radius: 50%; background: var(--accent-soft); color: var(--accent-ink); font-size: 11px; font-weight: 700; display: grid; place-items: center; flex: 0 0 auto; }
	.tx { min-width: 0; display: flex; flex-direction: column; gap: 2px; padding-top: 2px; }
	.tx b { font-weight: 550; font-size: 12.5px; }
	.tx small { color: var(--muted); font-size: 11px; }
</style>
