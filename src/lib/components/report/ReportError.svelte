<script lang="ts">
	import ErrorNote from '../ErrorNote.svelte';
	import { ApiError } from '#lib/api.svelte.ts';
	let { error, retry }: { error: unknown; retry: () => void } = $props();
	const denied = $derived(error instanceof ApiError && error.status === 403);
</script>

<ErrorNote {error} {retry} />
{#if denied}<p class="note hint">The Reporting API needs the Analyzer license on your Eloqua user. Ask an Eloqua admin to assign it.</p>{/if}

<style>.hint { margin: 0 20px 20px; }</style>
