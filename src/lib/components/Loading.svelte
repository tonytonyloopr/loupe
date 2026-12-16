<script lang="ts">
	import Loupy from './Loupy.svelte';
	import { quote } from '#lib/quotes.ts';
	import { scrambled } from '#lib/scramble.ts';
	let { rows = 9 }: { rows?: number } = $props();
	const q = quote();
</script>

<div class="loading" aria-busy="true" aria-live="polite">
	<div class="lq"><span class="bob"><Loupy size={34} /></span><span use:scrambled={q}></span></div>
	{#each Array(rows) as _, i}<div class="sk" style:width="{50 + ((i * 37) % 45)}%"></div>{/each}
</div>
