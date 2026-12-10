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
 * The Document Server config of the editor page (/editor), signed here so the JWT
 * secret never reaches a browser. Only templates of the catalog can be opened, only
 * to fill, and the callback is always this site's.
 *
 * Env: DOCSERVICE_SECRET_ARN (the secret in Secrets Manager, read once per instance)
 * or, to run locally, DOCSERVICE_SECRET itself.
 */
import { createHmac, randomBytes } from "node:crypto";
import { extOf, fileUrl, getCatalog, LOCALES, type ITemplate } from "./catalog";
import type { TAllowedTypes } from "../src/types";
import type { Locale } from "../src/locale";

import enEmbed from "../public/locales/en/embed.json";
import deEmbed from "../public/locales/de/embed.json";
import frEmbed from "../public/locales/fr/embed.json";
import esEmbed from "../public/locales/es/embed.json";
import ptEmbed from "../public/locales/pt/embed.json";
import itEmbed from "../public/locales/it/embed.json";
import jaEmbed from "../public/locales/ja/embed.json";
import zhEmbed from "../public/locales/zh/embed.json";
import arEmbed from "../public/locales/ar/embed.json";

// What the page shows when Complete & Submit hands the visitor the filled form.
const FORM_DOWNLOADING: Record<Locale, string> = {
  en: enEmbed.FormDownloading,
  de: deEmbed.FormDownloading,
  fr: frEmbed.FormDownloading,
  es: esEmbed.FormDownloading,
  pt: ptEmbed.FormDownloading,
  it: itEmbed.FormDownloading,
  ja: jaEmbed.FormDownloading,
  zh: zhEmbed.FormDownloading,
  ar: arEmbed.FormDownloading,
};

// The same checks the website's server made before it signed anything.
const FILENAME = /^[a-zA-Z0-9._-]{1,300}$/;

const DOCUMENT_TYPES: Record<TAllowedTypes, string> = {
  docx: "word",
  xlsx: "cell",
  pptx: "slide",
  pdf: "pdf",
};

// Document Server's names where they are not the bare language code.
const EDITOR_LANG: Partial<Record<Locale, string>> = {
  pt: "pt-br",
  zh: "zh-CN",
};

// Read once per instance; a failed read is dropped, so the next request tries again.
let secret: Promise<string> | null = null;

async function readSecret(): Promise<string> {
  if (process.env.DOCSERVICE_SECRET) return process.env.DOCSERVICE_SECRET;
  const arn = process.env.DOCSERVICE_SECRET_ARN;
  if (!arn) throw new Error("DOCSERVICE_SECRET_ARN is not set");
  // The SDK the Lambda runtime ships, not bundled: a name esbuild cannot follow.
  const sdk = "@aws-sdk/client-secrets-manager";
  const { SecretsManagerClient, GetSecretValueCommand } = await import(sdk);
  const answer = await new SecretsManagerClient({}).send(
    new GetSecretValueCommand({ SecretId: arn }),
  );
  if (!answer.SecretString) throw new Error(`${arn} has no value`);
  return answer.SecretString;
}

const getSecret = () =>
  (secret ??= readSecret().catch((error) => {
    secret = null;
    throw error;
  }));

const base64url = (data: string | Buffer) =>
  Buffer.from(data).toString("base64url");

function signJwt(payload: object, key: string): string {
  const head = base64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = base64url(JSON.stringify(payload));
  const signature = createHmac("sha256", key)
    .update(`${head}.${body}`)
    .digest("base64url");
  return `${head}.${body}.${signature}`;
}

// A fresh key per visit: a shared one would put strangers filling the same form into
// one co-editing session.
function editorConfig(template: ITemplate, locale: Locale, site: string) {
  const ext = extOf(template);
  return {
    document: {
      key: `${ext}_${randomBytes(16).toString("hex")}`,
      fileType: ext,
      title: `${template.meta["card-title"]}.${ext}`,
      url: fileUrl(template),
      permissions: { edit: false, fillForms: true },
    },
    editorConfig: {
      // Complete & Submit force-saves through callbackUrl: without it, it fails.
      callbackUrl: `${site}/api/editor-callback`,
      lang: EDITOR_LANG[locale] ?? locale,
      customization: {
        anonymous: { request: false },
        submitForm: { visible: true, resultMessage: FORM_DOWNLOADING[locale] },
      },
      coEditing: { mode: "strict", change: false },
    },
    documentType: DOCUMENT_TYPES[ext],
    height: "100%",
    width: "100%",
  };
}

const isLocale = (value: string | null): value is Locale =>
  !!value && (LOCALES as readonly string[]).includes(value);

const locale = (value: string | null): Locale | null =>
  isLocale(value) ? value : null;

/**
 * The signed config for ?filename=<slug>&lang=<template's language>&locale=<editor's
 * language>, or null when the catalog has no such template. `site` is the origin the
 * page was opened at, for the callback.
 */
export async function editorConfigFor(
  query: URLSearchParams,
  site: string,
): Promise<object | null> {
  const filename = query.get("filename") ?? "";
  const lang = locale(query.get("lang"));
  const ui = locale(query.get("locale")) ?? lang;
  if (!FILENAME.test(filename) || !lang || !ui) return null;

  const [templates, key] = await Promise.all([getCatalog(lang), getSecret()]);
  const template = templates.find((item) => item.meta.slug === filename);
  if (!template) return null;

  const config = editorConfig(template, ui, site);
  return { ...config, token: signJwt(config, key) };
}
