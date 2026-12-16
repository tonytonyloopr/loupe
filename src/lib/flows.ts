import { sourceOf, type Endpoint, type Source } from '#lib/registry.ts';
import { strip } from '#lib/strip.svelte.ts';

/** Opens an endpoint's first column next to Home. */
export function openEndpoint(ep: Endpoint) {
	strip.current = ep;
	const base = { method: 'GET' as const, crumb: ep.name, props: { ep } };
	switch (ep.flow) {
		case 'folders':
			return strip.open(1, { ...base, kind: 'folderList', title: ep.name, path: `REST/2.0/assets/${ep.folders}/folder/root/contents`, width: 320 });
		case 'assets':
			return ep.table
				? strip.open(1, { ...base, kind: 'tableList', title: ep.name, path: ep.list, width: 760, props: { src: sourceOf(ep) } })
				: strip.open(1, { ...base, kind: 'assetList', title: ep.name, path: ep.list, width: 340, props: { src: sourceOf(ep) } });
		case 'report':
			return strip.open(1, { ...base, kind: 'report', title: ep.name, path: ep.path, width: 820, props: { ep } });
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
	strip.open(at > 0 ? at : strip.cols.length, { kind: 'info', title: `${ep.name} info`, crumb: 'Info', method: ep.method ?? 'GET', path: ep.path ?? ep.list, width: 480, props: { ep } });
}

/** Opens a list (endpoint or child list) at `level`, as Finder rows or as a table. */
export function openList(level: number, src: Source, title: string, crumb = src.name) {
	if (src.table) return strip.open(level, { kind: 'tableList', title, crumb, path: src.list, method: 'GET', width: 760, props: { src } });
	return strip.open(level, { kind: 'assetList', title, crumb, path: src.list, method: 'GET', width: 340, props: { src } });
}

/** Opens one contact's profile to the right of `level`. */
export function openContact(level: number, id: string | number) {
	strip.open(level + 1, { kind: 'contactDetail', title: `Contact #${id}`, crumb: 'Contact', path: `REST/2.0/data/contact/${id}`, method: 'GET', width: 640, props: { id: String(id) } });
}
