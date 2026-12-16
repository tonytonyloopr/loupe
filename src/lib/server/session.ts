import { randomBytes } from 'node:crypto';
import type { Cookies } from '@sveltejs/kit';

/** A connected Eloqua session. Lives in server memory only: never written to disk, never sent to the browser. */
export interface Session {
	demo: boolean;
	company: string;
	user: string;
	/** "Basic base64(Company\User:Password)". Memory only. */
	auth: string;
	/** e.g. https://secure.p03.eloqua.com */
	base: string;
	pod: string;
	lastUsed: number;
}

const COOKIE = 'loupe_sid';
const TTL = 8 * 60 * 60 * 1000;
const sessions = new Map<string, Session>();

function sweep() {
	const now = Date.now();
	for (const [k, s] of sessions) if (now - s.lastUsed > TTL) sessions.delete(k);
}

export function createSession(cookies: Cookies, s: Omit<Session, 'lastUsed'>) {
	sweep();
	const sid = randomBytes(24).toString('base64url');
	sessions.set(sid, { ...s, lastUsed: Date.now() });
	cookies.set(COOKIE, sid, { path: '/', httpOnly: true, sameSite: 'strict', secure: false, maxAge: TTL / 1000 });
}

export function getSession(cookies: Cookies): Session | null {
	const sid = cookies.get(COOKIE);
	if (!sid) return null;
	const s = sessions.get(sid);
	if (!s) return null;
	if (Date.now() - s.lastUsed > TTL) {
		sessions.delete(sid);
		return null;
	}
	s.lastUsed = Date.now();
	return s;
}

export function destroySession(cookies: Cookies) {
	const sid = cookies.get(COOKIE);
	if (sid) sessions.delete(sid);
	cookies.delete(COOKIE, { path: '/' });
}

/** What the browser is allowed to know about the session. */
export const publicInfo = (s: Session) => ({ demo: s.demo, company: s.company, user: s.user, pod: s.pod, host: new URL(s.base).host });
