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
 * The Lambda's handler as a plain `node:http` server, for running it locally and for
 * a host that still runs the API in a container instead of the Lambda. There it also
 * answers what cloudfront/api-request.js answers in front of the Lambda.
 *
 * Env: PORT (default 30000), TEMPLATES_URL, PUBLIC_URL (the site's origin, for the
 * upload answer and the editor's callback; without it, the name the request came to);
 * read from server/.env when present.
 */
import http from "node:http";
import { handler } from "./lambda";

const site = (process.env.PUBLIC_URL || "").replace(/\/+$/, "");

// Content type, answer, and the answer to any other method: as api-request.js gives them.
const POSTS: Record<string, [string, string, string]> = {
  "/api/upload": [
    "text/html; charset=utf-8",
    `${site}/form-submit`,
    '{"error":"Method not allowed"}',
  ],
  "/api/editor-callback": [
    "application/json; charset=utf-8",
    '{"error":0}',
    '{"error":1}',
  ],
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  const method = req.method ?? "GET";
  const post = POSTS[url.pathname.replace(/\/+$/, "")];
  // Read to the end, so an upload is not cut off mid-request.
  for await (const _ of req);
  if (post) {
    if (method === "POST") {
      res.writeHead(200, { "content-type": post[0] }).end(post[1]);
    } else {
      res
        .writeHead(405, {
          "content-type": "application/json; charset=utf-8",
          allow: "POST",
        })
        .end(post[2]);
    }
    return;
  }
  const result = await handler({
    rawPath: url.pathname,
    rawQueryString: url.search.slice(1),
    requestContext: { http: { method } },
    // What api-request.js sets from Host. Behind Vite's dev-server proxy that Host is
    // this server's own, which answers the callback too.
    headers: { "x-site-origin": site || `http://${req.headers.host ?? ""}` },
  });
  res.writeHead(result.statusCode, result.headers).end(result.body);
});

const port = Number(process.env.PORT) || 30000;
server.listen(port, () => console.log(`[api] listening on ${port}`));
