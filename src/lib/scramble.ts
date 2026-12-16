// Text "decode" effect for the funny quotes. Respects reduced motion.
const CHARS = 'abcdefghijklmnopqrstuvwxyz/{}<>=*';

export function scramble(el: HTMLElement, text: string, dur = 600) {
	if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = text; return; }
	const start = performance.now();
	const tick = (t: number) => {
		const p = Math.min(1, (t - start) / dur);
		const n = Math.floor(text.length * p);
		el.textContent = text.slice(0, n) + [...text.slice(n, n + 10)].map((c) => (c === ' ' ? ' ' : CHARS[Math.floor(Math.random() * CHARS.length)])).join('');
		if (p < 1) requestAnimationFrame(tick);
		else el.textContent = text;
	};
	requestAnimationFrame(tick);
}

/** Svelte action: <span use:scrambled={text}> */
export function scrambled(el: HTMLElement, text: string) {
	scramble(el, text);
	return { update: (t: string) => scramble(el, t) };
}
