import { gsap } from 'gsap';

// App-shell motion. Each kind of change gets its own, small treatment, so the strip
// never repeats the same animation everywhere:
//   new column      -> slides in from the right (navigation, you went deeper)
//   replaced column -> quick cross-fade in place (same depth, different item)
//   first list load -> rows fade in with a short cascade, once per column
//   search, paging  -> no animation, results just update
//   detail content  -> one fade of the whole pane when the data arrives

const reduce = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Rows of a freshly opened list: opacity only, capped so long lists finish in ~200ms. */
export function cascade(root: HTMLElement | null | undefined) {
	if (!root || reduce()) return;
	const items = Array.from(root.children).slice(0, 10);
	if (items.length) gsap.fromTo(items, { opacity: 0 }, { opacity: 1, stagger: 0.015, duration: 0.18, ease: 'power1.out', clearProps: 'opacity' });
}

/** A detail pane whose data just arrived: one fade, no per-field stagger. */
export function settle(root: HTMLElement | null | undefined) {
	if (!root || reduce()) return;
	gsap.fromTo(root, { opacity: 0 }, { opacity: 1, duration: 0.16, ease: 'power1.out', clearProps: 'opacity' });
}

/** Svelte action for a column: slide when it is new, cross-fade when it replaces one at the same depth. */
export function enter(node: HTMLElement, mode: 'slide' | 'swap' = 'slide') {
	if (reduce()) return;
	if (mode === 'swap') gsap.fromTo(node, { opacity: 0.35 }, { opacity: 1, duration: 0.14, ease: 'power1.out', clearProps: 'opacity' });
	else gsap.fromTo(node, { opacity: 0, x: 24 }, { opacity: 1, x: 0, duration: 0.28, ease: 'expo.out', clearProps: 'transform,opacity' });
}
