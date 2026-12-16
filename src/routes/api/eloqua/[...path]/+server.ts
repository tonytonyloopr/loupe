import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getSession } from '#lib/server/session.ts';
import { ALLOWED_PATH, callEloqua, EloquaError } from '#lib/server/eloqua.ts';
import { mockEloqua } from '#lib/server/mock.ts';

// The browser talks only to this proxy. Credentials stay on the server; CORS never comes up.
const handle: RequestHandler = async ({ params, url, request, cookies }) => {
	const s = getSession(cookies);
	if (!s) return json({ message: 'Not connected.' }, { status: 401 });
	const path = params.path;
	if (!ALLOWED_PATH.test(path)) return json({ message: 'That API path is not allowed.' }, { status: 400 });
	// Milestone 1 is read-only. Bulk exports (Milestone 2) will add POST for export definitions and syncs.
	if (request.method !== 'GET') return json({ message: 'Only GET is enabled in this milestone.' }, { status: 405 });

	if (s.demo) {
		await new Promise((r) => setTimeout(r, 250 + Math.random() * 450));
		const { status, body } = mockEloqua(path, url.searchParams);
		return json(body, { status });
	}
	try {
		const res = await callEloqua(s, 'GET', path, url.search);
		const text = await res.text();
		if (!res.ok) {
			let message = `Eloqua answered ${res.status}.`;
			if (res.status === 401) message = 'Eloqua rejected the session. Disconnect and connect again.';
			if (res.status === 403) message = 'Your Eloqua user is not allowed to read this.';
			if (res.status === 404) message = 'Eloqua has nothing at this path.';
			if (res.status === 429) message = 'Eloqua is rate limiting us. Give it a moment.';
			return json({ message, detail: text.slice(0, 500) }, { status: res.status });
		}
		return new Response(text, { status: 200, headers: { 'Content-Type': res.headers.get('Content-Type') ?? 'application/json' } });
	} catch (e) {
		if (e instanceof EloquaError) return json({ message: e.message }, { status: e.status });
		return json({ message: `Could not reach ${new URL(s.base).host}.` }, { status: 502 });
	}
};

export const GET = handle;
export const POST = handle;
