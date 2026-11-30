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
import type { Locale } from "../../locale";
import { PURPOSE_BY_CATEGORY, type TAllowedTypes } from "../../types";
import styles from "./TemplatePage.module.scss";

/**
 * The one `<0>…</0>` the site's strings carry, wrapped. Not `Trans`: that brings an
 * HTML parser, ~4 KB gzipped, for two strings.
 */
const tagged = (text: string, wrap: (inner: string) => ReactNode) => {
  const match = /^([\s\S]*?)<0>([\s\S]*?)<\/0>([\s\S]*)$/.exec(text);
  return match ? (
    <>
      {match[1]}
      {wrap(match[2])}
      {match[3]}
    </>
  ) : (
    text
  );
};

const SITE_URL = (process.env.EMBED_SITE_URL || "").replace(/\/$/, "");
const sitePath = (locale: Locale) =>
  `${SITE_URL}${locale === "en" ? "" : `/${locale}`}`;

export const HowToCreate = ({
  name,
  editorHref,
}: {
  name: string;
  editorHref: string;
}) => {
  const { t } = useTranslation("form");

  return (
    <section className={styles.container}>
      <div className={styles["how-to-create"]}>
        <h2 className={clsx(styles["section-heading"], styles["how-to-create-heading"])}>
          {tagged(t("HowToCreateHeading", { name_form: name }), (inner) => (
            <span>{inner}</span>
          ))}
        </h2>

        <ol className={styles["how-to-create-list"]}>
          <li>{t("ClickFillOutToLaunchTheFormEditorOnline")}</li>
          <li>{t("FillInTheNecessaryInformationInTheEmptyFields")}</li>
          <li>{t("DownloadTheReadyDocumentFromTheEditor")}</li>
        </ol>

        <a
          className={clsx(styles.button, styles["button-dark"], styles["how-to-create-button"])}
          href={editorHref}
          target="_blank"
          rel="noopener"
        >
          {t("FillOut")}
        </a>
      </div>
    </section>
  );
};

const EXPLORE: { type: TAllowedTypes; key: string }[] = [
  { type: "pdf", key: "FillableForm" },
  { type: "docx", key: "Document" },
  { type: "xlsx", key: "Spreadsheet" },
  { type: "pptx", key: "Presentation" },
];

export const ExploreOtherTemplates = ({
  catalogHref,
}: {
  catalogHref: (type: TAllowedTypes) => string;
}) => {
  const { t } = useTranslation("form");

  return (
    <section className={clsx(styles.container, styles.section, styles.explore)}>
      <h2 className={styles["section-heading"]}>{t("ExploreOtherTemplates")}</h2>

      <ul className={styles["explore-list"]}>
        {EXPLORE.map(({ type, key }) => (
          <li key={type}>
            <a
              className={clsx(styles["explore-item"], styles[`explore-${type}`])}
              href={catalogHref(type)}
            >
              {t(key)}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
};

const ALL_CATEGORIES = Object.keys(PURPOSE_BY_CATEGORY);
const collators = new Map<string, Intl.Collator>();

/**
 * The website lists the categories its catalog has. Without that list, the ones named
 * in the template's language: a superset of them in all 9 catalogs, by 1 (`ar`, `pt`,
 * `zh`) to 3 (`fr`), where all 17 would add 6 to `ar`, untranslated.
 */
export const PopularCategories = ({
  categories,
  catalogHref,
  lang,
  locale,
}: {
  categories?: readonly string[];
  catalogHref: (category: string) => string;
  lang: Locale;
  locale: Locale;
}) => {
  const { t, i18n } = useTranslation("form");
  const shown =
    categories ??
    // getResource, not exists: exists falls back to `en`, which names all 17.
    ALL_CATEGORIES.filter(
      (slug) => !!i18n.getResource(lang, "embed", `CategoryNames.${slug}`),
    );
  let collator = collators.get(locale);
  if (!collator) {
    collator = new Intl.Collator(locale);
    collators.set(locale, collator);
  }
  const named = shown
    .map((slug) => ({ slug, name: t(`CategoryNames.${slug}`, { ns: "embed" }) }))
    .sort((a, b) => collator.compare(a.name, b.name));

  return (
    <section className={clsx(styles.container, styles.section, styles.popular)}>
      <h2 className={styles["section-heading"]}>{t("PopularCategories")}</h2>

      <div className={styles["popular-list"]}>
        {named.map(({ slug, name }) => (
          <a
            key={slug}
            className={clsx(styles.button, styles["button-outline"], styles["button-small"])}
            href={catalogHref(slug)}
          >
            {name}
          </a>
        ))}
      </div>
    </section>
  );
};

export const BuildYourOwnForms = ({
  suggestHref,
  locale,
}: {
  suggestHref: string;
  locale: Locale;
}) => {
  const { t } = useTranslation("form");
  const site = sitePath(locale);

  return (
    <section className={styles.build}>
      <div className={styles.container}>
        <div className={styles["build-box"]}>
          <div className={styles["build-body"]}>
            <h2 className={clsx(styles["section-heading"], styles["build-heading"])}>
              {t("BuildYourOwnForms")}
            </h2>
            <p className={styles["build-text"]}>
              {tagged(t("CreateModelDocumentsAgreementsAndContracts"), (inner) => (
                <a href={suggestHref}>{inner}</a>
              ))}
            </p>
          </div>
          <div className={styles["build-buttons"]}>
            <a
              className={clsx(styles.button, styles["button-light"])}
              href={`${site}/docspace-registration?utm_source=oforms&utm_medium=top_banner&utm_campaign=registration_docspace&utm_content=use_in_the_cloud`}
            >
              {t("UseInTheCloud")}
            </a>
            <a
              className={clsx(styles.button, styles["button-outline-light"])}
              href={`${site}/download-desktop#desktop`}
            >
              {t("DownloadDesktopApp")}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};
