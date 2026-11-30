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
 */ import { useEffect, useLayoutEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  catalogHref,
  fileUrl,
  loadCatalog,
  pageImageUrl,
  pageUrl,
} from "../../data";
import { extOf, type ITemplate } from "../../types";
import { isRtlLocale, type Locale } from "../../locale";
import { TemplateDetails } from "../TemplateModal/TemplateDetails";
import modal from "../TemplateModal/TemplateModal.module.scss";
import styles from "./TemplatePage.module.scss";

interface ITemplatePageProps {
  slug: string;
  lang: Locale;
  locale: Locale;
}

const setMeta = (
  selector: string,
  create: () => HTMLElement,
  attr: string,
  value: string,
) => {
  let node = document.head.querySelector<HTMLElement>(selector);
  if (!node) {
    node = create();
    document.head.append(node);
  }
  node.setAttribute(attr, value);
};

const element = (tag: string, attrs: Record<string, string>) => () => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs))
    node.setAttribute(key, value);
  return node;
};

// The site's form page head: `seo-title | ONLYOFFICE`, `seo-description`, a canonical
// in the template's own language. Set from script, so only a rendering crawler sees it.
function applyHead(template: ITemplate, lang: Locale) {
  const { meta } = template;
  document.title = `${meta["seo-title"] || meta["card-title"]} | ONLYOFFICE`;
  setMeta(
    'meta[name="description"]',
    element("meta", { name: "description" }),
    "content",
    meta["seo-description"] || meta["card-text"] || meta.description,
  );
  setMeta(
    'link[rel="canonical"]',
    element("link", { rel: "canonical" }),
    "href",
    new URL(pageUrl(template, lang, lang), location.href).href,
  );
}

const TemplatePage = ({ slug, lang, locale }: ITemplatePageProps) => {
  const { t } = useTranslation("embed");
  const [template, setTemplate] = useState<ITemplate | null | undefined>();
  const [failed, setFailed] = useState(false);

  // As App does: a layout effect, or `ar` paints one LTR frame first.
  useLayoutEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = isRtlLocale(locale) ? "rtl" : "ltr";
  }, [locale]);

  useEffect(() => {
    const controller = new AbortController();
    loadCatalog(lang, controller.signal)
      .then((list) => {
        const found = list.find((item) => item.meta.slug === slug) ?? null;
        setTemplate(found);
        if (found) applyHead(found, lang);
        else
          setMeta(
            'meta[name="robots"]',
            element("meta", { name: "robots" }),
            "content",
            "noindex",
          );
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [slug, lang]);

  return (
    <main className={styles.page}>
      <a className={styles.back} href={catalogHref(lang, locale)}>
        {t("BrowseAllTemplates", { ns: "MainTemplate" })}
      </a>

      {failed ? (
        <p className={styles.notice}>{t("LoadFailed")}</p>
      ) : template === undefined ? (
        <p className={styles.notice}>{t("Loading")}</p>
      ) : template === null ? (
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
