import { untrack } from 'svelte';

// Browser-side client. Everything goes through the SvelteKit proxy at /api/eloqua/.
export interface Page<T = Record<string, unknown>> { elements: T[]; page: number; pageSize: number; total: number }
export interface SessionInfo { connected: boolean; demo?: boolean; company?: string; user?: string; pod?: string; host?: string }

export class ApiError extends Error {
	constructor(public status: number, message: string) { super(message); }
}

const calls = $state({ n: 0 });
export const apiCalls = () => calls.n;

export async function eq<T = unknown>(path: string, params: Record<string, string | number | undefined> = {}): Promise<T> {
	const q = new URLSearchParams();
	for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') q.set(k, String(v));
	untrack(() => calls.n++);
	const res = await fetch(`/api/eloqua/${path}${q.size ? '?' + q : ''}`);
	const body = await res.json().catch(() => ({}));
	if (!res.ok) throw new ApiError(res.status, (body as { message?: string }).message ?? `Request failed (${res.status})`);
	return body as T;
}

/** The full request line, for showing (and copying) exactly what was asked. */
export function requestLine(path: string, params: Record<string, string | number | undefined>): string {
	const q = Object.entries(params).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => `${k}=${v}`).join('&');
	return `/${path}${q ? '?' + q : ''}`;
}

export async function session(): Promise<SessionInfo> {
	return (await fetch('/api/session')).json();
}
export async function connect(body: { company: string; user: string; password: string } | { demo: true }): Promise<SessionInfo> {
	const res = await fetch('/api/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
	const data = await res.json().catch(() => ({}));
	if (!res.ok) throw new ApiError(res.status, data.message ?? 'Could not connect.');
	return data;
}
export async function disconnect() {
	await fetch('/api/session', { method: 'DELETE' });
}
