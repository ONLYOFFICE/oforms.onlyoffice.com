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

import { useRef } from "react";
import { useTranslation } from "react-i18next";
import clsx from "clsx";
import type { Locale } from "../../locale";
import { protocolCheck } from "../../lib/protocolCheck";
import styles from "./Hero.module.scss";
import page from "./TemplatePage.module.scss";

interface ITemplateButtonsProps {
  /** The file name Desktop saves it under. */
  name: string;
  url: string;
  /** PDF forms only. */
  editorHref: string | null;
  locale: Locale;
}

const SITE_URL = (process.env.EMBED_SITE_URL || "").replace(/\/$/, "");

/**
 * Fill out opens the online editor; Edit template asks the installed Desktop
 * Editors to open the file, and says where to get them when nothing answers.
 */
const TemplateButtons = ({
  name,
  url,
  editorHref,
  locale,
}: ITemplateButtonsProps) => {
  const { t } = useTranslation("form");
  // A native dialog: focus, Escape and the top layer for free, and closed in the markup.
  const dialog = useRef<HTMLDialogElement>(null);
  const open = () => dialog.current?.showModal();

  const edit = () =>
    protocolCheck(
      `oo-office://open|f|n|${name}|${url}`,
      open,
      () => dialog.current?.close(),
      open,
    );

  return (
    <>
      <div className={styles.buttons}>
        {editorHref && (
          <a
            className={clsx(page.button, page["button-dark"])}
            href={editorHref}
            target="_blank"
            rel="noopener"
          >
            {t("FillOutPDFForm")}
          </a>
        )}
        <button
          className={clsx(page.button, page["button-outline"])}
          type="button"
          onClick={edit}
        >
          {t("EditTemplate")}
        </button>
      </div>

      <dialog
        className={styles.modal}
        ref={dialog}
        aria-labelledby="not-installed-heading"
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
      >
        <div className={styles["modal-body"]}>
          <button
            className={styles["modal-close"]}
            type="button"
            aria-label={t("Cancel", { ns: "TemplateModal" })}
            onClick={() => dialog.current?.close()}
          />
          <div className={styles["modal-heading"]} id="not-installed-heading">
            {t("OODesktopEditorsNotInstalled")}
          </div>
          <p className={styles["modal-text"]}>
            {t("PleaseDownloadItAndInstall")}
          </p>
          <a
            className={clsx(page.button, page["button-dark"])}
            href={`${SITE_URL}${locale === "en" ? "" : `/${locale}`}/download-desktop`}
          >
            {t("GetItNow")}
          </a>
        </div>
      </dialog>
    </>
  );
};

export { TemplateButtons };
