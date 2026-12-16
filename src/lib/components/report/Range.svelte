<script lang="ts">
	import { RANGES } from '#lib/reporting.ts';
	let { days = $bindable(30) }: { days?: number } = $props();
</script>

<div class="seg" role="tablist" aria-label="Date range">
	{#each RANGES as d}<button role="tab" aria-selected={days === d} class:on={days === d} onclick={() => (days = d)}>{d} days</button>{/each}
</div>
