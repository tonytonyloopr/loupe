#!/usr/bin/env python3
"""
Eloqua 2.0 response sampler for Loupe.

Samples everything Loupe needs from Eloqua 2.0 in one run:
  - Application API 2.0: every asset, folder tree, related record, user,
    visitor, contact, account and contact activity (GET)
  - Bulk API 2.0: every definition and item, the data already on existing
    export definitions, past syncs with their data, logs and rejects (GET)
  - Reporting API (OData, the Insight data warehouse): every subject area
    and entity, with single records and related collections (GET)
  - Read-only searches (POST with Eloqua's SEARCH override): contacts and
    accounts by id, visitors by GUID, SMS subscription status by phone number
  - Bulk export data: contacts, accounts, custom objects, events, campaign
    responses and every activity type. Eloqua only returns export rows after
    an export definition is created and synced, so this part creates small
    temporary definitions (at most 25 fields and 10 rows each) with Eloqua's
    own auto-delete set to one hour. The script deletes nothing itself.
    Skip it with --no-exports.
The endpoint list follows Oracle's REST endpoint reference (all 2.0 and
Reporting GET paths); 1.0 endpoints are not used.

Every response is anonymized IN MEMORY and only the anonymized copies are
written to disk. The real responses are never saved.

What is kept:   every key, nesting, array shape, value type, booleans, nulls,
                enum-like values (type, depth, currentStatus, dataType, ...),
                field/schema names from metadata endpoints, HTML tag structure.
What changes:   names, emails, phones, addresses, free text, URLs, HTML text,
                IDs, dates and every other value.
Consistency:    the same real value always becomes the same fake value across
                every file in one run, so IDs and references still line up
                (an email's folderId matches the folder's id, and so on).
                The mapping uses a random secret made for this run and is
                never written down, so it cannot be reversed afterwards.

Usage:
    pip install faker          # optional; makes fakes look realistic
    python3 eloqua_sampler.py
    python3 eloqua_sampler.py --out ./eloqua-samples --contact-id 12345
    python3 eloqua_sampler.py --tries 30     # look harder for records and variants

You will be asked for company, username and password. The password is read
with getpass, used only for this run, and never written anywhere.

Nothing on your instance is created, changed or deleted, apart from the
temporary Bulk export definitions and their syncs described above. Write
endpoints (create, update, activate, archive, send, import, audit export)
are never called.
"""

from __future__ import annotations

import argparse
import base64
import getpass
import hashlib
import hmac
import json
import os
import re
import secrets
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

try:
    from faker import Faker  # type: ignore
except ImportError:  # the script still works without it
    Faker = None

# ---------------------------------------------------------------------------
# Endpoints (Application API 2.0 and Bulk API 2.0)
# Paths are from Oracle's Eloqua REST endpoint reference.
# Each entry: (name, list path, item path or None)
# ---------------------------------------------------------------------------

REST = "REST/2.0"
BULK = "Bulk/2.0"

LISTS: list[tuple[str, str, str | None]] = [
    # assets
    ("emails", f"{REST}/assets/emails", f"{REST}/assets/email/{{id}}"),
    ("landingPages", f"{REST}/assets/landingPages", f"{REST}/assets/landingPage/{{id}}"),
    ("forms", f"{REST}/assets/forms", f"{REST}/assets/form/{{id}}"),
    ("campaigns", f"{REST}/assets/campaigns", f"{REST}/assets/campaign/{{id}}"),
    ("programs", f"{REST}/assets/programs", f"{REST}/assets/program/{{id}}"),
    ("contactSegments", f"{REST}/assets/contact/segments", f"{REST}/assets/contact/segment/{{id}}"),
    ("customObjects", f"{REST}/assets/customObjects", f"{REST}/assets/customObject/{{id}}"),
    ("eventRegistrations", f"{REST}/assets/eventRegistrations", f"{REST}/assets/eventRegistration/{{id}}"),
    ("externalAssets", f"{REST}/assets/externals", f"{REST}/assets/external/{{id}}"),
    ("externalAssetTypes", f"{REST}/assets/external/types", f"{REST}/assets/external/type/{{id}}"),
    ("accountGroups", f"{REST}/assets/account/groups", f"{REST}/assets/account/group/{{id}}"),
    ("campaignFields", f"{REST}/assets/campaign/fields", f"{REST}/assets/campaign/field/{{id}}"),
    ("lookupTables", f"{REST}/assets/lookupTables", f"{REST}/assets/lookupTable/{{id}}"),
    ("dedupeRules", f"{REST}/assets/dedupeRules", f"{REST}/assets/dedupeRule/{{id}}"),
    ("signatureRules", f"{REST}/assets/email/signature/rules", f"{REST}/assets/email/signature/rule/{{id}}"),
    ("visitorFields", f"{REST}/assets/visitor/fields", None),
    ("sms", f"{REST}/assets/sms", f"{REST}/assets/sms/{{id}}"),
    ("smsKeywords", f"{REST}/assets/sms/keywords", f"{REST}/assets/sms/keyword/{{id}}"),
    ("smsSenderCodes", f"{REST}/assets/sms/senderCodes", None),
    ("smsInvalidResponseMessages", f"{REST}/assets/sms/invalidResponseMessages",
     f"{REST}/assets/sms/invalidResponseMessage/{{id}}"),
    # folders
    ("emailFolders", f"{REST}/assets/email/folders", f"{REST}/assets/email/folder/{{id}}"),
    ("formFolders", f"{REST}/assets/form/folders", f"{REST}/assets/form/folder/{{id}}"),
    ("campaignFolders", f"{REST}/assets/campaign/folders", f"{REST}/assets/campaign/folder/{{id}}"),
    ("imageFolders", f"{REST}/assets/image/folders", f"{REST}/assets/image/folder/{{id}}"),
    ("hyperlinkFolders", f"{REST}/assets/hyperlink/folders", f"{REST}/assets/hyperlink/folder/{{id}}"),
    ("smsFolders", f"{REST}/assets/sms/folders", f"{REST}/assets/sms/folder/{{id}}"),
    ("contactListFolders", f"{REST}/assets/contact/list/folders", f"{REST}/assets/contact/list/folder/{{id}}"),
    ("contactFilterFolders", f"{REST}/assets/contact/filter/folders", f"{REST}/assets/contact/filter/folder/{{id}}"),
    ("contactSegmentFolders", f"{REST}/assets/contact/segment/folders", f"{REST}/assets/contact/segment/folder/{{id}}"),
    # system
    ("users", f"{REST}/system/users", f"{REST}/system/user/{{id}}"),
    ("securityGroups", f"{REST}/system/security/groups", f"{REST}/system/security/group/{{id}}"),
    ("countries", f"{REST}/system/countries", None),
    # data
    ("visitors", f"{REST}/data/visitors", None),
    # bulk metadata
    ("bulkContactFields", f"{BULK}/contacts/fields", None),
    ("bulkAccountFields", f"{BULK}/accounts/fields", None),
    ("bulkActivityFields", f"{BULK}/activities/fields", None),
    ("bulkCampaignResponseFields", f"{BULK}/campaignResponses/fields", None),
    ("bulkCustomObjects", f"{BULK}/customObjects", None),
    ("bulkContactLists", f"{BULK}/contacts/lists", None),
    ("bulkContactFilters", f"{BULK}/contacts/filters", None),
    ("bulkContactSegments", f"{BULK}/contacts/segments", None),
    ("bulkEmailGroups", f"{BULK}/emailGroups", None),
    ("bulkEvents", f"{BULK}/events", None),
    ("bulkExports", f"{BULK}/exports", None),
    ("bulkImports", f"{BULK}/imports", None),
    ("bulkSyncs", f"{BULK}/syncs", None),
    ("bulkAccountLists", f"{BULK}/accounts/lists", None),
    ("bulkOpportunityFields", f"{BULK}/opportunities/fields", None),
    ("bulkContactExports", f"{BULK}/contacts/exports", None),
    ("bulkAccountExports", f"{BULK}/accounts/exports", None),
    ("bulkActivityExports", f"{BULK}/activities/exports", None),
    ("bulkCampaignResponseExports", f"{BULK}/campaignResponses/exports", None),
    ("bulkContactImports", f"{BULK}/contacts/imports", None),
    ("bulkCampaignFields", f"{BULK}/campaigns/fields", None),
    ("bulkContactScoringModels", f"{BULK}/contacts/scoring/models", None),
    ("bulkContactSyncActions", f"{BULK}/contacts/syncActions", None),
    ("bulkAccountSyncActions", f"{BULK}/accounts/syncActions", None),
    ("bulkSyncActions", f"{BULK}/syncActions", None),
    ("bulkAccountImports", f"{BULK}/accounts/imports", None),
    ("bulkActivityImports", f"{BULK}/activities/imports", None),
    ("bulkCampaignResponseImports", f"{BULK}/campaignResponses/imports", None),
    ("bulkEmailAddressImports", f"{BULK}/emailAddresses/imports", None),
    ("bulkOpportunityImports", f"{BULK}/opportunities/imports", None),
    ("bulkOpportunityContactImports", f"{BULK}/opportunities/contacts/imports", None),
    ("bulkPhoneNumberImports", f"{BULK}/phoneNumbers/imports", None),
    ("bulkImportPriorities", f"{BULK}/imports/priorities", None),
    ("bulkExportsData", f"{BULK}/exports/data", None),
    ("bulkImportsData", f"{BULK}/imports/data", None),
]

# Single calls that need no id
SINGLES: list[tuple[str, str]] = [
    ("currentUser", f"{REST}/system/user/current"),
]

# Folder trees: (name prefix, base). Root contents plus the first subfolder that has something in it.
FOLDER_BASES: list[tuple[str, str]] = [
    ("email", "email"), ("form", "form"), ("campaign", "campaign"), ("landingPage", "landingPage"),
    ("program", "program"), ("image", "image"), ("hyperlink", "hyperlink"), ("sms", "sms"),
    ("contactList", "contact/list"), ("contactFilter", "contact/filter"), ("contactSegment", "contact/segment"),
]

# Items whose shape changes with their content: keep up to 3 items that each add something new.
# Key -> function returning the "kinds" an item contains.
def _kinds_html(x):
    h = x.get("htmlContent") if isinstance(x, dict) else None
    return {str(h.get("type"))} if isinstance(h, dict) else set()
def _kinds_elements(x):
    els = x.get("elements") if isinstance(x, dict) else None
    return {str(e.get("type")) for e in els if isinstance(e, dict)} if isinstance(els, list) else set()
def _kinds_form(x):
    return _kinds_elements(x) | {str(p.get("type")) for p in (x.get("processingSteps") or []) if isinstance(p, dict)}
VARIANTS = {"emails": _kinds_html, "landingPages": _kinds_html, "campaigns": _kinds_elements,
            "programs": _kinds_elements, "contactSegments": _kinds_elements, "forms": _kinds_form}

# Children of a list's items: (name, parent list name, path with {id}).
# The sampler tries several parents until one returns records, so an empty first item
# does not leave the sample empty.
CHILDREN: list[tuple[str, str, str]] = [
    ("customObjectRecords", "customObjects", f"{REST}/data/customObject/{{id}}/instances"),
    ("formSubmissions", "forms", f"{REST}/data/form/{{id}}"),
    ("eventRegistrants", "eventRegistrations", f"{REST}/data/eventRegistration/{{id}}/instances"),
    ("lookupTableEntries", "lookupTables", f"{REST}/assets/lookupTable/{{id}}/lookupTableEntries"),
    ("dedupeHandlerSets", "dedupeRules", f"{REST}/assets/dedupeRule/{{id}}/handlerSets"),
    ("securityGroupUsers", "securityGroups", f"{REST}/system/security/group/{{id}}/users"),
    ("bulkCustomObjectFields", "bulkCustomObjects", f"{BULK}/customObjects/{{id}}/fields"),
    ("bulkEventFields", "bulkEvents", f"{BULK}/events/{{id}}/fields"),
    ("bulkCustomObjectExports", "bulkCustomObjects", f"{BULK}/customObjects/{{id}}/exports"),
    ("bulkCustomObjectImports", "bulkCustomObjects", f"{BULK}/customObjects/{{id}}/imports"),
    ("bulkCustomObjectSyncActions", "bulkCustomObjects", f"{BULK}/customObjects/{{id}}/syncActions"),
    ("bulkEventExports", "bulkEvents", f"{BULK}/events/{{id}}/exports"),
    ("bulkEventImports", "bulkEvents", f"{BULK}/events/{{id}}/imports"),
    ("signatureRuleMappings", "signatureRules", f"{REST}/assets/email/signature/rule/{{id}}/mappings"),
    ("formData", "forms", f"{REST}/data/form/{{id}}/formData"),
    ("formSpamData", "forms", f"{REST}/data/form/{{id}}/formSpamData"),
]

# Contact activity types for /data/activities/contact/{id}/{type}
# Oracle's docs do not list the allowed values, so a few spellings are probed: the manifest
# records which ones your instance accepts (200) and which it rejects (400).
ACTIVITY_TYPES = ["emailSend", "emailOpen", "emailClickThrough", "emailClickthrough", "emailSubscribe",
                  "emailUnsubscribe", "bounceback", "formSubmit", "webVisit", "pageView",
                  "campaignMembership"]

# Endpoints whose strings are schema, not data: their names/labels are kept.
SCHEMA_ENDPOINTS = {"campaignFields", "visitorFields", "countries", "bulkContactFields",
                    "bulkAccountFields", "bulkActivityFields", "bulkCampaignResponseFields",
                    "bulkCustomObjectFields", "bulkEventFields", "bulkOpportunityFields", "bulkCampaignFields",
                    "externalAssetTypes"}

# Reporting API (OData). Every subject area and entity collection from Oracle's reference.
# Single records ({key}) and related collections are sampled from the first row's key.
REPORTING: dict[str, list[str]] = {
    "ActivityDetails": ["Campaign", "CampaignResponse", "Contact", "ContactIntegrationFields", "Device",
                        "EloquaLinkedAccount", "EmailAsset", "EmailAutoClick", "EmailAutoOpen", "EmailBounceback",
                        "EmailClickthrough", "EmailGroup", "EmailGroupSubscriptionStatus", "EmailOpen", "EmailSend",
                        "EmailUnsubscribe", "FormSubmission", "LandingPageVisit", "Referrer", "Segment",
                        "SpamUnsubscribesByEmail", "User"],
    "AccountActivity": ["Account", "AccountEngagement"],
    "CampaignAnalysis": ["Calendar", "Campaign", "EmailActivities", "EmailAsset", "ExternalActivityTotals",
                         "FormActivities", "LandingPageActivities", "LandingPageAsset", "LeadActivities",
                         "MarketingActivities", "Segment", "User", "WebActivities"],
    "CampaignExternalActivity": ["ExternalActivities", "ExternalActivityAttributes"],
    "FormSubmission": ["Calendar", "Campaign", "EmailAsset", "FormAsset", "FormSubmissionActivities",
                       "LandingPageAsset", "User", "WebPage"],
    "LandingPageAnalysis": ["Calendar", "LandingPageActivity", "LandingPageAsset"],
    "OpportunityAnalysis": ["Account", "AccountCampaignScore", "AccountEngagement", "Contact", "Opportunity",
                            "OpportunityRevenue"],
}
# Entities with no single-record path in the reference.
REPORTING_NO_KEY = {"EmailGroupSubscriptionStatus", "Calendar", "ExternalActivityTotals", "LeadActivities",
                    "LandingPageActivity", "OpportunityRevenue"}
REPORTING_NO_KEY_IN = {("LandingPageAnalysis", "LandingPageAsset")}
# Related collections: (subject, entity) -> navigation names
REPORTING_NAV: dict[tuple[str, str], list[str]] = {
    ("CampaignAnalysis", "Campaign"): ["EmailActivities", "FormActivities", "LandingPageActivities",
                                       "LeadActivities", "WebActivities"],
    ("CampaignAnalysis", "EmailAsset"): ["EmailActivities"],
    ("CampaignAnalysis", "LandingPageAsset"): ["LandingPageActivities"],
    ("CampaignAnalysis", "Segment"): ["EmailActivities", "FormActivities"],
    ("CampaignAnalysis", "User"): ["Campaigns", "EmailAssets", "Segments"],
    ("FormSubmission", "Campaign"): ["FormSubmissionActivities"],
    ("FormSubmission", "EmailAsset"): ["FormSubmissionActivities"],
    ("FormSubmission", "LandingPageAsset"): ["FormSubmissionActivities"],
    ("FormSubmission", "WebPage"): ["FormSubmissionActivities"],
    ("FormSubmission", "User"): ["Campaigns", "EmailAssets"],
    ("OpportunityAnalysis", "Contact"): ["Opportunities"],
    ("OpportunityAnalysis", "Opportunity"): ["OpportunityRevenues"],
}


def odata_key(row, entity: str) -> str | None:
    """Best guess at an OData row's key: <entity>ID, then any *ID field, then the first number."""
    if not isinstance(row, dict):
        return None
    want = entity.lower().rstrip("s")
    ids = [k for k in row if re.search(r"(ID|Id)$", k) and isinstance(row[k], (int, str)) and row[k] not in ("", None)]
    for k in ids:
        if k.lower().startswith(want):
            return str(row[k])
    return str(row[ids[0]]) if ids else None


def odata_rows(data) -> list:
    if isinstance(data, list):
        return data
    if isinstance(data, dict) and isinstance(data.get("value"), list):
        return data["value"]
    return []


# Bulk activity types, each exported on its own (Eloqua requires one type per activity export).
BULK_ACTIVITY_TYPES = ["EmailSend", "EmailOpen", "EmailClickthrough", "Bounceback", "Subscribe",
                       "Unsubscribe", "FormSubmit", "PageView", "WebVisit"]
SCHEMA_KEEP_KEYS = {"name", "internalName", "statement", "dataType", "displayType",
                    "displayName", "htmlName", "fieldType", "code", "activityTypes"}

# Keys whose string values are enums or structure, kept everywhere.
KEEP_KEYS = {
    "type", "depth", "currentStatus", "status", "dataType", "displayType", "scope",
    "permissions", "method", "operator", "condition", "syncStatus", "encoding",
    "contentType", "fieldType", "elementType", "layout", "style", "orderBy",
    "dataFormat", "updateType", "isStandard", "isReadOnly", "isRequired",
    "subscriptionStatus", "mode", "source", "category", "kind", "level",
    "mergeType", "assetType", "objectType", "activityType", "campaignCategory",
    "language",
}
# Count-like numbers kept as is (they describe shape, not people).
KEEP_NUMBER_KEYS = {"page", "pageSize", "total", "count", "depth", "order", "position",
                    "size", "width", "height", "x", "y", "index", "version"}

# Letters in any script, plus Indic/Thai vowel signs (combining marks are not \w)
_LETTER = r"(?:[^\W\d_]|[\u0300-\u036f\u0900-\u0dff\u0e00-\u0e7f])"
WORD_RE_NODIGIT = re.compile(_LETTER + "+")
WORD_RE = re.compile(_LETTER + r"+|\d+")
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+'-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
URL_RE = re.compile(r"https?://[^\s\"'<>()]+")
# A real tag: name first, no stray "<" inside, so text is never mistaken for a tag.
HTML_RE = re.compile(r"<!--.*?-->|<![^<>]*>|</?[a-zA-Z][\w:-]*(?:\s[^<>]*)?/?>", re.S)
# Attribute values that are layout, not content. Every other attribute value is replaced.
KEEP_ATTRS = {"width", "height", "align", "valign", "target", "type", "rel", "border",
              "cellpadding", "cellspacing", "bgcolor", "color", "dir", "lang", "colspan",
              "rowspan", "method", "charset", "name", "role", "tabindex", "frameborder",
              "scrolling", "http-equiv", "media", "size", "maxlength", "enctype"}
# Hosts that belong to the platform, not to you.
PLATFORM_HOSTS = ("w3.org", "en25.com", "eloqua.com", "example")
PHONE_RE = re.compile(r"^\+?[\d\s().-]{7,}$")
EPOCH_RE = re.compile(r"^\d{9,10}$")
NUM_RE = re.compile(r"^-?\d+$")
DATE_KEY_RE = re.compile(r"(At|Date|date|Time|time|On)$")
# ISO dates and timestamps (Bulk and Reporting use these): shifted, format kept.
ISO_RE = re.compile(r"(\d{4})-(\d{2})-(\d{2})(?:([T ])(\d{2}):(\d{2})(?::(\d{2}))?)?(.*)")
ID_KEY_RE = re.compile(r"(^id$|Id$|ID$|Ids$|Guid$|GUID$)")


# ---------------------------------------------------------------------------
# Anonymizer
# ---------------------------------------------------------------------------

class Anonymizer:
    """Deterministic within one run: same input value -> same fake value."""

    SYLL = ["ka", "lo", "mi", "ra", "ten", "vo", "zu", "pel", "nor", "si", "tal", "ber",
            "qua", "dri", "mon", "fe", "lin", "gar", "os", "un", "ve", "ri", "san", "do"]

    def __init__(self) -> None:
        self.secret = secrets.token_bytes(32)
        self.map: dict[str, str] = {}
        self.domains: dict[str, str] = {}
        self.date_shift = (int.from_bytes(secrets.token_bytes(2), "big") % 400 + 30) * 86400
        self.words: dict[str, str] = {}
        self.orig_tokens: set[str] = set()   # words seen in values that must change
        self.keep_tokens: set[str] = set()   # words that are structure (keys, tags, enums)
        self.orig_hosts: set[str] = set()    # hosts seen in original values
        # URL schemes, file types and markup words carry no data
        self.keep_tokens |= {"http", "https", "mailto", "tel", "www", "com", "org", "net", "example",
                             "html", "htm", "png", "jpg", "jpeg", "gif", "svg", "webp", "pdf", "css",
                             "js", "php", "aspx", "ico", "nbsp", "amp", "quot", "apos", "utm",
                             "elq", "elqTrackId".lower(), "elqTrack".lower(), "eloqua", "true", "false", "null"}
        self.replaced: set[str] = set()   # originals, for the leak check
        self.faker = Faker() if Faker else None

    # -- helpers ----------------------------------------------------------
    def _h(self, s: str, salt: str = "") -> int:
        d = hmac.new(self.secret, (salt + "\x00" + s).encode(), hashlib.sha256).digest()
        return int.from_bytes(d[:8], "big")

    def _fk(self, s: str):
        if not self.faker:
            return None
        self.faker.seed_instance(self._h(s, "faker"))
        return self.faker

    def _word(self, w: str) -> str:
        """Fake word for w. The same word always maps to the same fake word,
        in names, free text, emails and HTML alike, so people stay linked."""
        key = w.lower()
        if key in self.words:
            base = self.words[key]
            return base.upper() if w.isupper() else base.capitalize() if w[:1].isupper() else base
        fk = self._fk(key) if len(w) > 1 and not w.isupper() else None
        if fk:
            out = re.sub(r"[^A-Za-z]", "", fk.first_name() if w[:1].isupper() else fk.word()) or "x"
        else:
            n = self._h(w.lower(), "word")
            out = ""
            while len(out) < len(w):
                out += self.SYLL[n % len(self.SYLL)]
                n //= len(self.SYLL)
                if n == 0:
                    n = self._h(out, "more")
            out = out[: len(w)]
        self.words[key] = out.lower()
        return out.upper() if w.isupper() else out.capitalize() if w[:1].isupper() else out.lower()

    def _digits(self, s: str, salt: str) -> str:
        n = self._h(s, salt)
        res = []
        for i, ch in enumerate(s):
            if ch.isdigit():
                d = (n >> (i * 3 % 60)) % 10
                first = not any(c.isdigit() for c in s[:i])
                if first and d == 0 and len(s) > 1:
                    d = 1 + n % 9
                res.append(str(d))
            else:
                res.append(ch)
        return "".join(res)

    def _remember(self, original: str, fake: str) -> str:
        if original != fake and len(original) >= 4:
            self.replaced.add(original)
        self.map[original] = fake
        return fake

    # -- value kinds ------------------------------------------------------
    def domain(self, d: str) -> str:
        d = d.lower()
        if d not in self.domains:
            base = self._word(d.split(".")[0][:10] or "x")
            self.domains[d] = f"{base.lower()}.example"
            if len(d) >= 4:
                self.replaced.add(d)
        return self.domains[d]

    def email(self, e: str) -> str:
        if e in self.map:
            return self.map[e]
        local, _, dom = e.partition("@")
        fl = re.sub(WORD_RE_NODIGIT, lambda m: self._word(m.group(0).capitalize()).lower(), local)
        fl = re.sub(r"\d+", lambda m: self._digits(m.group(0), "mail"), fl)
        return self._remember(e, f"{fl}@{self.domain(dom)}")

    def url(self, u: str) -> str:
        if u in self.map:
            return self.map[u]
        p = urllib.parse.urlsplit(u)
        host = self.domain(p.hostname or "host") if p.hostname else ""
        segs = []
        for seg in p.path.split("/"):
            if not seg:
                segs.append(seg)
                continue
            stem, dot, ext = seg.rpartition(".")
            if dot and 1 <= len(ext) <= 5 and stem:
                segs.append(self._text(stem) + "." + ext)
            else:
                segs.append(self._text(seg))
        pairs = urllib.parse.parse_qsl(p.query, keep_blank_values=True)
        for k, _ in pairs:
            self._keep(k)
        q = urllib.parse.urlencode([(k, self._text(v)) for k, v in pairs])
        return self._remember(u, urllib.parse.urlunsplit((p.scheme, host, "/".join(segs), q, "")))

    def _text(self, s: str) -> str:
        """Replace every word, keep spacing, punctuation and digit positions."""
        def rep(m: re.Match) -> str:
            tok = m.group(0)
            if tok.isdigit():
                return self._digits(tok, "txtnum")
            return self._word(tok)
        return re.sub(WORD_RE, rep, s)

    def text(self, s: str) -> str:
        if s in self.map:
            return self.map[s]
        s2 = EMAIL_RE.sub(lambda m: self.email(m.group(0)), s)
        s2 = URL_RE.sub(lambda m: self.url(m.group(0)), s2)
        # words not already inside a fake email/url
        parts = re.split(r"(\S+@\S+\.example|https?://\S+)", s2)
        s2 = "".join(p if i % 2 else self._text(p) for i, p in enumerate(parts))
        return self._remember(s, s2)

    def html(self, s: str) -> str:
        if s in self.map:
            return self.map[s]
        out, pos, raw = [], 0, False
        for m in HTML_RE.finditer(s):
            chunk = s[pos:m.start()]
            out.append(self._urls_only(chunk) if raw else self._html_text(chunk))
            tag = m.group(0)
            out.append(self._tag(tag))
            name = re.match(r"</?([a-zA-Z][\w:-]*)", tag)
            if name and name.group(1).lower() in ("style", "script"):
                raw = not tag.startswith("</")
            pos = m.end()
        out.append(self._urls_only(s[pos:]) if raw else self._html_text(s[pos:]))
        return self._remember(s, "".join(out))

    def _urls_only(self, t: str) -> str:
        """CSS/JS: keep the code, replace URLs and emails (the final sweep handles words)."""
        def fake(x: str) -> bool:
            return ".example" in x.lower()
        t = URL_RE.sub(lambda u: u.group(0) if fake(u.group(0)) else self.url(u.group(0)), t)
        return EMAIL_RE.sub(lambda e: e.group(0) if fake(e.group(0)) else self.email(e.group(0)), t)

    def _html_text(self, t: str) -> str:
        if not t.strip():
            return t
        # keep entities and Eloqua merge tokens like ~~eloqua..type=emailfield..~~ shape
        parts = re.split(r"(&[#\w]+;|~~[^~]*~~)", t)
        return "".join(p if i % 2 else self.text(p) for i, p in enumerate(parts))

    def _tag(self, tag: str) -> str:
        if tag.startswith("<!--"):
            return "<!-- -->"
        if tag.startswith("<!"):
            return tag  # doctype
        name = re.match(r"</?([a-zA-Z][\w:-]*)", tag)
        if name:
            self._keep(name.group(1))

        def attr(m: re.Match) -> str:
            an, q, val = m.group(1), m.group(2), m.group(3)
            self._keep(an)
            low = an.lower()
            if low in KEEP_ATTRS:
                return m.group(0)
            if low == "style":
                val = self._urls_only(val)
                val = re.sub(r"(font-family\s*:\s*)([^;\\\"']+)", lambda f: f.group(1) + self.text(f.group(2)), val)
            else:
                val = self.text(val)  # href, src, alt, title, class, id, data-*, ...
            return f"{an}={q}{val}{q}"
        # quotes may be backslash-escaped when HTML is stored inside JSON: href=\"...\"
        tag = re.sub(r"([\w:-]+)\s*=\s*(\\*[\"'])(.*?)\2", attr, tag, flags=re.S)
        # anything left unquoted: URLs and emails still go
        return self._urls_only(tag) if ("://" in tag or "@" in tag) else tag

    def person(self, key: str, s: str) -> str:
        # word-wise, so "Priya Raman" here matches "Priya" in any other field
        return self.text(s)

    def ident(self, s: str) -> str:
        if s in self.map:
            return self.map[s]
        if NUM_RE.match(s):
            return self._remember(s, self._digits(s, "id"))
        return self._remember(s, self._text(s) if not re.fullmatch(r"[0-9a-fA-F-]{16,}", s)
                              else "".join(self._digits(c, "g") if c.isdigit() else
                                           "abcdef"[self._h(s + str(i), "g") % 6] if c.isalpha() else c
                                           for i, c in enumerate(s)))

    def _keep(self, word: str) -> None:
        for t in WORD_RE_NODIGIT.findall(word):
            self.keep_tokens.add(t.lower())

    def _collect(self, s: str) -> None:
        for u in URL_RE.findall(s):
            h = (urllib.parse.urlsplit(u.replace("\\", "")).hostname or "").lower()
            if h and not h.endswith(PLATFORM_HOSTS):
                self.orig_hosts.add(h)
        s = re.sub(r"&#?\w+;", " ", s)  # entity names are not data
        for t in WORD_RE_NODIGIT.findall(s):
            if len(t) >= 3:
                self.orig_tokens.add(t.lower())

    def epoch(self, s: str) -> str:
        return str(int(s) - self.date_shift)

    # -- final sweep ------------------------------------------------------
    def sweep(self, v, key: str = "", schema: bool = False):
        """Second pass over the anonymized output. Any word that appeared in a value
        that had to change, and that is not a key, tag or enum name, is replaced
        wherever it still shows up. URLs on hosts that are not fake get replaced too."""
        bad = self.orig_tokens - self.keep_tokens
        def fix(s: str) -> str:
            def host_fix(m: re.Match) -> str:
                host = (urllib.parse.urlsplit(m.group(0)).hostname or "").lower()
                return self.url(m.group(0)) if host in self.orig_hosts else m.group(0)
            s = URL_RE.sub(host_fix, s)
            return WORD_RE_NODIGIT.sub(
                lambda w: self._word(w.group(0)) if w.group(0).lower() in bad else w.group(0), s)
        def walk(x, k):
            if isinstance(x, dict):
                return {kk: walk(vv, kk) for kk, vv in x.items()}
            if isinstance(x, list):
                return [walk(i, k) for i in x]
            if isinstance(x, str) and x and not (k in KEEP_KEYS or (schema and k in SCHEMA_KEEP_KEYS)):
                return fix(x)
            return x
        return walk(v, key)

    def leftovers(self, text: str) -> list[str]:
        bad = self.orig_tokens - self.keep_tokens - set(self.words.values())
        return sorted({w for w in WORD_RE_NODIGIT.findall(text) if w.lower() in bad and len(w) >= 4})

    # -- tree walk --------------------------------------------------------
    PERSON_KEYS = re.compile(
        r"(firstName|lastName|fullName|userName|UserName|loginName|senderName|replyToName|"
        r"company|accountName|address|Address|city|City|province|zip|postal|Postal|title$|"
        r"salutation|createdBy$|updatedBy$|ownedBy|owner)", re.I)

    def value(self, key: str, v, schema: bool):
        if v is None or isinstance(v, bool):
            return v
        if isinstance(v, dict):
            for k in v:
                self._keep(k)
            return {k: self.value(k, x, schema) for k, x in v.items()}
        if isinstance(v, list):
            return [self.value(key, x, schema) for x in v]
        if isinstance(v, (int, float)):
            if key in KEEP_NUMBER_KEYS:
                return v
            if DATE_KEY_RE.search(key) and 9e8 < v < 3e9:
                return int(v) - self.date_shift
            if ID_KEY_RE.search(key):
                return int(self.ident(str(int(v)))) if float(v).is_integer() else v
            return v  # plain measures (scores, sizes) carry no identity
        if not isinstance(v, str) or v == "":
            return v
        if key in KEEP_KEYS or (schema and key in SCHEMA_KEEP_KEYS):
            self._keep(v)
            return v
        st = v.lstrip()
        if st[:1] in "{[" and len(st) > 1:
            # JSON stored as a string (e.g. the email designer's layout): anonymize inside it
            try:
                inner = json.loads(v)
            except ValueError:
                inner = None
            if isinstance(inner, (dict, list)):
                return json.dumps(self.value(key, inner, schema), ensure_ascii=False, separators=(",", ":"))
        self._collect(v)
        if key.lower().endswith("uri") and v.startswith("/"):
            # keep the path shape, map embedded ids the same way as "id" fields
            return re.sub(r"\d+", lambda m: self.ident(m.group(0)), v)
        if key in KEEP_NUMBER_KEYS and NUM_RE.match(v):
            return v
        if EPOCH_RE.match(v) and DATE_KEY_RE.search(key) and 9e8 < int(v) < 3e9:
            return self.epoch(v)
        m = ISO_RE.fullmatch(v)
        if m and re.fullmatch(r"(\.\d+)?(Z|[+-]\d{2}:?\d{2})?", m.group(8) or ""):
            try:
                y, mo, d = int(m.group(1)), int(m.group(2)), int(m.group(3))
                hh, mi, ss = int(m.group(5) or 0), int(m.group(6) or 0), int(m.group(7) or 0)
                t = datetime(y, mo, d, hh, mi, ss) - timedelta(seconds=self.date_shift)
            except ValueError:
                t = None
            if t:
                if not m.group(4):
                    return t.strftime("%Y-%m-%d") + (m.group(8) or "")
                fmt = "%Y-%m-%d" + m.group(4) + ("%H:%M:%S" if m.group(7) else "%H:%M")
                return t.strftime(fmt) + (m.group(8) or "")
        if ID_KEY_RE.search(key):
            return self.ident(v)
        if HTML_RE.search(v):
            return self.html(v)
        if EMAIL_RE.fullmatch(v):
            return self.email(v)
        if URL_RE.fullmatch(v):
            return self.url(v)
        if PHONE_RE.match(v) and sum(c.isdigit() for c in v) >= 7:
            return self._remember(v, self._digits(v, "phone"))
        if NUM_RE.match(v):
            return self._remember(v, self._digits(v, "num"))
        if self.PERSON_KEYS.search(key):
            return self.person(key, v)
        return self.text(v)


# ---------------------------------------------------------------------------
# HTTP
# ---------------------------------------------------------------------------

# The only non-GET calls the sampler may make: read-only searches, and Bulk export
# definitions plus their syncs. Anything else is refused before it is sent.
WRITE_OK = re.compile(
    r"POST REST/2\.0/data/(contacts|accounts|visitors|sms/subscription)"
    r"|POST Bulk/2\.0/(contacts|accounts|activities|campaignResponses|customObjects/\d+|events/\d+)/exports"
    r"|POST Bulk/2\.0/syncs")


class Eloqua:
    def __init__(self, auth: str, base: str) -> None:
        self.auth, self.base = auth, base.rstrip("/")
        self.calls = 0

    def get(self, path: str, params: dict | None = None):
        return self.send("GET", path, params)

    def search(self, path: str, body: dict):
        """Read-only POST: Eloqua's search-by-ids endpoints use the SEARCH method override."""
        return self.send("POST", path, body=body, extra={"X-HTTP-Method-Override": "SEARCH"})

    def send(self, method: str, path: str, params: dict | None = None, body: dict | None = None,
             extra: dict | None = None):
        if method != "GET" and not WRITE_OK.fullmatch(f"{method} {path}"):
            raise RuntimeError(f"refusing {method} {path}: the sampler never changes your instance")
        url = f"{self.base}/API/{path}"
        if params:
            url += "?" + urllib.parse.urlencode(params)
        headers = {"Authorization": self.auth, "Accept": "application/json", **(extra or {})}
        data = None
        if body is not None:
            data = json.dumps(body).encode()
            headers["Content-Type"] = "application/json"
        req = urllib.request.Request(url, data=data, headers=headers, method=method)
        self.calls += 1
        time.sleep(0.25)  # stay well under Eloqua rate limits
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                body = r.read().decode("utf-8", "replace")
                return r.status, (json.loads(body) if body.strip() else None)
        except urllib.error.HTTPError as e:
            return e.code, None
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as e:
            return 0, {"_error": type(e).__name__}


def discover(auth: str) -> str:
    req = urllib.request.Request("https://login.eloqua.com/id", headers={"Authorization": auth})
    with urllib.request.urlopen(req, timeout=30) as r:
        data = json.loads(r.read())
    if not isinstance(data, dict) or "urls" not in data:
        sys.exit("Login failed: check company, username and password.")
    base = data["urls"]["base"]
    host = urllib.parse.urlsplit(base).hostname or ""
    if not base.startswith("https://") or not host.endswith(".eloqua.com"):
        sys.exit(f"Unexpected pod address, stopping: {host}")
    return base


# ---------------------------------------------------------------------------
# Run
# ---------------------------------------------------------------------------

def ids_in(data) -> list[str]:
    """Every row id in a list response (id, or the last part of a Bulk uri)."""
    out = []
    els = data.get("elements") or data.get("items") if isinstance(data, dict) else data
    for e in els if isinstance(els, list) else []:
        if not isinstance(e, dict):
            continue
        v = e.get("id") or e.get("uri")
        if isinstance(v, str) and v.startswith("/"):
            v = v.rstrip("/").split("/")[-1]
        if v is not None:
            out.append(str(v))
    return out


def has_rows(data) -> bool:
    els = data.get("elements") if isinstance(data, dict) and "elements" in data else (
        data.get("items") if isinstance(data, dict) else data)
    return isinstance(els, list) and len(els) > 0


def contact_ids(samples: dict, limit: int) -> list[str]:
    """Distinct contactId values seen in any raw response (kept in memory only)."""
    found: list[str] = []
    def walk(o):
        if len(found) >= limit:
            return
        if isinstance(o, dict):
            for k, v in o.items():
                if k in ("contactId", "ContactId", "submittedByContactId") and v not in (None, "", "0") and str(v) not in found:
                    found.append(str(v))
                walk(v)
        elif isinstance(o, list):
            for x in o:
                walk(x)
    for data in samples.values():
        walk(data)
    return found[:limit]


def first_id(data) -> str | None:
    if isinstance(data, dict):
        els = data.get("elements") or data.get("items")
        if isinstance(els, list) and els and isinstance(els[0], dict):
            v = els[0].get("id") or els[0].get("uri")
            if isinstance(v, str) and v.startswith("/"):
                v = v.rstrip("/").split("/")[-1]
            return str(v) if v is not None else None
    return None


def _fields(api: "Eloqua", path: str, keep=None, limit: int = 100) -> dict:
    """Export field map {key: statement} from a Bulk fields endpoint."""
    st, data = api.get(path, {"limit": 1000})
    out: dict[str, str] = {}
    for f in (data or {}).get("items", []) if st == 200 else []:
        if not isinstance(f, dict) or not f.get("statement") or (keep and not keep(f)):
            continue
        key = re.sub(r"[^A-Za-z0-9_]", "", str(f.get("internalName") or f.get("name") or "f"))[:90] or "f"
        while key in out:
            key += "_"
        out[key] = f["statement"]
        if len(out) >= limit:
            break
    return out


def run_exports(api: "Eloqua", take, raw: dict, a) -> None:
    """Create small temporary exports, sync them, keep a few rows, then delete them."""
    since = datetime.fromtimestamp(time.time() - a.days * 86400, timezone.utc).strftime("%Y-%m-%d")
    jobs: list[tuple[str, str, dict, str | None]] = []   # (name, export collection, fields, filter)

    jobs.append(("contacts", "contacts", _fields(api, f"{BULK}/contacts/fields", limit=a.max_fields), None))
    jobs.append(("accounts", "accounts", _fields(api, f"{BULK}/accounts/fields", limit=a.max_fields), None))
    jobs.append(("campaignResponses", "campaignResponses", _fields(api, f"{BULK}/campaignResponses/fields", limit=a.max_fields), None))
    for t in BULK_ACTIVITY_TYPES:
        f = _fields(api, f"{BULK}/activities/fields",
                    keep=lambda x, t=t: not x.get("activityTypes") or t in x.get("activityTypes", []), limit=a.max_fields)
        jobs.append((f"activity{t}", "activities", f,
                     f"'{{{{Activity.Type}}}}'='{t}' AND '{{{{Activity.CreatedAt}}}}'>='{since}'"))
    for kind, listname in (("customObjects", "bulkCustomObjects"), ("events", "bulkEvents")):
        st, data = api.get(f"{BULK}/{kind}", {"limit": 2})
        for i in ids_in(data)[:2] if st == 200 else []:
            jobs.append((f"{kind[:-1]}{i}", f"{kind}/{i}", _fields(api, f"{BULK}/{kind}/{i}/fields", limit=a.max_fields), None))

    print(f"\nBulk exports: {len(jobs)} temporary definitions (Eloqua auto-deletes them after 1 hour)")
    made: list[str] = []
    if True:
        for n, (name, coll, fields, flt) in enumerate(jobs, 1):
            if not fields:
                print(f"  skip  export_{name:<23} (no fields)")
                continue
            body = {"name": f"Loupe sampler {name} {int(time.time())}", "fields": fields,
                    "maxRecords": a.rows, "dataRetentionDuration": "PT1H", "autoDeleteDuration": "PT1H"}
            if flt:
                body["filter"] = flt
            got = api.send("POST", f"{BULK}/{coll}/exports", body=body)
            if got[0] == 400:   # older pods reject maxRecords; the row limit is then applied when reading
                body.pop("maxRecords")
                got = api.send("POST", f"{BULK}/{coll}/exports", body=body)
            take(f"export_{name}_definition", f"{BULK}/{coll}/exports", schema=True, got=got,
                 verbatim=("fields", "filter"))
            uri = (got[1] or {}).get("uri") if got[0] in (200, 201) else None
            if not uri:
                continue
            made.append(uri)
            got = api.send("POST", f"{BULK}/syncs", body={"syncedInstanceUri": uri})
            sync_uri = (got[1] or {}).get("uri") if got[0] in (200, 201) else None
            if not sync_uri:
                take(f"export_{name}_sync", f"{BULK}/syncs", got=got)
                continue
            status, waited, sy = "pending", 0, None
            while status in ("pending", "active") and waited < a.wait:
                time.sleep(3)
                waited += 3
                st, sy = api.get(f"{BULK}{sync_uri}")
                status = (sy or {}).get("status", "error") if st == 200 else "error"
            take(f"export_{name}_sync", f"{BULK}{sync_uri}", got=(200, sy))
            if status in ("success", "warning"):
                take(f"export_{name}_data", f"{BULK}{sync_uri}/data", {"limit": a.rows})
            if status in ("warning", "error") or waited >= a.wait:
                take(f"export_{name}_logs", f"{BULK}{sync_uri}/logs")
            print(f"        {n}/{len(jobs)} {name}: {status}")
    if made:
        print(f"  {len(made)} temporary definitions created; Eloqua removes them within an hour.")


def main() -> None:
    # Windows consoles default to cp1252; never crash on a non-Latin name.
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except (AttributeError, ValueError):
            pass
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", default="eloqua-samples", help="output folder (default: ./eloqua-samples)")
    ap.add_argument("--count", type=int, default=3, help="records per list call (default 3)")
    ap.add_argument("--contact-id", help="a contact id to sample contact detail and activities")
    ap.add_argument("--tries", type=int, default=15,
                    help="how many items to try when looking for records, variants and activity (default 15)")
    ap.add_argument("--rows", type=int, default=10, help="rows per Bulk export (default 10)")
    ap.add_argument("--max-fields", type=int, default=25, help="fields per Bulk export (default 25)")
    ap.add_argument("--days", type=int, default=7, help="days of activity to export (default 7)")
    ap.add_argument("--wait", type=int, default=300, help="seconds to wait for each Bulk sync (default 300)")
    ap.add_argument("--no-exports", action="store_true", help="skip the temporary Bulk exports")
    ap.add_argument("--test-base", help=argparse.SUPPRESS)  # local testing only
    a = ap.parse_args()

    print("Loupe sampler: anonymized. Your password is not saved.\n")
    if a.test_base:
        auth, base = "Basic dGVzdA==", a.test_base
    else:
        company = input("Company: ").strip()
        user = input("Username: ").strip()
        pw = getpass.getpass("Password: ")
        auth = "Basic " + base64.b64encode(f"{company}\\{user}:{pw}".encode()).decode()
        del pw
        base = discover(auth)
        print(f"Connected to {urllib.parse.urlsplit(base).hostname}\n")

    api, anon = Eloqua(auth, base), Anonymizer()
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    raw: dict[str, object] = {}       # in memory only, never written
    manifest: list[dict] = []
    pending: dict[str, tuple[object, bool]] = {}   # anonymized, not yet swept or written

    def take(name: str, path: str, params: dict | None = None, schema: bool = False, got=None,
             verbatim: tuple[str, ...] = ()):
        """Fetch (or record a given response), anonymize it in memory and queue it for writing.
        `verbatim` keys are copied unchanged: only for text Loupe itself sent, such as the
        field statements and filter of an export definition."""
        status, data = got if got is not None else api.get(path, params)
        raw[name] = data
        kept = {}
        if verbatim and isinstance(data, dict):
            data = dict(data)
            for k in verbatim:
                if k in data:
                    kept[k] = data.pop(k)
                    anon._keep(k)
                    for kk, t in (kept[k].items() if isinstance(kept[k], dict) else [("", kept[k])]):
                        anon._keep(kk)
                        anon._keep(str(t))
        safe_path = re.sub(r"=(%27|').*?(%27|')\)", "='{value}')", re.sub(r"/\d+(?=/|$)", "/{id}", path))
        safe_path = re.sub(r"^OData/(\w+)/\{id\}", r"OData/\1/1", safe_path)
        entry = {"name": name, "path": safe_path, "params": params or {},
                 "status": status, "ok": status in (200, 201)}
        if status in (200, 201) and data is not None:
            sch = schema or name in SCHEMA_ENDPOINTS or name.replace("Item", "") in SCHEMA_ENDPOINTS
            safe = anon.value("", data, sch)
            if kept and isinstance(safe, dict):
                safe.update(kept)
            pending[name] = (safe, sch)
            entry["file"] = f"{name}.json"
            if isinstance(data, dict):
                for k in ("total", "pageSize", "page"):
                    if k in data:
                        entry[k] = data[k]
                if isinstance(data.get("elements"), list):
                    entry["elementKeys"] = sorted({k for e in data["elements"] if isinstance(e, dict) for k in e})
        mark = "ok " if entry["ok"] else f"{status or 'ERR'}"
        print(f"  {mark:>4}  {name:<30} {entry['path']}")
        manifest.append(entry)
        return status, data

    def pool(path: str) -> list[str]:
        """Ids to try, from an unsaved minimal list call."""
        params = {"limit": a.tries} if path.startswith(BULK) else {"count": a.tries, "depth": "minimal"}
        st, data = api.get(path, params)
        return ids_in(data) if st == 200 else []

    lp = {"count": a.count, "depth": "complete"}
    print("Lists and items")
    ipaths = {name: ipath for name, _, ipath in LISTS}
    lpaths = {name: lpath for name, lpath, _ in LISTS}
    for name, lpath, ipath in LISTS:
        take(name, lpath, lp if lpath.startswith(REST) else {"limit": a.count})
        fid = first_id(raw.get(name))
        if not ipath and lpath.startswith(BULK):
            items = (raw.get(name) or {}).get("items") if isinstance(raw.get(name), dict) else None
            uri = items[0].get("uri") if items and isinstance(items[0], dict) else None
            if isinstance(uri, str) and uri.startswith("/"):
                take(f"{name}Item", f"{BULK}{uri}")
                if name.endswith("Exports"):   # data already on an existing export definition (GET only)
                    take(f"{name}ItemData", f"{BULK}{uri}/data", {"limit": a.rows})
            continue
        if not (ipath and fid):
            continue
        if name not in VARIANTS:
            take(f"{name}Item", ipath.replace("{id}", urllib.parse.quote(fid)), {"depth": "complete"})
            continue
        # Walk several items and keep the ones that show a new kind of content.
        seen: set[str] = set()
        kept = 0
        for i in pool(lpath) or [fid]:
            got = api.get(ipath.replace("{id}", urllib.parse.quote(i)), {"depth": "complete"})
            kinds = VARIANTS[name](got[1]) if got[0] == 200 else set()
            if kept and not (kinds - seen):
                continue
            seen |= kinds
            take(f"{name}Item" + (f"{kept + 1}" if kept else ""), ipath.replace("{id}", i), {"depth": "complete"}, got=got)
            kept += 1
            if kept >= 3:
                break

    print("\nSingle calls")
    for name, path in SINGLES:
        take(name, path, {"depth": "complete"})

    print("\nFolder trees")
    for prefix, base in FOLDER_BASES:
        cp = {"count": a.count, "depth": "complete"}
        take(f"{prefix}FolderRoot", f"{REST}/assets/{base}/folder/root", {"depth": "complete"})
        take(f"{prefix}FolderRootFolders", f"{REST}/assets/{base}/folder/root/folders", cp)
        take(f"{prefix}FolderRootContents", f"{REST}/assets/{base}/folder/root/contents", cp)
        got = None
        for fid in pool(f"{REST}/assets/{base}/folders")[: a.tries]:
            got = (api.get(f"{REST}/assets/{base}/folder/{fid}/contents", cp), fid)
            if got[0][0] == 200 and has_rows(got[0][1]):
                break
        if got:
            take(f"{prefix}FolderContents", f"{REST}/assets/{base}/folder/{got[1]}/contents", cp, got=got[0])
            take(f"{prefix}FolderSubfolders", f"{REST}/assets/{base}/folder/{got[1]}/folders", cp)

    print("\nChild records (trying up to --tries parents until one has records)")
    for name, parent, path in CHILDREN:
        ids = pool(lpaths[parent]) if parent in lpaths else []
        if not ids:
            print(f"  skip  {name:<30} (no {parent} found)")
            continue
        params = {"limit": a.count} if path.startswith(BULK) else {"count": a.count, "depth": "complete"}
        got = None
        for i in ids:
            got = (api.get(path.replace("{id}", urllib.parse.quote(i)), params), i)
            if got[0][0] == 200 and has_rows(got[0][1]):
                break
        take(name, path.replace("{id}", got[1]), params, got=got[0])
        if name == "dedupeHandlerSets" and has_rows(got[0][1]):
            take(f"{name}Item", path.replace("{id}", got[1]).replace("/handlerSets", f"/handlerSet/{first_id(got[0][1])}"),
                 {"depth": "complete"})
        if name == "formData" and has_rows(got[0][1]):
            job = first_id(got[0][1])
            take("formDataItem", path.replace("{id}", got[1]) + f"/{job}")
            row = (got[0][1].get("elements") or [{}])[0] if isinstance(got[0][1], dict) else {}
            for k, sub in (("batchId", "batch/formData"), ("batchCorrelationId", "batchCorrelation/formData")):
                if isinstance(row, dict) and row.get(k):
                    take(f"formData_{k}", f"{REST}/data/form/{got[1]}/{sub}/{row[k]}")
        if name in ("customObjectRecords", "eventRegistrants") and has_rows(got[0][1]):
            rid = first_id(got[0][1])
            item = path.replace("{id}", got[1]).replace("/instances", f"/instance/{rid}")
            take(f"{name}Item", item, {"depth": "complete"})

    cids = [a.contact_id] if a.contact_id else contact_ids(raw, a.tries)
    print("\nContact")
    if cids:
        take("contactItem", f"{REST}/data/contact/{cids[0]}", {"depth": "complete"})
        take("contactMembership", f"{REST}/data/contact/{cids[0]}/membership")
        end = int(time.time())
        ap_ = {"startAt": end - 365 * 86400, "endAt": end, "count": a.count, "depth": "complete"}
        for t in ACTIVITY_TYPES:
            # Try each contact until one has this activity; a 400 means the type name is wrong.
            got, used = None, cids[0]
            for c in cids:
                got, used = api.get(f"{REST}/data/activities/contact/{c}/{t}", ap_), c
                if got[0] != 200 or has_rows(got[1]):
                    break
            take(f"activity_{t}", f"{REST}/data/activities/contact/{used}/{t}", ap_, got=got)
    else:
        print("  skip  no contact id found; pass --contact-id to sample contact activities")

    acc = raw.get("contactItem")
    acc_id = acc.get("accountId") if isinstance(acc, dict) else None
    if acc_id not in (None, "", "0"):
        take("accountItem", f"{REST}/data/account/{acc_id}", {"depth": "complete"})
        take("accountMembership", f"{REST}/data/account/{acc_id}/membership")

    # ---- Read-only searches (POST + SEARCH override) ----------------------
    print("\nRead-only searches (contacts, accounts, visitors, SMS subscriptions)")
    def collect(pattern: str, limit: int) -> list[str]:
        rx, found = re.compile(pattern, re.I), []
        def walk(o):
            if len(found) >= limit:
                return
            if isinstance(o, dict):
                for k, v in o.items():
                    if rx.search(k) and isinstance(v, (str, int)) and str(v) not in ("", "0") and str(v) not in found:
                        found.append(str(v))
                    walk(v)
            elif isinstance(o, list):
                for x in o:
                    walk(x)
        for d in raw.values():
            walk(d)
        return found[:limit]
    num = lambda xs: [int(x) for x in xs if str(x).isdigit()]
    cid_list = num(cids or []) or num(collect(r"^contactId$", 10))
    if cid_list:
        take("searchContacts", f"{REST}/data/contacts", got=api.search(
            f"{REST}/data/contacts", {"ids": cid_list[:10], "depth": "complete"}))
    acc_ids = num(collect(r"^accountId$", 10))
    if acc_ids:
        take("searchAccounts", f"{REST}/data/accounts", got=api.search(
            f"{REST}/data/accounts", {"ids": acc_ids[:10], "depth": "complete"}))
    guids = collect(r"^externalId$", 10)
    if guids:
        take("searchVisitors", f"{REST}/data/visitors", got=api.search(
            f"{REST}/data/visitors", {"externalIds": guids, "depth": "complete"}))
    else:
        print("  skip  searchVisitors                 (no visitor GUID seen)")
    phones = collect(r"^(mobilePhone|cellPhone|phone)$", 10)
    if phones:
        take("searchSmsSubscriptions", f"{REST}/data/sms/subscription", got=api.search(
            f"{REST}/data/sms/subscription", {"phoneNumbers": phones}))
    else:
        print("  skip  searchSmsSubscriptions         (no phone numbers seen)")

    # Ids only reachable from other responses: email deployments and external activities.
    def find_key(pattern: str) -> str | None:
        rx = re.compile(pattern, re.I)
        def walk(o):
            if isinstance(o, dict):
                for k, v in o.items():
                    if rx.search(k) and isinstance(v, (str, int)) and str(v) not in ("", "0"):
                        return str(v)
                    r = walk(v)
                    if r:
                        return r
            elif isinstance(o, list):
                for x in o:
                    r = walk(x)
                    if r:
                        return r
            return None
        for d in raw.values():
            r = walk(d)
            if r:
                return r
        return None
    dep = find_key(r"deploymentId$")
    if dep:
        take("emailDeployment", f"{REST}/assets/email/deployment/{dep}", {"depth": "complete"})
    else:
        print("  skip  emailDeployment               (no deployment id seen in other responses)")
    ext = find_key(r"^externalActivityId$")
    if ext:
        take("externalActivity", f"{REST}/data/activity/{ext}")

    # ---- Reporting API (OData, GET only) --------------------------------
    print("\nReporting API (OData)")
    rp = {"$top": a.count}
    for subject, entities in REPORTING.items():
        base = f"OData/{subject}/1"
        for ent in entities:
            st, data = take(f"rep_{subject}_{ent}", f"{base}/{ent}", rp)
            rows = odata_rows(data) if st == 200 else []
            if not rows or ent in REPORTING_NO_KEY or (subject, ent) in REPORTING_NO_KEY_IN:
                continue
            key = odata_key(rows[0], ent)
            if not key:
                continue
            take(f"rep_{subject}_{ent}Item", f"{base}/{ent}/{key}")
            for nav in REPORTING_NAV.get((subject, ent), []):
                take(f"rep_{subject}_{ent}_{nav}", f"{base}/{ent}/{key}/{nav}", rp)
            if (subject, ent) == ("AccountActivity", "Account") and isinstance(rows[0], dict):
                for fn, field in (("AccountIDByAccountName", "accountName"), ("AccountIDByCompanyName", "companyName")):
                    v = next((rows[0][k] for k in rows[0] if k.lower() == field.lower() and rows[0][k]), None)
                    if v:
                        arg = "AccountName" if fn.endswith("AccountName") else "CompanyName"
                        q = urllib.parse.quote(str(v).replace("'", "''"))
                        take(f"rep_AccountActivity_{fn}", f"{base}/Account/{fn}({arg}='{q}')")

    # ---- Bulk: past syncs (GET only) ------------------------------------
    print("\nPast Bulk syncs (details, logs, data)")
    st, syncs = api.get(f"{BULK}/syncs", {"limit": max(a.tries, 10)})
    done = [x for x in (syncs or {}).get("items", []) if isinstance(x, dict) and x.get("status") in ("success", "warning")]
    for n, sy in enumerate(done[:3], 1):
        sid = str(sy.get("uri", "")).rstrip("/").split("/")[-1]
        take(f"pastSync{n}", f"{BULK}/syncs/{sid}")
        take(f"pastSync{n}Logs", f"{BULK}/syncs/{sid}/logs")
        take(f"pastSync{n}Data", f"{BULK}/syncs/{sid}/data", {"limit": a.rows})
        take(f"pastSync{n}Rejects", f"{BULK}/syncs/{sid}/rejects", {"limit": a.rows})
    if not done:
        print("  skip  no finished syncs on the instance")

    # ---- Bulk: temporary exports (POST) ----------------------------------
    if not a.no_exports:
        run_exports(api, take, raw, a)
    else:
        print("\nSkipped the Bulk exports.")

    # Final sweep across every response, then write. Nothing raw ever reaches disk.
    print("\nSweeping all responses for leftover words, then writing...")
    for name, (safe, sch) in pending.items():
        (out / f"{name}.json").write_text(
            json.dumps(anon.sweep(safe, "", sch), indent=2, ensure_ascii=False), encoding="utf-8")

    # Leak check on the written files.
    print("Checking the output for leftovers...")
    leaks = 0
    originals = sorted((o for o in anon.replaced if 5 <= len(o) < 400), key=len, reverse=True)
    for f in sorted(out.glob("*.json")):
        if f.name == "manifest.json":
            continue
        txt = f.read_text(encoding="utf-8")
        for o in originals:
            if o in txt:
                leaks += 1
                print(f"  LEFTOVER in {f.name}: {o[:60]!r}")
                break
        words = anon.leftovers(txt)
        if words:
            leaks += 1
            print(f"  WORDS STILL PRESENT in {f.name}: {', '.join(words[:8])}")
        for e in EMAIL_RE.findall(txt):
            if not e.lower().endswith(".example"):
                leaks += 1
                print(f"  REAL-LOOKING EMAIL in {f.name}: {e}")
                break
        for u in URL_RE.findall(txt):
            host = (urllib.parse.urlsplit(u.replace("\\", "")).hostname or "").lower()
            if host in anon.orig_hosts:
                leaks += 1
                print(f"  REAL HOST in {f.name}: {host}")
                break

    (out / "manifest.json").write_text(json.dumps({
        "generated": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "calls": api.calls,
        "faker": bool(anon.faker),
        "note": "Values are anonymized. Keys, structure and enum values are real.",
        "endpoints": manifest,
    }, indent=2), encoding="utf-8")

    ok = sum(1 for m in manifest if m["ok"])
    print(f"\nDone. {ok}/{len(manifest)} calls returned data, {api.calls} requests.")
    print(f"Anonymized samples are in {out.resolve()}")
    if leaks:
        print(f"\n{leaks} possible leftover(s) found above. Review those files before sharing.")
    else:
        print("No leftovers found. Still skim a few files before sharing.")
    if not anon.faker:
        print("Tip: `pip install faker` makes the fake names and emails look realistic.")


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        sys.exit("\nStopped.")
