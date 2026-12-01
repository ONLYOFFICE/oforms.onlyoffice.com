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
import { fileUrl, loadCatalog } from "../../data";
import { signJwt } from "../../lib/jwt";
import type { Locale } from "../../locale";
import { extOf, type ITemplate, type TAllowedTypes } from "../../types";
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

const DOC_SERVICE_URL = (process.env.DOCSERVICE_URL || "").replace(
  /\/$/,
  "",
);
const DOC_SERVICE_SECRET = process.env.DOCSERVICE_SECRET || "";

// The same checks the site's server made before it signed anything.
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

function randomKey(ext: string): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return `${ext}_${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

// A fresh key per visit: a shared one would put strangers filling the same form
// into one co-editing session.
function editorConfig(
  template: ITemplate,
  locale: Locale,
  resultMessage: string,
) {
  const ext = extOf(template);
  return {
    document: {
      key: randomKey(ext),
      fileType: ext,
      title: `${template.meta["card-title"]}.${ext}`,
      url: fileUrl(template),
      permissions: { edit: false, fillForms: true },
    },
    editorConfig: {
      callbackUrl: `${location.origin}/api/editor-callback`,
      lang: EDITOR_LANG[locale] ?? locale,
      // Complete & Submit force-saves through callbackUrl: without the API origin it fails.
      customization: {
        anonymous: { request: false },
        submitForm: { visible: true, resultMessage },
      },
      coEditing: { mode: "strict", change: false },
    },
    documentType: DOCUMENT_TYPES[ext],
    height: "100%",
    width: "100%",
  };
}

const FRAME_ID = "editor-frame";

/** Fills a template in Document Server, with the config signed in the browser. */
const EditorPage = ({ filename, lang, locale }: IEditorPageProps) => {
  const { t } = useTranslation("embed");
  const [status, setStatus] = useState<"loading" | "missing" | "failed">(
    "loading",
  );

  useEffect(() => {
    let cancelled = false;

    (async () => {
      if (!FILENAME.test(filename)) return setStatus("missing");
      if (!DOC_SERVICE_URL || !DOC_SERVICE_SECRET) {
        throw new Error("DOCSERVICE_URL or _SECRET is not configured");
      }
      const [list] = await Promise.all([loadCatalog(lang), loadApi()]);
      const template = list.find((item) => item.meta.slug === filename);
      if (cancelled) return;
      if (!template) return setStatus("missing");

      const config = editorConfig(template, locale, t("FormDownloading"));
      const token = await signJwt(config, DOC_SERVICE_SECRET);
      if (cancelled || !window.DocsAPI) return;

      document.title = `${template.meta["card-title"]} | ONLYOFFICE`;
      // Submitting stores nothing for the visitor, so it hands them the filled file.
      const editor: IDocEditor = new window.DocsAPI.DocEditor(FRAME_ID, {
        ...config,
        token,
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
