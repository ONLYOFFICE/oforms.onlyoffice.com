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

import { useEffect, type MouseEvent } from "react";
import { useTranslation } from "react-i18next";
import clsx from "clsx";
import { CardGrid } from "../CardGrid/CardGrid";
import { ArrowIcon } from "../icons";
import { useStrip } from "../../hooks/useStrip";
import type { Locale } from "../../locale";
import {
  TYPE_LABEL_KEYS,
  TYPE_ORDER,
  extOf,
  type ITemplate,
} from "../../types";
import styles from "./Shelves.module.scss";

// A modified or middle click keeps the browser's own handling: a new tab or window.
const isPlainClick = (event: MouseEvent<HTMLAnchorElement>) =>
  event.button === 0 &&
  !event.metaKey &&
  !event.ctrlKey &&
  !event.shiftKey &&
  !event.altKey;

// The standalone grid's widest row.
const SHELF_SIZE = 6;

interface IShelvesProps {
  templates: ITemplate[];
  lang: Locale;
  onSelect: (template: ITemplate) => void;
  onSeeAll: (type: string) => void;
  hrefOf?: (template: ITemplate) => string;
  // Standalone: "See all" is a link crawlers follow; a plain click still filters in place.
  seeAllHref?: (type: string) => string;
  /** Every template in its row: a category page is what links each template page. */
  uncapped?: boolean;
}

interface IRowProps {
  templates: ITemplate[];
  type: string;
  lang: Locale;
  onSelect: (template: ITemplate) => void;
  hrefOf?: (template: ITemplate) => string;
}

// Arrows are for a mouse, which cannot scroll sideways without Shift: out of the tab
// order, since the cards are in it and focusing one scrolls it into view.
const Row = ({ templates, type, lang, onSelect, hrefOf }: IRowProps) => {
  const { t } = useTranslation("embed");
  // Six fit from 1312px; narrower, the server cannot know, so the arrow waits.
  const strip = useStrip(templates.length, templates.length > SHELF_SIZE);

  // Search and category re-render the same scroller, which would keep its offset
  // and open a new list mid-row.
  const first = templates[0]?.id;
  useEffect(() => {
    if (strip.ref.current) strip.ref.current.scrollLeft = 0;
  }, [first, templates.length, strip.ref]);

  return (
    <div className={styles["shelf-row"]}>
      <CardGrid
        ref={strip.ref}
        onScroll={strip.update}
        templates={templates}
        type={type}
        lang={lang}
        onSelect={onSelect}
        hrefOf={hrefOf}
        shelf
      />
      {!strip.start && (
        <button
          className={clsx(styles["shelf-arrow"], styles["shelf-prev"])}
          type="button"
          tabIndex={-1}
          aria-label={t("Previous")}
          onClick={() => strip.go(-1)}
        >
          <ArrowIcon />
        </button>
      )}
      {!strip.end && (
        <button
          className={clsx(styles["shelf-arrow"], styles["shelf-next"])}
          type="button"
          tabIndex={-1}
          aria-label={t("Next")}
          onClick={() => strip.go(1)}
        >
          <ArrowIcon />
        </button>
      )}
    </div>
  );
};

/** The standalone start page: a row per format, in catalog order, of its first six or, on a category page, all. */
const Shelves = ({
  templates,
  lang,
  onSelect,
  onSeeAll,
  hrefOf,
  seeAllHref,
  uncapped,
}: IShelvesProps) => {
  const { t } = useTranslation("MainTemplate");

  return (
    <>
      {TYPE_ORDER.map((type) => {
        const all = templates.filter((template) => extOf(template) === type);
        if (all.length === 0) return null;

        return (
          <section key={type} className={styles.shelf}>
            <div className={styles["shelf-header"]}>
              <h2 className={styles["shelf-title"]}>
                {t(TYPE_LABEL_KEYS[type])}
              </h2>
              {all.length > SHELF_SIZE &&
                (seeAllHref ? (
                  <a
                    className={styles["shelf-more"]}
                    href={seeAllHref(type)}
                    onClick={(event) => {
                      if (isPlainClick(event)) {
                        event.preventDefault();
                        onSeeAll(type);
                      }
                    }}
                  >
                    {t("SeeAll", { ns: "embed" })}
                  </a>
                ) : (
                  <button
                    type="button"
                    className={styles["shelf-more"]}
                    onClick={() => onSeeAll(type)}
                  >
                    {t("SeeAll", { ns: "embed" })}
                  </button>
                ))}
            </div>
            <Row
              templates={uncapped ? all : all.slice(0, SHELF_SIZE)}
              type={type}
              lang={lang}
              onSelect={onSelect}
              hrefOf={hrefOf}
            />
          </section>
        );
      })}
    </>
  );
};

export { Shelves };
