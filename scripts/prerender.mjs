/*
 * Copyright (C) Ascensio System SIA, 2009-2026
 *
 * This program is a free software product. You can redistribute it and/or
 * modify it under the terms of the GNU Affero General Public License (AGPL)
 * version 3 as published by the Free Software Foundation, together with the
 * additional terms provided in the LICENSE file.
 *
 * This program is distributed WITHOUT ANY WARRANTY; without even the implied
 * warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. For
 * details, see the GNU AGPL at: https://www.gnu.org/licenses/agpl-3.0.html
 *
 * You can contact Ascensio System SIA by email at info@onlyoffice.com
 * or by postal mail at 20A-6 Ernesta Birznieka-Upisha Street, Riga,
 * LV-1050, Latvia, European Union.
 *
 * The interactive user interfaces in modified versions of the Program
 * are required to display Appropriate Legal Notices in accordance with
 * Section 5 of the GNU AGPL version 3.
 *
 * No trademark rights are granted under this License.
 *
 * All non-code elements of the Program, including illustrations,
 * icon sets, and technical writing content, are licensed under the
 * Creative Commons Attribution-ShareAlike 4.0 International License:
 * https://creativecommons.org/licenses/by-sa/4.0/legalcode
 *
 * This license applies only to such non-code elements and does not
 * modify or replace the licensing terms applicable to the Program's
 * source code, which remains licensed under the GNU Affero General
 * Public License v3.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Writes every standalone page as static HTML into dist/, after `vite build` and
 * `vite build --ssr`: the catalog home and category pages, one page per template,
 * form-submit, the editor shell, 404.html, sitemap.xml and robots.txt. Each page
 * carries its own head (the website's title, description, canonical, hreflang, og)
 * and the state the browser compares before reusing the HTML.
 *
 * Paths are the website's: `/<slug>`, `/<locale>/<slug>`, written as
 * `<path>/index.html`; the host maps `/x` to `/x/index.html` and serves 404.html.
 *
 * Env: EMBED_DATA_URL (catalogs, as in the build), EMBED_DATA_DIR (read the
 * catalogs from disk instead, for tests), EMBED_PUBLIC_URL (the site's origin, for
 * canonicals and the sitemap; default https://templates.onlyoffice.com).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist");
const LOCALES_DIR = path.join(ROOT, "public", "locales");
const LOCALES = ["en", "ar", "de", "es", "fr", "it", "ja", "pt", "zh"];
const RTL = new Set(["ar"]);
const PRODUCTION_HOST = "templates.onlyoffice.com";

const SITE = (
  process.env.EMBED_PUBLIC_URL || `https://${PRODUCTION_HOST}`
).replace(/\/+$/, "");
const DATA_URL = (
  process.env.EMBED_DATA_URL || "https://static-oforms.onlyoffice.com/data"
).replace(/\/$/, "");
const DATA_DIR = process.env.EMBED_DATA_DIR;

const m = await import(path.join(ROOT, "dist-ssr", "entry-server.js"));
// The build's index.html is the template, and the en home page then overwrites it:
// kept aside so a second run does not build pages from a page.
const SHELL = path.join(ROOT, "dist-ssr", "shell.html");
let shell = fs.readFileSync(path.join(DIST, "index.html"), "utf8");
if (shell.includes('id="embed-state"')) shell = fs.readFileSync(SHELL, "utf8");
else fs.writeFileSync(SHELL, shell);
const dataVersion =
  shell.match(/name="embed-data-version" content="([^"]*)"/)?.[1] ?? "dev";
m.configureEnv({ mode: "standalone", dataVersion, base: `${SITE}/` });

const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));

// Vite's manifest names each lazy chunk's CSS. Kept aside like the shell, and out of
// dist/ so it is not uploaded.
const MANIFEST = path.join(ROOT, "dist-ssr", "client-manifest.json");
const builtManifest = path.join(DIST, ".vite", "manifest.json");
if (fs.existsSync(builtManifest)) {
  fs.copyFileSync(builtManifest, MANIFEST);
  fs.rmSync(path.join(DIST, ".vite"), { recursive: true });
}
const manifest = readJson(MANIFEST);
const cssOf = (...entries) =>
  entries
    .flatMap((entry) => manifest[entry]?.css ?? [])
    .map((file) => `/${file}`);
const links = (files) =>
  files.map((href) => `<link rel="stylesheet" href="${href}" />`).join("");

// The prerendered HTML holds the site header, footer and announce line, whose CSS is
// in lazy chunks: without it they paint unstyled until the chunks arrive. Written
// while <head> is parsed, so it blocks the first paint like any stylesheet, and only
// opened directly: in a frame or Desktop that branch never runs and nothing loads.
const SITE_STYLES = `<script>if ("standalone" in document.documentElement.dataset) document.write(${JSON.stringify(
  links(cssOf("src/site/Site.tsx", "src/site/Announce.tsx")),
)});</script>`;
// Pages only ever shown opened directly load their own chunk's CSS plainly.
const PAGE_STYLES = {
  template: links(cssOf("src/components/TemplatePage/TemplatePage.tsx")),
  "form-submit": links(
    cssOf("src/components/FormSubmitPage/FormSubmitPage.tsx"),
  ),
  editor: links(cssOf("src/components/EditorPage/EditorPage.tsx")),
};
const strings = (locale, ns) => {
  try {
    return readJson(path.join(LOCALES_DIR, locale, `${ns}.json`));
  } catch {
    return {};
  }
};

async function loadRecords(locale) {
  if (DATA_DIR) return readJson(path.join(DATA_DIR, `${locale}.json`));
  const response = await fetch(`${DATA_URL}/${locale}.json?v=${dataVersion}`);
  if (!response.ok) throw new Error(`${locale}.json: HTTP ${response.status}`);
  return response.json();
}

// ---- head ----------------------------------------------------------------

const escape = (value) =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

// The website's canonical: no trailing slash, `en` unprefixed.
const urlOf = (pathname) => `${SITE}${pathname === "/" ? "" : pathname}`;

// The website's favicons, copied below.
const FAVICONS = [
  ["icon", "16x16", "favicon.png", "image/png"],
  ["icon", "32x32", "favicon32.png", "image/png"],
  ["icon", "64x64", "favicon64.png", "image/png"],
  ["icon", "96x96", "favicon.ico", "image/x-icon"],
  ["apple-touch-icon", "150x150", "apple150.png", "image/png"],
].map(
  ([rel, sizes, file, type]) =>
    `<link rel="${rel}" sizes="${sizes}" href="/images/logo/favicons/${file}" type="${type}" />`,
);

// `alternates`: the locales that have this page, and its path after the prefix.
function head({ title, description, pathname, noindex, alternates }) {
  const tags = [`<title>${escape(title)}</title>`, ...FAVICONS];
  if (description)
    tags.push(`<meta name="description" content="${escape(description)}" />`);
  tags.push('<meta name="google" content="notranslate" />');
  if (noindex) {
    tags.push('<meta name="robots" content="noindex, follow" />');
  } else {
    const canonical = urlOf(pathname);
    tags.push(
      '<meta name="robots" content="max-snippet:-1, max-image-preview:large" />',
      `<link rel="canonical" href="${canonical}" />`,
      '<meta property="og:type" content="website" />',
      `<meta property="og:title" content="${escape(title)}" />`,
      ...(description
        ? [
            `<meta property="og:description" content="${escape(description)}" />`,
          ]
        : []),
      `<meta property="og:url" content="${canonical}" />`,
      `<meta property="og:image" content="${SITE}/images/logo/logo-325x325.jpg" />`,
    );
  }
  // The website's rule: hreflang only where at least two locales have the page.
  if (alternates && alternates.locales.length >= 2) {
    const { locales, slug } = alternates;
    for (const locale of locales) {
      tags.push(
        `<link rel="alternate" hreflang="${locale}" href="${urlOf(m.catalogPath(locale, slug))}" />`,
      );
    }
    if (locales.includes("en")) {
      tags.push(
        `<link rel="alternate" hreflang="x-default" href="${urlOf(m.catalogPath("en", slug))}" />`,
      );
    }
  }
  return tags.join("\n    ");
}

// ---- page assembly -------------------------------------------------------

const PRELOAD = /\s*<script id="catalog-preload">[\s\S]*?<\/script>/;

function html({ locale, headTags, markup = "", state, preload, kind }) {
  let out = shell
    .replace(
      "<!-- prerender: chunk styles -->",
      SITE_STYLES + (PAGE_STYLES[kind] ?? ""),
    )
    .replace(
      /<html lang="[^"]*">/,
      `<html lang="${locale}" dir="${RTL.has(locale) ? "rtl" : "ltr"}">`,
    )
    .replace(/<title>[^<]*<\/title>/, headTags);
  if (!preload) out = out.replace(PRELOAD, "");
  const stateTag = state
    ? `<script type="application/json" id="embed-state">${JSON.stringify(state).replace(/</g, "\\u003c")}</script>`
    : "";
  return out.replace(
    '<div id="root"></div>',
    `<div id="root">${markup}</div>${stateTag}`,
  );
}

const written = [];
function write(pathname, content) {
  const file =
    pathname === "/"
      ? path.join(DIST, "index.html")
      : path.join(DIST, pathname, "index.html");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  written.push(pathname);
}

// ---- pages ---------------------------------------------------------------

const started = performance.now();
const catalogs = {};
for (const locale of LOCALES)
  catalogs[locale] = m.toTemplates(await loadRecords(locale));

const categoryLocales = new Map();
for (const locale of LOCALES) {
  for (const category of new Set(
    catalogs[locale].map((t) => t.meta.category),
  )) {
    categoryLocales.set(category, [
      ...(categoryLocales.get(category) ?? []),
      locale,
    ]);
  }
}

const homeQuery = (locale, category = "") => ({
  q: "",
  type: m.defaultType(),
  category,
  purpose: "",
  page: 1,
  locale,
  lang: "",
});

const sitemap = [];
const toLastmod = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? undefined
    : date.toISOString().slice(0, 10);
};
const latest = (dates) => dates.filter(Boolean).sort().at(-1);

for (const locale of LOCALES) {
  const catalog = catalogs[locale];
  const main = strings(locale, "main");
  const categories = [...new Set(catalog.map((t) => t.meta.category))];
  const lastmodOf = (list) => latest(list.map((t) => toLastmod(t.updated)));
  const localeEntries = [];

  // Home: the start page, its cards from the full catalog the browser also loads.
  {
    const page = { kind: "catalog", query: homeQuery(locale), catalog };
    const pathname = m.catalogPath(locale);
    write(
      pathname,
      html({
        locale,
        headTags: head({
          title: main.PageTitle,
          description: main.PageDescription,
          pathname,
          alternates: { locales: LOCALES, slug: "" },
        }),
        markup: await m.renderPage(page),
        state: { key: m.pageKey(page) },
        preload: true,
      }),
    );
    sitemap.push({ loc: urlOf(pathname), lastmod: lastmodOf(catalog) });
  }

  for (const category of categories) {
    const page = {
      kind: "catalog",
      query: homeQuery(locale, category),
      catalog,
    };
    const pathname = m.catalogPath(locale, category);
    const seo =
      strings(locale, "category-seo")[category] ??
      strings("en", "category-seo")[category] ??
      {};
    const name = strings(locale, "embed").CategoryNames?.[category] ?? category;
    write(
      pathname,
      html({
        locale,
        headTags: head({
          title: seo.title || name,
          description: seo.description,
          pathname,
          alternates: {
            locales: categoryLocales.get(category),
            slug: category,
          },
        }),
        markup: await m.renderPage(page),
        state: { key: m.pageKey(page) },
        preload: true,
      }),
    );
    localeEntries.push({
      loc: urlOf(pathname),
      lastmod: lastmodOf(catalog.filter((t) => t.meta.category === category)),
      path: pathname,
    });
  }

  for (const template of catalog) {
    const { meta } = template;
    const page = {
      kind: "template",
      slug: meta.slug,
      template,
      lang: locale,
      locale,
      categories,
    };
    const pathname = m.templatePath(template, locale, locale);
    write(
      pathname,
      html({
        locale,
        kind: "template",
        headTags: head({
          title: `${meta["seo-title"] || meta["card-title"]} | ONLYOFFICE`,
          description: meta["seo-description"] || meta["card-text"],
          pathname,
        }),
        markup: await m.renderPage(page),
        state: { key: m.pageKey(page), template, categories },
      }),
    );
    localeEntries.push({
      loc: urlOf(pathname),
      lastmod: toLastmod(template.updated),
      path: pathname,
    });
  }

  // The website lists categories then templates, each sorted by path.
  sitemap.push(...localeEntries.sort((a, b) => a.path.localeCompare(b.path)));

  {
    const page = { kind: "form-submit", locale };
    const pathname =
      locale === "en" ? "/form-submit" : `/${locale}/form-submit`;
    const fs_ = strings(locale, "form-submit");
    write(
      pathname,
      html({
        locale,
        kind: "form-submit",
        headTags: head({
          title: fs_.PageTitle,
          description: fs_.PageDescription,
          pathname,
          noindex: true,
        }),
        markup: await m.renderPage(page),
        state: { key: m.pageKey(page) },
      }),
    );
  }
}

// The editor is built empty: what it opens comes from its query string.
write(
  "/editor",
  html({
    locale: "en",
    kind: "editor",
    headTags: head({ title: "ONLYOFFICE", pathname: "/editor", noindex: true }),
  }),
);

// One 404 for every unknown path: the template page's own "not found".
{
  const page = {
    kind: "template",
    slug: "",
    template: null,
    lang: "en",
    locale: "en",
  };
  fs.writeFileSync(
    path.join(DIST, "404.html"),
    html({
      locale: "en",
      kind: "template",
      headTags: head({
        title: strings("en", "error").PageTitle,
        description: strings("en", "error").PageDescription,
        pathname: "/404",
        noindex: true,
      }),
      markup: await m.renderPage(page),
      // No key: the HTML is not reused, but the browser knows not to look the slug up.
      state: { template: null },
    }),
  );
}

// The website's files that outlive it: og:image and Google's site verification.
const FAVICON_FILES = [
  "favicon.png",
  "favicon32.png",
  "favicon64.png",
  "favicon.ico",
  "apple150.png",
];
for (const file of [
  "images/logo/logo-325x325.jpg",
  "googlec2ede997a667e5c7.html",
  ...FAVICON_FILES.map((name) => `images/logo/favicons/${name}`),
]) {
  fs.mkdirSync(path.dirname(path.join(DIST, file)), { recursive: true });
  fs.copyFileSync(path.join(ROOT, "public", file), path.join(DIST, file));
}

// ---- sitemap.xml, robots.txt ---------------------------------------------

fs.writeFileSync(
  path.join(DIST, "sitemap.xml"),
  [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...sitemap.map(
      ({ loc, lastmod }) =>
        `  <url>\n    <loc>${escape(loc)}</loc>${lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : ""}\n  </url>`,
    ),
    "</urlset>",
    "",
  ].join("\n"),
);

// The website's rules; anything but the production host is not to be indexed.
const host = new URL(SITE).hostname.replace(/^www\./, "");
const PRIVATE = ["/editor", "/searchresult"];
const STATE_PARAMS = [
  "sort",
  "lang",
  "countries-opened",
  "categories-expanded",
  "categories-opened",
];
fs.writeFileSync(
  path.join(DIST, "robots.txt"),
  host !== PRODUCTION_HOST
    ? "User-agent: *\nDisallow: /\n"
    : [
        "User-agent: *",
        "Disallow: /api/",
        ...LOCALES.flatMap((locale) =>
          PRIVATE.map((page) => (locale === "en" ? page : `/${locale}${page}`)),
        ).flatMap((page) => [`Disallow: ${page}$`, `Disallow: ${page}?`]),
        ...STATE_PARAMS.flatMap((param) => [
          `Disallow: /*?${param}=`,
          `Disallow: /*&${param}=`,
        ]),
        "",
        `Sitemap: ${SITE}/sitemap.xml`,
        "",
      ].join("\n"),
);

console.log(
  `[prerender] ${written.length} pages, ${sitemap.length} sitemap urls in ${Math.round(performance.now() - started)} ms`,
);
