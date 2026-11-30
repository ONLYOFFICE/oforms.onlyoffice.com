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

import { StrictMode, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { TemplatePage } from "./components/TemplatePage/TemplatePage";
import { initI18n } from "./i18n";
import { readQuery } from "./query";

// Opened directly rather than framed: the website's header and footer, in their
// own chunk so Desktop never downloads them. `index.html` sets the flag.
const standalone = "standalone" in document.documentElement.dataset;
const site = () => import("./site/Site");
const SiteHeader = lazy(() => site().then((m) => ({ default: m.SiteHeader })));
const SiteFooter = lazy(() => site().then((m) => ({ default: m.SiteFooter })));
const SiteAnnounce = lazy(() =>
  import("./site/Announce").then((m) => ({ default: m.SiteAnnounce })),
);

async function start(): Promise<void> {
  const { locale, lang } = readQuery();
  // Standalone only: in a frame a card opens the modal and never links here.
  const slug = standalone
    ? new URLSearchParams(location.search).get("template")
    : null;
  await initI18n(locale);

  const container = document.getElementById("root");
  if (!container) {
    console.error("[oforms-embed] #root not found");
    return;
  }

  createRoot(container).render(
    <StrictMode>
      {standalone ? (
        <>
          <Suspense fallback={<div className="site-announce-slot" />}>
            <SiteAnnounce locale={locale} />
          </Suspense>
          <Suspense fallback={<div className="site-header-slot" />}>
            <SiteHeader locale={locale} />
          </Suspense>
          {slug ? (
            <TemplatePage slug={slug} lang={lang || locale} locale={locale} />
          ) : (
            <App />
          )}
          <Suspense fallback={null}>
            <SiteFooter locale={locale} />
          </Suspense>
        </>
      ) : (
        <App />
      )}
    </StrictMode>,
  );
}

void start();
