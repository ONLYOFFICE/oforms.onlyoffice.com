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
 * The website's URL scheme, kept exactly so every indexed link survives:
 * `en` has no prefix, the other locales `/<locale>`; one segment after it is a
 * category page or a template page; no trailing slash.
 *
 * On a catalog page the prefix is the page language. On a template page it is the
 * template's (slugs are unique per language only), and `?lang=` carries the page
 * language when it differs, as on the site (`src/utils/queryLang.ts`).
 */
import { isLocale, type Locale } from "./locale";
import { PURPOSE_BY_CATEGORY, type ITemplate } from "./types";

const prefix = (locale: Locale) => (locale === "en" ? "" : `${locale}/`);

export const isCategory = (slug: string) => !!PURPOSE_BY_CATEGORY[slug];

export interface IPath {
  /** The prefix, or null for none (`en`, or a frame's `/`). */
  locale: Locale | null;
  /** The segment after it: `""` on a home page. */
  slug: string;
}

export function parsePath(pathname: string): IPath {
  const parts = pathname.split("/").filter(Boolean);
  const locale = isLocale(parts[0] ?? null) ? (parts.shift() as Locale) : null;
  return { locale, slug: parts[0] ?? "" };
}

export const catalogPath = (locale: Locale, category = "") =>
  `/${prefix(locale)}${category}`.replace(/(.)\/$/, "$1");

export const templatePath = (
  template: ITemplate,
  lang: Locale,
  locale: Locale,
) =>
  `/${prefix(lang)}${template.meta.slug}${lang === locale ? "" : `?lang=${locale}`}`;
