// Demo mode for the Reporting API (OData). Invented, internally consistent data for the
// fictional Halcyon Labs, in the entity shapes sampled from a live instance. Includes a small
// $filter parser (eq/ne/gt/ge/lt/le joined by and/or), $orderby, $top, $skip, $select, $count.

type Row = Record<string, unknown>;
export interface ReportingCtx {
	now: number; // epoch seconds
	emails: Row[]; campaigns: Row[]; forms: Row[]; landingPages: Row[]; companies: string[][];
}

function rng(seed: number) { return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296); }

/** "2026-12-03T09:00:00-05:00", the form the API returns. */
function iso(epoch: number) {
	const d = new Date((epoch - 5 * 3600) * 1000);
	return d.toISOString().slice(0, 19) + '-05:00';
}
const hourOf = (epoch: number) => epoch - (epoch % 3600);

let built: Record<string, Row[]> | null = null;

function build(c: ReportingCtx): Record<string, Row[]> {
	const r = rng(7);
	const int = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
	const pick = <T>(a: readonly T[]) => a[Math.floor(r() * a.length)];
	const DAY = 86400;
	const emailIds = c.emails.map((e) => Number(e.id));
	const campIds = c.campaigns.map((x) => Number(x.id));
	const formIds = c.forms.map((x) => Number(x.id));
	const pageIds = c.landingPages.map((x) => Number(x.id));
	const out: Record<string, Row[]> = {};

	// ---- dimensions
	const emailAsset = c.emails.map((e) => ({ emailID: Number(e.id), emailName: e.name, subjectLine: e.subject ?? '', emailGroupID: 7, emailGroup: 'Newsletter', emailGroupDescription: '', emailGroupIsDeleted: false, isDeleted: false, isArchived: false, emailCreatedByUserID: 9, lastModifiedDate: iso(c.now - int(1, 90) * DAY) }));
	out['CampaignAnalysis/EmailAsset'] = emailAsset; out['ActivityDetails/EmailAsset'] = emailAsset; out['FormSubmission/EmailAsset'] = emailAsset;
	const campaign = c.campaigns.map((x, i) => ({
		eloquaCampaignId: Number(x.id), campaignName: x.name, crmCampaignId: '', campaignDescription: '', campaignCreatedDateTime: iso(c.now - int(60, 400) * DAY),
		campaignProduct: 'Loupe', campaignRegion: x.region ?? 'EMEA', campaignType: x.campaignType ?? 'Email', campaignStatus: i % 4 === 0 ? 'Completed' : i % 5 === 0 ? 'Draft' : 'Active', isDeleted: false,
		campaignStartDate: iso(c.now - int(20, 120) * DAY), campaignEndDate: i % 3 ? iso(c.now + int(5, 90) * DAY) : '1900-01-01T00:00:00-05:00', campaignCreatedByUserId: 9, lastActivatedByUserId: 9,
		lastModifiedDate: iso(c.now - i * 3 * DAY - 3600), campaignClassification: '', adCampaignId: '', referenceProduct: '', actualCost: int(0, 9) * 1500, budgetedCost: int(4, 12) * 1500
	}));
	out['CampaignAnalysis/Campaign'] = campaign; out['ActivityDetails/Campaign'] = campaign; out['FormSubmission/Campaign'] = campaign;
	out['FormSubmission/FormAsset'] = c.forms.map((f) => ({ formID: Number(f.id), formName: f.name, isDeleted: false, isArchived: false, formExpired: false, formHostType: 'Eloqua', lastModifiedDate: iso(c.now - int(1, 200) * DAY) }));
	const lpAsset = c.landingPages.map((p, i) => ({ landingPageID: Number(p.id), landingPageName: p.name, isDeleted: false, landingPageDescription: '', relativePath: `/${String(p.name).toLowerCase().replace(/[^a-z0-9]+/g, "-")}`, landingPageCreatedByUserID: 9, landingPageModifiedByUserID: 12, lastModifiedDateTime: iso(c.now - int(1, 200) * DAY) }));
	out['LandingPageAnalysis/LandingPageAsset'] = lpAsset; out['CampaignAnalysis/LandingPageAsset'] = lpAsset; out['FormSubmission/LandingPageAsset'] = lpAsset;

	// ---- email facts: sends every few days, opens and clicks decaying over the following days
	const ea: Row[] = [];
	let key = 1;
	for (let d = 120; d >= 0; d -= int(1, 3)) {
		const sendAt = hourOf(c.now - d * DAY) - (hourOf(c.now - d * DAY) % DAY) + 14 * 3600;
		if (sendAt > c.now) continue;
		const em = pick(emailIds), camp = pick(campIds), seg = 800 + 5 * int(0, 11);
		const n = int(600, 9000), delivered = Math.round(n * (0.955 + r() * 0.04));
		const hard = Math.round((n - delivered) * 0.35), soft = n - delivered - hard;
		const openRate = 0.18 + r() * 0.22, ctr = 0.02 + r() * 0.05;
		ea.push({ emailSentAggKey: key++, eloquaCampaignId: camp, emailId: em, segmentId: seg, dateHour: iso(sendAt), totalSends: n, totalDelivered: delivered, totalHardBouncebacks: hard, totalSoftBouncebacks: soft, totalBouncebacks: hard + soft, totalOpens: 0, totalClickthroughs: 0, totalUnsubscribesbyEmail: 0, totalSpamUnsubscribersByEmail: 0, totalPossibleForwarders: 0, existingVisitorClickthroughs: 0, newVisitorClickthroughs: 0 });
		const decay = [0.55, 0.22, 0.12, 0.07, 0.04];
		decay.forEach((f, k) => {
			const at = sendAt + 3600 + k * DAY;
			if (at > c.now) return;
			const opens = Math.round(delivered * openRate * f), clicks = Math.round(delivered * ctr * f);
			ea.push({ emailSentAggKey: key++, eloquaCampaignId: camp, emailId: em, segmentId: seg, dateHour: iso(at), totalSends: 0, totalDelivered: 0, totalHardBouncebacks: 0, totalSoftBouncebacks: 0, totalBouncebacks: 0,
				totalOpens: opens, totalClickthroughs: clicks, totalUnsubscribesbyEmail: k < 2 ? int(0, Math.ceil(delivered / 900)) : 0, totalSpamUnsubscribersByEmail: k === 0 && r() < 0.2 ? 1 : 0, totalPossibleForwarders: 0, existingVisitorClickthroughs: Math.round(clicks * 0.7), newVisitorClickthroughs: Math.round(clicks * 0.3) });
		});
	}
	for (const x of ea) { const del = Number(x.totalDelivered); x.openRate = del ? Number(x.totalOpens) / del : 0; x.clickthroughRate = del ? Number(x.totalClickthroughs) / del : 0; x.clickToOpenRate = Number(x.totalOpens) ? Number(x.totalClickthroughs) / Number(x.totalOpens) : 0; x.lastModifiedDate = x.dateHour; x.isOpened = null; x.isClickThroughed = 0; }
	out['CampaignAnalysis/EmailActivities'] = ea;

	// ---- forms, pages, web, members
	const fa: Row[] = [], fsa: Row[] = [], lpa: Row[] = [], lpc: Row[] = [], wa: Row[] = [], ma: Row[] = [];
	for (let d = 120; d >= 0; d--) {
		const day = c.now - d * DAY;
		for (let h = 0; h < 3; h++) {
			const at = hourOf(day) - (hourOf(day) % DAY) + (9 + h * 4) * 3600;
			if (at > c.now) continue;
			const form = pick(formIds), camp = pick(campIds), page = pick(pageIds);
			const subs = int(0, 9);
			if (subs) {
				const nf = int(4, 9), done = int(Math.max(2, nf - 3), nf);
				fsa.push({ fieldsCompletionRate: done / nf, fieldsIncompleteRate: 1 - done / nf, emailID: r() < 0.5 ? pick(emailIds) : -1, formID: form, eloquaCampaignID: camp, landingPageID: page, webPageID: -1, numberofFields: nf, formCompletedFields: done, totalFormsSubmissions: subs, formSubmissionDateHour: iso(at) });
				fa.push({ formSubmitAggKey: fa.length + 1, totalFormSubmissions: subs, eloquaCampaignID: camp, segmentId: -1, dateHour: iso(at), lastModifiedDate: iso(at) });
			}
			const views = int(2, 60), visitors = Math.max(1, Math.round(views * (0.5 + r() * 0.4)));
			lpa.push({ averageLandingPageTime: int(20, 160), eloquaCampaignID: camp, landingPageID: page, landingPageTime: views * int(20, 160), landingPageViews: views, webClickDateHour: iso(at), totalVisitors: visitors, totalVisits: Math.round(visitors * 1.2) });
			lpc.push({ landingPageTime: views * 60, landingPageActivitiesId: lpc.length + 1, eloquaCampaignId: camp, landingPageViews: views, lastModifiedDate: iso(at), dateHour: iso(at), assetId: page });
			wa.push({ webActivitiesId: wa.length + 1, eloquaCampaignId: camp, totalPageViews: views * 2, totalVisitors: visitors, lastModifiedDate: iso(at), dateHour: iso(at) });
		}
	}
	for (const camp of campIds) for (let d = 30; d >= 0; d -= 5) ma.push({ eloquaCampaignId: camp, totalOutboundActivities: int(100, 4000), totalInboundActivities: int(10, 600), campaignMembers: int(200, 12000), dateHourKey: iso(c.now - d * DAY) });
	out['FormSubmission/FormSubmissionActivities'] = fsa; out['CampaignAnalysis/FormActivities'] = fa;
	out['LandingPageAnalysis/LandingPageActivity'] = lpa; out['CampaignAnalysis/LandingPageActivities'] = lpc;
	out['CampaignAnalysis/WebActivities'] = wa; out['CampaignAnalysis/MarketingActivities'] = ma;

	// ---- row-level activity for demo contacts 10000-10199
	const A = (name: string) => (out[`ActivityDetails/${name}`] ??= []);
	const CODES = [['5.1.1', 550, 'Recipient address rejected: user unknown', true], ['5.2.2', 552, 'Mailbox full', false], ['4.4.1', 421, 'Connection timed out, will retry', false], ['5.7.1', 554, 'Message rejected as spam by policy', true], ['4.2.0', 450, 'Greylisted, try again later', false]] as const;
	let aid = 1;
	for (let cid = 10000; cid < 10200; cid++) {
		const acct = 500 + ((cid - 10000) % 6);
		for (let k = 0; k < int(2, 7); k++) {
			const sent = hourOf(c.now - int(0, 95) * DAY - int(0, 23) * 3600);
			const base = { eloquaCampaignID: pick(campIds), accountID: acct, contactID: cid, eloquaLinkedAccountID: acct, emailID: pick(emailIds), segmentID: 800 + 5 * int(0, 11), sentDateHour: iso(sent) };
			A('EmailSend').push({ emailSendID: aid++, ...base });
			if (r() < 0.06) {
				const [code, reply, msg, hard] = pick(CODES);
				A('EmailBounceback').push({ emailBouncebackId: aid++, ...base, emailSendId: aid, bounceBackDateHour: iso(sent + 3600), firstBounceback: 1, isHardBounceback: hard, smtpReplyCode: String(reply), smtpErrorCode: code, bounceBackMessage: msg, bouncebackFromAddress: 'mailer-daemon@example.net' });
				continue;
			}
			if (r() < 0.35) A('EmailAutoOpen').push({ emailAutoOpenID: aid++, ...base, firstOpen: 1, openDateHour: iso(sent + 60), deviceInfoId: 3 });
			if (r() < 0.12) A('EmailAutoClick').push({ emailAutoClickID: aid++, ...base, firstClick: 1, clickDateHour: iso(sent + 120), baseUrlId: 1 });
			if (r() < 0.32) {
				const opened = sent + int(1, 40) * 3600;
				if (opened <= c.now) A('EmailOpen').push({ emailOpenID: aid++, ...base, openDateHour: iso(opened), firstOpen: 1, deviceInfoId: int(1, 5) });
				if (r() < 0.25 && opened + 600 <= c.now) A('EmailClickthrough').push({ emailClickthroughId: aid++, ...base, baseUrlId: 2, clickDateHour: iso(opened + 600), firstClick: 1, clickThroughLink: pick(['https://halcyon.example/pricing', 'https://halcyon.example/demo', 'https://halcyon.example/webinar']), clickthroughQueryStringValue: 'utm_source=eloqua' });
				if (r() < 0.02) A('EmailUnsubscribe').push({ emailUnsubscriptionId: aid++, ...base, unsubscribedDateHour: iso(opened + 900) });
				if (r() < 0.004) A('SpamUnsubscribesByEmail').push({ emailUnsubscriptionId: aid++, ...base, spamUnsubscribedDateHour: iso(opened + 900) });
			}
		}
		if (r() < 0.3) A('FormSubmission').push({ formSubmitId: aid++, eloquaCampaignID: pick(campIds), accountID: acct, contactID: cid, eloquaLinkedAccountID: acct, emailID: -1, segmentID: -1, sentDateHour: '1900-01-01T00:00:00-05:00', landingPageId: pick(pageIds), formSubmitDateHour: iso(hourOf(c.now - int(0, 90) * DAY)), formId: pick(formIds) });
		if (r() < 0.5) A('LandingPageVisit').push({ landingPageViewID: aid++, landingPageViewDateHour: iso(hourOf(c.now - int(0, 90) * DAY)), campaignID: pick(campIds), baseURLID: 1, landingPageID: pick(pageIds), visitorID: 880000 + cid, sessionID: aid, referrerID: 1, landingPageTime: int(10, 300), contactID: cid, accountID: acct, eloquaLinkedAccountID: acct });
	}

	// ---- accounts and opportunities
	const accts = Array.from({ length: 42 }, (_, i) => ({ accountId: 500 + i, accountName: i < c.companies.length ? c.companies[i][0] : `${pick(['North', 'Blue', 'Iron', 'Silver', 'Cedar', 'Bright'])}${pick(['field', 'stone', 'works', 'line', 'gate'])} ${pick(['Labs', 'Group', 'Systems', 'Health', 'Logistics'])}`, companyId: 500 + i, accountSource: pick(['CRM', 'Eloqua']), lastModifiedDate: iso(c.now - int(1, 60) * DAY) }));
	out['AccountActivity/Account'] = accts; out['OpportunityAnalysis/Account'] = accts;
	const eng = accts.map((a) => { const s = Math.round((r() * 90 + 5) * 10) / 10; const contacts = int(3, 400); const reach = Math.round(contacts * (0.6 + r() * 0.35)); return { accountId: a.accountId, accountContacts: contacts, engagementScore: s, engagementScorePrev: Math.max(0, Math.round((s + (r() - 0.5) * 30) * 10) / 10), engagedContacts: Math.round(reach * r() * 0.6), reachableContacts: reach, lastModifiedDate: iso(c.now - DAY) }; });
	out['AccountActivity/AccountEngagement'] = eng; out['OpportunityAnalysis/AccountEngagement'] = eng;
	const STAGES = [['Qualify', 'Open'], ['Discover', 'Open'], ['Proposal', 'Open'], ['Negotiate', 'Open'], ['Closed Won', 'Won'], ['Closed Lost', 'Lost']] as const;
	out['OpportunityAnalysis/Opportunity'] = Array.from({ length: 64 }, (_, i) => {
		const [stage, status] = pick(STAGES); const created = c.now - int(10, 300) * DAY;
		return { opportunityID: 77000 + i, opportunityName: `${accts[i % accts.length].accountName}: ${pick(['Team plan', 'Enterprise', 'Expansion', 'Renewal', 'Pilot'])}`, stageStatus: status, opportunityClosedDateHour: status === 'Open' ? '1899-11-08T00:00:00-05:00' : iso(created + int(10, 90) * DAY), createdDate: iso(created), territory: pick(['EMEA', 'NA', 'APAC']), stage, totalOpportunityAmount: int(4, 160) * 1000, lastModifiedDate: iso(c.now - int(0, 30) * DAY), primaryContactID: 10000 + int(0, 199), crmCampaignID: '' };
	});
	return out;
}

// ---- tiny OData query engine
type Cmp = { f: string; op: string; v: unknown };
function parseValue(s: string): unknown {
	s = s.trim();
	if (/^'.*'$/.test(s)) return s.slice(1, -1);
	if (s === 'true' || s === 'false') return s === 'true';
	if (s === 'null') return null;
	if (/^\d{4}-\d{2}-\d{2}/.test(s)) return new Date(s.length === 10 ? `${s}T00:00:00Z` : s).getTime();
	return Number(s);
}
function parse(filter: string): Cmp[][] {
	return filter.split(/\s+and\s+/i).map((part) => part.replace(/^\(|\)$/g, '').split(/\s+or\s+/i).map((c) => {
		const m = c.trim().match(/^(\w+)\s+(eq|ne|gt|ge|lt|le)\s+(.+)$/i);
		return m ? { f: m[1], op: m[2].toLowerCase(), v: parseValue(m[3]) } : { f: '', op: 'eq', v: null };
	}));
}
function test(row: Row, c: Cmp) {
	let a: unknown = row[c.f];
	if (typeof c.v === 'number' && typeof a === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(a)) a = new Date(a).getTime();
	switch (c.op) {
		case 'eq': return a == c.v; // eslint-disable-line eqeqeq
		case 'ne': return a != c.v; // eslint-disable-line eqeqeq
		case 'gt': return (a as number) > (c.v as number);
		case 'ge': return (a as number) >= (c.v as number);
		case 'lt': return (a as number) < (c.v as number);
		default: return (a as number) <= (c.v as number);
	}
}

export function mockOData(path: string, q: URLSearchParams, ctx: ReportingCtx): { status: number; body: unknown } {
	const m = path.match(/^OData\/(\w+)\/1\/(\w+)$/);
	if (!m) return { status: 404, body: { message: `Demo data has nothing at /${path}` } };
	built ??= build(ctx);
	let rows = built[`${m[1]}/${m[2]}`];
	if (!rows) return { status: 200, body: { '@odata.context': `${m[1]}/$metadata#${m[2]}`, value: [] } };
	const f = q.get('$filter');
	if (f) { const groups = parse(f); rows = rows.filter((r) => groups.every((g) => g.some((c) => test(r, c)))); }
	const ob = q.get('$orderby');
	if (ob) {
		const [k, dir] = ob.split(/\s+/);
		rows = [...rows].sort((a, b) => { const x = a[k], y = b[k]; const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? '')); return dir === 'desc' ? -c : c; });
	}
	const total = rows.length;
	const skip = Number(q.get('$skip') ?? 0), top = Math.min(20000, Number(q.get('$top') ?? 20000));
	let page = rows.slice(skip, skip + top);
	const sel = q.get('$select');
	if (sel) { const ks = sel.split(','); page = page.map((r) => Object.fromEntries(ks.map((k) => [k, r[k]]))); }
	const body: Row = { '@odata.context': `${m[1]}/$metadata#${m[2]}`, value: page };
	if (q.get('$count') === 'true') body['@odata.count'] = total;
	return { status: 200, body };
}
