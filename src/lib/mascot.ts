import { gsap } from 'gsap';

/** Starts Loupy's eye tracking and blinking for every .loupy on the page. Returns a cleanup fn. */
export function startMascot(): () => void {
	if (matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
	const eyeTo = new WeakMap<Element, { x: (v: number) => void; y: (v: number) => void }>();
	const onMove = (e: PointerEvent) => {
		document.querySelectorAll<SVGSVGElement>('.loupy').forEach((svg) => {
			const r = svg.getBoundingClientRect();
			if (!r.width || r.bottom < 0 || r.top > innerHeight) return;
			const cx = r.left + r.width * 0.43, cy = r.top + r.height * 0.42;
			const dx = e.clientX - cx, dy = e.clientY - cy;
			const d = Math.max(1, Math.hypot(dx, dy));
			const m = Math.min(5, d / 40);
			const g = svg.querySelector('.eyes');
			if (!g) return;
			let q = eyeTo.get(g);
			if (!q) {
				q = {
					x: gsap.quickTo(g, 'x', { duration: 0.35, ease: 'power3.out' }),
					y: gsap.quickTo(g, 'y', { duration: 0.35, ease: 'power3.out' })
				};
				eyeTo.set(g, q);
			}
			q.x((dx / d) * m);
			q.y((dy / d) * m);
		});
	};
	addEventListener('pointermove', onMove, { passive: true });
	let call: gsap.core.Tween;
	const blink = () => {
		const eyes = document.querySelectorAll('.loupy .eye');
		if (eyes.length) gsap.to(eyes, { scaleY: 0.1, duration: 0.07, yoyo: true, repeat: 1, ease: 'power1.inOut' });
		call = gsap.delayedCall(2.4 + Math.random() * 3, blink);
	};
	call = gsap.delayedCall(2, blink);
	return () => {
		removeEventListener('pointermove', onMove);
		call?.kill();
	};
}
