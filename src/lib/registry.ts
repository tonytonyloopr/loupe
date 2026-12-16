// Every endpoint Loupe knows about, as data. The UI is generated from this.
// Paths are relative to the pod's API root ("https://secure.pXX.eloqua.com/API/").
// NOTE: paths marked `verify: true` come from documentation memory and still need a check against a live instance.

export type Flow = 'emails' | 'contacts' | 'assets' | 'info';
export type CatId = 'app' | 'bulk' | 'rep';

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
	/** Item path with {id}, e.g. "REST/2.0/assets/email/{id}" */
	item?: string;
	/** Fields the API's `search` parameter supports (others need Bulk). */
	searchHint?: string;
	verify?: boolean;
	/** What the info column says this endpoint will show. */
	view: string;
	method?: 'GET' | 'POST';
	path?: string;
}

export interface Category { id: CatId; name: string; badge: string; color: string }

export const CATEGORIES: Category[] = [
	{ id: 'app', name: 'Application API', badge: 'REST', color: '#0a84ff' },
	{ id: 'bulk', name: 'Bulk API', badge: 'BULK 2.0', color: '#af52de' },
	{ id: 'rep', name: 'Reporting', badge: 'LOCAL', color: '#ff9500' }
];

const asset = (id: string, name: string, icon: string, plural: string, single: string, view: string, extra: Partial<Endpoint> = {}): Endpoint => ({
	id, name, icon, cat: 'app', group: 'Assets', flow: 'assets', milestone: 'M1',
	list: `REST/2.0/assets/${plural}`, item: `REST/2.0/assets/${single}/{id}`, view,
	searchHint: 'name (wildcards with *)', ...extra
});

export const ENDPOINTS: Endpoint[] = [
	// ---- Application API: assets
	{ ...asset('emails', 'Emails', 'mail', 'emails', 'email', 'Folders, then emails, then a live sandboxed HTML preview with details.'), flow: 'emails', verify: true },
	asset('landingPages', 'Landing Pages', 'page', 'landingPages', 'landingPage', 'List, then page details and HTML.'),
	asset('forms', 'Forms', 'form', 'forms', 'form', 'Form, then its fields and processing steps.'),
	asset('campaigns', 'Campaigns', 'flag', 'campaigns', 'campaign', 'Campaign, then status, dates and canvas elements.'),
	asset('programs', 'Programs', 'program', 'programs', 'program', 'Program, then its steps.', { verify: true }),
	asset('segments', 'Segments', 'pie', 'contact/segments', 'contact/segment', 'Segment, then its filter elements and size.'),
	asset('lists', 'Shared Lists', 'list', 'contact/lists', 'contact/list', 'Shared list details.', { verify: true }),
	asset('filters', 'Shared Filters', 'filter', 'contact/filters', 'contact/filter', 'Shared filter criteria.', { verify: true }),
	asset('customObjects', 'Custom Objects', 'cube', 'customObjects', 'customObject', 'Custom object, then its fields.'),
	asset('images', 'Images', 'image', 'images', 'image', 'Image details with a thumbnail.'),
	asset('files', 'Files', 'file', 'importedFiles', 'importedFile', 'File details and link.'),
	asset('dynamicContents', 'Dynamic Content', 'spark', 'dynamicContents', 'dynamicContent', 'Rules and default content.'),
	asset('optionLists', 'Picklists', 'menu', 'optionLists', 'optionList', 'Picklist options as a table.'),

	// ---- Application API: data
	{ id: 'contacts', name: 'Contacts', icon: 'user', cat: 'app', group: 'Data', flow: 'contacts', milestone: 'M1',
		list: 'REST/1.0/data/contacts', item: 'REST/1.0/data/contact/{id}',
		searchHint: 'name or email, wildcards with *', view: 'Table with depth, page size, sort and search, then a contact profile.' },
	{ id: 'accounts', name: 'Accounts', icon: 'building', cat: 'app', group: 'Data', flow: 'assets', milestone: 'M1',
		list: 'REST/1.0/data/accounts', item: 'REST/1.0/data/account/{id}', searchHint: 'name', view: 'Accounts, then account fields.' },
	{ id: 'contactFields', name: 'Contact Fields', icon: 'table', cat: 'app', group: 'Data', flow: 'assets', milestone: 'M1',
		list: 'REST/1.0/assets/contact/fields', item: 'REST/1.0/assets/contact/field/{id}', view: 'Every contact field with its data type.', verify: true },

	// ---- Application API: system
	{ id: 'users', name: 'Users', icon: 'shield', cat: 'app', group: 'System', flow: 'assets', milestone: 'M1',
		list: 'REST/2.0/system/users', item: 'REST/2.0/system/user/{id}', view: 'Users, then their details.', verify: true },

	// ---- Bulk API (Milestone 2/3)
	{ id: 'bContacts', name: 'Contact Export', icon: 'download', cat: 'bulk', group: 'Exports', flow: 'info', milestone: 'M2',
		method: 'POST', path: 'Bulk/2.0/contacts/exports', view: 'Pick fields and a filter, run the sync, browse and download the rows.' },
	{ id: 'bActivities', name: 'Activity Export', icon: 'pulse', cat: 'bulk', group: 'Exports', flow: 'info', milestone: 'M2',
		method: 'POST', path: 'Bulk/2.0/activities/exports', view: 'One activity type per export, filtered on a date window. Job tracker, then a table.' },
	{ id: 'bAccounts', name: 'Account Export', icon: 'building', cat: 'bulk', group: 'Exports', flow: 'info', milestone: 'M2',
		method: 'POST', path: 'Bulk/2.0/accounts/exports', view: 'Account fields export.' },
	{ id: 'bCustomObjects', name: 'Custom Object Data', icon: 'cube', cat: 'bulk', group: 'Exports', flow: 'info', milestone: 'M2',
		method: 'POST', path: 'Bulk/2.0/customObjects/{id}/exports', view: 'Custom object records export.' },
	{ id: 'bSyncs', name: 'Syncs', icon: 'sync', cat: 'bulk', group: 'Jobs', flow: 'info', milestone: 'M2',
		method: 'GET', path: 'Bulk/2.0/syncs', view: 'Recent sync jobs with status and logs.' },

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
export const itemPath = (e: Endpoint, id: string | number) => e.item!.replace('{id}', String(id));
