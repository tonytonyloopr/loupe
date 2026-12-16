<script lang="ts">
	// Loupy, the Loupe mascot. Eye tracking and blinking are wired globally in mascot.ts.
	let { size = 32 }: { size?: number } = $props();
</script>

<svg class="loupy" viewBox="0 0 120 120" width={size} height={size} aria-hidden="true">
	<path class="lh" d="M82 82 L104 104" />
	<path class="lh2" d="M93 93 L104 104" />
	<circle class="lens" cx="52" cy="52" r="38" />
	<path class="shine" d="M28 42 A26 26 0 0 1 42 27" />
	<g class="eyes">
		<g class="eye"><ellipse class="e" cx="41" cy="50" rx="6" ry="7.5" /><circle class="hl" cx="43" cy="47" r="2" /></g>
		<g class="eye"><ellipse class="e" cx="63" cy="50" rx="6" ry="7.5" /><circle class="hl" cx="65" cy="47" r="2" /></g>
	</g>
	<ellipse class="blush" cx="32" cy="62" rx="5" ry="3.5" />
	<ellipse class="blush" cx="72" cy="62" rx="5" ry="3.5" />
	<path class="mouth" d="M47 62 Q52 67 57 62" />
</svg>
