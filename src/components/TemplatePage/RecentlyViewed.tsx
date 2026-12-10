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

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import clsx from "clsx";
import { previewUrl } from "../../data";
import { isLocale, isRtlLocale, type Locale } from "../../locale";
import { templatePath } from "../../route";
import { extOf, isAllowedType, type ITemplate } from "../../types";
import card from "../Card/Card.module.scss";
import { ArrowIcon } from "../icons";
import { useStrip } from "../../hooks/useStrip";
import styles from "./TemplatePage.module.scss";

// The website's entry, field names and all, so visitors keep their history.
interface IRecentForm {
  id: number;
  name_form: string;
  description_card: string;
  url: string;
  card_prewiew: string;
  form_exts: string;
  locale?: string;
}

const MAX_FORMS = 16;

const isRecentForm = (value: unknown): value is IRecentForm => {
  if (typeof value !== "object" || value === null) return false;
  const form = value as Record<string, unknown>;
  return (
    typeof form.id === "number" &&
    typeof form.name_form === "string" &&
    typeof form.description_card === "string" &&
    typeof form.url === "string" &&
    typeof form.card_prewiew === "string" &&
    typeof form.form_exts === "string" &&
    (form.locale === undefined || typeof form.locale === "string")
  );
};

function readForms(key: string): IRecentForm[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(stored) ? stored.filter(isRecentForm) : [];
  } catch {
    return [];
  }
}

interface IRecentlyViewedProps {
  template: ITemplate;
  lang: Locale;
  locale: Locale;
}

/**
 * Stores this template and shows the ones before it. Browser only: it renders
 * nothing until its effect has read the storage, so hydration sees no difference.
 */
const RecentlyViewed = ({ template, lang, locale }: IRecentlyViewedProps) => {
  const { t } = useTranslation("form");
  const [forms, setForms] = useState<IRecentForm[]>([]);
  const strip = useStrip(forms.length);

  useEffect(() => {
    const key = `recentForms_${locale}`;
    const { id, meta } = template;
    const current: IRecentForm = {
      id,
      name_form: meta["card-title"],
      description_card: meta["card-text"] ?? "",
      url: meta.slug,
      card_prewiew: previewUrl(template),
      form_exts: extOf(template),
      locale: lang,
    };
    // Entries stored under Strapi ids carry the same url.
    const others = readForms(key).filter(
      (form) => form.id !== id && form.url !== meta.slug,
    );
    try {
      localStorage.setItem(
        key,
        JSON.stringify([current, ...others].slice(0, MAX_FORMS)),
      );
    } catch {
      // Storage full or blocked: the row still shows.
    }
    setForms(
      others
        .slice(0, MAX_FORMS - 1)
        .filter(
          (form) =>
            form.card_prewiew &&
            form.name_form &&
            form.description_card &&
            form.url &&
            isAllowedType(form.form_exts),
        ),
    );
  }, [template, lang, locale]);

  if (forms.length === 0) return null;

  return (
    <section className={clsx(styles.container, styles.section, styles.recent)}>
      <h2 className={styles["section-heading"]}>{t("RecentlyViewed")}</h2>

      <div className={styles["recent-slider"]}>
        <div className={styles["recent-strip"]} ref={strip.ref} onScroll={strip.update}>
          {forms.map((form) => {
            const formLang = isLocale(form.locale ?? null)
              ? (form.locale as Locale)
              : locale;
            return (
              <a
                key={form.id}
                className={clsx(card.card, card[`card-${form.form_exts}`], styles["recent-card"])}
                href={templatePath(
                  { meta: { slug: form.url } } as ITemplate,
                  formLang,
                  locale,
                )}
              >
                <span className={card["card-preview-wrapper"]}>
                  <img
                    className={card["card-preview"]}
                    src={form.card_prewiew}
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
                </span>
                <span
                  className={card["card-heading"]}
                  title={form.name_form}
                  lang={formLang}
                  dir={isRtlLocale(formLang) ? "rtl" : "ltr"}
                >
                  {form.name_form}
                </span>
              </a>
            );
          })}
        </div>

        {forms.length > 4 && (
          <>
            <button
              className={clsx(styles["strip-button"], styles["strip-prev"])}
              type="button"
              aria-label={t("Previous", { ns: "embed" })}
              disabled={strip.start}
              onClick={() => strip.go(-1)}
            >
              <ArrowIcon />
            </button>
            <button
              className={clsx(styles["strip-button"], styles["strip-next"])}
              type="button"
              aria-label={t("Next", { ns: "embed" })}
              disabled={strip.end}
              onClick={() => strip.go(1)}
            >
              <ArrowIcon />
            </button>
          </>
        )}
      </div>
    </section>
  );
};

export { RecentlyViewed };
