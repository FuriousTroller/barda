// Subframe helper injected via Tauri `initialization_script_for_all_frames`.
// Only activates inside Google's One Bar / Account Switcher iframe (`ogs.google.com` or `about:blank`
// account widget) to synchronize theme colors, Glassmorphism, and the Telemetry `hideUpgradeUltra` toggle.
// 100% Trusted-Types CSP safe (ZERO .innerHTML).
(function () {
  "use strict";

  if (window.self === window.top) return;
  if (window.__GEMINI_DESKTOP_ACCT_FRAME__) return;

  const host = (location.hostname || "").toLowerCase();
  const isOgs = host === "ogs.google.com";
  const isBlank = location.protocol === "about:";
  if (!isOgs && !isBlank) return;

  window.__GEMINI_DESKTOP_ACCT_FRAME__ = true;

  const STYLE_ID = "gd-subframe-account-style";
  let state = null;
  let observer = null;
  let scanTimer = null;

  function hexToRgba(hex, alpha) {
    const clean = String(hex || "").replace("#", "");
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return "rgba(30, 31, 32, " + alpha + ")";
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return "rgba(" + r + ", " + g + ", " + b + ", " + alpha + ")";
  }

  function hasOpaqueBg(el) {
    if (!el || el.nodeType !== 1) return false;
    const bg = getComputedStyle(el).backgroundColor;
    if (!bg || bg === "transparent" || bg === "rgba(0, 0, 0, 0)") return false;
    const m = bg.match(/rgba?\([^,]+,[^,]+,[^,]+(?:,\s*([\d.]+))?\)/);
    if (m && m[1] !== undefined && parseFloat(m[1]) < 0.05) return false;
    return true;
  }

  function isAccountWidgetDocument() {
    if (isOgs && location.pathname.includes("/widget/account")) return true;
    if (!document.body) return false;
    const txt = (document.body.textContent || "").replace(/\s+/g, " ").toLowerCase();
    return (
      txt.includes("manage your google account") ||
      txt.includes("quản lý tài khoản google") ||
      txt.includes("sign out") ||
      txt.includes("đăng xuất") ||
      txt.includes("add another account") ||
      txt.includes("thêm tài khoản khác") ||
      txt.includes("upgrade to google ai")
    );
  }

  function ensureStyle() {
    if (!state || !document.documentElement) return;
    if (!isAccountWidgetDocument()) return;

    let style = document.getElementById(STYLE_ID);
    if (!style) {
      style = document.createElement("style");
      style.id = STYLE_ID;
      (document.head || document.documentElement).appendChild(style);
    }

    const c = state.palette;
    const glassOn = !!state.glassOn;
    const applyTheme = !!state.isOverride || glassOn;

    let css = `
      [data-gd-clutter-hidden="1"] {
        display: none !important;
      }
    `;

    if (applyTheme && c) {
      // Outer glass blur & border live on the parent <iframe data-gd-account-iframe="1"> so WebKitGTK
      // blurs the real Gemini chat behind it; keep iframe document & outer shell transparent.
      const cardBg = glassOn
        ? hexToRgba(c.surfaceMid, c.isLight ? 0.62 : 0.48)
        : c.surfaceMid;
      const hoverBg = c.isLight ? "rgba(31, 31, 31, 0.08)" : "rgba(255, 255, 255, 0.09)";

      css += `
        html,
        body,
        [data-gd-acct-clear="1"],
        [data-gd-acct-surface="1"] {
          background: transparent !important;
          background-color: transparent !important;
          background-image: none !important;
          box-shadow: none !important;
          border-color: transparent !important;
          color: ${c.text} !important;
          color-scheme: ${c.isLight ? "light" : "dark"} !important;
        }

        html,
        body {
          margin: 0 !important;
          padding: 0 !important;
          overflow: hidden !important;
        }

        [data-gd-acct-clear="1"] {
          margin: 0 !important;
          padding: 0 !important;
        }

        [data-gd-acct-surface="1"] {
          border: none !important;
          margin: 0 !important;
          width: 100% !important;
          max-width: 100% !important;
          box-sizing: border-box !important;
        }

        [data-gd-acct-card="1"] {
          background-color: ${cardBg} !important;
          color: ${c.text} !important;
          border: none !important;
          box-shadow: inset 0 0 0 1px ${c.border} !important;
          box-sizing: border-box !important;
        }

        * {
          scrollbar-width: none !important;
        }
        *::-webkit-scrollbar {
          display: none !important;
        }

        a[data-gd-acct-card="1"]:hover,
        button[data-gd-acct-card="1"]:hover,
        [role="button"][data-gd-acct-card="1"]:hover {
          background-color: ${hoverBg} !important;
        }

        [data-gd-acct-surface="1"] a,
        [data-gd-acct-surface="1"] button,
        [data-gd-acct-surface="1"] svg {
          color: ${c.text} !important;
        }
      `;
    }

    if (state.hideUpgradeUltra) {
      css += `
        a[href*="one.google.com/explore-plan"],
        a[href*="one.google.com/ai"],
        a[href*="gemini.google.com/advanced"],
        a[href*="gemini.google.com/subscriptions"],
        a[href*="gemini.google.com/upgrade"] {
          display: none !important;
        }
      `;
    }

    if (state.antiPeeking) {
      const peekColor = c ? c.muted : "#c4c7c5";
      css += `
        [data-gd-peek-mask="1"] {
          font-size: 0 !important;
          line-height: 18px !important;
          color: transparent !important;
          text-shadow: none !important;
        }
        [data-gd-peek-mask="1"]::after {
          content: "";
          display: inline-block !important;
          width: 72% !important;
          min-width: 76px !important;
          max-width: 170px !important;
          height: 2px !important;
          border-radius: 9999px !important;
          background: color-mix(in srgb, ${peekColor} 45%, transparent) !important;
          vertical-align: middle !important;
        }
        [data-gd-peek-avatar="1"] {
          filter: blur(8px) brightness(0.72) !important;
        }
      `;
    }

    style.textContent = css;
  }

  function scanAndTagDom() {
    if (!state || !document.body) return;
    if (!isAccountWidgetDocument()) return;

    const applyTheme = !!state.isOverride || !!state.glassOn;

    if (applyTheme) {
      // Find the outermost rounded card surface inside the iframe (supports c-wiz & full-bleed iframe cards)
      let surface = document.querySelector('[data-gd-acct-surface="1"]');
      if (!surface) {
        const candidates = document.querySelectorAll("div, section, main, c-wiz");
        let fallbackSurface = null;
        for (let i = 0; i < candidates.length; i++) {
          const el = candidates[i];
          const r = el.getBoundingClientRect();
          if (r.width < 280 || r.height < 200) continue;
          if (!hasOpaqueBg(el)) continue;
          if (!fallbackSurface) fallbackSurface = el;
          const cs = getComputedStyle(el);
          const rad = parseFloat(cs.borderTopLeftRadius) || 0;
          if (rad >= 12) {
            surface = el;
            break;
          }
        }
        surface = surface || fallbackSurface || document.body;
        if (surface) surface.setAttribute("data-gd-acct-surface", "1");
      }

      if (surface) {
        // Clear any intermediate wrapper between body and the popup surface (removes solid gray outer frame)
        let anc = surface.parentElement;
        while (anc && anc !== document.body && anc !== document.documentElement) {
          anc.setAttribute("data-gd-acct-clear", "1");
          anc = anc.parentElement;
        }

        const items = surface.querySelectorAll("div, section, ul, li, a, button, [role='button']");
        for (let j = 0; j < items.length; j++) {
          const el = items[j];
          if (el === surface || el.getAttribute("data-gd-acct-card") === "1") continue;
          if (el.parentElement && el.parentElement.closest('[data-gd-acct-card="1"]')) continue;
          const r = el.getBoundingClientRect();
          // Skip sticky top header bars, tiny badges ("Pro", "Brand account") & circular avatars
          if (r.width < 200 || r.height < 36 || r.top < 24) continue;
          if (hasOpaqueBg(el)) {
            el.setAttribute("data-gd-acct-card", "1");
          }
        }

        // Google reserves ~12px on the right for a classic scrollbar gutter; once hidden, balance
        // padding-right so left and right card margins are perfectly symmetric.
        if (surface.getAttribute("data-gd-pad-fixed") !== "1") {
          const firstCard = surface.querySelector('[data-gd-acct-card="1"]');
          if (firstCard) {
            const cr = firstCard.getBoundingClientRect();
            const leftGap = cr.left;
            const rightGap = window.innerWidth - cr.right;
            const diff = Math.round(leftGap - rightGap);
            if (diff >= 4 && diff <= 24) {
              const curPadRight = parseFloat(getComputedStyle(surface).paddingRight) || 0;
              surface.style.setProperty("padding-right", curPadRight + diff + "px", "important");
            }
            surface.setAttribute("data-gd-pad-fixed", "1");
          }
        }
      }
    }

    // Hide/show "Upgrade to Google AI Ultra" (and its empty wrapper row) synced live with Telemetry -> hideUpgradeUltra
    const actions = document.querySelectorAll('a, button, [role="button"], [role="menuitem"]');
    for (let k = 0; k < actions.length; k++) {
      const el = actions[k];
      const lbl = (el.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
      if (
        lbl.startsWith("upgrade to google ai") ||
        lbl.includes("google ai ultra") ||
        lbl.includes("nâng cấp lên google ai")
      ) {
        const target =
          el.parentElement &&
          el.parentElement !== document.body &&
          el.parentElement.children.length === 1 &&
          (el.parentElement.textContent || "").replace(/\s+/g, " ").trim().toLowerCase() === lbl
            ? el.parentElement
            : el;
        if (state.hideUpgradeUltra) {
          target.setAttribute("data-gd-clutter-hidden", "1");
        } else {
          target.removeAttribute("data-gd-clutter-hidden");
          el.removeAttribute("data-gd-clutter-hidden");
        }
      }
    }

    // Streamer Anti-Peeking mode: mask user display names, email addresses & avatars inside Account Switcher
    const KNOWN_UI_PHRASES = [
      "manage your google account",
      "add another account",
      "sign out",
      "privacy policy",
      "terms of service",
      "brand account",
      "upgrade to google",
      "hide more accounts",
      "show more accounts",
      "more accounts",
      "other accounts",
      "google account",
      "quản lý tài khoản",
      "thêm tài khoản",
      "đăng xuất",
      "chính sách quyền riêng tư",
      "điều khoản dịch vụ",
      "tài khoản thương hiệu",
      "nâng cấp",
      "pro",
      "plus",
      "ultra",
      "advanced",
      "free",
      "default",
      "close",
      "đóng",
    ];
    function isKnownUiLabel(textLower) {
      if (!textLower || textLower.length <= 1) return true;
      if (textLower === "•" || textLower === "·") return true;
      for (let m = 0; m < KNOWN_UI_PHRASES.length; m++) {
        const phrase = KNOWN_UI_PHRASES[m];
        if (textLower === phrase || textLower.includes(phrase)) return true;
      }
      return false;
    }

    if (state.antiPeeking) {
      const imgs = document.querySelectorAll("img");
      for (let i = 0; i < imgs.length; i++) {
        const img = imgs[i];
        const src = (img.getAttribute("src") || "").toLowerCase();
        const r = img.getBoundingClientRect();
        if (
          (r.width >= 20 && r.width <= 120 && r.height >= 20 && r.height <= 120) &&
          (src.includes("googleusercontent.com") || src.includes("ggpht.com") || !src.includes("googlelogo"))
        ) {
          img.setAttribute("data-gd-peek-avatar", "1");
        }
      }

      const nodes = document.querySelectorAll("div, span, p, h1, h2, h3, a");
      for (let i = 0; i < nodes.length; i++) {
        const el = nodes[i];
        if (el.children.length > 0) continue;
        if (el.closest("svg")) continue;
        const txt = (el.textContent || "").replace(/\s+/g, " ").trim();
        if (!txt) continue;
        const lower = txt.toLowerCase();
        const looksLikeEmail = /\S+@\S+\.\S+/.test(txt);
        if (looksLikeEmail || (!isKnownUiLabel(lower) && txt.length >= 2 && txt.length <= 80)) {
          el.setAttribute("data-gd-peek-mask", "1");
        }
      }
    } else {
      const masked = document.querySelectorAll("[data-gd-peek-mask], [data-gd-peek-avatar]");
      for (let i = 0; i < masked.length; i++) {
        masked[i].removeAttribute("data-gd-peek-mask");
        masked[i].removeAttribute("data-gd-peek-avatar");
      }
    }
  }

  let notifiedParentAsAccount = false;

  function applyState() {
    if (isAccountWidgetDocument() && !notifiedParentAsAccount) {
      notifiedParentAsAccount = true;
      requestTheme();
    }
    ensureStyle();
    scanAndTagDom();
  }

  function scheduleScan() {
    if (scanTimer) return;
    scanTimer = setTimeout(function () {
      scanTimer = null;
      applyState();
    }, 30);
  }

  window.addEventListener("message", function (event) {
    if (event.source !== window.top) return;
    if (event.origin && event.origin !== "https://gemini.google.com") return;
    const data = event.data;
    if (!data || data.type !== "gd-subframe-theme") return;
    state = data;
    applyState();
  });

  function requestTheme() {
    try {
      window.top.postMessage(
        { type: "gd-subframe-theme-request", isAccountWidget: isAccountWidgetDocument() },
        "https://gemini.google.com"
      );
    } catch (_) {}
  }

  function start() {
    requestTheme();
    if (document.body && !observer) {
      observer = new MutationObserver(function () {
        if (state) {
          applyState();
        } else {
          requestTheme();
          scheduleScan();
        }
      });
      observer.observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
  window.addEventListener("load", requestTheme, { once: true });
})();
