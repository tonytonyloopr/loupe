<script lang="ts">
	// A thin magnitude bar. Always paired with a visible number, never on its own.
	let { value, max = 1, tone = '' }: { value: number; max?: number; tone?: string } = $props();
	const w = $derived(max > 0 ? Math.max(0, Math.min(1, value / max)) : 0);
</script>

<span class="meter {tone}" aria-hidden="true"><i style:width="{w * 100}%"></i></span>
