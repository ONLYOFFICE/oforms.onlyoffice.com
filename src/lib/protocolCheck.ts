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
 * Opens a custom-protocol link and reports whether anything handled it: the window
 * loses focus to the app's prompt within a second, or it did not. The website's
 * Edit template check; browser only, call it from an event handler.
 */
type TCallback = () => void;

const BLUR_TIMEOUT_MS = 1000;

function openWithBlurCheck(
  open: () => void,
  onFail: TCallback,
  onSuccess: TCallback,
): void {
  const onBlur = () => {
    clearTimeout(timer);
    window.removeEventListener("blur", onBlur);
    onSuccess();
  };
  const timer = setTimeout(() => {
    window.removeEventListener("blur", onBlur);
    onFail();
  }, BLUR_TIMEOUT_MS);
  window.addEventListener("blur", onBlur);
  open();
}

export function protocolCheck(
  uri: string,
  onFail: TCallback,
  onSuccess: TCallback,
  onUnsupported: TCallback,
): void {
  const ua = navigator.userAgent;
  const href = encodeURI(uri);

  if (/OPR|Opera|Firefox/.test(ua) || (/Chrome/.test(ua) && !/Edge/.test(ua))) {
    openWithBlurCheck(
      () => (window.location.href = href),
      onFail,
      onSuccess,
    );
  } else if (/Safari/.test(ua)) {
    // Safari navigates away to an error page on an unknown scheme; a hidden frame does not.
    openWithBlurCheck(
      () => {
        const frame = document.createElement("iframe");
        frame.style.display = "none";
        document.body.appendChild(frame);
        frame.src = href;
      },
      onFail,
      onSuccess,
    );
  } else {
    onUnsupported();
  }
}
