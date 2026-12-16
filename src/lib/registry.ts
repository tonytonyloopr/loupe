// Every endpoint Loupe knows about, as data. The UI is generated from this.
// Paths are relative to the pod's API root ("https://secure.pXX.eloqua.com/API/").
// Loupe uses Application API 2.0 and Bulk API 2.0 only. Every path below was
// confirmed against a live instance with tools/eloqua_sampler.py (2026-12-16).

export type Flow = 'assets' | 'folders' | 'contact' | 'single' | 'info';
export type CatId = 'app' | 'bulk' | 'rep';
/** REST lists: { elements, page, pageSize, total }. Bulk lists: { items, offset, limit, totalResults, hasMore }. */
export type Envelope = 'rest' | 'bulk';

/** A list that hangs off one item, e.g. a form's submissions. Paths use {id} for the parent id. */
export interface Child {
	label: string;
	icon: string;
	list: string;
	/** Item path with {pid} (parent id) and {id}; omit when rows have no detail call. */
	item?: string;
	envelope?: Envelope;
}

export interface Endpoint {
	id: string;
	name: string;
	icon: string;
	cat: CatId;
	group: string;
	flow: Flow;
	milestone: 'M1' | 'M2' | 'M3' | 'M4' | 'M5';
	/** List path, e.g. "REST/2.0/assets/emails" */
	list?: string;
	/** Item path with {id}, e.g. "REST/2.0/assets/email/{id}". Without it, a row opens its own data. */
	item?: string;
	envelope?: Envelope;
	/** The API's `search` parameter works here (name, wildcards with *). Otherwise Loupe filters the loaded page. */
	search?: boolean;
	/** orderBy sent with list calls. Only for endpoints that accept it. */
	order?: string;
	/** Folder flow: the folder base, e.g. "email" -> REST/2.0/assets/email/folder/... */
	folders?: string;
	/** Related lists shown on an item. */
	children?: Child[];
	/** What the info column says this endpoint shows. */
	view: string;
	method?: 'GET' | 'POST';
	path?: string;
}

export interface Category { id: CatId; name: string; badge: string; color: string }

export const CATEGORIES: Category[] = [
	{ id: 'app', name: 'Application API', badge: 'REST 2.0', color: '#0a84ff' },
	{ id: 'bulk', name: 'Bulk API', badge: 'BULK 2.0', color: '#af52de' },
	{ id: 'rep', name: 'Reporting', badge: 'LOCAL', color: '#ff9500' }
];

const R = 'REST/2.0';
const B = 'Bulk/2.0';

const asset = (id: string, name: string, icon: string, plural: string, single: string, view: string, extra: Partial<Endpoint> = {}): Endpoint => ({
	id, name, icon, cat: 'app', group: 'Assets', flow: 'assets', milestone: 'M1',
	list: `${R}/assets/${plural}`, item: `${R}/assets/${single}/{id}`, view, search: true, order: 'updatedAt DESC', ...extra
});
const folders = (id: string, name: string, base: string, view: string): Endpoint => ({
	id, name, icon: 'folder', cat: 'app', group: 'Folders', flow: 'folders', milestone: 'M1',
	folders: base, list: `${R}/assets/${base}/folder/root/contents`, view
});
const bulk = (id: string, name: string, icon: string, group: string, list: string, view: string, extra: Partial<Endpoint> = {}): Endpoint => ({
	id, name, icon, cat: 'bulk', group, flow: 'assets', milestone: 'M1', envelope: 'bulk', list: `${B}/${list}`, view, ...extra
});

export const ENDPOINTS: Endpoint[] = [
	// ---- Application API: assets
	{ ...asset('emails', 'Emails', 'mail', 'emails', 'email', 'Folders and emails like Finder, then a live sandboxed preview with details.'), flow: 'folders', folders: 'email' },
	asset('landingPages', 'Landing Pages', 'page', 'landingPages', 'landingPage', 'Pages, then details, links and HTML.'),
	asset('forms', 'Forms', 'form', 'forms', 'form', 'Form, then its fields, processing steps and submissions.', {
		children: [{ label: 'Submissions', icon: 'inbox', list: `${R}/data/form/{id}` }]
	}),
	asset('campaigns', 'Campaigns', 'flag', 'campaigns', 'campaign', 'Campaign, then its settings and canvas steps.'),
	asset('programs', 'Programs', 'program', 'programs', 'program', 'Program, then its canvas steps.'),
	asset('segments', 'Segments', 'pie', 'contact/segments', 'contact/segment', 'Segment, then the lists and filters inside it with counts.'),
	asset('customObjects', 'Custom Objects', 'cube', 'customObjects', 'customObject', 'Custom object, then its fields and records.', {
		children: [{ label: 'Records', icon: 'table', list: `${R}/data/customObject/{id}/instances`, item: `${R}/data/customObject/{pid}/instance/{id}` }]
	}),
	asset('events', 'Events', 'calendar', 'eventRegistrations', 'eventRegistration', 'Event, then sessions, fields and registrants.', {
		children: [{ label: 'Registrants', icon: 'user', list: `${R}/data/eventRegistration/{id}/instances`, item: `${R}/data/eventRegistration/{pid}/instance/{id}` }]
	}),
	asset('accountGroups', 'Account Groups', 'building', 'account/groups', 'account/group', 'Account groups with their size.'),
	asset('signatureRules', 'Signature Rules', 'pen', 'email/signature/rules', 'email/signature/rule', 'Sender personalization rules.'),
	asset('externalAssetTypes', 'External Asset Types', 'plug', 'external/types', 'external/type', 'External asset types and their activity types.', { search: false, order: undefined }),
	asset('externalAssets', 'External Assets', 'plug', 'externals', 'external', 'External assets.'),
	asset('lookupTables', 'Lookup Tables', 'table', 'lookupTables', 'lookupTable', 'Lookup tables, then their entries.', {
		children: [{ label: 'Entries', icon: 'list', list: `${R}/assets/lookupTable/{id}/lookupTableEntries` }]
	}),
	asset('dedupeRules', 'Dedupe Rules', 'merge', 'dedupeRules', 'dedupeRule', 'Dedupe rules, then their handler sets.', {
		children: [{ label: 'Handler sets', icon: 'list', list: `${R}/assets/dedupeRule/{id}/handlerSets` }]
	}),
	asset('sms', 'SMS', 'chat', 'sms', 'sms', 'SMS messages.'),

	// ---- Application API: folders (each opens the folder tree at its root)
	folders('fForms', 'Form Folders', 'form', 'Folders and forms like Finder.'),
	folders('fCampaigns', 'Campaign Folders', 'campaign', 'Folders and campaigns like Finder.'),
	folders('fSegments', 'Segment Folders', 'contact/segment', 'Folders and segments like Finder.'),
	folders('fLists', 'Shared List Folders', 'contact/list', 'Folders and shared lists like Finder.'),
	folders('fFilters', 'Shared Filter Folders', 'contact/filter', 'Folders and shared filters like Finder.'),
	folders('fImages', 'Image Folders', 'image', 'Folders and images like Finder.'),
	folders('fLinks', 'Hyperlink Folders', 'hyperlink', 'Folders and tracked links like Finder.'),

	// ---- Application API: data
	{ id: 'contact', name: 'Contact', icon: 'user', cat: 'app', group: 'Data', flow: 'contact', milestone: 'M1',
		item: `${R}/data/contact/{id}`, view: 'Open a contact by ID: profile, every field with its name, list membership and recent activity. Browsing all contacts comes with Bulk exports.' },
	{ id: 'visitors', name: 'Visitors', icon: 'eye', cat: 'app', group: 'Data', flow: 'assets', milestone: 'M1',
		list: `${R}/data/visitors`, view: 'Website visitors with pages, visits and location from IP.' },

	// ---- Application API: fields and reference data
	{ id: 'campaignFields', name: 'Campaign Fields', icon: 'table', cat: 'app', group: 'Fields', flow: 'assets', milestone: 'M1',
		list: `${R}/assets/campaign/fields`, item: `${R}/assets/campaign/field/{id}`, view: 'Every campaign field with its type.' },
	{ id: 'visitorFields', name: 'Visitor Fields', icon: 'table', cat: 'app', group: 'Fields', flow: 'assets', milestone: 'M1',
		list: `${R}/assets/visitor/fields`, view: 'Visitor profile fields.' },
	{ id: 'countries', name: 'Countries', icon: 'globe', cat: 'app', group: 'Fields', flow: 'assets', milestone: 'M1',
		list: `${R}/system/countries`, view: 'Country names and codes Eloqua uses.' },

	// ---- Application API: system
	{ id: 'users', name: 'Users', icon: 'shield', cat: 'app', group: 'System', flow: 'assets', milestone: 'M1',
		list: `${R}/system/users`, item: `${R}/system/user/{id}`, search: true, view: 'Users, then their details, security groups and permissions.' },
	{ id: 'me', name: 'Current User', icon: 'user', cat: 'app', group: 'System', flow: 'single', milestone: 'M1',
		path: `${R}/system/user/current`, view: 'You: details, security groups and permissions.' },
	{ id: 'securityGroups', name: 'Security Groups', icon: 'lock', cat: 'app', group: 'System', flow: 'assets', milestone: 'M1',
		list: `${R}/system/security/groups`, item: `${R}/system/security/group/{id}`, view: 'Security groups, then their members.',
		children: [{ label: 'Members', icon: 'user', list: `${R}/system/security/group/{id}/users` }] },

	// ---- Bulk API: definitions you can browse today
	bulk('bContactFields', 'Contact Fields', 'table', 'Fields', 'contacts/fields', 'Every contact field with its export statement.'),
	bulk('bAccountFields', 'Account Fields', 'table', 'Fields', 'accounts/fields', 'Every account field with its export statement.'),
	bulk('bActivityFields', 'Activity Fields', 'table', 'Fields', 'activities/fields', 'Activity fields and which activity types have them.'),
	bulk('bCampaignResponseFields', 'Campaign Response Fields', 'table', 'Fields', 'campaignResponses/fields', 'Campaign response fields.'),
	bulk('bLists', 'Shared Lists', 'list', 'Lists and filters', 'contacts/lists', 'Shared lists with their size and export statement.'),
	bulk('bFilters', 'Shared Filters', 'filter', 'Lists and filters', 'contacts/filters', 'Shared filters with their size and export statement.'),
	bulk('bSegments', 'Segments', 'pie', 'Lists and filters', 'contacts/segments', 'Segments with their size and export statement.'),
	bulk('bEmailGroups', 'Email Groups', 'mail', 'Lists and filters', 'emailGroups', 'Email groups with their export statement.'),
	bulk('bCustomObjects', 'Custom Objects', 'cube', 'Objects', 'customObjects', 'Custom objects, then their fields.', {
		children: [{ label: 'Fields', icon: 'table', list: `${B}/customObjects/{id}/fields`, envelope: 'bulk' }]
	}),
	bulk('bEvents', 'Events', 'calendar', 'Objects', 'events', 'Events as Bulk sees them.'),
	bulk('bExports', 'Exports', 'download', 'Jobs', 'exports', 'Export definitions with their fields.'),
	bulk('bImports', 'Imports', 'upload', 'Jobs', 'imports', 'Import definitions with their fields and sync actions.'),
	bulk('bSyncs', 'Syncs', 'sync', 'Jobs', 'syncs', 'Recent sync jobs with status and timing.'),
	{ id: 'bExportBuilder', name: 'Export Builder', icon: 'download', cat: 'bulk', group: 'Jobs', flow: 'info', milestone: 'M2',
		method: 'POST', path: `${B}/contacts/exports`, view: 'Pick fields and a filter, run the sync, then browse and download the rows. Also activities, accounts and custom objects.' },

	// ---- Reporting (computed locally from Bulk exports)
	{ id: 'rEmailPerf', name: 'Email Performance', icon: 'chart', cat: 'rep', group: 'Reports', flow: 'info', milestone: 'M4',
		view: 'Sends, opens, clicks, bounces per email, built from activity exports.' },
	{ id: 'rFormSubs', name: 'Form Submissions', icon: 'form', cat: 'rep', group: 'Reports', flow: 'info', milestone: 'M4',
		view: 'Submissions per form over time.' },
	{ id: 'rEngagement', name: 'Contact Engagement', icon: 'eye', cat: 'rep', group: 'Reports', flow: 'info', milestone: 'M4',
		view: 'Most and least engaged contacts.' }
];

export const EP: Record<string, Endpoint> = Object.fromEntries(ENDPOINTS.map((e) => [e.id, e]));
export const catOf = (e: Endpoint) => CATEGORIES.find((c) => c.id === e.cat)!;
export const itemPath = (e: { item?: string }, id: string | number) => e.item!.replace('{id}', String(id));

/** Asset types found inside folders, mapped to the endpoint that can open them. */
export const TYPE_TO_EP: Record<string, string> = {
	Email: 'emails', Form: 'forms', Campaign: 'campaigns', Program: 'programs', ContactSegment: 'segments',
	LandingPage: 'landingPages', CustomObject: 'customObjects', EventRegistration: 'events'
};

/** A list Loupe can page through: an endpoint, or a child list made concrete for one parent. */
export interface Source {
	id: string;
	name: string;
	icon: string;
	list: string;
	item?: string;
	envelope: Envelope;
	search: boolean;
	order?: string;
	children?: Child[];
	/** Pass parent id for child item paths. */
	pid?: string;
}

export const sourceOf = (e: Endpoint): Source => ({
	id: e.id, name: e.name, icon: e.icon, list: e.list!, item: e.item, envelope: e.envelope ?? 'rest',
	search: !!e.search, order: e.order, children: e.children
});

export const childSource = (parent: Source | Endpoint, c: Child, pid: string): Source => ({
	id: `${parent.id}-${c.label.toLowerCase().replace(/\s+/g, '-')}`, name: c.label, icon: c.icon,
	list: c.list.replace('{id}', pid), item: c.item?.replace('{pid}', pid), envelope: c.envelope ?? 'rest', search: false, pid
});

/** Bulk rows carry their id in the uri: "/contacts/lists/123" -> "123". */
export const rowId = (x: Record<string, unknown>): string => {
	if (x.id != null) return String(x.id);
	if (typeof x.uri === 'string') return x.uri.split('/').filter(Boolean).pop() ?? '';
	if (x.visitorId != null) return String(x.visitorId);
	const u = x.user as Record<string, unknown> | undefined;
	if (u?.id != null) return String(u.id);
	return '';
};

/** Best title / subtitle for any row, whatever endpoint it came from. */
export const rowTitle = (x: Record<string, unknown>): string => {
	const u = x.user as Record<string, unknown> | undefined;
	const t = x.name ?? x.countryName ?? x.V_Name ?? x.displayName ?? x.key;
	if (t != null && t !== '') return String(t);
	return u ? `User #${u.id}` : `#${rowId(x)}`;
};
export const rowSub = (x: Record<string, unknown>): string => {
	const parts = [x.currentStatus, x.dataType, x.emailAddress, x.countryCode, x.status, x.acronym, x.V_CompanyNameFromIP1, x.subject]
		.filter((v) => v != null && v !== '').map(String);
	if (x.count != null && x.type !== 'Folder') parts.push(`${x.count} members`);
	return parts.slice(0, 2).join(' · ');
};
