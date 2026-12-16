<script lang="ts">
	import Icon from '../Icon.svelte';
	import { toast } from '#lib/toast.svelte.ts';
	let { text, what = 'Statement' }: { text: string; what?: string } = $props();
	const copy = async () => { await navigator.clipboard.writeText(text); toast('Copied', `${what} is on your clipboard.`); };
</script>

<div class="copyline"><pre class="codebox">{text}</pre><button class="btn sm icon" onclick={copy} aria-label="Copy {what.toLowerCase()}" title="Copy"><Icon name="copy" size={13} /></button></div>
