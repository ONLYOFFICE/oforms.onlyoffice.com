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
 * The API that outlives the Next site: what installed clients and Document Server
 * call. Plain `node:http`; the pages are static files and never come here.
 *
 *   /dashboard/api/oforms          Desktop 9.0–9.4 (Strapi v4 shape)
 *   /dashboard/v2/api/*            DocSpace 4.0 (Strapi v5 shape)
 *   /api/strapi/*                  the same, by its own name
 *   /api/forms                     the website's catalog view
 *   /api/upload                    DocSpace's "Submit to gallery"
 *   /api/editor-callback           Document Server, after a fill-only session
 *
 * The handlers were the Next site's (`src/pages/api`), moved here unchanged when it
 * was retired; `http.ts` gives them the request and response they were written for.
 *
 * Env: PORT (default 30000), TEMPLATES_URL (the bucket; default
 * https://static-oforms.onlyoffice.com), PUBLIC_URL (the site's origin, for
 * the upload answer).
 */
import http from "node:http";
import forms from "./pages/api/forms";
import strapi from "./pages/api/strapi/[...path]";
import upload from "./pages/api/upload";
import editorCallback from "./pages/api/editor-callback";
import { clearLocaleCaches } from "./lib/api/cacheByLocale";
import { adapt, type THandler } from "./http";

// The handlers keep each catalog in memory until cleared. The Next site cleared it
// only on /api/revalidate, which nothing called, and served a version the bucket
// had replaced a day before. Re-reading every 10 minutes is 9
// fetches, and a sync reaches old Desktop and DocSpace within that.
const REFRESH_MS = 10 * 60 * 1000;
setInterval(clearLocaleCaches, REFRESH_MS).unref();

// next.config.js's rewrites, and the routes behind them.
function route(pathname: string): [THandler, string[]?] | null {
  if (pathname === "/dashboard/api/oforms") return [strapi, ["v4", "oforms"]];
  const strapiPath = pathname.match(
    /^\/(?:dashboard\/v2\/api|api\/strapi)\/(.+)$/,
  );
  if (strapiPath) return [strapi, strapiPath[1].split("/").filter(Boolean)];
  if (pathname === "/api/forms") return [forms];
  if (pathname === "/api/upload") return [upload];
  if (pathname === "/api/editor-callback") return [editorCallback];
  return null;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  if (req.method === "GET" && url.pathname === "/api/healthz") {
    res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
    res.end(JSON.stringify({ revision: process.env.DEPLOY_REVISION || "" }));
    return;
  }
  const match = route(url.pathname.replace(/\/+$/, ""));
  if (!match) {
    res.writeHead(404, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "Not found" }));
    return;
  }
  const [handler, path] = match;
  try {
    await adapt(handler, req, res, url, path);
  } catch (error) {
    console.error("[api]", url.pathname, error);
    if (!res.headersSent)
      res.writeHead(500, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "Internal error" }));
  }
});

const port = Number(process.env.PORT) || 30000;
server.listen(port, () => console.log(`[api] listening on ${port}`));
