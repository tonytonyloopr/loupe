export function download(name: string, text: string, type = 'text/csv') {
	const url = URL.createObjectURL(new Blob([text], { type }));
	const a = Object.assign(document.createElement('a'), { href: url, download: name });
	document.body.appendChild(a);
	a.click();
	a.remove();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface CsvCol<T> { label: string; get: (row: T) => unknown }

export function toCSV<T>(rows: T[], cols: CsvCol<T>[]): string {
	const cell = (v: unknown) => {
		const s = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
		return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
	};
	return [cols.map((c) => cell(c.label)).join(','), ...rows.map((r) => cols.map((c) => cell(c.get(r))).join(','))].join('\n');
}

/** CSV with one column per top-level scalar key found in the rows. */
export function autoCSV(rows: Record<string, unknown>[]): string {
	const keys = [...new Set(rows.flatMap((r) => Object.keys(r).filter((k) => typeof r[k] !== 'object' || r[k] === null)))];
	return toCSV(rows, keys.map((k) => ({ label: k, get: (r) => r[k] })));
}
