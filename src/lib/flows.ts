import { sourceOf, type Endpoint } from '#lib/registry.ts';
import { strip } from '#lib/strip.svelte.ts';

/** Opens an endpoint's first column next to Home. */
export function openEndpoint(ep: Endpoint) {
	strip.current = ep;
	const base = { method: 'GET' as const, crumb: ep.name, props: { ep } };
	switch (ep.flow) {
		case 'folders':
			return strip.open(1, { ...base, kind: 'folderList', title: ep.name, path: `REST/2.0/assets/${ep.folders}/folder/root/contents`, width: 320 });
		case 'assets':
			return strip.open(1, { ...base, kind: 'assetList', title: ep.name, path: ep.list, width: 340, props: { src: sourceOf(ep) } });
		case 'contact':
			return strip.open(1, { ...base, kind: 'contactLookup', title: 'Open a contact', path: ep.item, width: 340 });
		case 'single':
			return strip.open(1, { ...base, kind: 'assetDetail', title: ep.name, path: ep.path, width: 600,
				props: { src: { ...sourceOf({ ...ep, list: ep.path }), item: undefined }, id: '', path: ep.path } });
		default:
			return strip.open(1, { ...base, kind: 'info', title: ep.name, method: ep.method ?? 'LOCAL', path: ep.path, width: 480 });
	}
}

/** "Endpoint info" button: toggles one info column at the end of the strip. */
export function openInfo(ep: Endpoint) {
	const at = strip.infoAt();
	if (at > 0 && (strip.cols[at].props as { ep?: Endpoint } | undefined)?.ep?.id === ep.id) return strip.truncate(at);
	strip.open(at > 0 ? at : strip.cols.length, { kind: 'info', title: `${ep.name} info`, crumb: 'Info', method: ep.method ?? (ep.cat === 'rep' ? 'LOCAL' : 'GET'), path: ep.path ?? ep.list, width: 480, props: { ep } });
}
