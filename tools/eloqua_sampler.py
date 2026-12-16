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
    ("emailFolderRootContents", f"{REST}/assets/email/folder/root/contents"),
    ("formFolderRootContents", f"{REST}/assets/form/folder/root/contents"),
]

# Children of the first item of a list: (name, parent list name, path with {id})
CHILDREN: list[tuple[str, str, str]] = [
    ("emailFolderContents", "emailFolders", f"{REST}/assets/email/folder/{{id}}/contents"),
    ("formFolderContents", "formFolders", f"{REST}/assets/form/folder/{{id}}/contents"),
    ("campaignFolderContents", "campaignFolders", f"{REST}/assets/campaign/folder/{{id}}/contents"),
    ("customObjectRecords", "customObjects", f"{REST}/data/customObject/{{id}}/instances"),
    ("formSubmissions", "forms", f"{REST}/data/form/{{id}}"),
    ("eventRegistrants", "eventRegistrations", f"{REST}/data/eventRegistration/{{id}}/instances"),
    ("lookupTableEntries", "lookupTables", f"{REST}/assets/lookupTable/{{id}}/lookupTableEntries"),
    ("dedupeHandlerSets", "dedupeRules", f"{REST}/assets/dedupeRule/{{id}}/handlerSets"),
    ("securityGroupUsers", "securityGroups", f"{REST}/system/security/group/{{id}}/users"),
    ("bulkCustomObjectFields", "bulkCustomObjects", f"{BULK}/customObjects/{{id}}/fields"),
]

# Contact activity types for /data/activities/contact/{id}/{type}
ACTIVITY_TYPES = ["emailSend", "emailOpen", "emailClickThrough", "emailSubscribe",
                  "emailUnsubscribe", "formSubmit", "webVisit", "pageView", "campaignMembership"]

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
HTML_RE = re.compile(r"<\s*[a-zA-Z!/][^>]*>")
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
        q = urllib.parse.urlencode(
            [(k, self._text(v)) for k, v in urllib.parse.parse_qsl(p.query, keep_blank_values=True)])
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
        out, pos = [], 0
        for m in HTML_RE.finditer(s):
            out.append(self._html_text(s[pos:m.start()]))
            out.append(self._tag(m.group(0)))
            pos = m.end()
        out.append(self._html_text(s[pos:]))
        return self._remember(s, "".join(out))

    def _html_text(self, t: str) -> str:
        if not t.strip():
            return t
        # keep entities and Eloqua merge tokens like ~~eloqua..type=emailfield..~~ shape
        parts = re.split(r"(&[#\w]+;|~~[^~]*~~)", t)
        return "".join(p if i % 2 else self.text(p) for i, p in enumerate(parts))

    def _tag(self, tag: str) -> str:
        if tag.startswith("<!--"):
            return "<!-- -->"
        if re.match(r"<\s*(style|script)\b", tag, re.I):
            return tag
        def attr(m: re.Match) -> str:
            name, q, val = m.group(1), m.group(2), m.group(3)
            if name.lower() in ("href", "src", "action", "background"):
                val = URL_RE.sub(lambda u: self.url(u.group(0)), val)
                val = EMAIL_RE.sub(lambda e: self.email(e.group(0)), val)
            elif name.lower() in ("alt", "title", "value", "placeholder", "content", "data-name"):
                val = self.text(val)
            return f"{name}={q}{val}{q}"
        return re.sub(r"([\w:-]+)=([\"'])(.*?)\2", attr, tag)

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

    def epoch(self, s: str) -> str:
        return str(int(s) - self.date_shift)

    # -- tree walk --------------------------------------------------------
    PERSON_KEYS = re.compile(
        r"(firstName|lastName|fullName|userName|UserName|loginName|senderName|replyToName|"
        r"company|accountName|address|Address|city|City|province|zip|postal|Postal|title$|"
        r"salutation|createdBy$|updatedBy$|ownedBy|owner)", re.I)

    def value(self, key: str, v, schema: bool):
        if v is None or isinstance(v, bool):
            return v
        if isinstance(v, dict):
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
            return v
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

def first_id(data) -> str | None:
    if isinstance(data, dict):
        els = data.get("elements") or data.get("items")
        if isinstance(els, list) and els and isinstance(els[0], dict):
            v = els[0].get("id") or els[0].get("uri")
            if isinstance(v, str) and v.startswith("/"):
                v = v.rstrip("/").split("/")[-1]
            return str(v) if v is not None else None
    return None


def find_contact_id(samples: dict) -> str | None:
    """Look for a real contactId inside raw responses (kept in memory only)."""
    def walk(o):
        if isinstance(o, dict):
            for k, v in o.items():
                if k in ("contactId", "ContactId") and v not in (None, "", "0"):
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
    for data in samples.values():
        r = walk(data)
        if r:
            return r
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

    def take(name: str, path: str, params: dict | None = None, schema: bool = False) -> None:
        status, data = api.get(path, params)
        raw[name] = data
        entry = {"name": name, "path": re.sub(r"/\d+(?=/|$)", "/{id}", path), "params": params or {},
                 "status": status, "ok": status == 200}
        if status == 200 and data is not None:
            safe = anon.value("", data, schema or name in SCHEMA_ENDPOINTS or
                              name.replace("Item", "") in SCHEMA_ENDPOINTS)
            (out / f"{name}.json").write_text(json.dumps(safe, indent=2, ensure_ascii=False), encoding="utf-8")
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

    lp = {"count": a.count, "depth": "complete"}
    print("Lists and items")
    for name, lpath, ipath in LISTS:
        take(name, lpath, lp if lpath.startswith(REST) else {"limit": a.count})
        fid = first_id(raw.get(name))
        if ipath and fid:
            take(f"{name}Item", ipath.replace("{id}", urllib.parse.quote(fid)), {"depth": "complete"})

    print("\nSingle calls")
    for name, path in SINGLES:
        take(name, path, {"count": a.count, "depth": "complete"} if path.endswith("contents") else {"depth": "complete"})

    print("\nChild records")
    for name, parent, path in CHILDREN:
        fid = first_id(raw.get(parent))
        if not fid:
            print(f"  skip  {name:<30} (no {parent} found)")
            continue
        params = {"limit": a.count} if path.startswith(BULK) else {"count": a.count, "depth": "complete"}
        take(name, path.replace("{id}", urllib.parse.quote(fid)), params)

    cid = a.contact_id or find_contact_id(raw)
    print("\nContact")
    if cid:
        take("contactItem", f"{REST}/data/contact/{cid}", {"depth": "complete"})
        take("contactMembership", f"{REST}/data/contact/{cid}/membership")
        end = int(time.time())
        for t in ACTIVITY_TYPES:
            take(f"activity_{t}", f"{REST}/data/activities/contact/{cid}/{t}",
                 {"startDate": end - 365 * 86400, "endDate": end, "count": a.count})
    else:
        print("  skip  no contact id found; pass --contact-id to sample contact activities")

    # Leak check: no original replaced value may appear in any written file.
    print("\nChecking the output for leftovers...")
    leaks = 0
    originals = sorted((o for o in anon.replaced if len(o) >= 5), key=len, reverse=True)
    for f in sorted(out.glob("*.json")):
        txt = f.read_text(encoding="utf-8")
        for o in originals:
            if o in txt and len(o) < 400:
                leaks += 1
                print(f"  LEFTOVER in {f.name}: {o[:60]!r}")
                break
        for e in EMAIL_RE.findall(txt):
            if not e.lower().endswith(".example"):
                leaks += 1
                print(f"  REAL-LOOKING EMAIL in {f.name}: {e}")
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
