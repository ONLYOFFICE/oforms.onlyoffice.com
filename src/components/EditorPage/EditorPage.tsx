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
 */ import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Locale } from "../../locale";
import styles from "./EditorPage.module.scss";

declare global {
  interface Window {
    DocsAPI?: {
      DocEditor: new (id: string, config: object) => IDocEditor;
    };
  }
}

interface IDocEditor {
  downloadAs(format: string): void;
}

interface IEditorPageProps {
  filename: string;
  /** The template's language: which catalog holds `filename`. */
  lang: Locale;
  /** The editor's interface language. */
  locale: Locale;
}

const DOC_SERVICE_URL = (process.env.DOCSERVICE_URL || "").replace(/\/$/, "");

let api: Promise<void> | null = null;

const loadApi = () =>
  (api ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `${DOC_SERVICE_URL}/web-apps/apps/api/documents/api.js`;
    script.onload = () => resolve();
    script.onerror = () => {
      api = null;
      reject(new Error(`could not load ${script.src}`));
    };
    document.head.append(script);
  }));

// The config with its token, signed by the API (server/editor.ts): the JWT secret
// never reaches the browser. null when the catalog has no such template.
async function loadConfig(
  filename: string,
  lang: Locale,
  locale: Locale,
): Promise<object | null> {
  const query = new URLSearchParams({ filename, lang, locale });
  const res = await fetch(`/api/editor-config?${query}`, {
    signal: AbortSignal.timeout(15000),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`editor config: HTTP ${res.status}`);
  return res.json();
}

const FRAME_ID = "editor-frame";

/** Fills a template in Document Server, with the config the API signed. */
const EditorPage = ({ filename, lang, locale }: IEditorPageProps) => {
  const { t } = useTranslation("embed");
  const [status, setStatus] = useState<"loading" | "missing" | "failed">(
    "loading",
  );

  useEffect(() => {
    let cancelled = false;

    (async () => {
      if (!DOC_SERVICE_URL) throw new Error("DOCSERVICE_URL is not configured");
      const [config] = await Promise.all([
        loadConfig(filename, lang, locale),
        loadApi(),
      ]);
      if (cancelled) return;
      if (!config) return setStatus("missing");
      if (!window.DocsAPI) return;

      const title = (config as { document?: { title?: string } }).document
        ?.title;
      if (title)
        document.title = `${title.slice(0, title.lastIndexOf("."))} | ONLYOFFICE`;
      // Submitting stores nothing for the visitor, so it hands them the filled file.
      const editor: IDocEditor = new window.DocsAPI.DocEditor(FRAME_ID, {
        ...config,
        events: {
          onSubmit: () => editor.downloadAs("pdf"),
          onDownloadAs: ({ data }: { data: { url: string } }) =>
            location.assign(data.url),
        },
      });
    })().catch((error) => {
      console.error("[oforms-embed] editor", error);
      if (!cancelled) setStatus("failed");
    });

    return () => {
      cancelled = true;
    };
  }, [filename, lang, locale, t]);

  return (
    <div className={styles.editor}>
      {status !== "loading" && (
        <p className={styles.notice}>
          {t(status === "missing" ? "TemplateNotFound" : "LoadFailed")}
        </p>
      )}
      <div id={FRAME_ID} className={styles.frame} />
    </div>
  );
};

export { EditorPage };
