// Demo mode: a small, deterministic fake Eloqua that answers with the same shapes as the
// real Application API 2.0 and Bulk API 2.0 (structures checked against a live instance with
// tools/eloqua_sampler.py). Every value here is invented for the fictional "Halcyon Labs".

import { mockOData } from './mock-reporting.ts';

type Row = Record<string, unknown>;

function rng(seed: number) {
	return () => {
		seed = (seed * 1664525 + 1013904223) >>> 0;
		return seed / 4294967296;
	};
}
const r = rng(42);
const pick = <T>(a: readonly T[]) => a[Math.floor(r() * a.length)];
const int = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
const NOW = Math.floor(Date.UTC(2026, 11, 16, 12) / 1000);
const daysAgo = (d: number) => String(NOW - Math.floor(d * 86400));
const PERMS = ['Retrieve', 'SetSecurity', 'Delete', 'Update'];

const USERS = [
	{ id: '9', first: 'Maya', last: 'Okafor', login: 'maya.okafor', title: 'Marketing Ops Lead' },
	{ id: '12', first: 'Priya', last: 'Iyer', login: 'priya.iyer', title: 'Email Specialist' },
	{ id: '15', first: 'Tomas', last: 'Walsh', login: 'tomas.walsh', title: 'Campaign Manager' },
	{ id: '21', first: 'Sanna', last: 'Lindqvist', login: 'sanna.lindqvist', title: 'Data Analyst' },
	{ id: '24', first: 'Marco', last: 'Rivera', login: 'marco.rivera', title: 'Web Developer' },
	{ id: '30', first: 'Noor', last: 'Haddad', login: 'noor.haddad', title: 'Demand Gen Manager' }
];
const uname = (u: (typeof USERS)[number]) => `${u.first} ${u.last}`;

function audit(age = int(20, 700)): Row {
	const c = pick(USERS), u = pick(USERS);
	return { createdAt: daysAgo(age), createdBy: c.id, createdByName: uname(c), updatedAt: daysAgo(age * r() * 0.6), updatedBy: u.id, updatedByName: uname(u) };
}
let nextId = 1000;
const id = () => String(nextId += int(1, 9));

// ------------------------------------------------------------------ folders
const FOLDER_NAMES: Record<string, string[][]> = {
	email: [['Newsletters', 'Monthly', 'Digest'], ['Product Launches'], ['Events and Webinars', 'Webinars 2026'], ['Nurture', 'Mid-Market', 'Enterprise'], ['Transactional'], ['Archive 2025']],
	form: [['Lead Capture'], ['Events'], ['Preference Center']],
	campaign: [['FY26 Q4'], ['Always On'], ['Events', 'Webinars']],
	'contact/segment': [['Lifecycle'], ['Regions'], ['Events']],
	'contact/list': [['Suppression'], ['Event Invitees'], ['Imports']],
	'contact/filter': [['Engagement'], ['Firmographic']],
	image: [['Brand'], ['Email Headers'], ['Event Banners']],
	hyperlink: [['Website'], ['Docs']]
};
const FOLDERS: Record<string, Row[]> = {};
const leaf: Record<string, string[]> = {};
for (const [base, trees] of Object.entries(FOLDER_NAMES)) {
	FOLDERS[base] = [];
	leaf[base] = [];
	for (const [top, ...subs] of trees) {
		const tid = id();
		FOLDERS[base].push({ type: 'Folder', id: tid, ...audit(), depth: 'complete', description: '', folderId: '0', name: top, archive: 'false', isSystem: 'false' });
		if (!subs.length) leaf[base].push(tid);
		for (const s of subs) {
			const sid = id();
			FOLDERS[base].push({ type: 'Folder', id: sid, ...audit(), depth: 'complete', description: '', folderId: tid, name: s, archive: 'false', isSystem: 'false' });
			leaf[base].push(sid, tid);
		}
	}
}
const inFolder = (base: string) => pick(leaf[base]);

// ------------------------------------------------------------------ emails
const SUBJECTS = ['Your December digest is here', 'You are invited: live demo', 'Quick question, {{FirstName}}', 'Introducing Loupe for teams', '3 ideas you can steal this week', 'We saved you a seat', 'Last chance to register', 'Your receipt from Halcyon'];
const EMAIL_NAMES = ['Invite', 'Reminder_24h', 'Reminder_1h', 'ThankYou', 'Monthly', 'Promo', 'SaveTheDate', 'FollowUp', 'Welcome', 'Digest'];
const emailBody = (subject: string, name: string) => `<table role="presentation" width="100%" style="max-width:560px;margin:auto;background:#fff;border-radius:12px;overflow:hidden">
<tr><td style="background:#1d2a44;color:#fff;padding:28px 32px"><div style="font-size:11px;letter-spacing:.12em;opacity:.7">HALCYON</div><div style="font-size:24px;font-weight:700;margin-top:6px">${subject}</div></td></tr>
<tr><td style="padding:28px 32px;color:#333;line-height:1.6;font-size:15px"><p>Hi Maya,</p><p>This is demo content for <b>${name}</b>. Connected to Eloqua, this preview shows the email's real HTML in a sandboxed frame with scripts turned off.</p>
<p><a href="https://halcyon.example/demo" style="display:inline-block;background:#0a84ff;color:#fff;padding:10px 18px;border-radius:8px;font-weight:600;text-decoration:none">Book a demo</a></p></td></tr>
<tr><td style="padding:16px 32px;color:#999;font-size:11px;border-top:1px solid #eee">Halcyon Labs, 1 Loop Way. Unsubscribe.</td></tr></table>`;
const EMAILS: Row[] = Array.from({ length: 42 }, (_, i) => {
	const subject = pick(SUBJECTS);
	const name = `${pick(['NL', 'PL', 'EVT', 'NUR', 'TX'])}_2026_${pick(EMAIL_NAMES)}_${i + 1}`;
	const responsive = i % 3 !== 0;
	return {
		type: 'Email', currentStatus: pick(['Draft', 'Active', 'Draft']), id: String(4100 + i * 3), ...audit(), depth: 'complete',
		folderId: inFolder('email'), name, permissions: PERMS, archived: 'false', bounceBackEmail: 'bounce@halcyon.example', brandId: '1',
		contentSections: [], dynamicContents: [], emailFooterId: '3', emailGroupId: pick(['7', '8', '11']), emailHeaderId: '2', encodingId: '1',
		fieldMerges: [{ type: 'FieldMerge', id: '41', depth: 'complete', folderId: '12', name: 'First Name', allowUrlsInValue: 'false', fieldConditions: [], syntax: 'eloqua' }],
		forms: [],
		htmlContent: responsive
			? { type: 'ResponsiveHtmlContent', contentSource: 'responsive', docType: '<!DOCTYPE html>', metaTags: ['<meta charset="utf-8">', '<meta name="viewport" content="width=device-width">'],
				cssHeader: '<style>body{margin:0;background:#f4f4f6;font-family:-apple-system,Segoe UI,sans-serif;padding:24px}</style>', htmlBody: emailBody(subject, name) }
			: { type: 'RawHtmlContent', contentSource: 'editor', html: `<!doctype html><html><body style="margin:0;background:#f4f4f6;font-family:-apple-system,Segoe UI,sans-serif;padding:24px">${emailBody(subject, name)}</body></html>` },
		hyperlinks: [{ type: 'Hyperlink', id: '88', name: 'Book a demo', href: 'https://halcyon.example/demo' }],
		images: [{ type: 'ImageFile', currentStatus: 'matched', id: '512', ...audit(), depth: 'complete', folderId: '0', name: 'header-1200.png', permissions: PERMS, fullImageUrl: 'https://img.halcyon.example/header-1200.png', size: { type: 'Size', width: '1200', height: '300' }, syncDate: daysAgo(30), thumbnailUrl: 'https://img.halcyon.example/header-1200-thumb.png' }],
		isContentProtected: 'false', isPlainTextEditable: 'false', isPrivate: 'false', isTracked: 'true', layout: '{}', plainText: `${subject}\n\nHi Maya, this is the plain text version.`,
		renderMode: responsive ? 'fixed' : 'flow', replyToEmail: 'hello@halcyon.example', replyToName: 'Halcyon Marketing', sendPlainTextOnly: 'false',
		senderEmail: 'news@halcyon.example', senderName: 'Halcyon Marketing', style: '{}', thumbnailUrl: '', virtualMTAId: '0', subject
	};
});

// ------------------------------------------------------------------ canvases
function canvas(kind: 'campaign' | 'program'): Row[] {
	const steps: Row[] = [];
	const add = (type: string, name: string, x: number, y: number, extra: Row = {}) => {
		const s: Row = { type, id: id(), name, memberCount: String(int(0, 900)), memberErrorCount: '0', outputTerminals: [], position: { type: 'Position', x: String(x), y: String(y) }, ...extra };
		steps.push(s);
		return s;
	};
	const link = (a: Row, b: Row, terminal = 'out') => (a.outputTerminals as Row[]).push({ type: 'CampaignOutputTerminal', id: id(), connectedId: b.id, connectedType: String(b.type), terminalType: terminal });
	if (kind === 'campaign') {
		const seg = add('CampaignSegment', 'Engaged 90d', 120, 20);
		const e1 = add('CampaignEmail', 'Invite', 120, 130);
		const w1 = add('CampaignWaitAction', 'Wait 3 days', 120, 240);
		const d = add('CampaignEmailOpenedRule', 'Opened invite?', 120, 350);
		const e2 = add('CampaignEmail', 'Thank you', -60, 470);
		const w2 = add('CampaignWaitAction', 'Wait 2 days', 300, 470);
		const e3 = add('CampaignEmail', 'Reminder', 300, 580);
		const split = add('CanvasPercentageSplitRule', 'A/B 50%', 300, 690, { yesPercentage: '50' });
		link(seg, e1); link(e1, w1); link(w1, d); link(d, e2, 'yes'); link(d, w2, 'no'); link(w2, e3); link(e3, split);
	} else {
		const f = add('CanvasFeeder', 'New contacts', 120, 20);
		const c = add('ProgramCompareContactFieldRule', 'Country is blank?', 120, 130);
		const a = add('ProgramUpdateContactFieldAction', 'Set from IP', -40, 250);
		const b = add('ProgramScoringAction', 'Score lead', 280, 250);
		const end = add('CanvasEndAction', 'Exit', 120, 370);
		link(f, c); link(c, a, 'yes'); link(c, b, 'no'); link(a, end); link(b, end);
	}
	return steps;
}

// ------------------------------------------------------------------ assets
const named = (n: number, names: string[]) => Array.from({ length: n }, (_, i) => `${names[i % names.length]}${i >= names.length ? ` ${Math.floor(i / names.length) + 1}` : ''}`);

const rule = (id: string, cond: string, message: string) => ({ type: 'FieldValidation', id, createdByName: 'Maya Okafor', depth: 'complete', description: '', name: cond, updatedByName: 'Maya Okafor', condition: { type: cond }, isEnabled: 'true', message });
const ff = (k: number, name: string, displayType: string, rules: Row[] = [], extra: Row = {}): Row => ({ type: 'FormField', id: String(k), name, style: '{}', createdFromContactFieldId: String(100000 + k), dataType: 'text', displayType, fieldMergeId: '0',
	htmlName: name.replace(/\s/g, '').replace(/^./, (c) => c.toLowerCase()), useGlobalSubscriptionStatus: 'false', validations: rules, ...extra });
function formElements(i: number): Row[] {
	const req = (k: number) => rule(String(k), 'IsRequiredCondition', 'This field is required');
	const base = [ff(1, 'Email Address', 'text', [req(1), rule('9', 'IsEmailAddressCondition', 'Enter a valid email')]), ff(2, 'First Name', 'text', [req(2)]), ff(3, 'Last Name', 'text')];
	const company = i % 3 === 0
		? [{ type: 'FormFieldGroup', id: '20', name: 'About your company', fields: [ff(4, 'Company', 'text', [req(4)]), ff(5, 'Country', 'singleSelect', [], { optionListId: '31' }), ff(6, 'Team Size', 'singleSelect', [], { optionListId: '32' })] }]
		: [ff(4, 'Company', 'text'), ff(5, 'Country', 'singleSelect', [], { optionListId: '31' })];
	return [...base, ...company, ...(i % 2 ? [ff(7, 'What should we show you?', 'textArea', [rule('11', 'IsNotUrlCondition', 'No links please')])] : []),
		ff(8, 'Send me product news', 'checkbox', [], { useGlobalSubscriptionStatus: 'true' }), ff(10, 'elqCampaignId', 'hidden'), ff(12, i % 2 ? 'Book my demo' : 'Submit', 'submit')];
}
const FORMS: Row[] = named(10, ['Demo Request', 'Newsletter Signup', 'Contact Us', 'Webinar Registration', 'Ebook Download']).map((name, i) => ({
	type: 'Form', currentStatus: pick(['Draft', 'Active']), id: String(600 + i * 7), ...audit(), depth: 'complete', folderId: inFolder('form'), name, permissions: PERMS,
	archived: 'false', customCSS: '', defaultKeyFieldMapping: { type: 'FormFieldUpdateMapping', sourceFormFieldId: '1', targetEntityFieldId: '100001' },
	elements: formElements(i),
	formJson: '{}', html: '<form></form>', htmlName: `form_${i + 1}`, isFormSpamProtectionEnabled: 'true', isHidden: 'false', isResponsive: 'true',
	processingSteps: [
		{ type: 'FormStepCreateUpdateContactFromFormField', id: '1', name: 'Update contact', execute: 'always', keyFieldId: '1', mappings: [{}, {}, {}, {}] },
		{ type: 'FormStepGlobalSubscribe', id: '2', name: 'Subscribe if opted in', execute: 'conditionally' },
		...(i % 2 ? [{ type: 'FormStepAddToProgram', id: '3', name: 'Add to Lead Scoring Sync', execute: 'always' }] : []),
		{ type: 'FormStepRedirectToWebPage', id: '4', name: 'Thank you page', execute: 'always' }
	],
	processingType: 'externalEmail', size: { type: 'Size', width: '0', height: '0' }, style: '{}'
}));

const CAMPAIGNS: Row[] = named(14, ['Q4 Nurture: Mid-Market', 'Loupe Launch 2026', 'Winter Webinar Series', 'Re-engagement', 'Trial Onboarding', 'Partner Summit']).map((name, i) => ({
	type: 'Campaign', currentStatus: pick(['Draft', 'Active', 'Completed']), id: String(1001 + i * 2), ...audit(), depth: 'complete', folderId: inFolder('campaign'), name, permissions: PERMS,
	sourceTemplateId: '0', elements: canvas('campaign'), isExitHistoryDisabled: 'false', isReadOnly: 'false', runAsUserId: '9', actualCost: String(int(0, 14) * 750), adCampaignId: '', budgetedCost: String(int(0, 20) * 1000),
	campaignCategory: pick(['emailMarketing', 'webinar', 'nurture']), campaignClassification: '', campaignType: pick(['Email', 'Webinar', 'Nurture']), crmId: '', endAt: daysAgo(-int(10, 90)),
	fieldValues: [{ type: 'FieldValue', id: '2', value: 'EMEA' }], firstActivation: daysAgo(int(5, 120)), isEmailMarketingCampaign: 'true', isIncludedInROI: 'true', isMemberAllowedReEntry: 'false',
	isSyncedWithCRM: 'false', product: 'Loupe', referenceProduct: '', region: pick(['EMEA', 'NA', 'APAC']), startAt: daysAgo(int(5, 120))
}));

const PROGRAMS: Row[] = named(5, ['Lead Scoring Sync', 'Data Normalization', 'Country Cleanup', 'Duplicate Watch', 'Lifecycle Stages']).map((name, i) => ({
	type: 'Program', currentStatus: pick(['Active', 'Draft']), id: String(301 + i * 4), ...audit(), depth: 'complete', folderId: '0', name, permissions: PERMS,
	elements: canvas('program'), isBypassHistoryDisabled: 'false', isExitHistoryDisabled: 'false', isReadOnly: 'false', runAsUserId: '9', defaultEntityType: 'Contact', isMemberAllowedDuplicates: 'false'
}));

const LIST_NAMES = ['Event Invitees', 'Global Suppression', 'VIP Accounts', 'Webinar Attendees', 'Imported Leads', 'Partners'];
const CONTACT_LISTS: Row[] = LIST_NAMES.map((name) => ({ type: 'ContactList', currentStatus: 'active', id: id(), ...audit(), depth: 'minimal', folderId: inFolder('contact/list'), name, count: String(int(40, 9000)), scope: 'local' }));
const CONTACT_FILTERS: Row[] = ['Opened in 30d', 'Title contains VP', 'Country is DE', 'Clicked a webinar', 'No activity 180d'].map((name) => ({ type: 'ContactFilter', id: id(), ...audit(), depth: 'minimal', folderId: inFolder('contact/filter'), name, scope: 'global' }));

const SEGMENTS: Row[] = named(12, ['Engaged 90d', 'EMEA Prospects', 'Webinar Attendees', 'Churn Risk', 'Trial Users', 'Newsletter Readers']).map((name, i) => {
	const l = CONTACT_LISTS[i % CONTACT_LISTS.length];
	return {
		type: 'ContactSegment', currentStatus: 'Draft', id: String(800 + i * 5), ...audit(), depth: 'complete', description: '', folderId: inFolder('contact/segment'), name, permissions: PERMS,
		elements: [
			{ type: 'ContactListSegmentElement', id: id(), depth: 'complete', count: String(int(50, 40000)), isIncluded: 'true', lastCalculatedAt: daysAgo(r() * 3), list: { ...l, depth: 'complete', permissions: PERMS, dataLookupId: '' } },
			...(i % 2 ? [{ type: 'ContactFilterSegmentElement', id: id(), depth: 'complete', count: String(int(50, 20000)), isIncluded: 'true', lastCalculatedAt: daysAgo(r() * 3), filter: { ...CONTACT_FILTERS[i % CONTACT_FILTERS.length], depth: 'complete', count: '0' } }] : []),
			{ type: 'ContactListSegmentElement', id: id(), depth: 'complete', count: String(int(10, 900)), isIncluded: 'false', lastCalculatedAt: daysAgo(r() * 3), list: { ...CONTACT_LISTS[1], depth: 'complete', permissions: PERMS, dataLookupId: '' } }
		],
		isStale: pick(['false', 'false', 'true'])
	};
});

const CO_FIELDS = (names: string[]) => names.map((n, k) => ({ type: 'CustomObjectField', id: String(k + 1), createdByName: 'Maya Okafor', depth: 'complete', name: n, updatedByName: 'Maya Okafor', dataType: /At$|Date/.test(n) ? 'date' : /Amount|Seats/.test(n) ? 'number' : 'text', defaultValue: '', displayType: 'text', internalName: n.replace(/\s/g, '_') }));
const CUSTOM_OBJECTS: Row[] = [
	['Purchases', ['Order ID', 'Amount', 'Product', 'Purchased At', 'Email']],
	['Event Attendance', ['Event', 'Attended', 'Session', 'Email']],
	['Subscriptions', ['Plan', 'Seats', 'Renewal Date', 'Email']],
	['Support Tickets', ['Ticket', 'Priority', 'Opened At', 'Email']]
].map(([name, fields], i) => ({
	type: 'CustomObject', id: String(20 + i), ...audit(), depth: 'complete', description: '', folderId: '0', name, deleteLinkedCustomObjectData: 'false',
	displayNameFieldId: '1', emailAddressFieldId: String((fields as string[]).length), fields: CO_FIELDS(fields as string[]), uniqueCodeFieldId: '1'
}));

const EVENTS: Row[] = ['Loupe Live Berlin', 'Winter Webinar: Data Hygiene', 'Partner Summit 2027'].map((name, i) => ({
	type: 'EventRegistration', id: String(40 + i), ...audit(), depth: 'complete', description: '', folderId: '0', name, emailAddressFieldId: '1', eventGroupByFieldId: '2',
	fields: CO_FIELDS(['Email', 'Session', 'Company', 'Dietary Needs']),
	sessionFieldValues: [{ type: 'EventSessionFieldValue', id: '1', sessionFieldId: '1', sessionId: '1', value: daysAgo(-30) }],
	sessionFields: [{ type: 'EventSessionField', id: '1', name: 'Start', dataType: 'date' }, { type: 'EventSessionField', id: '2', name: 'End', dataType: 'date' }],
	sessions: [{ type: 'EventSession', id: '1', name: 'Morning' }, { type: 'EventSession', id: '2', name: 'Afternoon' }]
}));

const lpHtml = (name: string, i: number) => `<!doctype html><html><head><style>body{margin:0;font:16px/1.5 system-ui,sans-serif;color:#1d1d1f}header{padding:56px 48px;background:${['#0f3d3e', '#2b2d42', '#3d1f4a'][i % 3]};color:#fff}h1{margin:0 0 8px;font-size:34px;letter-spacing:-.02em}main{padding:32px 48px;display:grid;grid-template-columns:1fr 280px;gap:32px}form{border:1px solid #e5e5ea;border-radius:12px;padding:20px}label{display:block;font-size:13px;margin:10px 0 4px}input{width:100%;padding:8px;border:1px solid #d1d1d6;border-radius:6px;box-sizing:border-box}button{margin-top:14px;width:100%;padding:10px;border:0;border-radius:8px;background:#0a84ff;color:#fff;font-weight:600}</style></head><body><header><h1>${name}</h1><p>Halcyon Labs, live from Berlin.</p></header><main><section><h2>What you will get</h2><p>Forty minutes on cleaning up contact data before it reaches your campaigns, with a live walkthrough.</p><ul><li>The three filters we run every Monday</li><li>A checklist for imports</li><li>Questions answered live</li></ul></section><form><strong>Save your seat</strong><label>Email</label><input><label>Company</label><input><button type="button">Register</button></form></main></body></html>`;
const LANDING_PAGES: Row[] = named(12, ['Webinar Signup', 'Demo Request', 'Ebook: Clean Data', 'Pricing', 'Thank You', 'Event Agenda']).map((name, i) => ({
	type: 'LandingPage', currentStatus: pick(['Active', 'Draft']), id: String(700 + i * 3), ...audit(), depth: 'complete', folderId: '0', name, permissions: PERMS,
	autoRedirectUrl: '', autoRedirectWaitFor: '0', contentSections: [], deployedAt: daysAgo(int(1, 200)), displayTimeZoneId: '64', dynamicContents: [], excludeFromAuthentication: 'false', expiresAt: '',
	htmlContent: { type: 'RawHtmlContent', contentSource: 'editor', html: lpHtml(name, i) },
	hyperlinks: [['Pricing', 'https://halcyon.example/pricing'], ['Docs', 'https://docs.halcyon.example/'], ['Privacy policy', 'https://halcyon.example/privacy']].slice(0, 1 + (i % 3)).map(([n, href], k) => ({ type: 'Hyperlink', id: String(80 + k), name: n, href })),
	images: [{ type: 'ImageFile', id: '500', name: 'header-1.png' }], forms: i % 2 ? [] : [{ type: 'Form', id: String(600 + (i % 10) * 7), name: 'Demo Request' }], relativePath: `/${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`, isContentProtected: 'false', isExpiryEnabled: 'false', isHidden: 'false', layout: '', micrositeId: '3', refreshedAt: daysAgo(int(1, 30)), style: ''
}));

const simple = (type: string, names: string[], extra: (i: number) => Row = () => ({})) => names.map((name, i) => ({ type, id: id(), ...audit(), depth: 'complete', name, ...extra(i) }));
const ACCOUNT_GROUPS = simple('AccountGroup', ['Target Accounts', 'Customers'], () => ({ description: '', folderId: '0', permissions: PERMS, count: String(int(20, 600)), isArchived: 'false' }));
const SIGNATURE_RULES = simple('EmailSignatureRule', ['Account Owner', 'Regional Sender'], () => ({ contactFieldId: '100010', defaultSenderId: '9', isPersonalizeFromAddress: 'true', isPersonalizeFromName: 'true', isPersonalizeReplyAddress: 'false', isPersonalizeReplyName: 'false' }));
const EXT_TYPES = simple('ExternalAssetType', ['Webinar Platform', 'Trade Show', 'In-app Event'], () => ({ activityTypes: ['Registered', 'Attended'].map((n) => ({ type: 'ExternalActivityType', id: id(), createdAt: daysAgo(300), depth: 'complete', name: n, updatedAt: daysAgo(10) })) }));
const LOOKUP_TABLES = simple('LookupTable', ['Country to Region', 'Title to Persona'], () => ({ description: '' }));
const LOOKUP_ENTRIES = [['DE', 'EMEA'], ['FR', 'EMEA'], ['US', 'NA'], ['IN', 'APAC'], ['JP', 'APAC']].map(([k, v], i) => ({ type: 'LookupTableEntry', id: String(i + 1), key: k, value: v }));
const CAMPAIGN_FIELDS = ['Region', 'Product', 'Channel', 'Budget Owner', 'Fiscal Quarter'].map((name, i) => ({ type: 'CampaignField', id: String(i + 1), depth: 'complete', description: '', name, dataType: 'text', displayIndex: String(i), displayType: i < 2 ? 'singleSelect' : 'text', isReadOnly: 'false', isRequired: i === 0 ? 'true' : 'false', isSystem: 'false' }));
const VISITOR_FIELDS = ['Browser Type', 'IP Address', 'Total Pages', 'Total Visits', 'Country From IP', 'City From IP', 'Company From IP', 'First Visit', 'Last Visit'].map((name, i) => ({ type: 'ProfileField', id: String(i + 1), name, dataType: /Pages|Visits$/.test(name) ? 'number' : 'text', internalName: `V_${name.replace(/\s/g, '_')}`, length: '100' }));
const COUNTRIES = [['DE', 'Germany'], ['FR', 'France'], ['GB', 'United Kingdom'], ['IN', 'India'], ['JP', 'Japan'], ['US', 'United States'], ['CA', 'Canada'], ['BR', 'Brazil'], ['SE', 'Sweden'], ['NL', 'Netherlands'], ['ES', 'Spain'], ['AU', 'Australia']].map(([c, n], i) => ({ type: 'Country', id: String(i + 1), countryCode: c, countryName: n }));

const COMPANIES = [['Brightloom', 'brightloom.example'], ['Corvid Analytics', 'corvid.example'], ['Tallpine', 'tallpine.example'], ['Meridian Freight', 'meridian.example'], ['Quillstone', 'quillstone.example'], ['Orbitwell', 'orbitwell.example']];
const VISITORS: Row[] = Array.from({ length: 30 }, (_, i) => {
	const [co] = pick(COMPANIES);
	return { type: 'VisitorViewData', visitorId: String(880000 + i * 13), createdAt: daysAgo(int(1, 90)), V_Browser_Type: pick(['Chrome', 'Safari', 'Edge', 'Firefox']), V_IPAddress: `203.0.113.${i + 10}`,
		V_Total_Pages: String(int(1, 40)), V_Total_Time: String(int(30, 3000)), V_Total_Visits: String(int(1, 12)), V_Name: i % 3 ? '' : `Visitor ${i + 1}`, V_Current_Visit_Length: String(int(10, 600)),
		V_Current_Total_Pages: String(int(1, 8)), V_FirstVisitDateAndTime: daysAgo(int(30, 300)), V_FirstPageInVisit: 'https://halcyon.example/', V_LastPageInVisit: pick(['https://halcyon.example/pricing', 'https://halcyon.example/demo']),
		V_LastVisitDateAndTime: daysAgo(int(0, 20)), V_TimeZoneOffsetMin: '60', V_TimeZone: 'Europe/Berlin', V_CountryFromIP: pick(['Germany', 'India', 'United States']), V_CompanyNameFromIP1: co,
		V_ISPFromIP: 'Example ISP', V_ProvinceFromIP: '', V_CityFromIP: pick(['Berlin', 'Pune', 'Austin']), V_ZipCodeFromIP: '', V_LatitudeFromIP: '', V_LongitudeFromIP: '', externalId: '', currentStatus: 'Awaiting action' };
});

const SECURITY_GROUPS = ['Customer Administrator', 'Marketing Users', 'Email Authors', 'Data Admins', 'Read Only'].map((name, i) => ({ type: 'SecurityGroup', id: String(i + 1), createdAt: daysAgo(900), depth: 'complete', name, updatedAt: daysAgo(i * 20), acronym: name.split(' ').map((w) => w[0]).join(''), isEffective: 'true', isReadOnly: i === 0 ? 'true' : 'false' }));
const userRow = (u: (typeof USERS)[number], i: number): Row => ({
	type: 'User', id: u.id, ...audit(800), depth: 'complete', description: '', folderId: '0', name: uname(u), address1: '1 Loop Way', address2: '', betaAccess: ['newCampaignCanvas', 'contactInsight'], capabilities: i === 0 ? ['mobileAccess', 'manageUsers', 'manageSecurityGroups', 'viewAuditLogs', 'manageIntegrations', 'exportContacts', 'manageEmailGroups', 'activateCampaigns'] : ['mobileAccess', 'activateCampaigns', 'exportContacts'],
	cellPhone: '', city: 'Berlin', companyDisplayName: 'Halcyon Labs', companyUrl: 'https://halcyon.example', country: 'Germany', crmUserNames: { type: 'crmUserNames', MSDUserName: '', SFDCUserName: '', SODUserName: '' },
	crmUsername: '', defaultAccountViewId: '0', defaultContactViewId: '0', department: 'Marketing', digitalSignatureId: '', emailAddress: `${u.login}@halcyon.example`, fax: '', federationId: '', firstName: u.first,
	interfacePermissions: [{ type: 'InterfacePermission', interfaceCode: 'Email', nestedInterfacePermissions: [] }], isAssetManager: 'false', isDisabled: 'false', isUsingBrightenTemplate: 'false', jobTitle: u.title,
	lastName: u.last, loginName: u.login, passwordExpires: 'false', personalMessage: '', personalPhotoId: '', personalUrl: '', phone: '', preferences: { type: 'UserPreferences', timezoneId: '64' },
	productPermissions: [{ type: 'ProductPermission', productCode: 'EngageMobileAccess' }], replyToAddress: `${u.login}@halcyon.example`,
	securityGroups: SECURITY_GROUPS.slice(i % 2, (i % 2) + 2), senderDisplayName: uname(u), senderEmailAddress: `${u.login}@halcyon.example`, ssoOnly: 'false', state: '',
	typePermissions: [{ type: 'TypePermission', objectType: 'Email', permissions: { type: 'TypePermissions', create: 'true' } }], zipCode: '10115'
});
const USER_ROWS = USERS.map(userRow);

// ------------------------------------------------------------------ contacts (2.0 opens by id only)
const FIRST = ['Zara', 'Theo', 'Hana', 'Mila', 'Ravi', 'Ethan', 'Isla', 'Arjun', 'Omar', 'Mateo', 'Ava', 'Lena', 'Kenji', 'Lucas', 'Sofia', 'Yusuf', 'Elif'];
const LAST = ['Okafor', 'Muller', 'Chen', 'Larsen', 'Garcia', 'Moreau', 'Patel', 'Kim', 'Rossi', 'Novak', 'Silva', 'Sato', 'Berg'];
const BULK_CONTACT_FIELDS = [
	['Email Address', 'C_EmailAddress', 'emailAddress'], ['First Name', 'C_FirstName', 'string'], ['Last Name', 'C_LastName', 'string'], ['Company', 'C_Company', 'string'],
	['Title', 'C_Title', 'string'], ['Country', 'C_Country', 'string'], ['City', 'C_City', 'string'], ['Business Phone', 'C_BusPhone', 'string'], ['Lead Score', 'C_Lead_Score1', 'number'],
	['Lead Rating', 'C_Lead_Rating1', 'string'], ['Persona', 'C_Persona1', 'string'], ['Industry', 'C_Industry1', 'string'], ['Date Created', 'C_DateCreated', 'date'], ['Last Modified', 'C_DateModified', 'date']
].map(([name, internalName, dataType], k) => ({ name, internalName, dataType, hasReadOnlyConstraint: k >= 12, hasNotNullConstraint: k === 0, hasUniquenessConstraint: k === 0,
	statement: `{{Contact.Field(${internalName})}}`, uri: `/contacts/fields/${100001 + k}`, createdAt: '2019-03-01T10:00:00.0000000Z', updatedAt: '2025-11-20T09:30:00.0000000Z' }));

function contact(cid: number): Row | null {
	if (cid < 10000 || cid > 10999) return null;
	const n = cid - 10000;
	const fn = FIRST[n % FIRST.length], ln = LAST[(n * 7) % LAST.length], [co, dom] = COMPANIES[(n * 3) % COMPANIES.length];
	const email = `${fn}.${ln}@${dom}`.toLowerCase();
	const vals = [email, fn, ln, co, pick(['VP Marketing', 'CMO', 'Marketing Ops Manager', 'Growth Lead']), pick(['Germany', 'India', 'United States']), pick(['Berlin', 'Pune', 'Austin']), '+1 555 0100', String(int(0, 100)), pick(['A1', 'B2', 'C3']), '', pick(['Operator', 'Leader', '']), daysAgo(400), daysAgo(3)];
	return {
		type: 'Contact', currentStatus: 'Awaiting action', id: String(cid), createdAt: daysAgo(int(60, 700)), depth: 'complete', name: email, updatedAt: daysAgo(int(0, 40)), updatedBy: '9', updatedByName: 'Maya Okafor',
		accountId: String(500 + (n % 6)), accountName: co, address1: `${10 + n} Harbor Street`, city: vals[6], country: vals[5], createdSourceType: 'FormSubmit', emailAddress: email, emailFormatPreference: 'html',
		fieldValues: BULK_CONTACT_FIELDS.map((f, k) => (vals[k] ? { type: 'FieldValue', id: String(100001 + k), value: vals[k] } : { type: 'FieldValue', id: String(100001 + k) })),
		firstName: fn, isBounceback: 'false', isSubscribed: r() > 0.1 ? 'true' : 'false', lastName: ln, postalCode: '10115', province: '', subscriptionDate: daysAgo(int(60, 600)), updatedSourceType: 'API'
	};
}
const ACTIVITY_ASSETS: Record<string, [string, string[]]> = {
	emailOpen: ['Email', EMAILS.slice(0, 8).map((e) => String(e.name))], emailClickThrough: ['Email', EMAILS.slice(0, 5).map((e) => String(e.name))], emailSend: ['Email', EMAILS.slice(0, 10).map((e) => String(e.name))],
	formSubmit: ['Form', FORMS.map((f) => String(f.name))], webVisit: ['WebVisit', ['halcyon.example/pricing', 'halcyon.example/demo']], emailSubscribe: ['EmailGroup', ['Newsletter']],
	emailUnsubscribe: ['EmailGroup', ['Product News']], campaignMembership: ['Campaign', CAMPAIGNS.map((c) => String(c.name))]
};

// ------------------------------------------------------------------ records hanging off assets
const coRecords = (co: Row): Row[] => Array.from({ length: int(4, 14) }, (_, i) => ({
	type: 'CustomObjectData', id: String(i + 1), createdAt: daysAgo(int(1, 200)), updatedAt: daysAgo(int(0, 30)), name: `Record ${i + 1}`, contactId: String(10000 + int(0, 60)), isMapped: 'Yes',
	uniqueCode: `${String(co.name).slice(0, 3).toUpperCase()}-${1000 + i}`,
	fieldValues: (co.fields as Row[]).map((f) => ({ type: 'FieldValue', id: f.id, value: f.dataType === 'number' ? String(int(1, 500)) : f.dataType === 'date' ? daysAgo(int(1, 200)) : pick(['Pro', 'Team', 'Starter', 'Berlin', 'Morning']) }))
}));
const registrants = (ev: Row): Row[] => Array.from({ length: int(3, 9) }, (_, i) => ({
	type: 'EventRegistrationData', id: String(i + 1), createdAt: daysAgo(int(1, 60)), name: `Registrant ${i + 1}`, updatedAt: daysAgo(int(0, 20)),
	fieldValues: (ev.fields as Row[]).map((f) => ({ type: 'FieldValue', id: f.id, value: pick(['Morning', 'Afternoon', 'Brightloom', 'Vegetarian', '']) })), isMapped: 'Yes', uniqueCode: `REG-${2000 + i}`
}));
// Form submission shape follows Oracle's docs (the sampled instance had none to compare with).
const submissions = (form: Row): Row[] => Array.from({ length: int(0, 8) }, (_, i) => ({
	type: 'FormData', id: String(i + 1), contactId: String(10000 + int(0, 60)), submittedAt: daysAgo(int(0, 90)), submittedByContactId: String(10000 + int(0, 60)),
	fieldValues: (form.elements as Row[]).map((f) => ({ type: 'FieldValue', id: f.id, value: pick(['Germany', 'Pro', 'yes', 'Brightloom']) }))
}));

// ------------------------------------------------------------------ bulk definitions
const ts = (d: number) => new Date((NOW - d * 86400) * 1000).toISOString().replace('Z', '0000Z');
const BULK: Record<string, Row[]> = {
	'contacts/fields': BULK_CONTACT_FIELDS,
	'accounts/fields': ['Company Name', 'Country', 'Industry', 'Employees', 'Website'].map((name, k) => ({ name, internalName: `M_${name.replace(/\s/g, '_')}`, dataType: k === 3 ? 'number' : 'string', hasReadOnlyConstraint: false, hasNotNullConstraint: k === 0, hasUniquenessConstraint: false, statement: `{{Account.Field(M_${name.replace(/\s/g, '_')})}}`, uri: `/accounts/fields/${200 + k}`, createdAt: ts(900), updatedAt: ts(40) })),
	'activities/fields': ['Activity Id', 'Activity Type', 'Activity Date', 'Contact Id', 'Asset Name', 'Campaign Id'].map((name, k) => ({ name, internalName: name.replace(/\s/g, ''), dataType: k === 2 ? 'date' : 'string', hasReadOnlyConstraint: true, hasNotNullConstraint: false, hasUniquenessConstraint: false, statement: `{{Activity.${name.replace(/\s/g, '')}}}`, activityTypes: ['EmailOpen', 'EmailClickthrough', 'EmailSend', 'FormSubmit', 'PageView', 'WebVisit'], uri: `/activities/fields/${k + 1}` })),
	'campaignResponses/fields': ['Campaign Id', 'Contact Id', 'Response Type', 'Created At'].map((name, k) => ({ name, internalName: name.replace(/\s/g, ''), dataType: k === 3 ? 'date' : 'number', hasReadOnlyConstraint: true, hasNotNullConstraint: false, hasUniquenessConstraint: false, statement: `{{CampaignResponse.${name.replace(/\s/g, '')}}}`, uri: `/campaignResponses/fields/${k + 1}` })),
	'contacts/lists': CONTACT_LISTS.map((l) => ({ name: l.name, count: Number(l.count), statement: `{{ContactList[${l.id}]}}`, uri: `/contacts/lists/${l.id}`, createdAt: ts(400), updatedAt: ts(int(1, 60)) })),
	'contacts/filters': CONTACT_FILTERS.map((f) => ({ name: f.name, count: int(100, 30000), statement: `{{ContactFilter[${f.id}]}}`, uri: `/contacts/filters/${f.id}`, createdAt: ts(300), updatedAt: ts(int(1, 60)) })),
	'contacts/segments': SEGMENTS.map((s) => ({ name: s.name, count: int(100, 40000), statement: `{{ContactSegment[${s.id}]}}`, uri: `/contacts/segments/${s.id}`, createdBy: String(s.createdByName), createdAt: ts(300), updatedBy: String(s.updatedByName), updatedAt: ts(int(1, 60)) })),
	emailGroups: ['Newsletter', 'Product News', 'Events', 'Transactional'].map((name, k) => ({ name, statement: `{{EmailGroup[${7 + k}]}}`, uri: `/emailGroups/${7 + k}` })),
	customObjects: CUSTOM_OBJECTS.map((c) => ({ name: c.name, displayNameFieldUri: `/customObjects/${c.id}/fields/1`, emailAddressFieldUri: `/customObjects/${c.id}/fields/${(c.fields as Row[]).length}`, uniqueFieldUri: `/customObjects/${c.id}/fields/1`, uri: `/customObjects/${c.id}`, createdAt: ts(500), updatedAt: ts(30) })),
	events: EVENTS.map((e) => ({ name: e.name, displayNameFieldUri: `/events/${e.id}/fields/1`, emailAddressFieldUri: `/events/${e.id}/fields/1`, createdAt: ts(200), updatedAt: ts(5), uri: `/events/${e.id}` })),
	exports: ['Weekly contacts', 'Opens last 30d', 'Purchases'].map((name, k) => ({ name, fields: { id: '{{Contact.Id}}', email: '{{Contact.Field(C_EmailAddress)}}' }, syncActions: [], dataRetentionDuration: 'PT12H', kbUsed: int(10, 900), uri: `/contacts/exports/${300 + k}`, createdBy: 'Maya Okafor', createdAt: ts(k * 7 + 1), updatedBy: 'Maya Okafor', updatedAt: ts(k * 7 + 1) })),
	imports: ['CRM lead sync', 'Event attendees'].map((name, k) => ({ name, importPriorityUri: '/imports/priorities/1', updateRule: 'always', fields: { Id: '{{Contact.Id}}' }, identifierFieldName: 'Id', syncActions: [{ destination: `{{ContactList[${CONTACT_LISTS[k].id}]}}`, action: 'add', status: 'complete' }], isSyncTriggeredOnImport: false, dataRetentionDuration: 'P7D', autoDeleteDuration: 'P1D', kbUsed: int(10, 300), isUpdatingMultipleMatchedRecords: false, uri: `/contacts/imports/${400 + k}`, createdBy: 'Maya Okafor', createdAt: ts(k * 3 + 2), updatedBy: 'Maya Okafor', updatedAt: ts(k * 3 + 2) })),
	syncs: Array.from({ length: 14 }, (_, k) => ({ syncedInstanceUri: k % 4 === 3 ? `/contacts/imports/${400 + (k % 2)}` : `/contacts/exports/${300 + (k % 3)}`, syncStartedAt: ts(k * 0.7 + 0.002 * (k + 1)), syncEndedAt: ts(k * 0.7), status: k === 2 ? 'warning' : k === 7 ? 'error' : 'success', createdAt: ts(k * 0.7 + 0.02), createdBy: 'Maya Okafor', uri: `/syncs/${9000 + k}` })),
	'campaigns/fields': ['Campaign Id', 'Name', 'Region', 'Budget', 'Start Date'].map((name, k) => ({ name, internalName: name.replace(/\s/g, ''), dataType: k === 3 ? 'number' : k === 4 ? 'date' : 'string', hasReadOnlyConstraint: k === 0, hasNotNullConstraint: k < 2, hasUniquenessConstraint: k === 0, statement: `{{Campaign.Field(${name.replace(/\s/g, '')})}}`, uri: `/campaigns/fields/${k + 1}` })),
	'opportunities/fields': ['Opportunity Id', 'Name', 'Stage', 'Amount', 'Close Date'].map((name, k) => ({ name, internalName: name.replace(/\s/g, ''), dataType: k === 3 ? 'number' : k === 4 ? 'date' : 'string', hasReadOnlyConstraint: false, hasNotNullConstraint: k < 2, hasUniquenessConstraint: k === 0, statement: `{{Opportunity.Field(${name.replace(/\s/g, '')})}}`, uri: `/opportunities/fields/${k + 1}` })),
	'accounts/lists': ['Target Accounts', 'Customers', 'Churned 2025'].map((name, k) => ({ name, count: int(20, 900), statement: `{{AccountList[${60 + k}]}}`, uri: `/accounts/lists/${60 + k}`, createdAt: ts(300), updatedBy: 'Maya Okafor', updatedAt: ts(int(1, 60)) })),
	'contacts/scoring/models': [{ name: 'Lead Score: Fit and Engagement', status: 'Active', id: 3, fields: [['Rating', 'string'], ['Profile Score', 'number'], ['Engagement Score', 'number']].map(([n, t]) => ({ name: n, statement: `{{Contact.LeadScore.Model[3].${n.replace(/\s/g, '')}}}`, dataType: t })), uri: '/contacts/scoring/models/3', createdBy: 'Maya Okafor', updatedBy: 'Sanna Lindqvist', createdAt: ts(500), updatedAt: ts(20) }],
	syncActions: [{ name: 'Add webinar attendees to nurture', syncActions: [{ destination: `{{ContactList[${CONTACT_LISTS[3].id}]}}`, action: 'add', status: 'complete', updateAll: false }], kbUsed: 12, uri: '/syncActions/51', createdBy: 'Maya Okafor', createdAt: ts(9), updatedBy: 'Maya Okafor', updatedAt: ts(9) }],
	'imports/priorities': [['Urgent', 100], ['High', 50], ['Normal', 10], ['Low', 1]].map(([name, priority], k) => ({ name, priority, uri: `/imports/priorities/${k + 1}`, createdAt: ts(900), updatedAt: ts(900) }))
};
const SYNC_LOGS = (sid: number) => {
	const s = BULK.syncs.find((x) => x.uri === `/syncs/${sid}`);
	if (!s) return [];
	const rows = int(40, 9000);
	const out: Row[] = [{ syncUri: s.uri, count: 0, severity: 'information', statusCode: 'ELQ-00101', message: 'Sync processed for sync , resulting in Success status.'.replace(' , ', ` ${sid}, `), createdAt: s.syncEndedAt }];
	if (s.status === 'warning') out.unshift({ syncUri: s.uri, count: int(1, 20), severity: 'warning', statusCode: 'ELQ-00107', message: 'There were rows that could not be processed.', createdAt: s.syncEndedAt });
	if (s.status === 'error') out.unshift({ syncUri: s.uri, count: 0, severity: 'error', statusCode: 'ELQ-00144', message: 'Field mapping refers to a field that no longer exists.', createdAt: s.syncEndedAt });
	out.push({ syncUri: s.uri, count: rows, severity: 'information', statusCode: 'ELQ-00040', message: 'Total records processed.', createdAt: s.syncEndedAt });
	return out;
};
const syncData = (n: number) => Array.from({ length: n }, (_, k) => { const c = contact(10000 + k * 7)!; return { id: c.id, email: c.emailAddress }; });
const bulkCoFields = (cid: string) => {
	const co = CUSTOM_OBJECTS.find((c) => c.id === cid);
	return co ? (co.fields as Row[]).map((f) => ({ name: f.name, internalName: f.internalName, dataType: f.dataType === 'number' ? 'number' : f.dataType === 'date' ? 'date' : 'string', hasReadOnlyConstraint: false, hasNotNullConstraint: false, hasUniquenessConstraint: f.id === '1', statement: `{{CustomObject[${cid}].Field[${f.id}]}}`, uri: `/customObjects/${cid}/fields/${f.id}` })) : null;
};

// ------------------------------------------------------------------ envelopes
const MINIMAL = ['type', 'id', 'name', 'createdAt', 'updatedAt', 'currentStatus', 'folderId', 'depth', 'isSystem', 'archive', 'count', 'scope'];
const atDepth = (row: Row, depth: string): Row => {
	if (!('depth' in row) || depth === 'complete') return row;
	const out: Row = {};
	for (const [k, v] of Object.entries(row)) if (depth === 'minimal' ? MINIMAL.includes(k) : typeof v !== 'object' && k !== 'plainText') out[k] = v;
	out.depth = depth;
	return out;
};

function rest(rows: Row[], q: URLSearchParams, opts: { noPage?: boolean } = {}) {
	const depth = q.get('depth') ?? 'minimal';
	const count = Math.min(1000, Math.max(1, Number(q.get('count') ?? 1000)));
	const page = Math.max(1, Number(q.get('page') ?? 1));
	let out = rows;
	const search = (q.get('search') ?? '').replace(/['"*]/g, '').toLowerCase();
	if (search) out = out.filter((x) => String(x.name ?? '').toLowerCase().includes(search.split('=').pop()!));
	const order = q.get('orderBy');
	if (order) {
		const [k, dir] = order.split(/\s+/);
		out = [...out].sort((a, b) => {
			const av = a[k], bv = b[k];
			const c = !isNaN(Number(av)) && !isNaN(Number(bv)) ? Number(av) - Number(bv) : String(av ?? '').localeCompare(String(bv ?? ''));
			return dir?.toUpperCase() === 'DESC' ? -c : c;
		});
	}
	const elements = out.slice((page - 1) * count, page * count).map((x) => atDepth(x, depth));
	return opts.noPage ? { elements, total: out.length } : { elements, page, pageSize: count, total: out.length };
}
function bulkList(rows: Row[], q: URLSearchParams) {
	const limit = Math.min(1000, Math.max(1, Number(q.get('limit') ?? 1000)));
	const offset = Math.max(0, Number(q.get('offset') ?? 0));
	const items = rows.slice(offset, offset + limit);
	return { items, totalResults: rows.length, limit, offset, count: items.length, hasMore: offset + items.length < rows.length };
}
const ok = (body: unknown) => ({ status: 200, body });

// ------------------------------------------------------------------ routes
const ASSET_LISTS: Record<string, Row[]> = {
	emails: EMAILS, landingPages: LANDING_PAGES, forms: FORMS, campaigns: CAMPAIGNS, programs: PROGRAMS, 'contact/segments': SEGMENTS, customObjects: CUSTOM_OBJECTS,
	eventRegistrations: EVENTS, 'account/groups': ACCOUNT_GROUPS, 'email/signature/rules': SIGNATURE_RULES, 'external/types': EXT_TYPES, externals: [], lookupTables: LOOKUP_TABLES,
	dedupeRules: [], sms: [], 'campaign/fields': CAMPAIGN_FIELDS, 'visitor/fields': VISITOR_FIELDS
};
const ASSET_ITEMS: [RegExp, Row[]][] = [
	[/^email\/(\d+)$/, EMAILS], [/^landingPage\/(\d+)$/, LANDING_PAGES], [/^form\/(\d+)$/, FORMS], [/^campaign\/(\d+)$/, CAMPAIGNS], [/^program\/(\d+)$/, PROGRAMS],
	[/^contact\/segment\/(\d+)$/, SEGMENTS], [/^customObject\/(\d+)$/, CUSTOM_OBJECTS], [/^eventRegistration\/(\d+)$/, EVENTS], [/^account\/group\/(\d+)$/, ACCOUNT_GROUPS],
	[/^email\/signature\/rule\/(\d+)$/, SIGNATURE_RULES], [/^external\/type\/(\d+)$/, EXT_TYPES], [/^lookupTable\/(\d+)$/, LOOKUP_TABLES], [/^campaign\/field\/(\d+)$/, CAMPAIGN_FIELDS]
];
const FOLDER_ASSETS: Record<string, Row[]> = {
	email: EMAILS, form: FORMS, campaign: CAMPAIGNS, 'contact/segment': SEGMENTS, 'contact/list': CONTACT_LISTS, 'contact/filter': CONTACT_FILTERS,
	image: Array.from({ length: 9 }, (_, i) => ({ type: 'ImageFile', id: String(500 + i), ...audit(), depth: 'minimal', folderId: inFolder('image'), name: `${pick(['header', 'banner', 'logo', 'speaker'])}-${i + 1}.png` })),
	hyperlink: ['Pricing page', 'Docs home', 'Book a demo', 'Status page'].map((name, i) => ({ type: 'Hyperlink', id: String(80 + i), ...audit(), depth: 'minimal', folderId: inFolder('hyperlink'), name, href: 'https://halcyon.example/' }))
};

export function mockEloqua(path: string, q: URLSearchParams): { status: number; body: unknown } {
	let m: RegExpMatchArray | null;

	if (path.startsWith('OData/')) return mockOData(path, q, { now: NOW, emails: EMAILS, campaigns: CAMPAIGNS, forms: FORMS, landingPages: LANDING_PAGES, companies: COMPANIES });

	// Bulk storage, sync logs and data
	if (path === 'Bulk/2.0/exports/data') return ok({ kbUsed: 184320, kbAllowed: 10485760 });
	if (path === 'Bulk/2.0/imports/data') return ok({ kbUsed: 20480, kbAllowed: 10485760 });
	if ((m = path.match(/^Bulk\/2\.0\/syncs\/(\d+)\/logs$/))) return ok(bulkList(SYNC_LOGS(Number(m[1])), q));
	if ((m = path.match(/^Bulk\/2\.0\/syncs\/(\d+)\/rejects$/))) return ok(bulkList([], q));
	if ((m = path.match(/^Bulk\/2\.0\/syncs\/(\d+)\/data$/))) return Number(m[1]) > 9008 ? { status: 410, body: { message: 'This sync\'s data has expired. Bulk keeps exported rows only for the definition\'s retention time.' } } : ok(bulkList(syncData(25), q));
	if ((m = path.match(/^Bulk\/2\.0\/contacts\/exports\/(\d+)\/data$/))) return ok(bulkList(syncData(40), q));
	if ((m = path.match(/^Bulk\/2\.0\/events\/(\d+)\/fields$/))) { const ev = EVENTS.find((e) => e.id === m![1]); return ev ? ok(bulkList((ev.fields as Row[]).map((f) => ({ name: f.name, internalName: f.internalName, dataType: 'string', hasReadOnlyConstraint: false, hasNotNullConstraint: f.id === '1', hasUniquenessConstraint: false, statement: `{{Event[${ev.id}].Field[${f.id}]}}`, uri: `/events/${ev.id}/fields/${f.id}` })), q)) : notFound(path); }

	// Bulk definitions
	if ((m = path.match(/^Bulk\/2\.0\/customObjects\/(\d+)\/fields$/))) { const f = bulkCoFields(m[1]); return f ? ok(bulkList(f, q)) : notFound(path); }
	if ((m = path.match(/^Bulk\/2\.0\/(.+)$/)) && BULK[m[1]]) return ok(bulkList(BULK[m[1]], q));

	// Folders: tree and contents (subfolders first, then assets)
	if ((m = path.match(/^REST\/2\.0\/assets\/(.+)\/folders$/)) && FOLDERS[m[1]]) return ok(rest(FOLDERS[m[1]], q));
	if ((m = path.match(/^REST\/2\.0\/assets\/(.+)\/folder\/(root|\d+)\/contents$/)) && FOLDERS[m[1]]) {
		const parent = m[2] === 'root' ? '0' : m[2];
		const subs = FOLDERS[m[1]].filter((f) => f.folderId === parent);
		const assets = parent === '0' ? [] : FOLDER_ASSETS[m[1]].filter((a) => a.folderId === parent);
		return ok(rest([...subs, ...assets], q));
	}
	if ((m = path.match(/^REST\/2\.0\/assets\/(.+)\/folder\/(\d+)$/)) && FOLDERS[m[1]]) {
		const f = FOLDERS[m[1]].find((x) => x.id === m![2]);
		return f ? ok(f) : notFound(path);
	}

	// Asset children
	if ((m = path.match(/^REST\/2\.0\/assets\/lookupTable\/(\d+)\/lookupTableEntries$/))) return ok(rest(LOOKUP_ENTRIES, q));
	if ((m = path.match(/^REST\/2\.0\/assets\/dedupeRule\/(\d+)\/handlerSets$/))) return ok(rest([], q));

	// Asset lists and items
	if ((m = path.match(/^REST\/2\.0\/assets\/(.+)$/))) {
		if (ASSET_LISTS[m[1]]) return ok(rest(ASSET_LISTS[m[1]], q));
		for (const [re, rows] of ASSET_ITEMS) {
			const im = m[1].match(re);
			if (!im) continue;
			const row = rows.find((x) => x.id === im[1]);
			return row ? ok(atDepth(row, q.get('depth') ?? 'complete')) : notFound(path);
		}
	}

	// Data
	if ((m = path.match(/^REST\/2\.0\/data\/customObject\/(\d+)\/instances$/))) { const co = CUSTOM_OBJECTS.find((c) => c.id === m![1]); return co ? ok(rest(memo(`co${co.id}`, () => coRecords(co)), q)) : notFound(path); }
	if ((m = path.match(/^REST\/2\.0\/data\/customObject\/(\d+)\/instance\/(\d+)$/))) { const co = CUSTOM_OBJECTS.find((c) => c.id === m![1]); const rec = co && memo(`co${co.id}`, () => coRecords(co)).find((x) => x.id === m![2]); return rec ? ok(rec) : notFound(path); }
	if ((m = path.match(/^REST\/2\.0\/data\/eventRegistration\/(\d+)\/instances$/))) { const ev = EVENTS.find((e) => e.id === m![1]); return ev ? ok(rest(memo(`ev${ev.id}`, () => registrants(ev)), q)) : notFound(path); }
	if ((m = path.match(/^REST\/2\.0\/data\/eventRegistration\/(\d+)\/instance\/(\d+)$/))) { const ev = EVENTS.find((e) => e.id === m![1]); const rec = ev && memo(`ev${ev.id}`, () => registrants(ev)).find((x) => x.id === m![2]); return rec ? ok(rec) : notFound(path); }
	if ((m = path.match(/^REST\/2\.0\/data\/form\/(\d+)\/formSpamData$/))) {
		const f = FORMS.find((x) => x.id === m![1]);
		return f ? ok(rest(Number(f.id) % 2 ? [{ type: 'FormSpamData', id: '1', blockReason: 'honeypotFieldFilled', fieldValues: [{ type: 'FieldValue', name: 'emailAddress', value: 'bot@spam.example' }], formSubmissionSource: 'https://halcyon.example/demo', submittedAt: daysAgo(2) }] : [], q)) : notFound(path);
	}
	if ((m = path.match(/^REST\/2\.0\/data\/form\/(\d+)$/))) { const f = FORMS.find((x) => x.id === m![1]); return f ? ok(rest(memo(`fm${f.id}`, () => submissions(f)), q)) : notFound(path); }
	if ((m = path.match(/^REST\/2\.0\/data\/contact\/(\d+)$/))) { const c = contact(Number(m[1])); return c ? ok(c) : notFound(path, 'No contact with that ID. Demo contacts are 10000 to 10999.'); }
	if ((m = path.match(/^REST\/2\.0\/data\/contact\/(\d+)\/membership$/))) {
		const n = Number(m[1]);
		return contact(n) ? ok(CONTACT_LISTS.filter((_, i) => (n + i) % 3 === 0).map((l) => ({ type: 'ContactList', id: l.id, name: l.name }))) : notFound(path);
	}
	if ((m = path.match(/^REST\/2\.0\/data\/activities\/contact\/(\d+)\/(\w+)$/))) {
		if (!q.get('startAt') || !q.get('endAt')) return { status: 400, body: { message: 'startAt and endAt are required.' } };
		const [assetType, names] = ACTIVITY_ASSETS[m[2]] ?? ['Unknown', []];
		const start = Number(q.get('startAt')), end = Number(q.get('endAt'));
		const n = Number(m[1]);
		const rows = names.length ? Array.from({ length: (n % 7) + 3 }, (_, i) => ({
			type: 'Activity', id: String(70000 + n + i), contactId: m![1], createdAt: String(Math.floor(end - ((i + 1) * (end - start)) / ((n % 7) + 4))), assetId: String(4100 + i), assetName: names[(n + i) % names.length],
			assetType, isPending: 'false', fieldValues: [{ IpAddress: `198.51.100.${i + 2}` }]
		})) : [];
		return ok({ elements: rows, page: 1, pageSize: rows.length, total: rows.length, type: 'Activity' });
	}
	if (path === 'REST/2.0/data/visitors') return ok(rest(VISITORS, q));

	// System
	if (path === 'REST/2.0/system/users') return ok(rest(USER_ROWS, q));
	if (path === 'REST/2.0/system/user/current') return ok(USER_ROWS[0]);
	if ((m = path.match(/^REST\/2\.0\/system\/user\/(\d+)$/))) { const u = USER_ROWS.find((x) => x.id === m![1]); return u ? ok(u) : notFound(path); }
	if (path === 'REST/2.0/system/security/groups') return ok(rest(SECURITY_GROUPS, q));
	if ((m = path.match(/^REST\/2\.0\/system\/security\/group\/(\d+)$/))) { const g = SECURITY_GROUPS.find((x) => x.id === m![1]); return g ? ok(g) : notFound(path); }
	if ((m = path.match(/^REST\/2\.0\/system\/security\/group\/(\d+)\/users$/))) return ok(rest(USERS.filter((_, i) => (i + Number(m![1])) % 2 === 0).map((u) => ({ type: 'SecurityGroupUser', user: { type: 'User', id: u.id } })), q));
	if (path === 'REST/2.0/system/countries') return ok(rest(COUNTRIES, q, { noPage: true }));

	return notFound(path);
}

const cache = new Map<string, Row[]>();
function memo(key: string, make: () => Row[]) {
	if (!cache.has(key)) cache.set(key, make());
	return cache.get(key)!;
}
function notFound(path: string, message = `Demo data has nothing at /${path}`) {
	return { status: 404, body: { message } };
}
