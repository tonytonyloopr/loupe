import type { Endpoint } from '#lib/registry.ts';
import { strip } from '#lib/strip.svelte.ts';

/** Opens an endpoint's first column next to Home. */
export function openEndpoint(ep: Endpoint) {
	strip.current = ep;
	const base = { method: 'GET' as const, crumb: ep.name, props: { ep } };
	switch (ep.flow) {
		case 'emails':
			return strip.open(1, { ...base, kind: 'emailFolders', title: 'Email folders', path: 'REST/2.0/assets/email/folders', width: 290 });
		case 'contacts':
			return strip.open(1, { ...base, kind: 'contacts', title: 'Contacts', path: ep.list, width: Math.min(Math.max(820, innerWidth * 0.62), 1080) });
		case 'assets':
			return strip.open(1, { ...base, kind: 'assetList', title: ep.name, path: ep.list, width: 340 });
		default:
			return strip.open(1, { ...base, kind: 'info', title: ep.name, method: ep.method ?? 'LOCAL', path: ep.path, width: 480 });
	}
}

/** "Endpoint info" button: shows what the current endpoint is, at the end of the strip. */
export function openInfo(ep: Endpoint) {
	strip.open(strip.cols.length, { kind: 'info', title: `${ep.name} info`, crumb: 'Info', method: ep.method ?? (ep.cat === 'rep' ? 'LOCAL' : 'GET'), path: ep.path ?? ep.list, width: 480, props: { ep } });
}
