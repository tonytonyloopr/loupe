import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createSession, destroySession, getSession, publicInfo } from '#lib/server/session.ts';
import { basicAuth, discover, EloquaError } from '#lib/server/eloqua.ts';

/** Who is connected (never includes credentials). */
export const GET: RequestHandler = ({ cookies }) => {
	const s = getSession(cookies);
	return json(s ? { connected: true, ...publicInfo(s) } : { connected: false });
};

/** Connect: { company, user, password } or { demo: true }. */
export const POST: RequestHandler = async ({ request, cookies }) => {
	const body = (await request.json().catch(() => ({}))) as { company?: string; user?: string; password?: string; demo?: boolean };
	if (body.demo) {
		createSession(cookies, { demo: true, company: 'HalcyonLabs', user: 'demo.user', auth: '', base: 'https://secure.p03.eloqua.com', pod: 'p03' });
		return json({ connected: true, demo: true, company: 'HalcyonLabs', user: 'demo.user', pod: 'p03', host: 'secure.p03.eloqua.com' });
	}
	const company = body.company?.trim(), user = body.user?.trim(), password = body.password ?? '';
	if (!company || !user || !password) return json({ message: 'Company, username and password are all needed.' }, { status: 400 });
	const auth = basicAuth(company, user, password);
	try {
		const { base, pod } = await discover(auth);
		createSession(cookies, { demo: false, company, user, auth, base, pod });
		return json({ connected: true, demo: false, company, user, pod, host: new URL(base).host });
	} catch (e) {
		const err = e instanceof EloquaError ? e : new EloquaError(500, 'Something went wrong while connecting.');
		return json({ message: err.message }, { status: err.status });
	}
};

/** Disconnect: forget the credentials. */
export const DELETE: RequestHandler = ({ cookies }) => {
	destroySession(cookies);
	return json({ connected: false });
};
