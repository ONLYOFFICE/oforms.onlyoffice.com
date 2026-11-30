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

import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import clsx from "clsx";
import type { Locale } from "../../locale";
import styles from "./Hero.module.scss";

const LABELS: Record<string, string> = {
  mail: "Email",
  linkedin: "LinkedIn",
  facebook: "Facebook",
  wechat: "WeChat",
  weibo: "Weibo",
};

const pageUrl = () => window.location.href.split("#")[0];
const query = (params: Record<string, string>) =>
  new URLSearchParams(params).toString();

// The website's networks (react-share's links and popup sizes); WeChat and Weibo in Chinese only.
const NETWORKS: {
  id: string;
  zh?: boolean;
  link: (url: string) => string;
  popup?: [number, number];
}[] = [
  { id: "mail", link: (url) => `mailto:?${query({ body: url })}` },
  {
    id: "linkedin",
    link: (url) => `https://linkedin.com/shareArticle?${query({ url, mini: "true" })}`,
    popup: [750, 600],
  },
  {
    id: "facebook",
    link: (url) => `https://www.facebook.com/sharer/sharer.php?${query({ u: url })}`,
    popup: [550, 400],
  },
  {
    id: "wechat",
    zh: true,
    link: (url) => `https://www.shareaholic.com/share/wechat/?${query({ link: url })}`,
  },
  {
    id: "weibo",
    zh: true,
    link: (url) => `http://service.weibo.com/share/share.php?${query({ url })}`,
    popup: [660, 550],
  },
];

function share(link: string, popup?: [number, number]) {
  if (!popup) {
    if (link.startsWith("mailto:")) window.location.href = link;
    else window.open(link, "_blank", "noopener");
    return;
  }
  const [width, height] = popup;
  const left = window.outerWidth / 2 + window.screenX - width / 2;
  const top = window.outerHeight / 2 + window.screenY - height / 2;
  window.open(
    link,
    "",
    `width=${width},height=${height},left=${left},top=${top},location=no,toolbar=no,status=no,directories=no,menubar=no,scrollbars=yes,resizable=no,centerscreen=yes,chrome=yes`,
  );
}

/** Buttons rather than links: the page's address is known only in the browser. */
const Share = ({ locale }: { locale: Locale }) => {
  const { t } = useTranslation("form");
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(pageUrl());
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 3000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className={styles.share}>
      <span className={styles["share-heading"]}>{t("Share")}</span>

      <ul className={styles["share-list"]}>
        <li className={styles["share-copy"]}>
          <button
            className={clsx(
              styles["share-button"],
              copied ? styles["share-check"] : styles["share-copy-link"],
            )}
            type="button"
            aria-label={t("Share").replace(/[:：]\s*$/, "")}
            disabled={copied}
            onClick={copy}
          />
          {copied && (
            <span className={styles["share-copied"]} role="status">
              {t("LinkCopied")}
            </span>
          )}
        </li>
        {NETWORKS.filter(({ zh }) => !zh || locale === "zh").map(
          ({ id, link, popup }) => (
            <li key={id}>
              <button
                className={clsx(styles["share-button"], styles[`share-${id}`])}
                type="button"
                aria-label={LABELS[id]}
                onClick={() => share(link(pageUrl()), popup)}
              />
            </li>
          ),
        )}
      </ul>
    </div>
  );
};

export { Share };
