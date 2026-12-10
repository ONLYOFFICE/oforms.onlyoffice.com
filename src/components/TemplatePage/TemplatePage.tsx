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

import { useLayoutEffect } from "react";
import { useTranslation } from "react-i18next";
import { defaultType, queryHref } from "../../query";
import { isRtlLocale, type Locale } from "../../locale";
import { extOf, type ITemplate } from "../../types";
import { Hero } from "./Hero";
import { RecentlyViewed } from "./RecentlyViewed";
import {
  BuildYourOwnForms,
  ExploreOtherTemplates,
  HowToCreate,
  PopularCategories,
} from "./Sections";
import styles from "./TemplatePage.module.scss";

interface ITemplatePageProps {
  // Null when the slug is not in the catalog.
  template: ITemplate | null;
  lang: Locale;
  locale: Locale;
  /** The categories of the template's catalog, as the website lists them. */
  categories?: readonly string[];
}

// The website's editor link: `?formlang=` only when the template's language differs.
// PDF only: the editor opens with `fillForms`, a read-only view of anything else.
const editorHref = (slug: string, lang: Locale, locale: Locale) =>
  `/editor?lang=${locale}${lang === locale ? "" : `&formlang=${lang}`}&filename=${slug}`;

// The head (title, description, canonical) is written by the prerender, not here.
const TemplatePage = ({
  template,
  lang,
  locale,
  categories,
}: ITemplatePageProps) => {
  const { t } = useTranslation("form");

  // As App does: a layout effect, or `ar` paints one LTR frame first.
  useLayoutEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = isRtlLocale(locale) ? "rtl" : "ltr";
  }, [locale]);

  // The catalog in the page's language, showing the template's when it differs.
  const catalogHref = (patch: { type?: string; category?: string }) =>
    queryHref({
      q: "",
      type: patch.type ?? defaultType(),
      category: patch.category ?? "",
      purpose: "",
      locale,
      lang: lang === locale ? "" : lang,
    });

  if (template === null) {
    return (
      <main className={styles.page}>
        <div className={styles.container}>
          <a className={styles.back} href={catalogHref({})}>
            {t("BrowseAllTemplates", { ns: "MainTemplate" })}
          </a>
          <p className={styles.notice}>{t("TemplateNotFound", { ns: "embed" })}</p>
        </div>
      </main>
    );
  }

  const { meta } = template;
  const name = meta["card-title"];
  const editor =
    extOf(template) === "pdf" ? editorHref(meta.slug, lang, locale) : null;
  const suggest = `mailto:marketing@onlyoffice.com?subject=${t("SuggestingChangesLink", { name })}&body=${t("SuggestingChangesLink", { name })}.`;

  return (
    <main className={styles.page}>
      <nav className={styles.container}>
        <ul className={styles.breadcrumbs}>
          <li>
            <a className={styles["breadcrumbs-link"]} href={catalogHref({})}>
              {t("MainTemplates")}
            </a>
          </li>
          <li>
            <a
              className={styles["breadcrumbs-link"]}
              href={catalogHref({ category: meta.category })}
            >
              {t(`CategoryNames.${meta.category}`, { ns: "embed" })}
            </a>
          </li>
          <li aria-current="page">{name}</li>
        </ul>
      </nav>

      <Hero
        template={template}
        lang={lang}
        locale={locale}
        editorHref={editor}
        suggestHref={suggest}
      />
      {editor && <HowToCreate name={name} editorHref={editor} />}
      <RecentlyViewed template={template} lang={lang} locale={locale} />
      <ExploreOtherTemplates catalogHref={(type) => catalogHref({ type })} />
      <PopularCategories
        categories={categories}
        catalogHref={(category) => catalogHref({ category })}
        lang={lang}
        locale={locale}
      />
      <BuildYourOwnForms suggestHref={suggest} locale={locale} />
    </main>
  );
};

export { TemplatePage };
