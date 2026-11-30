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

import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import clsx from "clsx";
import { previewUrl } from "../../data";
import { isRtlLocale, type Locale } from "../../locale";
import { extOf, type ITemplate } from "../../types";
import styles from "./TemplateModal.module.scss";

interface ITemplateDetailsProps {
  template: ITemplate;
  lang: Locale;
  // h2 in the modal, h1 on the template's own page.
  heading: "h1" | "h2";
  // The page shows the first page at full size; the modal keeps the card's crop.
  preview?: string;
  className?: string;
  children: ReactNode;
}

function formatSize(bytes: number): string | null {
  if (!Number.isFinite(bytes)) return null;
  const size = bytes / 1024;
  return size >= 1024
    ? `${(size / 1024).toFixed(1)} MB`
    : `${Math.round(size)} KB`;
}

// One formatter per locale, not per render: constructing an Intl object is the
// expensive half of using one — a per-comparison collator cost 95 ms over the
// 747-item en catalog against 1.75 ms hoisted.
const dateFormats = new Map<string, Intl.DateTimeFormat>();

function formatDate(value: string | undefined, locale: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  let format = dateFormats.get(locale);
  if (!format) {
    // UTC: the prerender's day must be the reader's, or hydration mismatches.
    format = new Intl.DateTimeFormat(locale, {
      dateStyle: "long",
      timeZone: "UTC",
    });
    dateFormats.set(locale, format);
  }
  return format.format(date);
}

const TemplateDetails = ({
  template,
  lang,
  heading: Heading,
  preview = previewUrl(template),
  className,
  children,
}: ITemplateDetailsProps) => {
  const { t, i18n } = useTranslation("TemplateModal");
  const { meta } = template;
  const size = formatSize(template.size);
  const updated = formatDate(template.updated, i18n.language);
  const dir = isRtlLocale(lang) ? "rtl" : "ltr";

  return (
    <div className={clsx(styles["modal-body"], className)}>
      {preview && (
        <div className={styles["modal-preview"]}>
          <img src={preview} alt="" loading="lazy" />
        </div>
      )}

      <div className={styles["modal-content"]}>
        <Heading className={styles["modal-heading"]}>
          <span lang={lang} dir={dir}>
            {meta["card-title"]}
          </span>
        </Heading>

        <p className={styles["modal-text"]} lang={lang} dir={dir}>
          {meta.description}
        </p>

        <dl className={styles["modal-meta"]}>
          <div className={styles["modal-meta-row"]}>
            <dt>{t("FileType")}</dt>
            <dd>{extOf(template).toUpperCase()}</dd>
          </div>
          {!!meta.pages && (
            <div className={styles["modal-meta-row"]}>
              <dt>{t("Pages")}</dt>
              <dd>{meta.pages}</dd>
            </div>
          )}
          {size && (
            <div className={styles["modal-meta-row"]}>
              <dt>{t("FileSize")}</dt>
              <dd>{size}</dd>
            </div>
          )}
          {updated && (
            <div className={styles["modal-meta-row"]}>
              <dt>{t("LastUpdated")}</dt>
              <dd>{updated}</dd>
            </div>
          )}
        </dl>

        <div className={styles["modal-actions"]}>{children}</div>
      </div>
    </div>
  );
};

export { TemplateDetails };
