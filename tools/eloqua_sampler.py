#!/usr/bin/env python3
"""
Eloqua 2.0 response sampler for Loupe.

Calls the read-only (GET) Eloqua 2.0 endpoints on your instance, anonymizes
every response IN MEMORY, and writes only the anonymized copies to disk.
The real responses are never saved.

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

Only GET requests are sent. Nothing on your instance is created or changed.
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
from datetime import datetime, timezone
from pathlib import Path

try:
    from faker import Faker  # type: ignore
except ImportError:  # the script still works without it
    Faker = None

# ---------------------------------------------------------------------------
# Endpoints (Application API 2.0 and Bulk API 2.0, GET only)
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
                    "bulkCustomObjectFields", "externalAssetTypes"}
SCHEMA_KEEP_KEYS = {"name", "internalName", "statement", "dataType", "displayType",
                    "displayName", "htmlName", "fieldType", "code"}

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

class Eloqua:
    def __init__(self, auth: str, base: str) -> None:
        self.auth, self.base = auth, base.rstrip("/")
        self.calls = 0

    def get(self, path: str, params: dict | None = None):
        url = f"{self.base}/API/{path}"
        if params:
            url += "?" + urllib.parse.urlencode(params)
        req = urllib.request.Request(url, headers={"Authorization": self.auth, "Accept": "application/json"})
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
    ap.add_argument("--test-base", help=argparse.SUPPRESS)  # local testing only
    a = ap.parse_args()

    print("Loupe sampler: read-only, anonymized. Your password is not saved.\n")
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

    def take(name: str, path: str, params: dict | None = None, schema: bool = False, got=None):
        status, data = got if got is not None else api.get(path, params)
        raw[name] = data
        entry = {"name": name, "path": re.sub(r"/\d+(?=/|$)", "/{id}", path), "params": params or {},
                 "status": status, "ok": status == 200}
        if status == 200 and data is not None:
            sch = schema or name in SCHEMA_ENDPOINTS or name.replace("Item", "") in SCHEMA_ENDPOINTS
            pending[name] = (anon.value("", data, sch), sch)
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
        take(f"{prefix}FolderRootContents", f"{REST}/assets/{base}/folder/root/contents", cp)
        got = None
        for fid in pool(f"{REST}/assets/{base}/folders")[: a.tries]:
            got = (api.get(f"{REST}/assets/{base}/folder/{fid}/contents", cp), fid)
            if got[0][0] == 200 and has_rows(got[0][1]):
                break
        if got:
            take(f"{prefix}FolderContents", f"{REST}/assets/{base}/folder/{got[1]}/contents", cp, got=got[0])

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
