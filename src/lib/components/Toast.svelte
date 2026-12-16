<script lang="ts">
	import Loupy from './Loupy.svelte';
	import { toastState } from '#lib/toast.svelte.ts';
	import { fly } from 'svelte/transition';
</script>

{#key toastState.id}
	{#if toastState.msg}
		<div class="toast" role="status" transition:fly={{ y: 16, duration: 220 }}><Loupy size={32} /><div>{toastState.msg}<small>{toastState.sub}</small></div></div>
	{/if}
{/key}
