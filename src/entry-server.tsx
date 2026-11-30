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
 *//**
 * The prerender's entry, built with `vite build --ssr` and run in Node. Renders the
 * same `Root` as `main.tsx`, with the site chrome imported directly instead of lazily.
 */
import { renderToString } from "react-dom/server";
import { Root, pageKey, type TPage } from "./Root";
import { configureEnv } from "./env";
import { EditorPage } from "./components/EditorPage/EditorPage";
import { FormSubmitPage } from "./components/FormSubmitPage/FormSubmitPage";
import { TemplatePage } from "./components/TemplatePage/TemplatePage";
import { initI18n, loadPageStrings } from "./i18n";
import { SUPPORTED } from "./locale";
import { SiteAnnounce } from "./site/Announce";
import { SiteFooter, SiteHeader } from "./site/Site";

export { configureEnv, pageKey };
export { catalogPath, isCategory, templatePath } from "./route";
export { toTemplates } from "./data";
export { defaultType } from "./query";

const chrome = {
  Announce: SiteAnnounce,
  Header: SiteHeader,
  Footer: SiteFooter,
};
const views = {
  Template: TemplatePage,
  Editor: EditorPage,
  FormSubmit: FormSubmitPage,
};

let pageStrings: Promise<void> | null = null;

/**
 * One page's markup. Pages share the i18n instance, so render them one at a time.
 * `renderToString`, not `react-dom/static`: nothing here suspends, and `prerender`
 * moves large Suspense boundaries out of line behind an inline script, hiding the
 * site header from crawlers that do not run it.
 */
export async function renderPage(page: TPage): Promise<string> {
  await initI18n(page.kind === "catalog" ? page.query.locale : page.locale);
  await (pageStrings ??= loadPageStrings(SUPPORTED));
  return renderToString(<Root page={page} chrome={chrome} views={views} />);
}
