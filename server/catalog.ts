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

/**
 * The catalogs the DocSpace sync writes to the bucket, `data/<locale>.json`, and the
 * URLs of their files and cards. A warm Lambda keeps each catalog for REFRESH_MS, so a
 * sync reaches old Desktop and DocSpace within that.
 */

import { extOf, type IRoomRecord, type ITemplate } from "../src/types";

export { extOf, type ITemplate };

// The order old clients got: English first.
export const LOCALES = ["en", "fr", "de", "es", "pt", "it", "ja", "zh", "ar"];

// data/, files/ and images/ are siblings in the bucket.
const ROOT = (
  process.env.TEMPLATES_URL || "https://static-oforms.onlyoffice.com"
).replace(/\/+$/, "");

const REFRESH_MS = 10 * 60 * 1000;

const stemOf = (path: string) => path.slice(0, path.lastIndexOf("."));

// Desktop picks the editor from everything after the URL's last dot.
export const fileUrl = (template: ITemplate) =>
  `${ROOT}/files/${template.path}?v=${template.version}.${extOf(template)}`;

export const fileName = (template: ITemplate) =>
  `${template.meta["card-title"]}.${extOf(template)}`;

export const cardUrl = ({ path, pages, version }: ITemplate) =>
  pages > 0 ? `${ROOT}/images/${stemOf(path)}.card.webp?v=${version}` : "";

const cache = new Map<
  string,
  { at: number; templates: Promise<ITemplate[]> }
>();

async function fetchCatalog(locale: string): Promise<ITemplate[]> {
  // Catalogs are uploaded immutable and the CDN keys on the query string, so only a
  // fresh one reaches the latest upload.
  const res = await fetch(`${ROOT}/data/${locale}.json?t=${Date.now()}`);
  if (!res.ok) throw new Error(`${locale}.json: HTTP ${res.status}`);
  const records: IRoomRecord[] = await res.json();
  return records.filter((record): record is ITemplate => !!record.meta);
}

// A failed load is dropped at once, so the next request tries again.
export function getCatalog(locale: string): Promise<ITemplate[]> {
  const cached = cache.get(locale);
  if (cached && Date.now() - cached.at < REFRESH_MS) return cached.templates;
  const templates = fetchCatalog(locale);
  const entry = { at: Date.now(), templates };
  cache.set(locale, entry);
  templates.catch(() => {
    if (cache.get(locale) === entry) cache.delete(locale);
  });
  return templates;
}
