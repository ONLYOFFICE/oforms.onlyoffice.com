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
 */
import { StrictMode, Suspense, type ComponentType } from "react";
import { App } from "./App";
import type { EditorPage } from "./components/EditorPage/EditorPage";
import type { FormSubmitPage } from "./components/FormSubmitPage/FormSubmitPage";
import type { TemplatePage } from "./components/TemplatePage/TemplatePage";
import { isStandalone } from "./env";
import type { Locale } from "./locale";
import type { ICatalogQuery } from "./query";
import type { ITemplate } from "./types";

export type TPage =
  | { kind: "catalog"; query: ICatalogQuery; catalog?: ITemplate[] }
  | { kind: "editor"; filename: string; lang: Locale; locale: Locale }
  | { kind: "form-submit"; locale: Locale }
  | {
      kind: "template";
      slug: string;
      template: ITemplate | null;
      lang: Locale;
      locale: Locale;
      /** The categories of the template's catalog, for Popular categories. */
      categories?: string[];
    };

/**
 * What a page was rendered for. The prerender stores it in the page, and the browser
 * reuses that HTML only when its own key is the same; anything else (Desktop's
 * language, a stored catalog pick, filters in the url) renders afresh.
 */
export const pageKey = (page: TPage): string =>
  JSON.stringify(
    page.kind === "catalog"
      ? (({ q, type, category, purpose, page: n, locale, lang }) => [
          "catalog",
          q,
          type,
          category,
          purpose,
          n,
          locale,
          lang,
        ])(page.query)
      : page.kind === "editor"
        ? ["editor", page.filename, page.lang, page.locale]
        : page.kind === "form-submit"
          ? ["form-submit", page.locale]
          : ["template", page.slug, page.lang, page.locale],
  );

type TSitePart = ComponentType<{ locale: Locale }>;

// The website's announce line, header and footer: lazy chunks in the browser,
// so Desktop never downloads them; plain imports in the prerender.
export interface IChrome {
  Announce: TSitePart;
  Header: TSitePart;
  Footer: TSitePart;
}

// The standalone-only pages, passed in rather than imported: the browser loads the
// one it needs before rendering (so hydration never waits on a chunk), the prerender
// imports them all, and Desktop's bundle carries none of them.
export interface IViews {
  Template?: typeof TemplatePage;
  Editor?: typeof EditorPage;
  FormSubmit?: typeof FormSubmitPage;
}

const missing = (view: string): never => {
  throw new Error(`[oforms-embed] ${view} view was not loaded`);
};

/** The whole page, the same tree in the browser and in the prerender. */
export const Root = ({
  page,
  chrome,
  views,
}: {
  page: TPage;
  chrome: IChrome;
  views: IViews;
}) => {
  const locale = page.kind === "catalog" ? page.query.locale : page.locale;
  // Full screen and on its own, as on the site: no announce line, header or footer.
  if (page.kind === "editor") {
    const Editor = views.Editor ?? missing("Editor");
    return (
      <StrictMode>
        <Editor
          filename={page.filename}
          lang={page.lang}
          locale={page.locale}
        />
      </StrictMode>
    );
  }

  let content;
  if (page.kind === "catalog") {
    content = <App initialQuery={page.query} initialCatalog={page.catalog} />;
  } else if (page.kind === "form-submit") {
    const FormSubmit = views.FormSubmit ?? missing("FormSubmit");
    content = <FormSubmit />;
  } else {
    const Template = views.Template ?? missing("Template");
    content = (
      <Template
        template={page.template}
        lang={page.lang}
        locale={page.locale}
        categories={page.categories}
      />
    );
  }

  if (!isStandalone()) return <StrictMode>{content}</StrictMode>;

  const { Announce, Header, Footer } = chrome;
  return (
    <StrictMode>
      <div className="site-only">
        <Suspense fallback={<div className="site-announce-slot" />}>
          <Announce locale={locale} />
        </Suspense>
        <Suspense fallback={<div className="site-header-slot" />}>
          <Header locale={locale} />
        </Suspense>
      </div>
      {content}
      <div className="site-only">
        <Suspense fallback={null}>
          <Footer locale={locale} />
        </Suspense>
      </div>
    </StrictMode>
  );
};
