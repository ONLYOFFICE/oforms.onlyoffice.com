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
 * All non-code elements of the Product, including illustrations,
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
 */ import "./styles/tokens.css";
import "./styles/base.css";

import { lazy } from "react";
import { flushSync } from "react-dom";
import { createRoot, hydrateRoot } from "react-dom/client";
import { Root, pageKey, type IChrome, type IViews, type TPage } from "./Root";
import { configureEnv, isStandalone, readBrowserEnv } from "./env";
import { loadCatalog } from "./data";
import { initI18n, loadPageStrings } from "./i18n";
import { readQuery } from "./query";
import { isLocale, type Locale } from "./locale";
import { isCategory, parsePath } from "./route";
import type { ITemplate } from "./types";

// Separate chunks, fetched only standalone: Desktop never downloads them.
const site = () => import("./site/Site");
const chrome: IChrome = {
  Announce: lazy(() =>
    import("./site/Announce").then((m) => ({ default: m.SiteAnnounce })),
  ),
  Header: lazy(() => site().then((m) => ({ default: m.SiteHeader }))),
  Footer: lazy(() => site().then((m) => ({ default: m.SiteFooter }))),
};

// Written by the prerender next to the HTML it rendered.
interface IPrerendered {
  key: string;
  template?: ITemplate | null;
  categories?: string[];
}

function readPrerendered(): IPrerendered | null {
  const node = document.getElementById("embed-state");
  try {
    return node ? (JSON.parse(node.textContent ?? "") as IPrerendered) : null;
  } catch {
    return null;
  }
}

// Without a prerendered page (dev, or a different page): the catalog has both.
async function findTemplate(lang: Locale, slug: string) {
  try {
    const list = await loadCatalog(lang);
    return {
      template: list.find((item) => item.meta.slug === slug) ?? null,
      categories: [...new Set(list.map((item) => item.meta.category))],
    };
  } catch {
    return { template: null, categories: undefined };
  }
}

// The standalone pages are chunks of their own, with their strings in the page
// language only (every locale carries every key, so `en` would never be read);
// Desktop and the catalog never load them.
async function loadViews(page: TPage, locale: Locale): Promise<IViews> {
  if (page.kind === "catalog") {
    // Standalone, the heading is the category's; fetched beside the awaited catalog.
    if (isStandalone()) await loadPageStrings([locale], ["category-seo"]);
    return {};
  }
  const [views] = await Promise.all([
    page.kind === "template"
      ? import("./components/TemplatePage/TemplatePage").then((m) => ({
          Template: m.TemplatePage,
        }))
      : page.kind === "editor"
        ? import("./components/EditorPage/EditorPage").then((m) => ({
            Editor: m.EditorPage,
          }))
        : import("./components/FormSubmitPage/FormSubmitPage").then((m) => ({
            FormSubmit: m.FormSubmitPage,
          })),
    page.kind === "template"
      ? loadPageStrings([locale], ["form"])
      : page.kind === "form-submit"
        ? loadPageStrings([locale], ["form-submit"])
        : undefined,
  ]);
  return views;
}

// The prefix is the template's language; `?lang=` the page's when it differs.
function templatePage(slug: string, lang: Locale): TPage {
  const ui = new URLSearchParams(location.search).get("lang");
  return {
    kind: "template",
    slug,
    template: null,
    lang,
    locale: isLocale(ui) ? ui : lang,
  };
}

// The site's editor link: `?lang=` the interface, `?formlang=` the template's
// language when it differs, `?filename=` its slug.
function editorPage(): TPage {
  const params = new URLSearchParams(location.search);
  const ui = params.get("lang");
  const locale = isLocale(ui) ? ui : "en";
  const form = params.get("formlang");
  return {
    kind: "editor",
    filename: params.get("filename") ?? "",
    lang: isLocale(form) ? form : locale,
    locale,
  };
}

async function start(): Promise<void> {
  configureEnv(readBrowserEnv());

  // Standalone only: in a frame a card opens the modal and never links to a page.
  const path = isStandalone() ? parsePath(location.pathname) : null;
  const page: TPage =
    path?.slug === "editor"
      ? editorPage()
      : path?.slug === "form-submit"
        ? { kind: "form-submit", locale: path.locale ?? "en" }
        : path?.slug && !isCategory(path.slug)
          ? templatePage(path.slug, path.locale ?? "en")
          : { kind: "catalog", query: readQuery() };
  const locale = page.kind === "catalog" ? page.query.locale : page.locale;
  const lang =
    page.kind === "catalog"
      ? page.query.lang || locale
      : page.kind === "form-submit"
        ? locale
        : page.lang;
  await initI18n(locale);

  const container = document.getElementById("root");
  if (!container) {
    console.error("[oforms-embed] #root not found");
    return;
  }

  const prerendered = readPrerendered();
  const reuse = isStandalone() && prerendered?.key === pageKey(page);

  const views = loadViews(page, locale);

  if (page.kind === "template") {
    // The served file is this slug's page (or 404.html, whose state is a null
    // template), whatever `?lang=` says: its data stands even when its HTML cannot.
    const stored = prerendered?.template;
    if (stored === null || (stored && stored.meta.slug === page.slug)) {
      page.template = stored;
      page.categories = prerendered?.categories;
    } else {
      Object.assign(page, await findTemplate(lang, page.slug));
    }
  } else if (page.kind === "catalog" && isStandalone()) {
    // Preloaded by index.html; awaited so the first render already has the cards,
    // as the prerendered HTML does. On failure App shows its own error and retry.
    page.catalog = await loadCatalog(lang).catch(() => undefined);
  }

  const tree = <Root page={page} chrome={chrome} views={await views} />;
  // The editor page is built empty: it has nothing to reuse.
  if (
    reuse &&
    page.kind !== "editor" &&
    (page.kind !== "catalog" || page.catalog)
  ) {
    hydrateRoot(container, tree);
  } else {
    container.replaceChildren();
    const root = createRoot(container);
    // The content is committed before `data-relang` is removed; the site chrome
    // follows when its chunk arrives.
    flushSync(() => root.render(tree));
  }
  delete document.documentElement.dataset.relang;
  delete document.documentElement.dataset.boot;

  // A root of its own, after the page: the prerender never renders it, a frame never
  // loads it. The editor is full screen and form-submit a step inside DocSpace.
  if (isStandalone() && page.kind !== "editor" && page.kind !== "form-submit") {
    void Promise.all([
      import("./site/Cookies"),
      loadPageStrings([locale], ["common"]),
    ]).then(([{ Cookies }]) => {
      const node = document.body.appendChild(document.createElement("div"));
      createRoot(node).render(<Cookies />);
    });
  }
}

void start();
