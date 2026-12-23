# ONLYOFFICE Templates

## Overview

ONLYOFFICE Templates is a free collection of ready-made document templates and fillable PDF forms. It helps people start from a professional layout instead of a blank page — contracts, invoices, resumes, planners, reports and more, ready to download or fill out online in ONLYOFFICE editors.

## About the Project

The [templates.onlyoffice.com](https://templates.onlyoffice.com) website hosts the template catalogue, including:

- Thousands of templates for documents, spreadsheets, presentations, and PDF forms
- Browsing by category, purpose, and file type
- Search across the whole library
- Template pages with previews, descriptions, and downloads

## Key Features

- Four template types — DOCX, XLSX, PPTX, and fillable PDF forms
- Nine languages — English, French, German, Spanish, Portuguese, Italian, Japanese, Chinese, and Arabic, each with its own template set
- Browsing by type, purpose, and category
- Fill out online — open any PDF form directly in ONLYOFFICE editors
- The same catalog runs inside ONLYOFFICE Desktop's start page

## How it is built

One static app (Vite + React 19 + TypeScript) serves templates.onlyoffice.com, opened
directly, and the catalog that ONLYOFFICE Desktop's start page loads in an iframe, so
it ships without a desktop release. Every page is prerendered at build time, and the
daily DocSpace sync rebuilds them all. A Lambda (`server/`) and a CloudFront Function
answer the API that installed Desktop and DocSpace versions and Document Server still
call.
`public/` holds the strings, images and fonts. It replaced a Next.js site.

## Develop

```bash
npm install
npm run dev      # http://localhost:5173/ar  — 0.16 MB vs 1.6 MB for en, and RTL
npm run build
```

`/editor` needs the API as well: Vite proxies `/api` to `server/index.ts` on port
30000 (`API_URL` to point elsewhere). Run it beside `npm run dev` with
`DOCSERVICE_SECRET` in `server/.env`, and `DOCSERVICE_URL` for `npm run dev`:

```bash
npm run build:server && npm run server
```

## Query parameters

| Param | Meaning |
|---|---|
| `q` | search term (substring on the template name), set by the host |
| `type` | one of `docx,xlsx,pptx,pdf` — omitted is the start page, a row per format |
| `only` | one of `docx,xlsx,pptx,pdf` — the only type shown: wins over `type`, and the tabs are hidden, so search, categories and `openTemplate` stay within it |
| `purpose` | one of `business`, `personal` — omitted is both |
| `category` | one category slug, e.g. `contracts-legal` |
| `locale` | page language: `ar de en es fr it ja pt zh` |
| `lang` | catalog language, same values — omitted follows `locale` |

Opened directly, the page uses the website's paths instead (`src/route.ts`):

| Path | Page |
|---|---|
| `/`, `/<locale>` | the catalog in that language (`en` has no prefix) |
| `/<category>`, `/<locale>/<category>` | the catalog with that category picked |
| `/<slug>`, `/<locale>/<slug>` | a template's page; the prefix is the template's language, and `?lang=` the page's when it differs |

There, the path wins over `?locale=` and `?category=`, which old links still carry,
and the first filter change moves them into the path.

The grid shows **one file type at a time** — no template exists in two formats,
so the tabs partition the catalog rather than filter it. `?type=` pins the
opening tab.

An unknown `type` falls back to the start page, an unknown `purpose` to both.

Search is scoped to the active tab, and switching tab keeps the term.

The page's language and the catalog's are separate. `locale` (UI strings,
direction, dates) resolves `?locale=` → `RendererProcessVariable.lang` → `en`
and is never stored. The Language button picks `lang` — which catalog loads, so
only template names and descriptions — and resolves `?lang=` →
`localStorage.lang` → `locale`. Storage being blocked costs the memory, nothing
else.

The host drives the page language with `?locale=` or a `locale` message, and can
pin the catalog with `?lang=`. None of these is stored.

There is no sort control and no `?sort=` — the grid is always newest first.

Desktop's light/dark comes from `RendererProcessVariable.theme.type`, read in
`index.html` before the first paint; a live switch arrives as a `theme` message.
Colours are CSS custom properties — see `src/styles/tokens.css`.

## Opened directly

Top-level and outside Desktop (`index.html` sets `data-standalone`), the page
adds the website's announce line, header and footer —
`OOAdventAnnounce`/`OOHeader`/`OOFooter` from
`onlyoffice-react-ui-kit`, with `next/link` and `next/router` aliased to stand-ins
in `src/site/` — and the whole document scrolls. They load as a separate chunk,
so a framed page never fetches them. Their links point at `SITE_URL`
(default `https://www.onlyoffice.com`).

Google Tag Manager (`GTM-5NW47TX`) loads from `index.html` on these pages only,
under Consent Mode: everything but the necessary storage is denied until the visitor
chooses in the cookie banner (`src/site/Cookies.tsx`), and a stored choice
(`cookie_preferences`, one year) is replayed before GTM starts. The banner follows
www.onlyoffice.com's, with its country from `SITE_URL/api/ip-geolocation`, and
is not shown on the editor and form-submit pages.

`/editor?lang=<ui>&formlang=<template's language>&filename=<slug>` fills a template
online, as the website's "Fill out" did. The page loads Document Server's `api.js`
from `DOCSERVICE_URL` (set at build time) and asks the API for the config
(`/api/editor-config`, see "API"), which signs it with the Document Server's JWT
secret: the secret never reaches the browser. Without either the page says the
template could not be loaded, so a host without the API (Cloudflare Pages) cannot
open the editor.

## Host bridge

Cross-origin (host `file://`, page `https://`), so the page cannot reach
anything of the host's — `window.parent.…`, its DOM, its custom properties.
Its own globals are another matter: Desktop injects `AscDesktopEditor` into this
frame, so `openTemplate` is called natively and the message is only the
fallback. `desktopVars.ts` is the one file that touches it.

- **page → host:** `{type:"ready"}`, `{type:"openTemplate", url, name, ext}` (`ext`: `docx`, `xlsx`, `pptx` or `pdf`)
- **host → page:** `{type:"theme", value:"light"|"dark"}`, `{type:"locale", value}`

Inbound origins are checked against `HOST_ORIGINS` (default
`null,file://,onlyoffice://plugin` — a `file://` host reports origin `"null"`).

> Desktop grants this frame all 197 native methods, which it arguably should
> not. `openTemplate` is the only one used, and it stays behind the boolean in
> `desktopVars.ts` so nothing else can come to depend on it.

## Data

The catalogs live outside the deploy, in the bucket the DocSpace sync writes:
`data/<locale>.json`, one record per template file:
`{path, id, version, updated, size, pages, meta}`, with `meta` holding the
catalog properties (`slug`, `category`, `card-title`, `description`, `added`).
The file is `files/<path>`, its card `images/<path without ext>.card.webp`.
At runtime one locale is fetched from `DATA_URL` (default
`https://static-oforms.onlyoffice.com/data`) as `<locale>.json?v=<stamp>` and
converted to templates in `src/data.ts`. All of it is immutable: files and images
carry their DocSpace `?v=<version>`, the catalogs the `embed-data-version` meta tag
in `index.html`, so no request is needed to learn it. The deploy stamps the
newest catalog's upload time (`DATA_TIME`), and each sync rewrites that
tag in the deployed `index.html`; a local build stamps its own time.

## API

What installed clients and Document Server still call, behind the site's CloudFront:

| Route | Caller | Answered by |
|---|---|---|
| `/dashboard/api/oforms` | Desktop 9.0–9.4 (Strapi v4 shape) | Lambda |
| `/dashboard/v2/api/*`, `/api/strapi/*` | DocSpace 4.0 (Strapi v5 shape) | Lambda |
| `/api/upload` | DocSpace "Submit to gallery" | CloudFront Function |
| `/api/editor-callback` | Document Server, after a fill-only session | CloudFront Function |
| `/api/editor-config` | the editor page (`/editor`) | Lambda |

`server/lambda.ts` is the Lambda (Function URL, Node 24): it answers the Strapi routes
from the catalogs in the bucket, re-read every 10 minutes, with the Next site's
answers byte for byte. Answers carry Strapi's 3-day `Cache-Control` for the clients,
but CloudFront keeps them 10 minutes at most, so a sync reaches old Desktop and
DocSpace within 20. `npm run build:lambda` bundles it into `dist-server/index.mjs`
(no dependencies; handler `index.handler`). Env: `TEMPLATES_URL` (the bucket;
default `https://static-oforms.onlyoffice.com`), `DOCSERVICE_SECRET_ARN`.

`/api/editor-config?filename=<slug>&lang=<template's language>&locale=<editor's
language>` (`server/editor.ts`) answers the editor page with the Document Server
config of a catalog template, fill-only, with a fresh document key, and signed (HS256)
with the Document Server's JWT secret; `no-store`. The secret is read from Secrets
Manager (`DOCSERVICE_SECRET_ARN`, with the SDK the Lambda runtime ships) once per
instance; locally `DOCSERVICE_SECRET` gives it. Without it the route answers 503 and
the Strapi routes go on. The callback goes to the origin the page was opened at, which
`cloudfront/api-request.js` passes as `x-site-origin` (locally: `PUBLIC_URL`, else
`http://` and the Host the request came with, which only localhost may be).

`cloudfront/api-request.js` is the viewer-request function on the `/api/*` behavior:
it answers the two POSTs, whose answers never change, so they never reach the
Lambda, whose origin access control would want a signed body and whose payload limit
is 6 MB. On everything else it sets `x-site-origin` from Host, which the Lambda does
not get.

The Lambda, its Function URL and origin access control, both CloudFront Functions
and the whole distribution of each stand are defined in the private infrastructure
repository (`templates_onlyoffice`), which publishes `cloudfront/*.js` from a pinned
commit of this repository. On `develop` and `master`, Jenkins (`.jenkins/`) builds the
bundle and updates the Lambda's code (`aws lambda update-function-code`).
`server/index.ts` serves the same handler with `node:http` and answers the two POSTs
itself, to run the API locally (`npm run build:server`, then `npm run server` on port
30000; env `PORT`, `TEMPLATES_URL`, `PUBLIC_URL` for the upload answer and the
editor's callback, read from `server/.env` when present).

## Deploy

S3 behind CloudFront is production, Cloudflare Pages is for testing.

`npm run prerender` builds the app (`vite build`), its server bundle
(`vite build --ssr`) and then writes every standalone page into `dist/` with
`scripts/prerender.mjs`: the catalog home and category pages, one page per
template, form-submit, the editor shell, `404.html`, `sitemap.xml` and `robots.txt`,
each with the website's title, description, canonical and hreflang. ~3,500 pages in
~40 s. Env: `DATA_URL` (catalogs), `PUBLIC_URL` (the site's origin for
canonicals and the sitemap; only `templates.onlyoffice.com` gets an indexable
`robots.txt`), `DATA_DIR` (read catalogs from disk, for tests).

- **Jenkins** (`.jenkins/Jenkinsfile`), on `develop` and `master`: prerender in
  `node:24-alpine`, then `scripts/publish.sh`: assets immutable and never deleted on
  upload (pages cached at the edge or open in a tab still need their bundle; older
  than 30 days are pruned), pages `max-age=0, must-revalidate, s-maxage=31536000`,
  pages of removed templates deleted, every distribution in
  `cloud_front_distribution_id` invalidated (`/*`; `CF_DISTRIBUTION_ID` of
  `publish.sh` takes several IDs, space-separated). Then the API Lambda, then a CDN77
  purge where `cdn77_distribution_id` is set. The build needs no Document Server
  secret: each stand's Lambda signs the editor's config (see "API").
  - `develop` → templates.teamlab.info: `s3://content-templates.teamlab.info`, editor
    on `asc.docs.teamlab.info`.
  - `master` → templates.onlyoffice.com: `s3://content-templates.onlyoffice.com`, editor
    on `oforms.docs.onlyoffice.com`. Until the switch the live site is the Next app on
    EC2 behind `E18Y5OI4JS5NAJ` and CDN77; the job touches neither.
- **Templates**: `.github/workflows/sync-docspace.yml`: the DocSpace room to
  `files/`, `images/` and `data/` in the bucket, then the same prerender and publish,
  since every page carries catalog data. Daily from `master`, or by hand (a dry run
  by default).
- **By hand**: `.github/workflows/deploy-embed.yml` runs the same prerender and
  publish without a sync. Both workflows publish from `master` only, to the
  production stand in the Gitea variables `AWS_BUCKET_URL`
  (`s3://content-templates.onlyoffice.com`) and `CF_DISTRIBUTION_ID`
  (`ECUDW1V9SOEJ5`), which every branch shares; from another branch the sync only
  syncs the files. templates.teamlab.info gets new catalogs with its next Jenkins
  build.
- **CloudFront**: `cloudfront/viewer-request.js` is the viewer-request function of the
  default behavior (it maps `/x` to `/x/index.html`, removes trailing slashes,
  redirects `/en/<path>` to `/<path>`, and redirects the website's old paths under
  any language prefix), `/api/*` and `/dashboard/*` go to the API (see
  "API"), and 403 and 404 serve `/404.html` with status 404. The infrastructure
  repository sets all of it for both stands; the live distribution in front of the
  Next app (`E18Y5OI4JS5NAJ`) is still set by hand.
- Workflow settings: `AWS_BUCKET_URL`, `CF_DISTRIBUTION_ID` and `DOCSERVICE_URL`
  (`https://oforms.docs.onlyoffice.com`; a build without it fails), variables. The
  Document Server's JWT secret is the API's, in Secrets Manager (see "API").

### Cloudflare Pages

Direct upload with wrangler, same as `onlyoffice.github.io`. The Pages project
does **not** need to be connected to a git repo.

Ad hoc, from a local build:

```bash
PUBLIC_URL=https://<branch>.<project>.pages.dev npm run prerender
npx wrangler pages deploy dist --project-name=<project>
```

In CI: `.github/workflows/deploy-embed-cloudflare.yml`, by hand. Needs the secrets
`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_PROJECT_NAME`.
Non-production branches land as preview deployments with their own URLs.

`static/_headers` is copied into the output: hashed assets cached forever, pages
revalidated so a deploy takes effect immediately. Pages serves `<path>/index.html`
at `<path>/` (with a trailing slash), unlike CloudFront; fine for testing.

## Licensing

ONLYOFFICE Templates is released under the AGPLv3 license. See the source file headers for the full notice.

## Project info

Official website: [https://www.onlyoffice.com](https://www.onlyoffice.com)

Templates: [https://templates.onlyoffice.com](https://templates.onlyoffice.com)

## User feedback and support

If you face any issues or have questions about ONLYOFFICE, use the Issues section in this repository or visit our [official forum](https://community.onlyoffice.com).
