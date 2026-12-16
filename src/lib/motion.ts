import { gsap } from 'gsap';

const reduce = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Staggered entrance for freshly loaded rows/fields (App-shell motion track). */
export function reveal(root: HTMLElement | null | undefined) {
	if (!root || reduce()) return;
	const items = Array.from(root.querySelectorAll('[data-anim]')).slice(0, 32);
	if (items.length) gsap.fromTo(items, { opacity: 0, y: 8 }, { opacity: 1, y: 0, stagger: 0.02, duration: 0.3, ease: 'power2.out', clearProps: 'transform,opacity' });
}

/** Svelte action: a column slides in from the right when it mounts. */
export function slideIn(node: HTMLElement) {
	if (!reduce()) gsap.fromTo(node, { opacity: 0, x: 40 }, { opacity: 1, x: 0, duration: 0.45, ease: 'expo.out', clearProps: 'transform,opacity' });
}
