// Granular Safe Telemetry Blocker & Debloat Engine for Google Gemini
// Runs BEFORE Gemini's Angular app initializes to cleanly intercept sendBeacon, fetch, XHR, and <a ping>.
// Features a strict CRITICAL ALLOWLIST so core chat, auth, streaming, images, and anti-bot checks never break.
// Every category is individually toggleable from Settings -> Telemetry & Debloat (Ctrl+.).
(function () {
  "use strict";

  if (window.self !== window.top) return;
  if (window.__GEMINI_DESKTOP_TELEMETRY_INSTALLED__) return;
  window.__GEMINI_DESKTOP_TELEMETRY_INSTALLED__ = true;

  const STORAGE_KEY = "gemini_desktop_prefs_v1";
  const DEBLOAT_STYLE_ID = "gd-debloat-style";

  const DEFAULTS = {
    blockClearcutLogs: true, // play.google.com/log, logs.google.com
    blockGen204Pings: true, // gen_204, generate_204, client_204, csi_204
    blockAnalyticsAds: true, // google-analytics, googletagmanager, doubleclick, ads
    blockCrashCspReports: true, // csp.withgoogle.com, firebaselogging, crashlytics, jserror
    blockLinkPings: true, // <a ping="..."> & non-critical beacon tracking
    blockOgsWidget: false, // ogs.google.com subframe widget (optional RAM saver)
    hideUpgradeUltra: true, // Hide "Upgrade to Google AI Ultra" & upsell banners
    hideAvatarMenu: true, // Hide "Avatar" in Settings
    hideFeedbackMenu: true, // Hide "Send feedback" in Settings
    hideHelpMenu: true, // Hide "Help" in Settings
  };

  let config = loadInitialConfig();
  let blockedTotal = 0;
  const blockedByHost = Object.create(null);
  const blockedByCategory = {
    clearcut: 0,
    gen204: 0,
    analytics: 0,
    crashCsp: 0,
    ogs: 0,
  };
  const observedAllowed = Object.create(null);

  function loadInitialConfig() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return sanitizeConfig(JSON.parse(raw));
    } catch (_) {}
    return Object.assign({}, DEFAULTS);
  }

  function sanitizeConfig(src) {
    const out = Object.assign({}, DEFAULTS);
    if (!src || typeof src !== "object") return out;
    // Back-compat with earlier single boolean flag if present
    if (typeof src.blockTelemetry === "boolean" && src.blockClearcutLogs === undefined) {
      out.blockClearcutLogs = src.blockTelemetry;
      out.blockGen204Pings = src.blockTelemetry;
      out.blockAnalyticsAds = src.blockTelemetry;
      out.blockCrashCspReports = src.blockTelemetry;
      out.blockLinkPings = src.blockTelemetry;
    }
    if (typeof src.blockClearcutLogs === "boolean") out.blockClearcutLogs = src.blockClearcutLogs;
    if (typeof src.blockGen204Pings === "boolean") out.blockGen204Pings = src.blockGen204Pings;
    if (typeof src.blockAnalyticsAds === "boolean") out.blockAnalyticsAds = src.blockAnalyticsAds;
    if (typeof src.blockCrashCspReports === "boolean") {
      out.blockCrashCspReports = src.blockCrashCspReports;
    }
    if (typeof src.blockLinkPings === "boolean") out.blockLinkPings = src.blockLinkPings;
    if (typeof src.blockOgsWidget === "boolean") out.blockOgsWidget = src.blockOgsWidget;
    if (typeof src.hideUpgradeUltra === "boolean") out.hideUpgradeUltra = src.hideUpgradeUltra;
    if (typeof src.hideAvatarMenu === "boolean") out.hideAvatarMenu = src.hideAvatarMenu;
    if (typeof src.hideFeedbackMenu === "boolean") out.hideFeedbackMenu = src.hideFeedbackMenu;
    if (typeof src.hideHelpMenu === "boolean") out.hideHelpMenu = src.hideHelpMenu;
    return out;
  }

  // CRITICAL ALLOWLIST: NEVER block core Gemini chat, streaming, auth, upload, or Google anti-abuse endpoints.
  function isCriticalAllowedUrl(urlObj) {
    const host = urlObj.hostname.toLowerCase();
    const path = urlObj.pathname;

    if (
      host === "gemini.google.com" &&
      (path.includes("/_/BardChatUi") ||
        path.includes("batchexecute") ||
        path.includes("StreamGenerate") ||
        path.includes("GenerateContent") ||
        path.startsWith("/app") ||
        path.startsWith("/u/"))
    ) {
      const lp = path.toLowerCase();
      if (
        !lp.endsWith("/gen_204") &&
        !lp.endsWith("/generate_204") &&
        !lp.endsWith("/client_204") &&
        !lp.endsWith("/csi_204") &&
        !lp.includes("/jserror") &&
        !lp.includes("/log")
      ) {
        return true;
      }
    }

    if (
      host === "waa-pa.clients6.google.com" ||
      host === "jnn-pa.googleapis.com" ||
      host === "signaler-pa.clients6.google.com" ||
      host === "people-pa.clients6.google.com" ||
      host === "upload.googleapis.com" ||
      host === "content-push.googleapis.com" ||
      host === "accounts.google.com" ||
      host === "myaccount.google.com" ||
      host === "gds.google.com" ||
      host === "consent.google.com" ||
      host.endsWith(".googleusercontent.com") ||
      host === "googleusercontent.com" ||
      host.endsWith(".usercontent.google.com")
    ) {
      return true;
    }

    return false;
  }

  // Classifies a URL into a telemetry category, or returns null if functional/unknown.
  function classifyTelemetryUrl(urlObj) {
    const host = urlObj.hostname.toLowerCase();
    const path = urlObj.pathname.toLowerCase();

    // 1. Clearcut / Play telemetry log collectors
    if (
      (host === "play.google.com" && path.startsWith("/log")) ||
      (host === "play-fe.googleapis.com" && path.startsWith("/log")) ||
      host === "logs.google.com" ||
      (host.endsWith(".google.com") && path.includes("/log") && urlObj.search.includes("format=json"))
    ) {
      return config.blockClearcutLogs ? "clearcut" : null;
    }

    // 2. 204 telemetry / CSI / interaction pings
    if (
      path === "/gen_204" ||
      path.endsWith("/gen_204") ||
      path === "/generate_204" ||
      path.endsWith("/generate_204") ||
      path.endsWith("/client_204") ||
      path.endsWith("/csi_204") ||
      path.endsWith("/error_204") ||
      path.includes("/clientmetrics")
    ) {
      return config.blockGen204Pings ? "gen204" : null;
    }

    // 3. Google Analytics, Tag Manager, Conversion Tracking & Ads trackers
    if (
      host === "www.google-analytics.com" ||
      host === "analytics.google.com" ||
      host === "ssl.google-analytics.com" ||
      host === "www.googletagmanager.com" ||
      host === "tagmanager.google.com" ||
      host === "adservice.google.com" ||
      host === "googleadservices.com" ||
      host === "ogads-pa.clients6.google.com" ||
      ((host.startsWith("www.google.") || host === "google.com") && path.startsWith("/ccm/collect")) ||
      host.endsWith(".doubleclick.net") ||
      host === "doubleclick.net" ||
      host.endsWith(".googlesyndication.com")
    ) {
      return config.blockAnalyticsAds ? "analytics" : null;
    }

    // 4. Crash, JS error & CSP telemetry reports
    if (
      host === "csp.withgoogle.com" ||
      host === "firebaselogging-pa.googleapis.com" ||
      host === "crashlyticsreports-pa.googleapis.com" ||
      path.includes("/jserror")
    ) {
      return config.blockCrashCspReports ? "crashCsp" : null;
    }

    // 5. Optional One Google Bar widget subframe
    if (host === "ogs.google.com") {
      return config.blockOgsWidget ? "ogs" : null;
    }

    return null;
  }

  function parseUrlSafe(input) {
    try {
      const raw =
        typeof input === "string"
          ? input
          : input && typeof input.url === "string"
          ? input.url
          : "";
      if (!raw) return null;
      return new URL(raw, window.location.origin);
    } catch (_) {
      return null;
    }
  }

  function summarizeEndpoint(urlObj) {
    // Privacy-safe key: hostname + first 2 path segments (NEVER logs query params, tokens, or chat IDs)
    const segs = urlObj.pathname.split("/").filter(Boolean).slice(0, 2);
    return urlObj.hostname.toLowerCase() + "/" + segs.join("/");
  }

  function shouldBlockRequest(input, isBeacon) {
    const urlObj = parseUrlSafe(input);
    if (!urlObj) return { block: false, key: "" };

    // Ignore internal Tauri IPC requests completely
    const lh = urlObj.hostname.toLowerCase();
    if (lh === "localhost" || lh === "ipc.localhost" || lh === "tauri.localhost") {
      return { block: false, key: "" };
    }

    const key = summarizeEndpoint(urlObj);
    if (isCriticalAllowedUrl(urlObj)) {
      observedAllowed[key] = (observedAllowed[key] || 0) + 1;
      return { block: false, key: key };
    }

    const category = classifyTelemetryUrl(urlObj);
    if (category) {
      blockedTotal++;
      blockedByHost[key] = (blockedByHost[key] || 0) + 1;
      if (blockedByCategory[category] !== undefined) {
        blockedByCategory[category]++;
      }
      window.dispatchEvent(new CustomEvent("gd-telemetry-stats", { detail: getStats() }));
      return { block: true, key: key };
    }

    // If sendBeacon targets a non-critical unknown Google logging path when blockLinkPings is ON
    if (isBeacon && config.blockLinkPings) {
      const lp = urlObj.pathname.toLowerCase();
      if (lp.includes("beacon") || lp.includes("telemetry") || lp.includes("metrics")) {
        blockedTotal++;
        blockedByHost[key] = (blockedByHost[key] || 0) + 1;
        blockedByCategory.gen204++;
        window.dispatchEvent(new CustomEvent("gd-telemetry-stats", { detail: getStats() }));
        return { block: true, key: key };
      }
    }

    observedAllowed[key] = (observedAllowed[key] || 0) + 1;
    return { block: false, key: key };
  }

  // 1. Intercept navigator.sendBeacon
  if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
    const origSendBeacon = navigator.sendBeacon.bind(navigator);
    try {
      navigator.sendBeacon = function (url, data) {
        if (shouldBlockRequest(url, true).block) {
          return true;
        }
        return origSendBeacon(url, data);
      };
    } catch (_) {}
  }

  // 2. Intercept window.fetch
  if (typeof window.fetch === "function") {
    const origFetch = window.fetch.bind(window);
    try {
      window.fetch = function (input, init) {
        if (shouldBlockRequest(input, false).block) {
          return Promise.resolve(new Response(null, { status: 204, statusText: "No Content" }));
        }
        return origFetch(input, init);
      };
    } catch (_) {}
  }

  // 3. Intercept XMLHttpRequest
  if (typeof XMLHttpRequest !== "undefined" && XMLHttpRequest.prototype) {
    const origOpen = XMLHttpRequest.prototype.open;
    const origSend = XMLHttpRequest.prototype.send;

    XMLHttpRequest.prototype.open = function (method, url) {
      this.__gdTargetUrl = url;
      return origOpen.apply(this, arguments);
    };

    XMLHttpRequest.prototype.send = function () {
      if (this.__gdTargetUrl && shouldBlockRequest(this.__gdTargetUrl, false).block) {
        const xhr = this;
        try {
          Object.defineProperty(xhr, "readyState", { configurable: true, value: 4 });
          Object.defineProperty(xhr, "status", { configurable: true, value: 204 });
          Object.defineProperty(xhr, "statusText", { configurable: true, value: "No Content" });
          Object.defineProperty(xhr, "responseText", { configurable: true, value: "" });
          Object.defineProperty(xhr, "response", { configurable: true, value: "" });
        } catch (_) {}
        setTimeout(function () {
          try {
            if (typeof xhr.onreadystatechange === "function") xhr.onreadystatechange();
            if (typeof xhr.onload === "function") xhr.onload();
            xhr.dispatchEvent(new Event("load"));
            xhr.dispatchEvent(new Event("loadend"));
          } catch (_) {}
        }, 0);
        return;
      }
      return origSend.apply(this, arguments);
    };
  }

  // 4. Strip <a ping="..."> outbound click-tracking beacons when blockLinkPings is enabled
  document.addEventListener(
    "click",
    function (event) {
      if (!config.blockLinkPings) return;
      const anchor = event.target && event.target.closest ? event.target.closest("a[ping]") : null;
      if (anchor) {
        anchor.removeAttribute("ping");
      }
    },
    true
  );

  // 5. UI Debloat CSS (hides upsell banners, clutter menu items marked by theme_hud, and OGS iframe)
  function applyDebloatStyles() {
    if (!document.documentElement) return;
    let style = document.getElementById(DEBLOAT_STYLE_ID);
    if (!style) {
      style = document.createElement("style");
      style.id = DEBLOAT_STYLE_ID;
      (document.head || document.documentElement).appendChild(style);
    }

    let css = `
      [data-gd-clutter-hidden="1"] {
        display: none !important;
      }
    `;

    if (config.hideUpgradeUltra) {
      css += `
        .settings-upgrade-menu-item,
        a[href*="one.google.com/explore-plan"],
        a[href*="one.google.com/ai"],
        a[href*="gemini.google.com/advanced"],
        a[href*="gemini.google.com/subscriptions"],
        a[href*="gemini.google.com/upgrade"],
        .upgrade-button,
        .upsell-banner,
        bard-upsell-banner,
        upsell-button {
          display: none !important;
        }
      `;
    }

    if (config.blockOgsWidget) {
      css += `
        iframe[src*="ogs.google.com"] {
          display: none !important;
        }
      `;
    }

    style.textContent = css;
  }

  function trimUnusedIframes() {
    if (!config.blockOgsWidget || !document.body) return;
    const frames = document.querySelectorAll('iframe[src*="ogs.google.com"]');
    for (let i = 0; i < frames.length; i++) {
      if (frames[i].getAttribute("src") !== "about:blank") {
        frames[i].setAttribute("src", "about:blank");
      }
    }
  }

  function getStats() {
    const topBlocked = Object.keys(blockedByHost)
      .map(function (k) {
        return { endpoint: k, count: blockedByHost[k] };
      })
      .sort(function (a, b) {
        return b.count - a.count;
      })
      .slice(0, 12);

    const topAllowed = Object.keys(observedAllowed)
      .map(function (k) {
        return { endpoint: k, count: observedAllowed[k] };
      })
      .sort(function (a, b) {
        return b.count - a.count;
      })
      .slice(0, 20);

    return {
      blockedTotal: blockedTotal,
      byCategory: Object.assign({}, blockedByCategory),
      topBlocked: topBlocked,
      topAllowed: topAllowed,
    };
  }

  window.__GEMINI_DESKTOP_TELEMETRY__ = {
    updateConfig: function (next) {
      config = sanitizeConfig(next);
      applyDebloatStyles();
      trimUnusedIframes();
    },
    getStats: getStats,
  };

  // Warm DNS/TLS connections for Gemini static assets as early as possible on cold start
  function injectPreconnectHints() {
    const head = document.head || document.documentElement;
    if (!head) return;
    [
      "https://gemini.gstatic.com",
      "https://www.gstatic.com",
      "https://fonts.gstatic.com",
    ].forEach(function (origin) {
      if (head.querySelector('link[rel="preconnect"][href="' + origin + '"]')) return;
      const link = document.createElement("link");
      link.rel = "preconnect";
      link.href = origin;
      link.crossOrigin = "anonymous";
      head.appendChild(link);
    });
  }

  injectPreconnectHints();

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      function () {
        injectPreconnectHints();
        applyDebloatStyles();
        trimUnusedIframes();
      },
      { once: true }
    );
  } else {
    applyDebloatStyles();
    trimUnusedIframes();
  }
})();
