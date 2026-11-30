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
 *//**
 * Where the page runs, set once before the first render: by `main.tsx` from the
 * document in a browser, by the prerender in Node. Render code reads it here and
 * never from `window`, so the same modules import in both.
 */

// standalone: opened directly, the website's page. framed: any other host's iframe.
// desktop: ONLYOFFICE Desktop's start page.
export type TMode = "standalone" | "framed" | "desktop";

interface IEnv {
  mode: TMode;
  /** The catalogs' `?v=` stamp. */
  dataVersion: string;
  /** What a relative `EMBED_DATA_URL` resolves against. */
  base: string;
}

const env: IEnv = {
  mode: "standalone",
  dataVersion: "dev",
  base: "https://templates.onlyoffice.com/",
};

export const configureEnv = (patch: Partial<IEnv>) => {
  Object.assign(env, patch);
};

export const getEnv = (): Readonly<IEnv> => env;

export const isStandalone = () => env.mode === "standalone";

/** Browser only: `index.html` set the flags and the stamp before this runs. */
export function readBrowserEnv(): IEnv {
  const { dataset } = document.documentElement;
  return {
    mode:
      "desktop" in dataset
        ? "desktop"
        : "standalone" in dataset
          ? "standalone"
          : "framed",
    // Read from the page rather than baked into the bundle, so the bundle's hash
    // and its immutable cache entry outlive a catalog change.
    dataVersion:
      document.querySelector<HTMLMetaElement>('meta[name="embed-data-version"]')
        ?.content || "dev",
    base: location.href,
  };
}
