import { ENDPOINTS } from '#lib/registry.ts';

// Demo mode: a small, deterministic fake Eloqua that answers with the real API's envelope
// ({ elements, page, pageSize, total }) so the UI code is identical for demo and live sessions.

type Row = Record<string, unknown>;

function rng(seed: number) {
	return () => {
		seed = (seed * 1664525 + 1013904223) >>> 0;
		return seed / 4294967296;
	};
}
const r = rng(42);
const pick = <T>(a: T[]) => a[Math.floor(r() * a.length)];
const NOW = Math.floor(Date.UTC(2026, 11, 16, 12) / 1000);
const daysAgo = (d: number) => String(NOW - Math.floor(d * 86400));
const USERS = ['m.rivera', 'p.iyer', 't.walsh', 'm.okafor', 's.lindqvist'];

const audit = (i: number) => {
	const created = 30 + r() * 600;
	return { createdAt: daysAgo(created), updatedAt: daysAgo(created * r() * 0.6), createdByUserName: pick(USERS), updatedByUserName: pick(USERS), currentStatus: pick(['Draft', 'Active', 'Completed']), id: String(1000 + i) };
};

// ---------- emails + folders
const FOLDERS = [
	{ id: '221', name: 'Newsletters', pre: 'NL_2026' },
	{ id: '224', name: 'Product Launches', pre: 'PL' },
	{ id: '230', name: 'Events and Webinars', pre: 'EVT' },
	{ id: '233', name: 'Nurture Q4 2026', pre: 'NUR' },
	{ id: '240', name: 'Transactional', pre: 'TX' },
	{ id: '251', name: 'Archive 2025', pre: 'ARC25' }
];
const SUBJECTS = ['Your receipt from Halcyon', 'Quick question, {{FirstName}}', 'Introducing something new', 'You are invited: live demo', 'Your December digest is here', '3 ideas you can steal this week', 'We saved you a seat', 'Last chance to register'];
const EMAILS: Row[] = FOLDERS.flatMap((f, fi) =>
	Array.from({ length: 5 + ((fi * 3) % 5) }, (_, j) => ({
		type: 'Email',
		...audit(fi * 20 + j),
		id: String(4100 + fi * 20 + j),
		name: `${f.pre}_${pick(['Invite', 'Reminder_24h', 'Reminder_1h', 'ThankYou', 'Monthly', 'Promo', 'SaveTheDate', 'FollowUp'])}_${j + 1}`,
		folderId: f.id,
		subject: pick(SUBJECTS),
		senderName: 'Halcyon Marketing',
		senderEmail: 'news@halcyon.io',
		emailGroupId: '7',
		isTracked: 'true',
		isPlainTextEditable: 'false'
	}))
);
const emailHtml = (e: Row) => `<!doctype html><html><body style="margin:0;font-family:-apple-system,Segoe UI,sans-serif;background:#f4f4f6;padding:24px">
<table role="presentation" width="100%" style="max-width:560px;margin:auto;background:#fff;border-radius:12px;overflow:hidden">
<tr><td style="background:#1d2a44;color:#fff;padding:28px 32px"><div style="font-size:11px;letter-spacing:.12em;opacity:.7">HALCYON</div><div style="font-size:24px;font-weight:700;margin-top:6px">${e.subject}</div></td></tr>
<tr><td style="padding:28px 32px;color:#333;line-height:1.6;font-size:15px"><p>Hi Maya,</p><p>This is demo content for <b>${e.name}</b>. With a live connection, this preview shows the email's real htmlContent in a sandboxed frame with scripts disabled.</p>
<p><span style="display:inline-block;background:#0a84ff;color:#fff;padding:10px 18px;border-radius:8px;font-weight:600">Read more</span></p></td></tr>
<tr><td style="padding:16px 32px;color:#999;font-size:11px;border-top:1px solid #eee">Halcyon Labs, 1 Loop Way. Unsubscribe.</td></tr></table></body></html>`;

// ---------- contacts
const FIRST = ['Zara', 'Theo', 'Hana', 'Mila', 'Ravi', 'Ethan', 'Isla', 'Arjun', 'Omar', 'Mateo', 'Ava', 'Noah', 'Lena', 'Kenji', 'Priya', 'Lucas', 'Sofia', 'Yusuf', 'Elif', 'Tomas'];
const LAST = ['Okafor', 'Muller', 'Chen', 'Larsen', 'Garcia', 'Moreau', 'Walsh', 'Patel', 'Kim', 'Rossi', 'Novak', 'Silva', 'Haddad', 'Sato', 'Berg'];
const COMPANIES = [['Wayne Enterprises', 'wayne.com'], ['Hooli', 'hooli.xyz'], ['Halcyon Corp', 'halcyon.io'], ['Globex', 'globex.io'], ['Soylent', 'soylent.net'], ['Stark Industries', 'stark.co'], ['Initech', 'initech.dev']];
const TITLES = ['VP Marketing', 'Director, Demand Gen', 'Marketing Ops Manager', 'CMO', 'Marketing Analyst', 'Ops Manager', 'Growth Lead'];
const CONTACTS: Row[] = Array.from({ length: 64 }, (_, i) => {
	const fn = FIRST[i % FIRST.length], ln = LAST[(i * 7) % LAST.length], [co, dom] = COMPANIES[(i * 3) % COMPANIES.length];
	const created = 40 + r() * 700;
	return {
		type: 'Contact', id: String(10400 + i * 7), name: `${fn.toLowerCase()}.${ln.toLowerCase()}@${dom}`,
		firstName: fn, lastName: ln, emailAddress: `${fn.toLowerCase()}.${ln.toLowerCase()}@${dom}`,
		accountName: co, title: pick(TITLES), country: pick(['DE', 'US', 'IN', 'UK', 'CA', 'JP', 'FR']),
		city: pick(['Berlin', 'Austin', 'Pune', 'Leeds', 'Toronto', 'Osaka', 'Lyon']), businessPhone: `+1 555 01${String(i).padStart(2, '0')}`,
		isSubscribed: r() > 0.12 ? 'true' : 'false', isBounceback: r() > 0.95 ? 'true' : 'false',
		createdAt: daysAgo(created), updatedAt: daysAgo(created * r() * 0.5)
	};
});

// ---------- generic assets keyed by list path
function gen(type: string, n: number, extra: (i: number) => Row, names: string[]): Row[] {
	return Array.from({ length: n }, (_, i) => ({ type, ...audit(i + type.length * 50), id: String(200 + i * 3 + type.length * 100), name: `${pick(names)} ${i + 1}`, ...extra(i) }));
}
const ASSETS: Record<string, Row[]> = {
	'REST/2.0/assets/landingPages': gen('LandingPage', 18, () => ({ relativePath: `/${pick(['webinar', 'demo', 'pricing', 'ebook'])}-${Math.floor(r() * 90)}`, micrositeId: '3' }), ['Webinar Signup', 'Demo Request', 'Ebook Download', 'Pricing']),
	'REST/2.0/assets/forms': gen('Form', 14, (i) => ({ htmlName: `form_${i + 1}`, elements: ['emailAddress', 'firstName', 'lastName', 'company', 'country'].map((f, k) => ({ type: 'FormField', id: String(k + 1), name: f, htmlName: f, dataType: 'text', displayType: k === 4 ? 'singleSelect' : 'text' })) }), ['Demo Request', 'Newsletter', 'Contact Us', 'Webinar Registration']),
	'REST/2.0/assets/campaigns': gen('Campaign', 16, () => ({ startAt: daysAgo(90 * r()), endAt: daysAgo(-60 * r()), budgetedCost: String(Math.floor(r() * 20000)), isMemberAllowedReEntry: 'false', campaignCategory: pick(['emailMarketing', 'webinar', 'nurture']) }), ['Q4 Nurture: Mid-Market', 'Loupe Launch 2026', 'Winter Webinar Series', 'Re-engagement']),
	'REST/2.0/assets/programs': gen('Program', 8, () => ({ defaultEntityType: 'Contact' }), ['Lead Scoring Sync', 'Data Normalization', 'Country Cleanup']),
	'REST/2.0/assets/contact/segments': gen('ContactSegment', 12, () => ({ count: String(Math.floor(r() * 40000)), lastCalculatedAt: daysAgo(r() * 3) }), ['Engaged 90d', 'EMEA Prospects', 'Webinar Attendees', 'Churn Risk']),
	'REST/2.0/assets/contact/lists': gen('ContactList', 10, () => ({ count: String(Math.floor(r() * 9000)), dataLookupId: '' }), ['Event Invitees', 'Suppression', 'VIP Accounts']),
	'REST/2.0/assets/contact/filters': gen('ContactFilter', 9, () => ({ scope: 'global' }), ['Has Opened 30d', 'Title contains VP', 'Country is DE']),
	'REST/2.0/assets/customObjects': gen('CustomObject', 6, () => ({ uniqueCodeFieldId: '1', fields: ['Order ID', 'Amount', 'Product', 'Purchased At'].map((f, k) => ({ type: 'CustomObjectField', id: String(k + 1), name: f, dataType: k === 1 ? 'number' : k === 3 ? 'date' : 'text' })) }), ['Purchases', 'Event Attendance', 'Subscriptions']),
	'REST/2.0/assets/images': gen('ImageFile', 20, () => ({ size: { width: '600', height: '300' }, fullImageUrl: '', fileName: `banner_${Math.floor(r() * 99)}.png` }), ['Hero Banner', 'Logo', 'Footer Graphic']),
	'REST/2.0/assets/importedFiles': gen('ImportedFile', 11, () => ({ fileName: `${pick(['pricing', 'datasheet', 'whitepaper'])}.pdf`, link: '' }), ['Datasheet', 'Whitepaper', 'Price List']),
	'REST/2.0/assets/dynamicContents': gen('DynamicContent', 7, () => ({ defaultContentSection: { type: 'ContentSection', name: 'Default' }, rules: [] }), ['Country Greeting', 'Industry Hero', 'Persona CTA']),
	'REST/2.0/assets/optionLists': gen('OptionList', 9, () => ({ elements: ['Germany', 'India', 'United States', 'Japan'].map((c, k) => ({ type: 'Option', displayName: c, value: ['DE', 'IN', 'US', 'JP'][k] })) }), ['Countries', 'Industries', 'Job Levels']),
	'REST/1.0/data/accounts': COMPANIES.map(([co, dom], i) => ({ type: 'Account', id: String(500 + i), name: co, address1: `${10 + i} Main St`, city: pick(['Berlin', 'Austin', 'Pune']), country: pick(['DE', 'US', 'IN']), businessPhone: '+1 555 0100', createdAt: daysAgo(400 + i * 20), updatedAt: daysAgo(i * 3), website: `https://${dom}` })),
	'REST/1.0/assets/contact/fields': ['emailAddress', 'firstName', 'lastName', 'title', 'country', 'city', 'leadScore', 'leadRating'].map((f, i) => ({ type: 'ContactField', id: String(100000 + i), name: f.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()), internalName: f, dataType: i === 6 ? 'number' : 'text', displayType: 'text', updateType: 'always', createdAt: daysAgo(900), updatedAt: daysAgo(30 + i) })),
	'REST/2.0/system/users': USERS.map((u, i) => ({ type: 'User', id: String(9 + i), name: u.replace('.', ' ').replace(/\b./g, (c) => c.toUpperCase()), loginName: u, emailAddress: `${u}@halcyon.io`, lastLoginAt: daysAgo(i * 2 + r()), createdAt: daysAgo(800), updatedAt: daysAgo(20) }))
};
ASSETS['REST/2.0/assets/emails'] = EMAILS;
ASSETS['REST/1.0/data/contacts'] = CONTACTS;
ASSETS['REST/2.0/assets/email/folders'] = FOLDERS.map((f, i) => ({ type: 'Folder', id: f.id, name: f.name, isSystem: 'false', count: String(EMAILS.filter((e) => e.folderId === f.id).length), createdAt: daysAgo(600 - i * 40), updatedAt: daysAgo(i * 5) }));

// item paths resolve through the registry: "REST/2.0/assets/email/4100" -> list "REST/2.0/assets/emails"
const ITEM_TO_LIST: [RegExp, string][] = ENDPOINTS.filter((e) => e.item && e.list).map((e) => [new RegExp('^' + e.item!.replace(/[.]/g, '\\.').replace('{id}', '(\\d+)') + '$'), e.list!]);

const strip = (row: Row, depth: string): Row => {
	if (depth === 'complete') return row.type === 'Email' ? { ...row, htmlContent: { type: 'RawHtmlContent', html: emailHtml(row) } } : row;
	const keep = depth === 'minimal' ? ['type', 'id', 'name', 'createdAt', 'updatedAt', 'currentStatus', 'folderId', 'firstName', 'lastName', 'emailAddress', 'accountName', 'count'] : null;
	const out: Row = {};
	for (const [k, v] of Object.entries(row)) if (keep ? keep.includes(k) : typeof v !== 'object') out[k] = v;
	out.depth = depth;
	return out;
};

function listOf(rows: Row[], q: URLSearchParams) {
	const depth = q.get('depth') ?? 'minimal';
	const count = Math.min(1000, Math.max(1, Number(q.get('count') ?? 100)));
	const page = Math.max(1, Number(q.get('page') ?? 1));
	let out = rows;
	const search = (q.get('search') ?? '').replace(/['"*]/g, '').toLowerCase();
	if (search) {
		const term = search.includes('=') ? search.split('=').pop()! : search;
		out = out.filter((x) => [x.name, x.emailAddress, x.firstName, x.lastName, x.subject].some((v) => String(v ?? '').toLowerCase().includes(term)));
	}
	const order = q.get('orderBy');
	if (order) {
		const [k, dir] = order.split(/\s+/);
		out = [...out].sort((a, b) => {
			const av = a[k] as string, bv = b[k] as string;
			const c = !isNaN(Number(av)) && !isNaN(Number(bv)) ? Number(av) - Number(bv) : String(av ?? '').localeCompare(String(bv ?? ''));
			return dir?.toUpperCase() === 'DESC' ? -c : c;
		});
	}
	const slice = out.slice((page - 1) * count, page * count).map((x) => strip(x, depth));
	return { elements: slice, page, pageSize: count, total: out.length };
}

export function mockEloqua(path: string, q: URLSearchParams): { status: number; body: unknown } {
	const folder = path.match(/^REST\/2\.0\/assets\/email\/folder\/(\d+)\/contents$/);
	if (folder) return { status: 200, body: listOf(EMAILS.filter((e) => e.folderId === folder[1]), q) };
	if (ASSETS[path]) return { status: 200, body: listOf(ASSETS[path], q) };
	for (const [re, list] of ITEM_TO_LIST) {
		const m = path.match(re);
		if (!m) continue;
		const row = (ASSETS[list] ?? []).find((x) => x.id === m[1]);
		if (row) return { status: 200, body: strip(row, q.get('depth') ?? 'complete') };
	}
	return { status: 404, body: { message: `Demo data has nothing at /${path}` } };
}
