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
 * Answers, from the room catalogs, what old clients still ask Strapi: DocSpace 4.0 its
 * v5 API at /dashboard/v2/api (`oforms`, `purposes`, `i18n/locales`), Desktop 9.0–9.4
 * the v4 /dashboard/api/oforms (`v4/oforms` here). The query keys are Strapi's.
 */
import { PURPOSE_BY_CATEGORY } from "../src/types";
import {
  cardUrl,
  extOf,
  fileName,
  fileUrl,
  getCatalog,
  LOCALES,
  type ITemplate,
} from "./catalog";
import enEmbed from "../public/locales/en/embed.json";
import deEmbed from "../public/locales/de/embed.json";
import frEmbed from "../public/locales/fr/embed.json";
import esEmbed from "../public/locales/es/embed.json";
import ptEmbed from "../public/locales/pt/embed.json";
import itEmbed from "../public/locales/it/embed.json";
import jaEmbed from "../public/locales/ja/embed.json";
import zhEmbed from "../public/locales/zh/embed.json";
import arEmbed from "../public/locales/ar/embed.json";

type TNames = Record<string, string | undefined>;

// The names the catalog app shows, so both name a category the same way.
const NAMES: Record<string, { CategoryNames: TNames; PurposeNames: TNames }> = {
  en: enEmbed,
  de: deEmbed,
  fr: frEmbed,
  es: esEmbed,
  pt: ptEmbed,
  it: itEmbed,
  ja: jaEmbed,
  zh: zhEmbed,
  ar: arEmbed,
};

const categoryName = (locale: string, slug: string) =>
  NAMES[locale]?.CategoryNames[slug] ?? NAMES.en.CategoryNames[slug] ?? slug;

const purposeName = (locale: string, key: string) =>
  NAMES[locale]?.PurposeNames[key] ?? NAMES.en.PurposeNames[key] ?? key;

// Strapi's locale codes.
const STRAPI_LOCALES: Record<string, string> = {
  en: "en",
  it: "it",
  fr: "fr",
  de: "de",
  es: "es",
  ja: "ja",
  "pt-BR": "pt",
  ar: "ar",
  "zh-CN": "zh",
};

type TSort = "added:desc" | "added:asc" | "name:asc" | "name:desc";

// Strapi's sort; newest first unless asked otherwise.
const SORT: Record<string, TSort> = {
  "name_form:asc": "name:asc",
  "name_form:desc": "name:desc",
  "updatedAt:desc": "added:desc",
  "updatedAt:asc": "added:asc",
};

const SEARCH = "filters[name_form][$containsi]";
const EXTENSION = "filters[form_exts][ext][$eq]";
const CATEGORY = "filters[subcategories][parent_categories][documentId][$in]";
const PURPOSE = "filters[subcategories][parent_categories][purpose][key][$eq]";
const COUNT_EXTENSION =
  "populate[parent_categories][populate][subcategories][populate][oforms][filters][form_exts][ext][$eq]";

const CV_LOCALES = ["en", "fr", "pt"];
const CV_SYNONYMS = ["curriculum vitae", "curriculum", "vitae"];

const names = new Intl.Collator(undefined, { sensitivity: "base" });
const collators = new Map<string, Intl.Collator>();
const collatorFor = (locale: string) => {
  let collator = collators.get(locale);
  if (!collator) collators.set(locale, (collator = new Intl.Collator(locale)));
  return collator;
};

const single = (query: URLSearchParams, key: string) => query.get(key) ?? "";

const list = (query: URLSearchParams, key: string) => {
  const value = single(query, key);
  return value ? [value] : [];
};

// "pt-PT" and "zh-TW" get their language's catalog.
const localeOf = (query: URLSearchParams) => {
  const code = single(query, "locale");
  const language = code.split(/[-_]/)[0];
  return (
    STRAPI_LOCALES[code] ??
    (Object.values(STRAPI_LOCALES).includes(language) ? language : "")
  );
};

const normalizeSearch = (value: string, locale: string) => {
  const query = value.trim().toLocaleLowerCase();
  return CV_LOCALES.includes(locale) && CV_SYNONYMS.includes(query)
    ? "cv"
    : query;
};

const sortTemplates = (templates: ITemplate[], sort: TSort) => {
  const [field, direction] = sort.split(":");
  const dir = direction === "desc" ? -1 : 1;
  return [...templates].sort((a, b) =>
    field === "name"
      ? dir * names.compare(a.meta["card-title"], b.meta["card-title"])
      : dir *
        (a.meta.added < b.meta.added
          ? -1
          : a.meta.added > b.meta.added
            ? 1
            : 0),
  );
};

const filterTemplates = (
  templates: ITemplate[],
  {
    type,
    purpose,
    category,
  }: { type: string[]; purpose?: string[]; category?: string[] },
) =>
  templates.filter(
    (template) =>
      (!type.length || type.includes(extOf(template))) &&
      (!purpose?.length ||
        purpose.includes(PURPOSE_BY_CATEGORY[template.meta.category] ?? "")) &&
      (!category?.length || category.includes(template.meta.category)),
  );

const toOform = (template: ITemplate) => {
  const card = cardUrl(template);
  return {
    id: template.id,
    documentId: String(template.id),
    name_form: template.meta["card-title"],
    updatedAt: template.meta.added,
    description_card: template.meta["card-text"],
    template_desc: template.meta.description,
    url: template.meta.slug,
    card_prewiew: card ? { url: card } : null,
    // Strapi gives the size in KB, and the server matches the file by ext with its dot.
    file_oform: [
      {
        url: fileUrl(template),
        name: fileName(template),
        ext: `.${extOf(template)}`,
        size: template.size / 1024,
      },
    ],
  };
};

async function oforms(query: URLSearchParams) {
  const locale = localeOf(query);
  const page = Math.max(1, Number(single(query, "pagination[page]")) || 1);
  const pageSize = Math.max(
    1,
    Number(single(query, "pagination[pageSize]")) || 25,
  );

  let templates: ITemplate[] = [];
  const id = Number(single(query, "filters[id][$eq]"));
  if (id) {
    // The server asks with locale=*. Only English failing fails the answer: another
    // locale that cannot be read just has no match.
    const all = await Promise.allSettled(LOCALES.map(getCatalog));
    if (all[0].status === "rejected") throw all[0].reason;
    templates = all
      .flatMap((result) => (result.status === "fulfilled" ? result.value : []))
      .filter((template) => template.id === id);
  } else if (locale) {
    const search = normalizeSearch(single(query, SEARCH), locale);
    templates = filterTemplates(await getCatalog(locale), {
      type: list(query, EXTENSION),
      purpose: list(query, PURPOSE),
      category: [...new Set(query.keys())]
        .filter((key) => key.startsWith(CATEGORY))
        .map((key) => single(query, key)),
    }).filter(
      (template) =>
        !search || template.meta["card-title"].toLowerCase().includes(search),
    );
    templates = sortTemplates(
      templates,
      SORT[single(query, "sort[0]")] ?? "added:desc",
    );
  }

  return {
    data: templates.slice((page - 1) * pageSize, page * pageSize).map(toOform),
    meta: {
      pagination: {
        page,
        pageSize,
        pageCount: Math.ceil(templates.length / pageSize),
        total: templates.length,
      },
    },
  };
}

// Purpose > category > subcategory. Categories have no subcategories now: each gets one
// that carries its count, which is all DocSpace reads from it.
async function purposes(query: URLSearchParams) {
  const locale = localeOf(query);
  if (!locale) return { data: [] };

  const templates = filterTemplates(await getCatalog(locale), {
    type: list(query, COUNT_EXTENSION),
  });
  const counts = new Map<string, number>();
  for (const { meta } of templates) {
    counts.set(meta.category, (counts.get(meta.category) ?? 0) + 1);
  }
  const compare = collatorFor(locale).compare;

  return {
    data: ["business", "personal"].map((key, index) => ({
      id: index + 1,
      documentId: key,
      key,
      name: purposeName(locale, key),
      parent_categories: [...counts]
        .filter(([slug]) => PURPOSE_BY_CATEGORY[slug] === key)
        .map(([slug, count]) => ({
          slug,
          count,
          name: categoryName(locale, slug),
        }))
        .sort((a, b) => compare(a.name, b.name))
        .map(({ slug, count, name }) => {
          const category = { id: slug, documentId: slug, name, urlReq: slug };
          return {
            ...category,
            subcategories: [{ ...category, oforms: { count } }],
          };
        }),
    })),
  };
}

// Desktop (paneltemplates.js, dialogpreview.js) reads only these fields and stops after
// pageCount. Its list shows template_image's thumbnail until card_prewiew loads in the
// dialog. Every request counts, so one page and English for any other language:
// Strapi's empty answers made Desktop walk "ru-RU" → "ru" → "en" page by page, 7
// requests a start page.
async function desktopOforms(query: URLSearchParams) {
  const templates = sortTemplates(
    await getCatalog(localeOf(query) || "en"),
    "added:desc",
  );
  const data = templates.map((template) => {
    const card = cardUrl(template);
    return {
      id: template.id,
      attributes: {
        name_form: template.meta["card-title"],
        // Shown only in the preview dialog; the long description made the answer 3.6x bigger.
        template_desc: template.meta["card-text"],
        form_exts: { data: [{ attributes: { ext: extOf(template) } }] },
        file_oform: {
          data: [
            {
              attributes: {
                url: fileUrl(template),
                size: template.size / 1024,
              },
            },
          ],
        },
        card_prewiew: card ? { data: { attributes: { url: card } } } : null,
        template_image: card
          ? { data: { attributes: { formats: { thumbnail: { url: card } } } } }
          : null,
      },
    };
  });

  return {
    data,
    meta: {
      pagination: {
        page: 1,
        pageSize: data.length,
        pageCount: 1,
        total: data.length,
      },
    },
  };
}

const locales = () =>
  Object.keys(STRAPI_LOCALES).map((code) => ({
    code,
    isDefault: code === "en",
  }));

const ROUTES: Record<string, (query: URLSearchParams) => unknown> = {
  "v4/oforms": desktopOforms,
  oforms,
  purposes,
  "i18n/locales": locales,
};

/** The answer's body, or null for a path Strapi would not know. */
export async function strapi(
  path: string,
  query: URLSearchParams,
): Promise<unknown | null> {
  const route = ROUTES[path];
  return route ? route(query) : null;
}
