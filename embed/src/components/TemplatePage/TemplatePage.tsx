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
 */ import { useLayoutEffect } from "react";
import { useTranslation } from "react-i18next";
import { fileUrl, pageImageUrl } from "../../data";
import { defaultType, queryHref } from "../../query";
import { extOf, type ITemplate } from "../../types";
import { isRtlLocale, type Locale } from "../../locale";
import { TemplateDetails } from "../TemplateModal/TemplateDetails";
import modal from "../TemplateModal/TemplateModal.module.scss";
import styles from "./TemplatePage.module.scss";

interface ITemplatePageProps {
  // Null when the slug is not in the catalog.
  template: ITemplate | null;
  lang: Locale;
  locale: Locale;
}

// The head (title, description, canonical) is written by the prerender, not here.
const TemplatePage = ({ template, lang, locale }: ITemplatePageProps) => {
  const { t } = useTranslation("embed");

  // As App does: a layout effect, or `ar` paints one LTR frame first.
  useLayoutEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = isRtlLocale(locale) ? "rtl" : "ltr";
  }, [locale]);

  return (
    <main className={styles.page}>
      <a
        className={styles.back}
        href={queryHref({
          q: "",
          type: defaultType(),
          category: "",
          purpose: "",
          page: 1,
          locale,
          lang: lang === locale ? "" : lang,
        })}
      >
        {t("BrowseAllTemplates", { ns: "MainTemplate" })}
      </a>

      {template === null ? (
        <p className={styles.notice}>{t("TemplateNotFound")}</p>
      ) : (
        <TemplateDetails
          template={template}
          lang={lang}
          heading="h1"
          preview={pageImageUrl(template)}
          className={styles.details}
        >
          <a
            className={modal["modal-btn-primary"]}
            href={fileUrl(template)}
            download={`${template.meta["card-title"]}.${extOf(template)}`}
          >
            {t("Download")}
          </a>
        </TemplateDetails>
      )}
    </main>
  );
};

export { TemplatePage };
