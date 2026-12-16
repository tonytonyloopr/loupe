import { quote } from '#lib/quotes.ts';

export const toastState = $state<{ msg: string; sub: string; id: number } | { msg: null; sub: ''; id: number }>({ msg: null, sub: '', id: 0 });
let timer: ReturnType<typeof setTimeout>;

export function toast(msg: string, sub?: string) {
	clearTimeout(timer);
	Object.assign(toastState, { msg, sub: sub ?? quote(), id: toastState.id + 1 });
	timer = setTimeout(() => Object.assign(toastState, { msg: null, sub: '' }), 3200);
}
