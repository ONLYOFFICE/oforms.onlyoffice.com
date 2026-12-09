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
 * The API installed clients still call, as a Lambda behind CloudFront (Function URL):
 *
 *   /dashboard/api/oforms          Desktop 9.0–9.4 (Strapi v4 shape)
 *   /dashboard/v2/api/*            DocSpace 4.0 (Strapi v5 shape)
 *   /api/strapi/*                  the same, by its own name
 *
 * /api/upload and /api/editor-callback, whose answers never change, are answered by
 * cloudfront/api-request.js before a request gets here.
 *
 * Env: TEMPLATES_URL (the bucket; default https://static-oforms.onlyoffice.com).
 */
import { strapi } from "./strapi";

interface IFunctionUrlEvent {
  rawPath: string;
  rawQueryString: string;
  requestContext: { http: { method: string } };
}

interface IResult {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
}

const JSON_TYPE = "application/json; charset=utf-8";

const json = (
  statusCode: number,
  body: unknown,
  headers: Record<string, string> = {},
): IResult => ({
  statusCode,
  headers: { "content-type": JSON_TYPE, ...headers },
  body: JSON.stringify(body),
});

// The Strapi path an old client's URL names, or null.
function strapiPath(pathname: string): string | null {
  if (pathname === "/dashboard/api/oforms") return "v4/oforms";
  const match = pathname.match(/^\/(?:dashboard\/v2\/api|api\/strapi)\/(.+)$/);
  return match ? match[1].split("/").filter(Boolean).join("/") : null;
}

export async function handler(event: IFunctionUrlEvent): Promise<IResult> {
  const path = strapiPath(event.rawPath.replace(/\/+$/, ""));
  if (path === null) {
    return json(
      404,
      { error: "Not found" },
      { "content-type": "application/json" },
    );
  }

  const cors = { "access-control-allow-origin": "*" };
  const method = event.requestContext.http.method;
  if (method === "OPTIONS") {
    return {
      statusCode: 204,
      headers: {
        ...cors,
        "access-control-allow-methods": "GET",
        "access-control-allow-headers": "*",
      },
      body: "",
    };
  }
  if (method !== "GET") {
    return json(
      405,
      { error: "Method not allowed" },
      { ...cors, allow: "GET" },
    );
  }

  try {
    const body = await strapi(path, new URLSearchParams(event.rawQueryString));
    if (body === null) {
      return json(
        404,
        { data: null, error: { status: 404, name: "NotFoundError" } },
        cors,
      );
    }
    // As long as Strapi did, never shorter. Only answers: a failed load must not stick.
    return json(200, body, {
      ...cors,
      "cache-control": "public, max-age=259200",
    });
  } catch (error) {
    console.error(
      "[strapi]",
      path,
      error instanceof Error ? error.message : error,
    );
    return json(
      500,
      { data: null, error: { status: 500, name: "InternalServerError" } },
      cors,
    );
  }
}
