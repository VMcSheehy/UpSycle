"use client";

import { useEffect } from "react";

/**
 * Sends UTM parameters and the referrer to the first-party attribution route.
 * The request is skipped when the landing has neither.
 */
export default function AttributionCapture() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const payload = {
      utm_source: params.get("utm_source"),
      utm_medium: params.get("utm_medium"),
      utm_campaign: params.get("utm_campaign"),
      utm_content: params.get("utm_content"),
      referrer: document.referrer,
      path: window.location.pathname,
    };
    if (!payload.utm_source && !payload.utm_medium && !payload.utm_campaign && !payload.utm_content && !payload.referrer) {
      return;
    }
    const key = JSON.stringify(payload);
    try {
      if (sessionStorage.getItem("upsycle_attr_sent") === key) return;
      sessionStorage.setItem("upsycle_attr_sent", key);
    } catch {
      // Private mode can block sessionStorage. The request still runs once.
    }
    void fetch("/api/attribution", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true,
    });
  }, []);

  return null;
}
