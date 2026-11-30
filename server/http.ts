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
 * The request and response the API handlers are written against, which is what
 * they used of Next's: `req.method`, `req.query` (repeated keys as arrays, keys as written, so
 * `pagination[page]` stays one key; a catch-all route's segments as `path`),
 * `req` as the body stream, and `res.status().json() / .send() / .end()`,
 * `res.setHeader()`.
 */
import type { IncomingMessage, ServerResponse } from "node:http";

type TQuery = Record<string, string | string[] | undefined>;

export type ApiRequest = IncomingMessage & { query: TQuery };

// The type parameter documents the body, as Next's did.
export interface ApiResponse<TBody = unknown> {
  status(code: number): ApiResponse<TBody>;
  setHeader(
    name: string,
    value: string | number | readonly string[],
  ): ApiResponse;
  json(body: unknown): void;
  send(body: string): void;
  end(body?: string): void;
}

export type THandler = (req: never, res: never) => unknown;

function queryOf(url: URL, path?: string[]): TQuery {
  const query: TQuery = {};
  for (const [key, value] of url.searchParams) {
    const prev = query[key];
    query[key] =
      prev === undefined ? value : ([] as string[]).concat(prev, value);
  }
  // Next gives the route's own parameter precedence over the query string.
  if (path) query.path = path;
  return query;
}

export async function adapt(
  handler: THandler,
  incoming: IncomingMessage,
  out: ServerResponse,
  url: URL,
  path?: string[],
): Promise<void> {
  const req = Object.assign(incoming, { query: queryOf(url, path) });
  const res: ApiResponse = {
    status(code) {
      out.statusCode = code;
      return res;
    },
    setHeader(name, value) {
      out.setHeader(name, value);
      return res;
    },
    json(body) {
      if (!out.hasHeader("content-type")) {
        out.setHeader("content-type", "application/json; charset=utf-8");
      }
      out.end(JSON.stringify(body));
    },
    send(body) {
      if (!out.hasHeader("content-type")) {
        out.setHeader("content-type", "text/html; charset=utf-8");
      }
      out.end(body);
    },
    end(body) {
      out.end(body);
    },
  };
  await (handler as (req: ApiRequest, res: ApiResponse) => unknown)(req, res);
}
