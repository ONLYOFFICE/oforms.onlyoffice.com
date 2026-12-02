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

import { useTranslation } from "react-i18next";
import clsx from "clsx";
import type { TAllowedTypes } from "../../types";
import { ArrowIcon } from "../icons";
import { useStrip } from "../../hooks/useStrip";
import styles from "./Hero.module.scss";

interface IPageSliderProps {
  pages: string[];
  name: string;
  format: TAllowedTypes;
  /** The template's language: the alts are its name, and it keeps the images visible under `data-relang`. */
  lang: string;
}

/**
 * The template's page images in a scroll-snap strip, one per view. Each starts in a
 * box of its format's usual page shape and takes its own once it loads, in CSS, so it
 * does not wait for hydration.
 */
const PageSlider = ({ pages, name, format, lang }: IPageSliderProps) => {
  const { t } = useTranslation("embed");
  const strip = useStrip(pages.length);

  if (pages.length === 0) return null;

  return (
    <div className={styles.slider}>
      <div
        className={styles["slider-strip"]}
        ref={strip.ref}
        onScroll={strip.update}
        lang={lang}
      >
        {pages.map((src, index) => (
          <div className={styles["slider-item"]} key={src}>
            <img
              className={clsx(styles["slider-img"], styles[`slider-img-${format}`])}
              src={src}
              alt={`${name} ${index + 1}`}
              loading={index === 0 ? undefined : "lazy"}
              decoding="async"
            />
          </div>
        ))}
      </div>

      {pages.length > 1 && (
        <>
          <button
            className={clsx(styles["slider-button"], styles["slider-prev"])}
            type="button"
            aria-label={t("Previous")}
            disabled={strip.start}
            onClick={() => strip.go(-1)}
          >
            <ArrowIcon />
          </button>
          <button
            className={clsx(styles["slider-button"], styles["slider-next"])}
            type="button"
            aria-label={t("Next")}
            disabled={strip.end}
            onClick={() => strip.go(1)}
          >
            <ArrowIcon />
          </button>
        </>
      )}
    </div>
  );
};

export { PageSlider };
