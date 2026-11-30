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

import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { CrossIcon } from "../icons";
import type { Locale } from "../../locale";
import type { ITemplate } from "../../types";
import { TemplateDetails } from "./TemplateDetails";
import styles from "./TemplateModal.module.scss";

interface ITemplateModalProps {
  template: ITemplate | null;
  lang: Locale;
  onClose: () => void;
  onUse: (template: ITemplate) => void;
}

function focusOnOpen(node: HTMLButtonElement) {
  const opener = document.activeElement as HTMLElement | null;
  node.focus();
  return () => {
    if (opener?.isConnected) opener.focus();
  };
}

const TemplateModal = ({
  template,
  lang,
  onClose,
  onUse,
}: ITemplateModalProps) => {
  const { t } = useTranslation("TemplateModal");

  useEffect(() => {
    if (!template) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [template, onClose]);

  if (!template) return null;

  return (
    <div className={styles.overlay}>
      <div className={styles.backdrop} onClick={onClose} role="presentation" />

      <div className={styles.modal} role="dialog" aria-modal="true">
        <button
          type="button"
          className={styles["modal-close"]}
          onClick={onClose}
          aria-label={t("Cancel")}
        >
          <CrossIcon />
        </button>

        <TemplateDetails template={template} lang={lang} heading="h2">
          <button
            type="button"
            className={styles["modal-btn-secondary"]}
            onClick={onClose}
          >
            {t("Cancel")}
          </button>
          <button
            ref={focusOnOpen}
            type="button"
            className={styles["modal-btn-primary"]}
            onClick={() => onUse(template)}
          >
            {t("UseThisTemplate")}
          </button>
        </TemplateDetails>
      </div>
    </div>
  );
};

export { TemplateModal };
