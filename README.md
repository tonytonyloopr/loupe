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
- **Every Eloqua call goes through `/api/eloqua/...`**, a proxy that only forwards `REST/x.y/...` and `Bulk/x.y/...` paths to your pod. This also avoids CORS. Milestone 1 is read-only (GET).
- **Endpoints are data.** `src/lib/registry.ts` lists every endpoint with its list and item paths. Adding an asset type is one entry.
- **Demo mode** (`src/lib/server/mock.ts`) answers with the same `{ elements, page, pageSize, total }` envelope as the real API, so the UI code is identical either way.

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

`tools/eloqua_sampler.py` is a read-only script that calls every Eloqua 2.0 GET endpoint (Application and Bulk metadata) on your instance and saves **anonymized** copies of the responses, so the UI can be built against real structures without sharing real data.

```bash
pip install faker            # optional, nicer fake values
python3 tools/eloqua_sampler.py
```

- Asks for company, username and password at runtime. The password is never saved.
- Sends GET requests only. Nothing on the instance is created or changed.
- Anonymizes in memory before writing anything. Keys, nesting, types, booleans and enum values (`type`, `depth`, `currentStatus`, ...) stay real; names, emails, phones, text, URLs, HTML text, IDs and dates are replaced.
- The same real value always becomes the same fake value across all files, so IDs and references still match. The mapping uses a random per-run secret and is never stored.
- Ends with a leak check that searches the output for any original value it replaced, and writes `manifest.json` with each endpoint's status.

Output goes to `./eloqua-samples/` (git-ignored). Skim it before sharing.

## Milestones

| | Scope | Status |
|---|---|---|
| **M1** | Connect, Finder columns, every Application API asset type (list, detail, tables, CSV/JSON), Emails with sandboxed preview, Contacts table with depth/count/sort/search | Done, tested in demo mode |
| **M2** | Bulk API exports: definition builder, sync job tracker, results table, download | Next |
| **M3** | Contact activity timeline, heatmap and funnel | Planned |
| **M4** | Reporting computed locally from Bulk exports | Planned |
| **M5** | Polish: saved views, keyboard navigation everywhere, mobile | Planned |

## Not yet verified against a live instance

Some paths were written from documentation and still need a check against a real pod. They are marked `verify: true` in `src/lib/registry.ts` and the Endpoint info column says so. In particular:

- Email folders: `REST/2.0/assets/email/folders` and `REST/2.0/assets/email/folder/{id}/contents`
- Programs, shared lists and shared filters
- Contact fields (`REST/1.0/assets/contact/fields`) and users (`REST/2.0/system/users`)

If one of them returns 404 on your instance, the column shows the error and the rest of the app keeps working.
