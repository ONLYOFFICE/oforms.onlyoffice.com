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
import styles from "./Cookies.module.scss";

type TConsent = Record<string, "granted" | "denied">;

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

// index.html sets these as Consent Mode defaults and replays the stored choice before GTM.
const DENIED: TConsent = {
  necessary: "granted",
  analytics_storage: "denied",
  ad_storage: "denied",
  ad_user_data: "denied",
  ad_personalization: "denied",
  security_storage: "granted",
  functionality_storage: "denied",
  personalization_storage: "denied",
};
const GRANTED: TConsent = {
  ...DENIED,
  analytics_storage: "granted",
  ad_storage: "granted",
  ad_user_data: "granted",
  ad_personalization: "granted",
};

const COOKIE = "cookie_preferences";
const SITE_URL = process.env.SITE_URL;
const POLICY_URL = "https://docspace.onlyoffice.com/s/FQhZJytwH9Zzt3K";

// As www.onlyoffice.com: here the banner waits for a choice; elsewhere scrolling a
// fifth of the page, or arriving from this host, grants consent. Without a country,
// the browser's language decides.
// prettier-ignore
const STRICT_COUNTRIES = [
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT",
  "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE",
  "NO", "IS", "LI", "CH", "GB", "CN", "SG", "ZA", "NG", "KE",
];
// prettier-ignore
const STRICT_LANGS = [
  "de", "fr", "it", "es", "nl", "pl", "fi", "sv", "da", "hu", "el", "cs", "pt", "ro", "sk",
  "sl", "hr", "et", "lv", "lt", "mt", "ga", "is", "no", "nb", "nn", "lb", "bg", "tr",
  "ca", "eu", "gl", "rm", "en",
];

function readConsent(): TConsent | null {
  const match = document.cookie.match(/(?:^|; )cookie_preferences=([^;]*)/);
  try {
    const value: unknown = match && JSON.parse(decodeURIComponent(match[1]));
    return value && typeof value === "object" ? (value as TConsent) : null;
  } catch {
    return null;
  }
}

function saveConsent(consent: TConsent) {
  document.cookie = `${COOKIE}=${encodeURIComponent(JSON.stringify(consent))}; path=/; max-age=31536000; SameSite=Lax`;
  window.gtag?.("consent", "update", consent);
}

// The key and shape www.onlyoffice.com caches it under.
async function country(): Promise<string | undefined> {
  try {
    const cached = sessionStorage.getItem("IPGeolocationInfo");
    if (cached) return (JSON.parse(cached) as { country?: string }).country;
  } catch {}
  try {
    const res = await fetch(`${SITE_URL}/api/ip-geolocation`);
    if (!res.ok) return undefined;
    const data = (await res.json()) as { country?: string } | null;
    try {
      sessionStorage.setItem("IPGeolocationInfo", JSON.stringify(data));
    } catch {}
    return data?.country;
  } catch {
    return undefined;
  }
}

async function isStrict(): Promise<boolean> {
  const code = await country();
  return code
    ? STRICT_COUNTRIES.includes(code)
    : STRICT_LANGS.includes(navigator.language.slice(0, 2).toLowerCase());
}

const fromThisHost = () => {
  try {
    return new URL(document.referrer).hostname === location.hostname;
  } catch {
    return false;
  }
};

const CrossIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="M6 6l12 12M18 6L6 18"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);

const Settings = ({
  consent,
  onSave,
  onClose,
}: {
  consent: TConsent;
  onSave: (consent: TConsent) => void;
  onClose: () => void;
}) => {
  const { t } = useTranslation("common");
  const ref = useRef<HTMLDialogElement>(null);
  const [analytics, setAnalytics] = useState(
    consent.analytics_storage === "granted",
  );
  const [marketing, setMarketing] = useState(consent.ad_storage === "granted");

  useEffect(() => ref.current?.showModal(), []);

  const save = () => {
    const ads = marketing ? "granted" : "denied";
    onSave({
      ...consent,
      analytics_storage: analytics ? "granted" : "denied",
      ad_storage: ads,
      ad_user_data: ads,
      ad_personalization: ads,
    });
  };

  const options = [
    { key: "Technical", checked: true },
    { key: "Analytical", checked: analytics, set: setAnalytics },
    { key: "Marketing", checked: marketing, set: setMarketing },
  ];

  return (
    <dialog
      ref={ref}
      className={styles.settings}
      aria-labelledby="cookie-settings-title"
      onClose={onClose}
      onClick={(event) => event.target === ref.current && onClose()}
    >
      <div className={styles["settings-header"]}>
        <h2 id="cookie-settings-title">{t("CookieSettings")}</h2>
        <button
          type="button"
          className={styles.close}
          aria-label={t("Cancel", { ns: "TemplateModal" })}
          onClick={onClose}
        >
          <CrossIcon />
        </button>
      </div>
      {options.map(({ key, checked, set }) => (
        <label key={key} className={styles.option}>
          <input
            type="checkbox"
            checked={checked}
            disabled={!set}
            onChange={(event) => set?.(event.target.checked)}
          />
          <span>
            <span className={styles["option-title"]}>{t(key)}</span>
            <span className={styles["option-text"]}>
              {t(`${key}Description`)}
            </span>
          </span>
        </label>
      ))}
      <button type="button" className={styles.button} onClick={save}>
        {t("ConfirmMyChoices")}
      </button>
    </dialog>
  );
};

type TView = "none" | "banner" | "fab" | "settings";

/** The website's cookie consent: banner, settings dialog and the button that reopens them. */
const Cookies = () => {
  const { t } = useTranslation("common");
  const [view, setView] = useState<TView>("none");
  const [strict, setStrict] = useState(true);
  const [consent, setConsent] = useState<TConsent>(
    () => readConsent() ?? DENIED,
  );

  const choose = (next: TConsent) => {
    saveConsent(next);
    setConsent(next);
    setView("fab");
  };

  useEffect(() => {
    if (readConsent()) {
      setView("fab");
      return;
    }
    let onScroll: (() => void) | undefined;
    let live = true;
    void isStrict().then((value) => {
      if (!live) return;
      setStrict(value);
      if (!value && fromThisHost()) {
        choose(GRANTED);
        return;
      }
      setView("banner");
      if (value) return;
      onScroll = () => {
        const { scrollY, innerHeight } = window;
        if (
          (scrollY + innerHeight) / document.documentElement.scrollHeight <
            0.2 ||
          readConsent()
        )
          return;
        saveConsent(GRANTED);
        setConsent(GRANTED);
        window.removeEventListener("scroll", onScroll!);
      };
      window.addEventListener("scroll", onScroll, { passive: true });
    });
    return () => {
      live = false;
      if (onScroll) window.removeEventListener("scroll", onScroll);
    };
  }, []);

  if (view === "fab") {
    return (
      <button
        type="button"
        className={styles.fab}
        aria-label={t("CookieSettings")}
        onClick={() => setView("banner")}
      />
    );
  }

  if (view === "settings") {
    return (
      <Settings
        consent={consent}
        onSave={choose}
        onClose={() => setView("fab")}
      />
    );
  }

  if (view !== "banner") return null;

  // Every locale marks the one link `<0>…</0>`; Trans would add its HTML parser, 4 KB.
  const [before, link, after] = t("CookieText").split(/<\/?0>/);

  return (
    <section
      className={styles.banner}
      aria-label={t("CookieSettings")}
      data-closable={strict ? undefined : ""}
    >
      <p className={styles.text}>
        <span>
          {before}
          <a href={POLICY_URL} target="_blank" rel="noopener">
            {link}
          </a>
          {after}
        </span>
      </p>
      <div className={styles.buttons}>
        <button
          type="button"
          className={styles.button}
          onClick={() => choose(DENIED)}
        >
          {t("Deny")}
        </button>
        <button
          type="button"
          className={styles.button}
          onClick={() => setView("settings")}
        >
          {t("Customize")}
        </button>
        <button
          type="button"
          className={styles.button}
          onClick={() => choose(GRANTED)}
        >
          {t("AcceptAll")}
        </button>
      </div>
      {!strict && (
        <button
          type="button"
          className={styles.close}
          aria-label={t("Cancel", { ns: "TemplateModal" })}
          onClick={() => setView("fab")}
        >
          <CrossIcon />
        </button>
      )}
    </section>
  );
};

export { Cookies };
