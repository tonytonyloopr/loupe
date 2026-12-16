<script lang="ts">
	import { ICONS } from '#lib/icons.ts';
	let { name, size = 15, cls = '' }: { name: string; size?: number; cls?: string } = $props();
</script>

<svg class="i {cls}" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">{@html ICONS[name] ?? ICONS.file}</svg>
