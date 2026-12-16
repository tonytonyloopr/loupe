# Loupe

> **Loupe is a working codename.** The final product name is still to be decided.

A local, Finder-style browser for Oracle Eloqua. Type your company, username and password, then click through your instance column by column: endpoints, folders, records, details. Everything shows as lists and tables, and anything you see can be downloaded as CSV or JSON.

No scripts, no JSON, no squinting.

## Run it

```bash
pnpm install
pnpm dev
```

Open http://localhost:5173. Use **"Or look around with demo data"** to try it without an Eloqua login.

For a production build that runs as a plain Node server:

```bash
pnpm build
node build
```

## How it works

- **SvelteKit 3 + Svelte 5**, GSAP for motion, no UI kit (the design system lives in `src/app.css`).
- **Your credentials never reach the browser.** The connect form posts to the local SvelteKit server, which calls `login.eloqua.com/id` to find your pod and keeps the auth header in server memory only, mapped to an httpOnly cookie. Nothing is written to disk. Disconnecting (or 8 idle hours) forgets it.
- **Every Eloqua call goes through `/api/eloqua/...`**, a proxy that only forwards `REST/2.0/...` and `Bulk/2.0/...` paths to your pod. Loupe uses Application API 2.0 and Bulk API 2.0 only. This also avoids CORS. It is read-only (GET).
- **Endpoints are data.** `src/lib/registry.ts` lists every endpoint with its list, item and related paths, and which envelope it uses. Adding an asset type is one entry.
- **Demo mode** (`src/lib/server/mock.ts`) answers with the same shapes as the real API (REST `{ elements, page, pageSize, total }`, Bulk `{ items, totalResults, hasMore }`), checked against a live instance's samples, so the UI code is identical either way.

## Layout

```
src/
  app.css                     design tokens and shared styles
  lib/
    registry.ts               every endpoint, as data
    strip.svelte.ts           the Finder column strip (open, truncate, back)
    api.svelte.ts             browser client for the proxy
    server/session.ts         in-memory sessions
    server/eloqua.ts          pod discovery and the proxied call
    server/mock.ts            demo data
    components/
      Column.svelte           column wrapper, picks the component by kind
      columns/*.svelte        Home, AssetList, AssetDetail, Emails, Contacts, Info
      Fields.svelte           renders any Eloqua object as tables
  routes/
    +page.svelte              connect screen, top bar, strip, breadcrumb bar
    api/session/+server.ts    connect, status, disconnect
    api/eloqua/[...path]/     the proxy
```

## Sampling your instance's real response shapes

`tools/eloqua_sampler.py` samples everything Loupe needs in one run and saves **anonymized** copies of the responses, so the UI can be built against real structures without sharing real data:

- **Application API 2.0:** every asset, folder tree, related record, user, visitor, contact, account and contact activity.
- **Bulk API 2.0:** every definition and item, the data already on existing export definitions, and the details, logs, data and rejects of the last few finished syncs.
- **Reporting API (OData):** every subject area in Oracle's reference (ActivityDetails, AccountActivity, CampaignAnalysis, CampaignExternalActivity, FormSubmission, LandingPageAnalysis, OpportunityAnalysis), each entity with a single record and its related collections.
- **Read-only searches:** contacts and accounts by ID, visitors by GUID, SMS subscription status by phone number (POST with Eloqua's `SEARCH` override; they only read).
- **Bulk export data:** contacts, accounts, custom objects, events, campaign responses and every activity type.

The endpoint list follows Oracle's [REST endpoint reference](https://docs.oracle.com/en/cloud/saas/marketing/eloqua-rest-api/rest-endpoints.html); 1.0 endpoints are not used. Endpoints your account cannot use (403) or your instance does not have (404) are recorded in `manifest.json` and skipped.

```bash
pip install faker            # optional, nicer fake values
python3 tools/eloqua_sampler.py
```

- Asks for company, username and password at runtime. The password is never saved.
- Never creates, changes or deletes anything on your instance, with one exception: Bulk export rows only exist after an export definition is created and synced, so the script creates small temporary definitions (at most 25 fields and 10 rows each, 7 days of activity) and syncs them. They use Eloqua's own auto-delete, set to one hour; the script itself never deletes anything. `--no-exports` skips this part. The HTTP client refuses any other write before it is sent.
- Looks for real records instead of stopping at the first item: it tries up to `--tries` parents (default 15) until one has submissions, records, registrants or folder contents, keeps up to 3 items per type that show different content (raw and responsive emails, different canvas steps), and tries several contacts per activity type. `--contact-id` points it at a contact you know has activity.
- Anonymizes in memory before writing anything. Keys, nesting, types, booleans and enum values (`type`, `depth`, `currentStatus`, ...) stay real; names, emails, phones, text, URLs, HTML text, IDs and dates are replaced.
- The same real value always becomes the same fake value across all files, so IDs and references still match. The mapping uses a random per-run secret and is never stored.
- Ends with a leak check that searches the output for any original value it replaced, and writes `manifest.json` with each endpoint's status.

Output goes to `./eloqua-samples/` (git-ignored). Skim it before sharing.

## Milestones

| | Scope | Status |
|---|---|---|
| **M1** | Connect, Finder columns, every 2.0 asset type with related records (form submissions, custom object records, event registrants, group members), folder trees, email preview (raw and responsive), campaign and program canvas, contact by ID with fields, lists and activity, Bulk 2.0 definitions | Done, tested in demo mode |
| **M2** | Bulk API exports: definition builder, sync job tracker, results table, download | Next |
| **M3** | Contact activity timeline, heatmap and funnel | Planned |
| **M4** | Reporting computed locally from Bulk exports | Planned |
| **M5** | Polish: saved views, keyboard navigation everywhere, mobile | Planned |

## Checked against a live instance

Response shapes come from anonymized samples of a real pod (`tools/eloqua_sampler.py`). Known limits of the 2.0 APIs:

- Application API 2.0 has no GET for listing or searching contacts. Loupe opens a contact by ID; browsing all contacts needs a Bulk export (M2).
- Images, option lists, shared lists and filters are only browsable through their folders (or the Bulk 2.0 definitions).
- Activities need a time range (`startAt`, `endAt`), so the Activity tab asks for one.
