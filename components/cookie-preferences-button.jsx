"use client";

import { COOKIE_PREFERENCES_OPEN_EVENT } from "@/lib/cookie-consent";

export function CookiePreferencesButton({ className = "footer-link-button" }) {
  function openPreferences() {
    window.dispatchEvent(new Event(COOKIE_PREFERENCES_OPEN_EVENT));
  }

  return (
    <button className={className} type="button" onClick={openPreferences}>
      Preferências de cookies
    </button>
  );
}
