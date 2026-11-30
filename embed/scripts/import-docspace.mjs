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
 * One-time move of the catalog from Strapi v5 into a DocSpace room: each
 * template becomes <room>/<locale>/<ext>/<slug>.<ext>, zh's language marker dropped:
 * -1-0 → nothing, -1-N → -N, or -(N+1) in a group that has a bare -1 slug. Dropping
 * every numeric suffix would make 1,721 files share a name.
 * Superseded 2026-11-24: 755 slugs were changed in the files (markers of zh, ja, ar and
 * lone variant numbers dropped) and every room title is now its file's slug, so the
 * CMS url no longer names a file.
 * Its data, card title included, travels in the file, written by write-meta.py, so
 * files come from that script's output and only slugs from the CMS. A file already
 * in the room gets the upload as its next version; one whose room copy has the local
 * size is skipped, so a rerun adds none. A file still under its card title, the
 * first import's name, is renamed first.
 *
 * Usage:
 *   node embed/scripts/import-docspace.mjs [--dry-run] [--all] [locale]
 *
 * --all uploads every file: a changed pdf form often keeps its size (49 of 3,323
 * did when card-title was added), so the size check would skip it.
 *
 * Env: DOCSPACE_URL, DOCSPACE_API_KEY (Files: read and write),
 *      DOCSPACE_FOLDER_ID (the room),
 *      TEMPLATES_DIR (default ~/Downloads/templates-meta), EMBED_CMS_URL.
 */
import { openAsBlob } from "node:fs";
import { stat } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

const env = (name) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value.replace(/\/$/, "");
};

const DOCSPACE = env("DOCSPACE_URL");
const API_KEY = env("DOCSPACE_API_KEY");
const ROOM_ID = env("DOCSPACE_FOLDER_ID");
const FILES = process.env.TEMPLATES_DIR || join(homedir(), "Downloads", "templates-meta");
const CMS = (
  process.env.EMBED_CMS_URL || "https://templates.onlyoffice.com/dashboard/v2"
).replace(/\/$/, "");
const DRY_RUN = process.argv.includes("--dry-run");
const ALL = process.argv.includes("--all");
const ALL_LOCALES = ["ar", "de", "en", "es", "fr", "it", "ja", "pt", "zh"];
const arg = process.argv.slice(2).find((a) => !a.startsWith("--"));
const LOCALES = arg ? [arg] : ALL_LOCALES;
const PARALLEL = 4;

// Matches src/utils/cmsLocale.ts
const CMS_LOCALE_MAP = { pt: "pt-br", zh: "zh-CN" };
const cmsLocale = (l) => CMS_LOCALE_MAP[l] ?? l;

async function api(method, path, body) {
  const res = await fetch(`${DOCSPACE}/api/2.0/${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${API_KEY}`,
      ...(body && !(body instanceof FormData) && { "Content-Type": "application/json" }),
    },
    body: body instanceof FormData ? body : body && JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`DocSpace ${res.status} ${method} ${path}: ${(await res.text()).slice(0, 300)}`);
  }
  const json = await res.json();
  return json.response ?? json;
}

async function listFolder(id) {
  const files = [];
  const folders = [];
  for (let start = 0; ; start += 100) {
    const page = await api("GET", `files/${id}?startIndex=${start}&count=100&withSubFolders=false`);
    files.push(...page.files);
    folders.push(...page.folders);
    if (start + 100 >= page.total) return { files, folders };
  }
}

async function fetchCms(locale) {
  const rows = [];
  for (let page = 1, count = 1; page <= count; page++) {
    const url =
      `${CMS}/api/oforms?` +
      [
        `locale=${cmsLocale(locale)}`,
        `pagination[page]=${page}`,
        "pagination[pageSize]=1000",
        // Strapi's default, sent to change the cache key: the CDN served this exact
        // query on /dashboard/v2 from a v4 copy cached for /dashboard.
        "pagination[withCount]=true",
        "fields[0]=name_form",
        "fields[1]=url",
        "populate[file_oform][fields][0]=ext",
      ].join("&");
    const res = await fetch(url);
    if (!res.ok) throw new Error(`CMS ${res.status} for ${locale} page ${page}`);
    const { data, meta } = await res.json();
    if (data.some((r) => r.attributes)) throw new Error(`${CMS} is Strapi v4; use /dashboard/v2`);
    rows.push(...data);
    count = meta.pagination.pageCount;
  }
  return rows;
}

// The first import's names: what DocSpace and the desktop file systems refuse in a name.
const fileTitle = (name) =>
  name
    .replace(/[/\\]+/g, "-")
    .replace(/[:*?"<>|\n\r\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 150);

// DocSpace takes 165 characters; this fr slug is a 206-character sentence, and the
// template is a personal finance tracker, not a fishbone. The file's slug property, not
// its name, is the link, so the name can differ.
const NAMES = {
  "le-diagramme-en-arete-de-poisson-est-un-outil-de-visualisation-qui-combine-le-brainstorming-et-le-mindmapping-pour-trouver-la-cause-potentielle-d-un-probleme-en-analysant-les-racines-des-evenements-associes":
    "suivi-des-finances-personnelles",
  "formulario-5-por-que-1-1": "formulario-5-por-que",
};
// Groups that also have a bare -1 slug: it keeps -1, so their -1-N shift to -(N+1).
const SHIFT = new Set([
  "checklist",
  "daily-schedule",
  "expense-report",
  "gift-certificate-1",
  "greeting-card-2025",
  "grocery-list",
  "meal-plan",
  "monthly-budget",
  "shopping-festival-poster",
  "to-do-list",
  "wedding-guest-list",
]);
const slugTitle = (slug) => {
  if (NAMES[slug]) return NAMES[slug];
  const [, base, n] = slug.match(/^(.*)-1-(\d+)$/) ?? [];
  if (!base) return slug;
  if (n === "0") return base;
  return `${base}-${SHIFT.has(base) ? +n + 1 : n}`;
};

function plan(locale, rows) {
  const seen = new Map();
  const report = { noUrl: [], noFile: [] };
  const items = [];
  for (const row of rows) {
    const ext = row.file_oform?.[0]?.ext?.toLowerCase();
    if (!row.url) {
      report.noUrl.push(row.name_form);
      continue;
    }
    if (!ext) {
      report.noFile.push(row.url);
      continue;
    }
    const base = fileTitle(row.name_form) || row.url;
    const n = (seen.get(base.toLowerCase()) ?? 0) + 1;
    seen.set(base.toLowerCase(), n);

    items.push({
      locale,
      ext: ext.slice(1),
      title: `${slugTitle(row.url)}${ext}`,
      oldTitle: `${base}${n > 1 ? ` (${n})` : ""}${ext}`,
      local: join(FILES, locale, ext.slice(1), `${row.url}${ext}`),
    });
  }
  return { items, report };
}

// Folders are not unique by title in DocSpace, so a rerun must find, not create.
async function folderIn(parentId, title, folders) {
  const found = folders?.find((f) => f.title === title);
  if (found || DRY_RUN) return found;
  return api("POST", `files/folder/${parentId}`, { title });
}

async function importLocale(locale, items, rootFolders) {
  const folder = await folderIn(ROOM_ID, locale, rootFolders);
  const extFolders = folder ? (await listFolder(folder.id)).folders : [];
  const targets = {};
  const existing = new Map();
  for (const ext of new Set(items.map((i) => i.ext))) {
    const target = folder && (await folderIn(folder.id, ext, extFolders));
    targets[ext] = target;
    for (const f of target ? (await listFolder(target.id)).files : []) {
      existing.set(`${ext}/${f.title.toLowerCase()}`, f);
    }
  }

  const count = { uploaded: 0, renamed: 0, present: 0, missing: [], failed: [] };
  const queue = [...items];
  const worker = async () => {
    for (let item; (item = queue.shift()); ) {
      try {
        // No new name equals another template's old one, case aside: checked over all 3,329.
        const file =
          existing.get(`${item.ext}/${item.title.toLowerCase()}`) ??
          existing.get(`${item.ext}/${item.oldTitle.toLowerCase()}`);
        if (file && file.title !== item.title) {
          count.renamed++;
          if (!DRY_RUN) await api("PUT", `files/file/${file.id}`, { title: item.title });
        }
        const local = await stat(item.local).catch(() => null);
        if (!local) {
          count.missing.push(item.local);
          continue;
        }
        if (!ALL && file?.pureContentLength === local.size) {
          count.present++;
          continue;
        }
        count.uploaded++;
        if (DRY_RUN) continue;
        // Same title: DocSpace stores it as the file's next version.
        const form = new FormData();
        form.append("file", await openAsBlob(item.local), item.title);
        await api("POST", `files/${targets[item.ext].id}/upload`, form);
      } catch (err) {
        count.failed.push(`${item.title}: ${err.message}`);
      }
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));

  console.log(
    `${locale}: ${items.length} templates — ${count.uploaded} ${DRY_RUN ? "to upload" : "uploaded"}, ` +
      `${count.renamed} ${DRY_RUN ? "to rename" : "renamed"}, ${count.present} already in the room as is, ` +
      `${count.missing.length} missing locally, ${count.failed.length} failed`,
  );
  return count;
}

async function main() {
  console.log(`${DRY_RUN ? "Dry run: " : ""}${FILES} + ${CMS} → DocSpace folder ${ROOM_ID}`);

  const plans = {};
  for (const locale of LOCALES) plans[locale] = plan(locale, await fetchCms(locale));

  const { folders } = await listFolder(ROOM_ID);

  const problems = [];
  for (const locale of LOCALES) {
    const { items, report } = plans[locale];
    const count = await importLocale(locale, items, folders);
    for (const [kind, list] of Object.entries({ ...report, missing: count.missing, failed: count.failed })) {
      for (const line of list) problems.push(`${locale}\t${kind}\t${line}`);
    }
  }

  if (problems.length) {
    console.log(`\n${problems.length} to review (locale, kind, detail):`);
    console.log(problems.join("\n"));
  }
  if (problems.some((p) => p.split("\t")[1] === "failed")) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
