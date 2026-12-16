import type { Session } from './session';

export class EloquaError extends Error {
	constructor(public status: number, message: string) { super(message); }
}

/** Basic auth value Eloqua expects: base64("Company\Username:Password"). */
export const basicAuth = (company: string, user: string, password: string) =>
	'Basic ' + Buffer.from(`${company}\\${user}:${password}`, 'utf8').toString('base64');

/** Calls login.eloqua.com/id to find the instance's pod (base URL). */
export async function discover(auth: string): Promise<{ base: string; pod: string; displayName?: string }> {
	let res: Response;
	try {
		res = await fetch('https://login.eloqua.com/id', { headers: { Authorization: auth, Accept: 'application/json' } });
	} catch {
		throw new EloquaError(502, 'Could not reach login.eloqua.com. Check your network.');
	}
	if (res.status === 401) throw new EloquaError(401, 'Eloqua did not accept that company, username and password.');
	if (!res.ok) throw new EloquaError(res.status, `login.eloqua.com answered ${res.status}.`);
	const body = await res.json().catch(() => null) as { urls?: { base?: string }; user?: { displayName?: string } } | 'Not authenticated.' | null;
	if (!body || typeof body !== 'object' || !body.urls?.base) throw new EloquaError(401, 'Eloqua did not accept that company, username and password.');
	const base = body.urls.base.replace(/\/$/, '');
	const url = new URL(base);
	if (url.protocol !== 'https:' || !/(^|\.)eloqua\.com$/.test(url.hostname)) throw new EloquaError(502, 'login.eloqua.com returned an unexpected pod address.');
	const pod = url.hostname.match(/p\d+/)?.[0] ?? url.hostname.split('.')[1] ?? url.hostname;
	return { base, pod, displayName: body.user?.displayName };
}

/** Only these API paths may be proxied: Application API 2.0, Bulk API 2.0 and the Reporting API (OData, GET only). */
export const ALLOWED_PATH = /^((REST|Bulk)\/2\.0\/[A-Za-z0-9_\-/.]+|OData\/[A-Za-z]+\/1\/[A-Za-z_]+(\/-?\d+)?)$/;

export async function callEloqua(s: Session, method: string, path: string, search: string, body?: string): Promise<Response> {
	if (!ALLOWED_PATH.test(path)) throw new EloquaError(400, 'That API path is not allowed.');
	const url = `${s.base}/API/${path}${search}`;
	return fetch(url, {
		method,
		headers: { Authorization: s.auth, Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
		body
	});
}
