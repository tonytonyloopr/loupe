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
}

let seq = 0;

class Strip {
	cols = $state<Col[]>([]);
	current = $state<Endpoint | null>(null);

	/** Open a column at `level`, dropping everything to its right (Finder behaviour). */
	open(level: number, col: Omit<Col, 'key'>) {
		this.cols = [...this.cols.slice(0, level), { ...col, key: `c${++seq}` }];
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
