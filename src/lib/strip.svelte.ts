import type { Endpoint } from '#lib/registry.ts';

/** One Finder column. `kind` picks the component; `props` is passed through to it. */
export interface Col {
	key: string;
	kind: string;
	title: string;
	/** Breadcrumb label (defaults to title). */
	crumb?: string;
	/** Shown as METHOD + last path part in the column header. */
	method?: 'GET' | 'POST' | 'LOCAL';
	path?: string;
	width: number;
	props?: Record<string, unknown>;
	count?: string;
	/** How the column arrives: 'slide' when it is new, 'swap' when it replaces one at the same level. */
	enter?: 'slide' | 'swap';
}

let seq = 0;

class Strip {
	cols = $state<Col[]>([]);
	current = $state<Endpoint | null>(null);

	/** Open a column at `level`, dropping everything to its right (Finder behaviour). */
	open(level: number, col: Omit<Col, 'key' | 'enter'>) {
		const enter = level < this.cols.length ? 'swap' : 'slide';
		this.cols = [...this.cols.slice(0, level), { ...col, key: `c${++seq}`, enter }];
	}
	/** Index of the trailing Endpoint info column, or -1. */
	infoAt() {
		const i = this.cols.length - 1;
		return i > 0 && this.cols[i].crumb === 'Info' ? i : -1;
	}
	truncate(n: number) {
		n = Math.max(1, n);
		this.cols = this.cols.slice(0, n);
		if (n === 1) this.current = null;
	}
	back() {
		if (this.cols.length > 1) this.truncate(this.cols.length - 1);
	}
	setCount(key: string, count: string) {
		const c = this.cols.find((x) => x.key === key);
		if (c) c.count = count;
	}
	reset() {
		this.cols = [];
		this.current = null;
	}
}

export const strip = new Strip();
