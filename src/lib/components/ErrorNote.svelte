<script lang="ts">
	let { error, retry }: { error: unknown; retry?: () => void } = $props();
	const msg = $derived(error instanceof Error ? error.message : String(error));
</script>

<div class="err-note" role="alert">
	<b>That did not work</b>{msg}
	{#if retry}<div style="margin-top:10px"><button class="btn" onclick={retry}>Try again</button></div>{/if}
</div>
