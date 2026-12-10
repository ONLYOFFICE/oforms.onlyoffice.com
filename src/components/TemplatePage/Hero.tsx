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

import { useTranslation } from "react-i18next";
import clsx from "clsx";
import { fileUrl, pageImageUrls } from "../../data";
import { isRtlLocale, type Locale } from "../../locale";
import { siteCta } from "../../lib/siteCta";
import { extOf, type ITemplate } from "../../types";
import { PageSlider } from "./PageSlider";
import { Share } from "./Share";
import { TemplateButtons } from "./TemplateButtons";
import { TooltipIcon } from "./icons";
import styles from "./Hero.module.scss";
import page from "./TemplatePage.module.scss";

interface IHeroProps {
  template: ITemplate;
  lang: Locale;
  locale: Locale;
  /** PDF forms only. */
  editorHref: string | null;
  suggestHref: string;
}

const TOOLTIP_KEYS: Partial<Record<string, string>> = {
  docx: "DownloadADocxDocument",
  xlsx: "DownloadAXlsxDocument",
  pptx: "DownloadAPptxDocument",
};

// Hoisted: one formatter per locale, not per render.
const dateFormats = new Map<string, Intl.DateTimeFormat>();
const pad = (n: number) => String(n).padStart(2, "0");

/**
 * The website's "D MMMM YYYY" (dayjs), and in ja and zh year, month and day each
 * followed by its CJK character, as the website writes them. UTC, or
 * the build's day and the reader's differ and hydration mismatches; `ar` pins its
 * digits, which CLDR has changed between the ICU versions Node and Chromium ship.
 */
function formatUpdated(value: string, locale: Locale): string | null {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  if (locale === "ja" || locale === "zh") {
    return `${date.getUTCFullYear()}年${pad(date.getUTCMonth() + 1)}月${pad(date.getUTCDate())}日`;
  }
  let format = dateFormats.get(locale);
  if (!format) {
    format = new Intl.DateTimeFormat(locale === "ar" ? "ar-u-nu-arab" : locale, {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
    dateFormats.set(locale, format);
  }
  const parts: Partial<Record<string, string>> = {};
  for (const { type, value: part } of format.formatToParts(date)) {
    parts[type] = part;
  }
  return `${parts.day} ${parts.month} ${parts.year}`;
}

function formatSize(bytes: number): string {
  const kb = Math.round(bytes / 1024);
  return kb < 1024 ? `${kb} kb` : `${parseFloat((kb / 1024).toFixed(1))} mb`;
}

const Hero = ({
  template,
  lang,
  locale,
  editorHref,
  suggestHref,
}: IHeroProps) => {
  const { t } = useTranslation("form");
  const { meta, size } = template;
  const name = meta["card-title"];
  const format = extOf(template);
  const url = fileUrl(template);
  const updated = formatUpdated(template.updated, locale);
  const tooltipKey = TOOLTIP_KEYS[format];
  const dir = isRtlLocale(lang) ? "rtl" : "ltr";

  return (
    <section className={page.container}>
      <div className={styles.hero}>
        <div className={styles.content}>
          <h1 className={styles.heading} lang={lang} dir={dir}>
            {name}
          </h1>

          <div className={styles.labels}>
            {format === "pdf" && (
              <span className={styles.label}>{t("FillableForm")}</span>
            )}
            <span className={clsx(styles.label, styles["label-editable"])}>
              {t("EditableTemplate")}
            </span>
          </div>

          <div className={styles.description} lang={lang} dir={dir}>
            {meta.description &&
              meta.description
                .split("\n")
                .map((text, index) => <p key={index}>{text}</p>)}
            <p>{siteCta(lang, name, format)}</p>
          </div>

          <div className={styles.info}>
            <div className={styles["info-row"]}>
              {updated && (
                <span className={styles["info-item"]}>
                  <span className={styles["info-label"]}>
                    {t("LastUpdated")}
                  </span>
                  <span>{updated}</span>
                </span>
              )}
              <a className={styles["info-link"]} href={suggestHref}>
                {t("SuggestChanges")}
              </a>
            </div>
            <div className={styles["info-row"]}>
              {size > 0 && (
                <span className={clsx(styles["info-item"], styles["info-size"])}>
                  <span className={styles["info-label"]}>{t("FileSize")}</span>
                  <span dir="ltr">{formatSize(size)}</span>
                </span>
              )}
              {meta.pages != null && (
                <span className={styles["info-item"]}>
                  <span className={styles["info-label"]}>{t("Pages")}</span>
                  <span>{meta.pages}</span>
                </span>
              )}
            </div>
          </div>

          <div className={styles["download-as"]}>
            <span className={styles["download-as-heading"]}>
              {t("DownloadAs")}
            </span>
            <span className={styles["download-as-item"]}>
              <a
                className={clsx(
                  styles["download-as-link"],
                  styles[`download-as-${format}`],
                )}
                href={url}
                target={format === "pdf" ? "_blank" : undefined}
                rel={format === "pdf" ? "noopener" : undefined}
                download
              >
                {format.toUpperCase()}
              </a>
              {tooltipKey && (
                <span className={styles.tooltip}>
                  <button
                    className={styles["tooltip-button"]}
                    type="button"
                    aria-describedby={`download-as-${format}-tooltip`}
                  >
                    <TooltipIcon />
                  </button>
                  <span
                    className={styles["tooltip-text"]}
                    id={`download-as-${format}-tooltip`}
                    role="tooltip"
                  >
                    {t(tooltipKey)}
                  </span>
                </span>
              )}
            </span>
          </div>

          <TemplateButtons
            name={`${name}.${format}`}
            url={url}
            editorHref={editorHref}
            locale={locale}
          />

          <Share locale={locale} />
        </div>

        <PageSlider
          pages={pageImageUrls(template)}
          name={name}
          format={format}
          lang={lang}
        />
      </div>
    </section>
  );
};

export { Hero };
