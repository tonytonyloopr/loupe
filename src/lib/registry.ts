// Every endpoint Loupe knows about, as data. The UI is generated from this.
// Paths are relative to the pod's API root ("https://secure.pXX.eloqua.com/API/").
// Loupe uses Application API 2.0, Bulk API 2.0 and the Reporting API (OData). Every path
// below was confirmed against a live instance with tools/eloqua_sampler.py (2026-12-16).

export type Flow = 'assets' | 'folders' | 'contact' | 'single' | 'info' | 'report';
export type CatId = 'app' | 'bulk' | 'rep';
/** REST lists: { elements, page, pageSize, total }. Bulk lists: { items, offset, limit, totalResults, hasMore }. */
export type Envelope = 'rest' | 'bulk' | 'odata';
/** The purpose-built view a row opens into, shown as the first tab of its detail. */
export type Rich = 'form' | 'landingPage' | 'segment' | 'campaign' | 'user' | 'customObject' | 'record' | 'visitor'
	| 'sync' | 'exportDef' | 'importDef' | 'bulkDef' | 'bulkField' | 'scoring' | 'syncAction' | 'campaignReport';

/** A list that hangs off one item, e.g. a form's submissions. Paths use {id} for the parent id. */
export interface Child {
	label: string;
	icon: string;
	list: string;
	/** Item path with {pid} (parent id) and {id}; omit when rows have no detail call. */
	item?: string;
	envelope?: Envelope;
	/** Show the list as a sortable table instead of Finder rows. */
	table?: boolean;
	rich?: Rich;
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
	/** Show the list as a sortable table instead of Finder rows. */
	table?: boolean;
	rich?: Rich;
	/** Report flow: which report column to open. */
	report?: string;
}

export interface Category { id: CatId; name: string; badge: string; color: string }

export const CATEGORIES: Category[] = [
	{ id: 'app', name: 'Application API', badge: 'REST 2.0', color: '#0a84ff' },
	{ id: 'bulk', name: 'Bulk API', badge: 'BULK 2.0', color: '#af52de' },
	{ id: 'rep', name: 'Reporting API', badge: 'ODATA', color: '#ff9500' }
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
const report = (id: string, name: string, icon: string, group: string, report: string, path: string, view: string): Endpoint => ({
	id, name, icon, cat: 'rep', group, flow: 'report', milestone: 'M1', report, path, view
});
const bulk = (id: string, name: string, icon: string, group: string, list: string, view: string, extra: Partial<Endpoint> = {}): Endpoint => ({
	id, name, icon, cat: 'bulk', group, flow: 'assets', milestone: 'M1', envelope: 'bulk', list: `${B}/${list}`, view, ...extra
});

export const ENDPOINTS: Endpoint[] = [
	// ---- Application API: assets
	{ ...asset('emails', 'Emails', 'mail', 'emails', 'email', 'Folders and emails like Finder, then a live sandboxed preview with details.'), flow: 'folders', folders: 'email' },
	asset('landingPages', 'Landing Pages', 'page', 'landingPages', 'landingPage', 'Pages, then a live preview, its links and forms.', { rich: 'landingPage' }),
	asset('forms', 'Forms', 'form', 'forms', 'form', 'Form, drawn as visitors see it, then its processing steps and submissions.', {
		rich: 'form', children: [{ label: 'Submissions', icon: 'inbox', list: `${R}/data/form/{id}`, table: true }, { label: 'Blocked as spam', icon: 'shield', list: `${R}/data/form/{id}/formSpamData`, table: true }]
	}),
	asset('campaigns', 'Campaigns', 'flag', 'campaigns', 'campaign', 'Campaign, then its overview, canvas and performance.', { rich: 'campaign' }),
	asset('programs', 'Programs', 'program', 'programs', 'program', 'Program, then its canvas steps.', { rich: 'campaign' }),
	asset('segments', 'Segments', 'pie', 'contact/segments', 'contact/segment', 'Segment, then what it includes and excludes, with counts.', { rich: 'segment' }),
	asset('customObjects', 'Custom Objects', 'cube', 'customObjects', 'customObject', 'Custom object, then its field schema and records.', {
		rich: 'customObject', children: [{ label: 'Records', icon: 'table', list: `${R}/data/customObject/{id}/instances`, item: `${R}/data/customObject/{pid}/instance/{id}`, rich: 'record' }]
	}),
	asset('events', 'Events', 'calendar', 'eventRegistrations', 'eventRegistration', 'Event, then sessions, fields and registrants.', {
		rich: 'customObject', children: [{ label: 'Registrants', icon: 'user', list: `${R}/data/eventRegistration/{id}/instances`, item: `${R}/data/eventRegistration/{pid}/instance/{id}`, rich: 'record' }]
	}),
	asset('accountGroups', 'Account Groups', 'building', 'account/groups', 'account/group', 'Account groups with their size.'),
	asset('signatureRules', 'Signature Rules', 'pen', 'email/signature/rules', 'email/signature/rule', 'Sender personalization rules.'),
	asset('externalAssetTypes', 'External Asset Types', 'plug', 'external/types', 'external/type', 'External asset types and their activity types.', { search: false, order: undefined }),
	asset('externalAssets', 'External Assets', 'plug', 'externals', 'external', 'External assets.'),
	asset('lookupTables', 'Lookup Tables', 'table', 'lookupTables', 'lookupTable', 'Lookup tables, then their entries.', {
		children: [{ label: 'Entries', icon: 'list', list: `${R}/assets/lookupTable/{id}/lookupTableEntries`, table: true }]
	}),
	asset('dedupeRules', 'Dedupe Rules', 'merge', 'dedupeRules', 'dedupeRule', 'Dedupe rules, then their handler sets.', {
		children: [{ label: 'Handler sets', icon: 'list', list: `${R}/assets/dedupeRule/{id}/handlerSets`, item: `${R}/assets/dedupeRule/{pid}/handlerSet/{id}` }]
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
		list: `${R}/data/visitors`, rich: 'visitor', view: 'Website visitors: where they are, how often they come back and what they read.' },

	// ---- Application API: fields and reference data
	{ id: 'campaignFields', name: 'Campaign Fields', icon: 'table', cat: 'app', group: 'Fields', flow: 'assets', milestone: 'M1',
		list: `${R}/assets/campaign/fields`, item: `${R}/assets/campaign/field/{id}`, table: true, view: 'Every campaign field with its type.' },
	{ id: 'visitorFields', name: 'Visitor Fields', icon: 'table', cat: 'app', group: 'Fields', flow: 'assets', milestone: 'M1',
		list: `${R}/assets/visitor/fields`, table: true, view: 'Visitor profile fields.' },
	{ id: 'countries', name: 'Countries', icon: 'globe', cat: 'app', group: 'Fields', flow: 'assets', milestone: 'M1',
		list: `${R}/system/countries`, table: true, view: 'Country names and codes Eloqua uses.' },

	// ---- Application API: system
	{ id: 'users', name: 'Users', icon: 'shield', cat: 'app', group: 'System', flow: 'assets', milestone: 'M1',
		list: `${R}/system/users`, item: `${R}/system/user/{id}`, search: true, rich: 'user', view: 'Users, then their profile, security groups and capabilities.' },
	{ id: 'me', name: 'Current User', icon: 'user', cat: 'app', group: 'System', flow: 'single', milestone: 'M1',
		path: `${R}/system/user/current`, rich: 'user', view: 'You: profile, security groups and capabilities.' },
	{ id: 'securityGroups', name: 'Security Groups', icon: 'lock', cat: 'app', group: 'System', flow: 'assets', milestone: 'M1',
		list: `${R}/system/security/groups`, item: `${R}/system/security/group/{id}`, view: 'Security groups, then their members.',
		children: [{ label: 'Members', icon: 'user', list: `${R}/system/security/group/{id}/users`, table: true }] },

	// ---- Bulk API
	bulk('bHealth', 'Bulk Health', 'chart', 'Overview', '', 'Storage used by exports and imports, and how recent syncs went.', { flow: 'report', report: 'bulkHealth', path: `${B}/syncs` }),
	bulk('bContactFields', 'Contact Fields', 'table', 'Fields', 'contacts/fields', 'Every contact field with its type, constraints and export statement.', { table: true, rich: 'bulkField' }),
	bulk('bAccountFields', 'Account Fields', 'table', 'Fields', 'accounts/fields', 'Every account field with its type, constraints and export statement.', { table: true, rich: 'bulkField' }),
	bulk('bActivityFields', 'Activity Fields', 'table', 'Fields', 'activities/fields', 'Activity fields and which activity types have them.', { table: true, rich: 'bulkField' }),
	bulk('bCampaignFields', 'Campaign Fields', 'table', 'Fields', 'campaigns/fields', 'Campaign fields as Bulk exports them.', { table: true, rich: 'bulkField' }),
	bulk('bCampaignResponseFields', 'Campaign Response Fields', 'table', 'Fields', 'campaignResponses/fields', 'Campaign response fields.', { table: true, rich: 'bulkField' }),
	bulk('bOpportunityFields', 'Opportunity Fields', 'table', 'Fields', 'opportunities/fields', 'Opportunity fields for imports.', { table: true, rich: 'bulkField' }),
	bulk('bLists', 'Shared Lists', 'list', 'Lists and filters', 'contacts/lists', 'Shared lists by size, with the statement to export them.', { rich: 'bulkDef' }),
	bulk('bFilters', 'Shared Filters', 'filter', 'Lists and filters', 'contacts/filters', 'Shared filters by size, with the statement to export them.', { rich: 'bulkDef' }),
	bulk('bSegments', 'Segments', 'pie', 'Lists and filters', 'contacts/segments', 'Segments by size, with the statement to export them.', { rich: 'bulkDef' }),
	bulk('bAccountLists', 'Account Lists', 'building', 'Lists and filters', 'accounts/lists', 'Account lists by size, with the statement to export them.', { rich: 'bulkDef' }),
	bulk('bEmailGroups', 'Email Groups', 'mail', 'Lists and filters', 'emailGroups', 'Email groups with the statement to export subscriptions.', { rich: 'bulkDef' }),
	bulk('bScoring', 'Lead Scoring Models', 'chart', 'Lists and filters', 'contacts/scoring/models', 'Lead scoring models and the fields they write.', { rich: 'scoring' }),
	bulk('bCustomObjects', 'Custom Objects', 'cube', 'Objects', 'customObjects', 'Custom objects, then their fields.', {
		rich: 'bulkDef', children: [{ label: 'Fields', icon: 'table', list: `${B}/customObjects/{id}/fields`, envelope: 'bulk', table: true, rich: 'bulkField' }]
	}),
	bulk('bEvents', 'Events', 'calendar', 'Objects', 'events', 'Events as Bulk sees them.', {
		rich: 'bulkDef', children: [{ label: 'Fields', icon: 'table', list: `${B}/events/{id}/fields`, envelope: 'bulk', table: true, rich: 'bulkField' }]
	}),
	bulk('bSyncs', 'Syncs', 'sync', 'Jobs', 'syncs', 'Recent sync jobs: status, how long they took, logs and rows.', { rich: 'sync' }),
	bulk('bExports', 'Exports', 'download', 'Jobs', 'exports', 'Export definitions: columns, filter and retention. Read rows already exported.', { rich: 'exportDef' }),
	bulk('bImports', 'Imports', 'upload', 'Jobs', 'imports', 'Import definitions: field mapping, update rule and sync actions.', { rich: 'importDef' }),
	bulk('bSyncActions', 'Sync Actions', 'merge', 'Jobs', 'syncActions', 'Standalone sync action definitions and their status.', { rich: 'syncAction' }),
	bulk('bImportPriorities', 'Import Priorities', 'list', 'Jobs', 'imports/priorities', 'Import priority levels.', { table: true }),
	{ id: 'bExportBuilder', name: 'Export Builder', icon: 'download', cat: 'bulk', group: 'Jobs', flow: 'info', milestone: 'M2',
		method: 'POST', path: `${B}/contacts/exports`, view: 'Pick fields and a filter, run the sync, then browse and download the rows. Also activities, accounts and custom objects.' },

	// ---- Reporting API (OData). Needs the Analyzer license; about 1,000 requests an hour.
	report('rEmail', 'Email Performance', 'mail', 'Performance', 'email', 'OData/CampaignAnalysis/1/EmailActivities', 'Sends, deliveries, opens and clicks per day and per email, with rates.'),
	{ id: 'rCampaigns', name: 'Campaign Performance', icon: 'flag', cat: 'rep', group: 'Performance', flow: 'assets', milestone: 'M1', envelope: 'odata',
		list: 'OData/CampaignAnalysis/1/Campaign', order: 'lastModifiedDate desc', rich: 'campaignReport', view: 'Each campaign: budget, email results, form submissions, page views and members over time.' },
	report('rForms', 'Form Performance', 'form', 'Performance', 'forms', 'OData/FormSubmission/1/FormSubmissionActivities', 'Submissions per form and per day, and how completely visitors fill them in.'),
	report('rLanding', 'Landing Page Performance', 'page', 'Performance', 'landing', 'OData/LandingPageAnalysis/1/LandingPageActivity', 'Views, visitors and time on page for every landing page.'),
	report('rMachine', 'People vs Machines', 'eye', 'Deliverability', 'machine', 'OData/ActivityDetails/1/EmailAutoOpen', 'How many opens and clicks came from privacy proxies and link scanners instead of people.'),
	report('rBounces', 'Bounces', 'inbox', 'Deliverability', 'bounces', 'OData/ActivityDetails/1/EmailBounceback', 'Hard and soft bounces, the SMTP codes behind them and the emails that caused them.'),
	report('rAccounts', 'Account Engagement', 'building', 'Accounts and revenue', 'accounts', 'OData/AccountActivity/1/AccountEngagement', 'Accounts ranked by engagement score, with who is rising and who is cooling off.'),
	report('rPipeline', 'Opportunities', 'chart', 'Accounts and revenue', 'pipeline', 'OData/OpportunityAnalysis/1/Opportunity', 'Pipeline by stage and the opportunities behind it.'),
	report('rActivity', 'Activity Explorer', 'list', 'Explore', 'activity', 'OData/ActivityDetails/1/EmailSend', 'Every activity type as a table: pick one and a date range, then open any contact.')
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
	table?: boolean;
	rich?: Rich;
	filter?: string;
}

export const sourceOf = (e: Endpoint): Source => ({
	id: e.id, name: e.name, icon: e.icon, list: e.list!, item: e.item, envelope: e.envelope ?? 'rest',
	search: !!e.search, order: e.order, children: e.children, table: e.table, rich: e.rich
});

export const childSource = (parent: Source | Endpoint, c: Child, pid: string): Source => ({
	id: `${parent.id}-${c.label.toLowerCase().replace(/\s+/g, '-')}`, name: c.label, icon: c.icon,
	list: c.list.replace('{id}', pid), item: c.item?.replace('{pid}', pid), envelope: c.envelope ?? 'rest', search: false, pid, table: c.table, rich: c.rich
});

/** Bulk rows carry their id in the uri: "/contacts/lists/123" -> "123". */
export const rowId = (x: Record<string, unknown>): string => {
	if (x.id != null) return String(x.id);
	if (typeof x.uri === 'string') return x.uri.split('/').filter(Boolean).pop() ?? '';
	if (x.visitorId != null) return String(x.visitorId);
	const u = x.user as Record<string, unknown> | undefined;
	if (u?.id != null) return String(u.id);
	// Reporting rows lead with their own key: eloquaCampaignId, accountId, opportunityID...
	const k = Object.keys(x).find((k) => /I[dD]$/.test(k) && x[k] != null);
	return k ? String(x[k]) : '';
};

/** Best title / subtitle for any row, whatever endpoint it came from. */
export const rowTitle = (x: Record<string, unknown>): string => {
	const u = x.user as Record<string, unknown> | undefined;
	const t = x.name ?? x.countryName ?? x.V_Name ?? x.displayName ?? x.key ?? x.campaignName ?? x.emailName ?? x.formName
		?? x.landingPageName ?? x.accountName ?? x.opportunityName ?? x.userName ?? x.segment;
	if (t != null && t !== '') return String(t);
	return u ? `User #${u.id}` : `#${rowId(x)}`;
};
export const rowSub = (x: Record<string, unknown>): string => {
	const parts = [x.currentStatus, x.dataType, x.emailAddress, x.countryCode, x.status, x.acronym, x.V_CompanyNameFromIP1, x.subject, x.campaignStatus, x.campaignType]
		.filter((v) => v != null && v !== '').map(String);
	if (x.count != null && x.type !== 'Folder') parts.push(`${Number(x.count).toLocaleString()} members`);
	return parts.slice(0, 2).join(' · ');
};
