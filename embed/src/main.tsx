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
import { createRoot, hydrateRoot } from "react-dom/client";
import { Root, pageKey, type IChrome, type TPage } from "./Root";
import { configureEnv, isStandalone, readBrowserEnv } from "./env";
import { loadCatalog } from "./data";
import { initI18n } from "./i18n";
import { readQuery } from "./query";
import type { Locale } from "./locale";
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
}

function readPrerendered(): IPrerendered | null {
  const node = document.getElementById("embed-state");
  try {
    return node ? (JSON.parse(node.textContent ?? "") as IPrerendered) : null;
  } catch {
    return null;
  }
}

async function findTemplate(lang: Locale, slug: string) {
  try {
    const list = await loadCatalog(lang);
    return list.find((item) => item.meta.slug === slug) ?? null;
  } catch {
    return null;
  }
}

async function start(): Promise<void> {
  configureEnv(readBrowserEnv());
  const query = readQuery();
  const lang = query.lang || query.locale;
  await initI18n(query.locale);

  const container = document.getElementById("root");
  if (!container) {
    console.error("[oforms-embed] #root not found");
    return;
  }

  const prerendered = readPrerendered();
  // Standalone only: in a frame a card opens the modal and never links here.
  const slug = isStandalone()
    ? new URLSearchParams(location.search).get("template")
    : null;

  const page: TPage = slug
    ? { kind: "template", slug, template: null, lang, locale: query.locale }
    : { kind: "catalog", query };
  const reuse = isStandalone() && prerendered?.key === pageKey(page);

  if (page.kind === "template") {
    page.template =
      reuse && prerendered?.template !== undefined
        ? prerendered.template
        : await findTemplate(lang, page.slug);
  } else if (isStandalone()) {
    // Preloaded by index.html; awaited so the first render already has the cards,
    // as the prerendered HTML does. On failure App shows its own error and retry.
    page.catalog = await loadCatalog(lang).catch(() => undefined);
  }

  const tree = <Root page={page} chrome={chrome} />;
  if (reuse && (page.kind === "template" || page.catalog)) {
    hydrateRoot(container, tree);
  } else {
    container.replaceChildren();
    createRoot(container).render(tree);
  }
}

void start();
