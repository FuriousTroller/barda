// Phase 2: Google Gemini Material-3 Theme, Layout & Typography Modal
// 100% Trusted-Types CSP safe (ZERO innerHTML).
// Intercepts Gemini's Settings -> Theme button to open a centered Material-3 dialog
// (matching Gemini's Keyboard Shortcuts modal) and also supports Ctrl+, anytime.
(function () {
  "use strict";

  if (window.self !== window.top) return;
  if (typeof window.__GEMINI_DESKTOP_HUD_CLEANUP__ === "function") {
    try {
      window.__GEMINI_DESKTOP_HUD_CLEANUP__();
    } catch (_) {}
  }
  if (window.__GEMINI_DESKTOP_HUD_INSTALLED__) return;
  window.__GEMINI_DESKTOP_HUD_INSTALLED__ = true;

  const STORAGE_KEY = "gemini_desktop_prefs_v1";
  const THEME_STYLE_ID = "gd-theme-layout-style";
  const HOST_ID = "gd-hud-host";
  const FULL_WIDTH_SENTINEL = 1640;

  const DEFAULT_PREFS = {
    // "system" | "light" | "dark" | "oled" | "catppuccin" | "nord" | "tokyo" | "glass" | "stained_green"
    theme: "system",
    customBg: "", // optional "#rrggbb" override
    glassyEffect: true, // frosted glassmorphism on menus, prompt pill, popups & modal
    glassBlur: 16, // 4..28 px
    chatWidth: 760, // 760..1600 px, or 1640 === 100% Full
    matchInputWidth: true,
    fontSize: 16, // 13..22 px
    fontFamily: "",
    // Anti-Lag settings (shared with inject/anti_lag.js)
    focusMode: true,
    keepLastTurns: 6,
    reducedMotionStreaming: true,
    // Privacy, Telemetry & UI Clutter Debloat (shared with inject/debloat_telemetry.js)
    blockClearcutLogs: true,
    blockGen204Pings: true,
    blockAnalyticsAds: true,
    blockCrashCspReports: true,
    blockLinkPings: true,
    blockOgsWidget: false,
    hideUpgradeUltra: true,
    hideAvatarMenu: true,
    hideFeedbackMenu: true,
    hideHelpMenu: true,
    // Extensions (shared with inject/watermark_remover.js)
    extWatermarkRemover: false,
    extWatermarkCleanDownload: true,
    extWatermarkCleanCopy: true,
    extWatermarkCleanPreview: false,
  };

  const GEMINI_LIGHT = {
    isLight: true,
    bg: "#ffffff",
    surface: "#ffffff",
    surfaceLow: "#f0f4f9",
    surfaceMid: "#e9eef6",
    surfaceHigh: "#dde3ea",
    text: "#1f1f1f",
    muted: "#444746",
    accent: "#0b57d0",
    accentText: "#ffffff",
    border: "rgba(31, 31, 31, 0.12)",
    codeBg: "#f0f4f9",
    userBubble: "#e9eef6",
  };

  const GEMINI_DARK = {
    isLight: false,
    bg: "#131314",
    surface: "#131314",
    surfaceLow: "#1e1f20",
    surfaceMid: "#282a2c",
    surfaceHigh: "#333537",
    text: "#e3e3e3",
    muted: "#c4c7c5",
    accent: "#a8c7fa",
    accentText: "#062e6f",
    border: "rgba(255, 255, 255, 0.1)",
    codeBg: "#1e1f20",
    userBubble: "#282a2c",
  };

  const COLOR_PRESETS = {
    oled: {
      name: "OLED Black",
      desc: "True #000000 black",
      swatches: ["#000000", "#101014", "#8ab4f8"],
      colors: {
        isLight: false,
        bg: "#000000",
        surface: "#000000",
        surfaceLow: "#08080a",
        surfaceMid: "#111115",
        surfaceHigh: "#19191f",
        text: "#f1f3f4",
        muted: "#9aa0a6",
        accent: "#8ab4f8",
        accentText: "#041e49",
        border: "rgba(255, 255, 255, 0.11)",
        codeBg: "#0a0a0d",
        userBubble: "#15151a",
      },
    },
    catppuccin: {
      name: "Catppuccin Mocha",
      desc: "Soft pastel dark",
      swatches: ["#1e1e2e", "#181825", "#cba6f7"],
      colors: {
        isLight: false,
        bg: "#1e1e2e",
        surface: "#1e1e2e",
        surfaceLow: "#181825",
        surfaceMid: "#242438",
        surfaceHigh: "#313244",
        text: "#cdd6f4",
        muted: "#a6adc8",
        accent: "#cba6f7",
        accentText: "#11111b",
        border: "rgba(205, 214, 244, 0.12)",
        codeBg: "#11111b",
        userBubble: "#313244",
      },
    },
    nord: {
      name: "Nord Frost",
      desc: "Arctic slate blue",
      swatches: ["#2e3440", "#242933", "#88c0d0"],
      colors: {
        isLight: false,
        bg: "#2e3440",
        surface: "#2e3440",
        surfaceLow: "#242933",
        surfaceMid: "#353c4a",
        surfaceHigh: "#3b4252",
        text: "#eceff4",
        muted: "#d8dee9",
        accent: "#88c0d0",
        accentText: "#1d222b",
        border: "rgba(216, 222, 233, 0.13)",
        codeBg: "#222731",
        userBubble: "#3b4252",
      },
    },
    tokyo: {
      name: "Tokyo Night",
      desc: "Deep indigo night",
      swatches: ["#1a1b26", "#16161e", "#7aa2f7"],
      colors: {
        isLight: false,
        bg: "#1a1b26",
        surface: "#1a1b26",
        surfaceLow: "#16161e",
        surfaceMid: "#1f2335",
        surfaceHigh: "#292e42",
        text: "#c0caf5",
        muted: "#9aa5ce",
        accent: "#7aa2f7",
        accentText: "#15161e",
        border: "rgba(192, 202, 245, 0.12)",
        codeBg: "#13141c",
        userBubble: "#24283b",
      },
    },
    glass: {
      name: "Glass Dark",
      desc: "Ambient frosted blur",
      swatches: ["#0d111a", "#1c2541", "#7dd3fc"],
      glass: "mesh",
      colors: {
        isLight: false,
        bg: "#0b0f19",
        surface: "#0e1320",
        surfaceLow: "#0b0f1a",
        surfaceMid: "#161d2e",
        surfaceHigh: "#1e283e",
        text: "#eef2ff",
        muted: "#a5b4cf",
        accent: "#7dd3fc",
        accentText: "#082f49",
        border: "rgba(255, 255, 255, 0.14)",
        codeBg: "#080b14",
        userBubble: "#24304c",
      },
    },
    stained_green: {
      name: "Stained Green",
      desc: "Botanical emerald & black glass",
      swatches: ["#050a07", "#113822", "#4ade80"],
      glass: "stained-green",
      colors: {
        isLight: false,
        bg: "#050a07",
        surface: "#08120c",
        surfaceLow: "#060e09",
        surfaceMid: "#0e2217",
        surfaceHigh: "#143020",
        text: "#e9f7ee",
        muted: "#94bda3",
        accent: "#4ade80",
        accentText: "#04200e",
        border: "rgba(134, 239, 172, 0.16)",
        codeBg: "#040906",
        userBubble: "#122c1d",
      },
    },
  };

  const QUICK_BG_SWATCHES = [
    { label: "Pitch Black", hex: "#000000" },
    { label: "Gemini Dark", hex: "#131314" },
    { label: "Midnight Navy", hex: "#0c1220" },
    { label: "Warm Charcoal", hex: "#1b1917" },
    { label: "Forest Slate", hex: "#0f1916" },
    { label: "Clean White", hex: "#ffffff" },
    { label: "Soft Paper", hex: "#f4f6fa" },
  ];

  const FONT_CHIPS = [
    { label: "Default", value: "" },
    { label: "Inter", value: "Inter" },
    { label: "Roboto", value: "Roboto" },
    { label: "System UI", value: "system-ui" },
    { label: "JetBrains Mono", value: '"JetBrains Mono"' },
  ];

  const VALID_THEMES = new Set(["system", "light", "dark"].concat(Object.keys(COLOR_PRESETS)));

  let prefs = loadLocalPrefs();
  let activeModal = null; // null | "theme" | "telemetry" | "extensions"
  let shadowRoot = null;
  let refs = {};
  let saveIpcTimer = null;
  let linuxDmabufDisabled = null; // null on non-Linux, boolean on Linux

  // --- Pure DOM Helper (Zero innerHTML, 100% Trusted Types Safe) ---
  function h(tag, props, children) {
    const node = document.createElement(tag);
    if (props) {
      for (const k in props) {
        if (!Object.prototype.hasOwnProperty.call(props, k)) continue;
        const v = props[k];
        if (v === undefined || v === null) continue;
        if (k === "className") {
          node.className = v;
        } else if (k === "text") {
          node.textContent = v;
        } else if (k === "style" && typeof v === "object") {
          for (const sk in v) {
            if (Object.prototype.hasOwnProperty.call(v, sk)) {
              node.style[sk] = v[sk];
            }
          }
        } else if (k.startsWith("on") && typeof v === "function") {
          node.addEventListener(k.slice(2).toLowerCase(), v);
        } else {
          node.setAttribute(k, String(v));
        }
      }
    }
    if (children) {
      for (let i = 0; i < children.length; i++) {
        const c = children[i];
        if (c === null || c === undefined || c === false) continue;
        node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
      }
    }
    return node;
  }

  function isHexColor(str) {
    return typeof str === "string" && /^#[0-9a-fA-F]{6}$/.test(str.trim());
  }

  function parseHex(hex) {
    const n = parseInt(hex.slice(1), 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function clampByte(v) {
    return Math.max(0, Math.min(255, Math.round(v)));
  }

  function rgbToHex(r, g, b) {
    return (
      "#" +
      ((1 << 24) + (clampByte(r) << 16) + (clampByte(g) << 8) + clampByte(b))
        .toString(16)
        .slice(1)
    );
  }

  function shiftHex(hex, delta) {
    const c = parseHex(hex);
    return rgbToHex(c.r + delta, c.g + delta, c.b + delta);
  }

  function hexToRgba(hex, alpha) {
    const c = parseHex(hex);
    return "rgba(" + c.r + ", " + c.g + ", " + c.b + ", " + alpha.toFixed(2) + ")";
  }

  function isLightHex(hex) {
    const c = parseHex(hex);
    // Relative perceived luminance (sRGB quick approximation)
    const lum = (0.299 * c.r + 0.587 * c.g + 0.114 * c.b) / 255;
    return lum > 0.6;
  }

  function derivePaletteFromCustomBg(bgHex, basePalette) {
    const light = isLightHex(bgHex);
    if (light) {
      return {
        isLight: true,
        bg: bgHex,
        surface: bgHex,
        surfaceLow: shiftHex(bgHex, -10),
        surfaceMid: shiftHex(bgHex, -16),
        surfaceHigh: shiftHex(bgHex, -24),
        text: "#1f1f1f",
        muted: "#444746",
        accent: basePalette && !basePalette.isLight ? "#0b57d0" : (basePalette ? basePalette.accent : "#0b57d0"),
        accentText: "#ffffff",
        border: "rgba(31, 31, 31, 0.13)",
        codeBg: shiftHex(bgHex, -12),
        userBubble: shiftHex(bgHex, -15),
      };
    }
    return {
      isLight: false,
      bg: bgHex,
      surface: bgHex,
      surfaceLow: shiftHex(bgHex, 8),
      surfaceMid: shiftHex(bgHex, 16),
      surfaceHigh: shiftHex(bgHex, 25),
      text: "#e3e3e3",
      muted: "#c4c7c5",
      accent: basePalette && !basePalette.isLight ? basePalette.accent : "#a8c7fa",
      accentText: "#062e6f",
      border: "rgba(255, 255, 255, 0.11)",
      codeBg: shiftHex(bgHex, 10),
      userBubble: shiftHex(bgHex, 18),
    };
  }

  function systemPrefersDark() {
    try {
      return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    } catch (_) {
      return true;
    }
  }

  function resolveActivePalette() {
    let base = null;
    let glassKind = "";

    if (prefs.theme === "light") {
      base = GEMINI_LIGHT;
    } else if (prefs.theme === "dark") {
      base = GEMINI_DARK;
    } else if (prefs.theme === "system") {
      base = systemPrefersDark() ? GEMINI_DARK : GEMINI_LIGHT;
    } else if (COLOR_PRESETS[prefs.theme]) {
      base = COLOR_PRESETS[prefs.theme].colors;
      glassKind = COLOR_PRESETS[prefs.theme].glass || "";
    } else {
      base = GEMINI_DARK;
    }

    if (isHexColor(prefs.customBg)) {
      return {
        palette: derivePaletteFromCustomBg(prefs.customBg.trim(), base),
        isGlass: false,
        glassKind: "",
        isOverride: true,
      };
    }

    // For "system", only override colors if user picked a custom background;
    // for "light" and "dark", explicitly enforce Gemini's native Light/Dark tokens & body classes.
    const isOverride = prefs.theme !== "system";
    return { palette: base, isGlass: !!glassKind, glassKind: glassKind, isOverride: isOverride };
  }

  function sanitizePrefs(raw) {
    const out = Object.assign({}, DEFAULT_PREFS);
    if (!raw || typeof raw !== "object") return out;
    if (typeof raw.theme === "string" && VALID_THEMES.has(raw.theme)) {
      out.theme = raw.theme;
    } else if (raw.theme === "native") {
      out.theme = "system";
    }
    if (typeof raw.customBg === "string") {
      out.customBg = isHexColor(raw.customBg) ? raw.customBg.trim().toLowerCase() : "";
    }
    if (typeof raw.glassyEffect === "boolean") {
      out.glassyEffect = raw.glassyEffect;
    }
    if (typeof raw.glassBlur === "number" && Number.isFinite(raw.glassBlur)) {
      out.glassBlur = Math.max(4, Math.min(28, Math.round(raw.glassBlur)));
    }
    if (typeof raw.chatWidth === "number" && Number.isFinite(raw.chatWidth)) {
      out.chatWidth = Math.max(760, Math.min(FULL_WIDTH_SENTINEL, Math.round(raw.chatWidth)));
    }
    if (typeof raw.matchInputWidth === "boolean") out.matchInputWidth = raw.matchInputWidth;
    if (typeof raw.fontSize === "number" && Number.isFinite(raw.fontSize)) {
      out.fontSize = Math.max(13, Math.min(22, Math.round(raw.fontSize)));
    }
    if (typeof raw.fontFamily === "string") out.fontFamily = raw.fontFamily.slice(0, 140);
    if (typeof raw.focusMode === "boolean") out.focusMode = raw.focusMode;
    if (typeof raw.keepLastTurns === "number" && Number.isFinite(raw.keepLastTurns)) {
      out.keepLastTurns = Math.max(2, Math.min(50, Math.round(raw.keepLastTurns)));
    }
    if (typeof raw.reducedMotionStreaming === "boolean") {
      out.reducedMotionStreaming = raw.reducedMotionStreaming;
    }
    if (typeof raw.blockTelemetry === "boolean" && raw.blockClearcutLogs === undefined) {
      out.blockClearcutLogs = raw.blockTelemetry;
      out.blockGen204Pings = raw.blockTelemetry;
      out.blockAnalyticsAds = raw.blockTelemetry;
      out.blockCrashCspReports = raw.blockTelemetry;
      out.blockLinkPings = raw.blockTelemetry;
    }
    if (typeof raw.blockClearcutLogs === "boolean") out.blockClearcutLogs = raw.blockClearcutLogs;
    if (typeof raw.blockGen204Pings === "boolean") out.blockGen204Pings = raw.blockGen204Pings;
    if (typeof raw.blockAnalyticsAds === "boolean") out.blockAnalyticsAds = raw.blockAnalyticsAds;
    if (typeof raw.blockCrashCspReports === "boolean") {
      out.blockCrashCspReports = raw.blockCrashCspReports;
    }
    if (typeof raw.blockLinkPings === "boolean") out.blockLinkPings = raw.blockLinkPings;
    if (typeof raw.blockOgsWidget === "boolean") out.blockOgsWidget = raw.blockOgsWidget;
    if (typeof raw.hideUpgradeUltra === "boolean") out.hideUpgradeUltra = raw.hideUpgradeUltra;
    if (typeof raw.hideAvatarMenu === "boolean") out.hideAvatarMenu = raw.hideAvatarMenu;
    if (typeof raw.hideFeedbackMenu === "boolean") out.hideFeedbackMenu = raw.hideFeedbackMenu;
    if (typeof raw.hideHelpMenu === "boolean") out.hideHelpMenu = raw.hideHelpMenu;
    if (typeof raw.extWatermarkRemover === "boolean") {
      out.extWatermarkRemover = raw.extWatermarkRemover;
    }
    if (typeof raw.extWatermarkCleanDownload === "boolean") {
      out.extWatermarkCleanDownload = raw.extWatermarkCleanDownload;
    }
    if (typeof raw.extWatermarkCleanCopy === "boolean") {
      out.extWatermarkCleanCopy = raw.extWatermarkCleanCopy;
    }
    if (typeof raw.extWatermarkCleanPreview === "boolean") {
      out.extWatermarkCleanPreview = raw.extWatermarkCleanPreview;
    }
    return out;
  }

  function loadLocalPrefs() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return sanitizePrefs(JSON.parse(raw));
    } catch (_) {}
    return Object.assign({}, DEFAULT_PREFS);
  }

  function getTauriInvoke() {
    return (
      (window.__TAURI__ && window.__TAURI__.core && window.__TAURI__.core.invoke) ||
      (window.__TAURI_INTERNALS__ && window.__TAURI_INTERNALS__.invoke) ||
      null
    );
  }

  function persistPrefs() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch (_) {}

    const invoke = getTauriInvoke();
    if (typeof invoke === "function") {
      if (saveIpcTimer) clearTimeout(saveIpcTimer);
      saveIpcTimer = setTimeout(function () {
        invoke("save_ui_prefs", { prefs: prefs }).catch(function () {});
      }, 300);
    }
  }

  function syncFromBackendConfig() {
    const invoke = getTauriInvoke();
    if (typeof invoke !== "function") return;
    invoke("get_ui_prefs")
      .then(function (remotePrefs) {
        if (remotePrefs && typeof remotePrefs === "object") {
          if (!localStorage.getItem(STORAGE_KEY)) {
            prefs = sanitizePrefs(remotePrefs);
            try {
              localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
            } catch (_) {}
            applyAll();
            if (shadowRoot) syncControlsToUI();
          }
        }
      })
      .catch(function () {});
  }

  function formatWidthLabel(val) {
    if (val >= FULL_WIDTH_SENTINEL) return "100% (Full)";
    if (val === 760) return "760px (Default)";
    return val + "px";
  }

  function getChatWidthCssValue() {
    if (prefs.chatWidth >= FULL_WIDTH_SENTINEL) {
      return "calc(100% - 64px)";
    }
    return prefs.chatWidth + "px";
  }

  function syncGeminiNativeBodyClass(palette, isOverride) {
    if (!document.body) return;
    if (!isOverride && prefs.theme === "system") return;
    try {
      if (palette.isLight) {
        document.body.classList.add("light-theme");
        document.body.classList.remove("dark-theme");
        localStorage.setItem("Bard-Color-Theme", "Bard-Light-Theme");
      } else {
        document.body.classList.add("dark-theme");
        document.body.classList.remove("light-theme");
        localStorage.setItem("Bard-Color-Theme", "Bard-Dark-Theme");
      }
    } catch (_) {}
  }

  function buildInjectedCss() {
    const resolved = resolveActivePalette();
    const c = resolved.palette;
    const isGlass = resolved.isGlass;
    const glassKind = resolved.glassKind || "";
    const widthCss = getChatWidthCssValue();
    const isWide = prefs.chatWidth > 760;
    const opacityAlpha = 0.82;
    const blurPx = prefs.glassBlur;

    let css =
      ":root {\n" +
      "  --gd-chat-width: " + widthCss + ";\n" +
      "  --gd-font-size: " + prefs.fontSize + "px;\n" +
      "  --gd-surface-high: " + c.surfaceHigh + ";\n" +
      "  --gd-on-surface: " + c.text + ";\n" +
      "  --gd-on-surface-muted: " + c.muted + ";\n" +
      "  --gd-accent: " + c.accent + ";\n" +
      "  --gd-outline: " + c.border + ";\n" +
      "}\n";

    // --- 1. Conversation Width / Side Padding (100% Pure CSS — 0ms instant, matched to Gemini LR26 DOM) ---
    if (isWide) {
      css += `
        /* Outer conversation track expands symmetrically from center, never touching infinite-scroller */
        html body conversation-container,
        html body .conversation-container {
          max-width: var(--gd-chat-width) !important;
          width: min(calc(100% - 64px), var(--gd-chat-width)) !important;
          margin-inline: auto !important;
          padding-inline: 0 !important;
          box-sizing: border-box !important;
        }

        /* Gemini LR26 caps AI content & action footer at max-width: 708px + margin-inline: auto
           INSIDE message-content/.markdown and .response-container-footer. Unlock them directly! */
        html body model-response,
        html body model-response response-container,
        html body model-response .response-container,
        html body model-response .response-container-content,
        html body model-response .presented-response-container,
        html body model-response .response-content,
        html body model-response .response-container-header,
        html body model-response .response-container-footer,
        html body model-response model-thoughts,
        html body model-response .model-thoughts,
        html body model-response structured-content-container,
        html body model-response structured-content-container > div,
        html body model-response message-content,
        html body model-response message-content > div,
        html body model-response .model-response-text,
        html body model-response .markdown,
        html body model-response .markdown-main-panel,
        html body model-response .markdown > *,
        html body model-response .markdown p,
        html body model-response .markdown ul,
        html body model-response .markdown ol,
        html body model-response .markdown h1,
        html body model-response .markdown h2,
        html body model-response .markdown h3,
        html body model-response .markdown h4,
        html body model-response .markdown blockquote,
        html body model-response .markdown hr,
        html body model-response .markdown pre,
        html body model-response .markdown code-block,
        html body model-response .markdown .code-block,
        html body model-response .markdown table-block,
        html body model-response .markdown .table-block {
          max-width: 100% !important;
          margin-left: 0 !important;
          margin-right: 0 !important;
          box-sizing: border-box !important;
        }

        html body model-response,
        html body model-response .response-container,
        html body model-response .response-container-content,
        html body model-response .presented-response-container,
        html body model-response .response-content,
        html body model-response .response-container-header,
        html body model-response .response-container-footer,
        html body model-response structured-content-container,
        html body model-response message-content,
        html body model-response .markdown,
        html body model-response .markdown-main-panel,
        html body model-response message-actions {
          width: 100% !important;
        }

        /* User turns: full-width track with bubble, uploaded images, and action bar all flush-right */
        html body user-query,
        html body user-query > *,
        html body .user-query-container,
        html body user-query-content,
        html body .query-content,
        html body .user-query-bubble-container {
          max-width: 100% !important;
          width: 100% !important;
          margin-inline: 0 !important;
          box-sizing: border-box !important;
        }

        html body user-query .user-query-container,
        html body user-query user-query-content,
        html body user-query .query-content {
          display: flex !important;
          flex-direction: column !important;
          align-items: flex-end !important;
        }

        html body user-query .user-query-bubble-container,
        html body user-query .file-preview-container,
        html body user-query user-query-file-carousel,
        html body user-query .query-text-container {
          display: flex !important;
          justify-content: flex-end !important;
          margin-left: auto !important;
          margin-right: 0 !important;
          max-width: 100% !important;
        }

        /* Expand user text bubble comfortably while keeping it flush-right */
        html body .user-query-bubble-with-background,
        html body user-query .user-query-bubble-with-background {
          margin-left: auto !important;
          margin-right: 0 !important;
          max-width: min(82%, 960px) !important;
          width: fit-content !important;
          box-sizing: border-box !important;
        }

        /* Keep user uploaded images & thumbnails aligned flush-right with the bubble */
        html body user-query img,
        html body user-query .file-preview,
        html body user-query .attachment-container {
          margin-left: auto !important;
          margin-right: 0 !important;
        }

        html body code-block,
        html body .code-block,
        html body .table-block,
        html body .horizontal-scroll-wrapper {
          max-width: 100% !important;
        }
      `;

      if (prefs.matchInputWidth) {
        css += `
          /* Match bottom Ask Gemini pill width pixel-for-pixel with .conversation-container */
          html body input-container {
            max-width: none !important;
            width: 100% !important;
          }

          html body .input-area-container {
            max-width: var(--gd-chat-width) !important;
            width: min(calc(100% - 64px), var(--gd-chat-width)) !important;
            margin-inline: auto !important;
            padding-inline: 0 !important;
          }

          html body input-area-v2 {
            max-width: 100% !important;
            width: 100% !important;
            margin-inline: 0 !important;
          }
        `;
      }
    }

    /* Always hide the submenu chevron ">" on Gemini's Theme menu item + marked clutter items */
    css += `
      [data-gd-theme-trigger="1"] .mat-mdc-menu-submenu-icon,
      [data-gd-theme-trigger="1"]::after,
      [data-gd-hidden-arrow="1"],
      [data-gd-clutter-hidden="1"] {
        display: none !important;
      }
      ${prefs.hideUpgradeUltra ? ".settings-upgrade-menu-item { display: none !important; }" : ""}

      /* Native-styled Reload & Split View buttons dynamically matched to Gemini's Search icon */
      #gd-sidebar-reload-btn,
      #gd-sidebar-split-btn {
        appearance: none;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 32px;
        height: 32px;
        margin-right: 2px;
        padding: 0;
        border: none;
        border-radius: 9999px;
        background: transparent;
        color: var(--gd-on-surface-muted, #c4c7c5);
        opacity: 0.88;
        cursor: pointer;
        flex-shrink: 0;
        transition: background-color 120ms ease, color 120ms ease, opacity 120ms ease;
      }

      #gd-sidebar-reload-btn:hover,
      #gd-sidebar-split-btn:hover {
        background-color: rgba(128, 128, 128, 0.16);
        color: var(--gd-on-surface, #e3e3e3);
        opacity: 1;
      }

      #gd-sidebar-split-btn[data-active="1"] {
        color: var(--gd-accent, #a8c7fa);
        background-color: color-mix(in srgb, var(--gd-accent, #a8c7fa) 16%, transparent);
        opacity: 1;
      }

      #gd-sidebar-reload-btn:active,
      #gd-sidebar-split-btn:active {
        transform: scale(0.92);
      }

      html[data-gd-split-pane="right"] body {
        border-left: 1px solid var(--gd-outline, rgba(255, 255, 255, 0.12)) !important;
        box-sizing: border-box !important;
      }

      html[data-gd-split-dragging="1"],
      html[data-gd-split-dragging="1"] * {
        cursor: col-resize !important;
        user-select: none !important;
        -webkit-user-select: none !important;
      }

      #gd-split-grab-handle {
        position: fixed;
        top: 0;
        bottom: 0;
        width: 7px;
        z-index: 2147483640;
        cursor: col-resize;
        touch-action: none;
        user-select: none;
        -webkit-user-select: none;
        background: transparent;
      }

      #gd-split-grab-handle[data-side="right"] {
        right: 0;
      }

      #gd-split-grab-handle[data-side="left"] {
        left: 0;
      }

      #gd-split-grab-handle::after {
        content: "";
        position: absolute;
        top: 50%;
        width: 3px;
        height: 48px;
        border-radius: 9999px;
        transform: translateY(-50%);
        background: var(--gd-accent, #a8c7fa);
        box-shadow: 0 0 10px color-mix(in srgb, var(--gd-accent, #a8c7fa) 70%, transparent);
        opacity: 0;
        transition: opacity 140ms ease, height 140ms ease;
        pointer-events: none;
      }

      #gd-split-grab-handle[data-side="right"]::after {
        right: 1px;
      }

      #gd-split-grab-handle[data-side="left"]::after {
        left: 1px;
      }

      #gd-split-grab-handle:hover::after {
        opacity: 0.92;
        height: 76px;
      }

      html[data-gd-split-dragging="1"] #gd-split-grab-handle::after {
        opacity: 0 !important;
      }

      #gd-split-drag-overlay {
        position: fixed;
        inset: 0;
        z-index: 2147483644;
        display: none;
        pointer-events: none;
        overflow: hidden;
        user-select: none;
        -webkit-user-select: none;
      }

      #gd-split-drag-overlay[data-open="1"] {
        display: block;
      }

      #gd-split-drag-scrim {
        position: absolute;
        inset: 0;
        background: rgba(0, 0, 0, 0.38);
      }

      .gd-split-snap-tick {
        position: absolute;
        top: 0;
        bottom: 0;
        left: 0;
        width: 1px;
        background: rgba(255, 255, 255, 0.24);
        opacity: 0;
        will-change: transform;
      }

      #gd-split-drag-overlay[data-snapped="1"] .gd-split-snap-tick {
        opacity: 1;
      }

      #gd-split-drag-overlay[data-snapped="1"] .gd-split-snap-tick[data-active="1"] {
        width: 2px;
        background: var(--gd-accent, #a8c7fa);
        box-shadow: 0 0 12px color-mix(in srgb, var(--gd-accent, #a8c7fa) 85%, transparent);
      }

      #gd-split-drag-line {
        position: absolute;
        top: 0;
        bottom: 0;
        left: 0;
        width: 3px;
        margin-left: -1.5px;
        background: var(--gd-accent, #a8c7fa);
        box-shadow: 0 0 16px color-mix(in srgb, var(--gd-accent, #a8c7fa) 78%, transparent), 0 0 2px rgba(255, 255, 255, 0.7);
        will-change: transform;
      }

      #gd-split-drag-line::after {
        content: "";
        position: absolute;
        top: 50%;
        left: 50%;
        width: 7px;
        height: 58px;
        transform: translate(-50%, -50%);
        border-radius: 9999px;
        background: var(--gd-accent, #a8c7fa);
        box-shadow: 0 0 18px color-mix(in srgb, var(--gd-accent, #a8c7fa) 88%, transparent);
      }

      #gd-split-drag-badge {
        position: absolute;
        top: 50%;
        left: 0;
        margin-top: -78px;
        transform: translate3d(var(--gd-drag-badge-x, -9999px), 0, 0) translateX(-50%);
        display: inline-flex;
        flex-direction: column;
        align-items: center;
        gap: 3px;
        padding: 8px 14px;
        border-radius: 14px;
        background: color-mix(in srgb, var(--gd-surface-low, #1e1f20) 92%, black);
        color: var(--gd-on-surface, #e3e3e3);
        border: 1px solid color-mix(in srgb, var(--gd-accent, #a8c7fa) 55%, transparent);
        box-shadow: 0 10px 28px rgba(0, 0, 0, 0.52);
        font-family: "Google Sans", "Roboto", system-ui, sans-serif;
        white-space: nowrap;
        will-change: transform;
      }

      .gd-split-badge-ratio {
        font-size: 13px;
        font-weight: 600;
        letter-spacing: 0.02em;
      }

      .gd-split-badge-hint {
        font-size: 10.5px;
        color: var(--gd-on-surface-muted, #c4c7c5);
        opacity: 0.88;
      }
    `;

    // --- 2. Typography ---
    if (prefs.fontSize !== 16) {
      css += `
        message-content,
        .markdown,
        .markdown p,
        .markdown li,
        .query-text,
        user-query .query-text-line {
          font-size: var(--gd-font-size) !important;
          line-height: 1.62 !important;
        }
      `;
    }

    if (prefs.fontFamily.trim().length > 0) {
      const safeFont = prefs.fontFamily.replace(/[;{}<>]/g, "");
      css += `
        body,
        chat-app,
        message-content,
        .markdown,
        .query-text,
        textarea,
        .ql-editor {
          font-family: ${safeFont}, "Google Sans", system-ui, -apple-system, sans-serif !important;
        }
      `;
    }

    // --- 3. Theme, Custom Background & Glassy Effect ---
    const glassOn = !!prefs.glassyEffect;
    const menuSurfaceColor = glassOn
      ? hexToRgba(c.surfaceHigh, c.isLight ? 0.8 : 0.72)
      : c.surfaceHigh;
    const pillSurfaceColor = glassOn
      ? hexToRgba(c.surfaceMid, c.isLight ? 0.78 : 0.68)
      : c.surfaceMid;
    const glassRim = c.isLight
      ? "inset 0 1px 0 rgba(255, 255, 255, 0.7), 0 12px 36px rgba(0, 0, 0, 0.14)"
      : "inset 0 1px 0 rgba(255, 255, 255, 0.09), 0 14px 40px rgba(0, 0, 0, 0.48)";

    if (resolved.isOverride) {
      const surfaceMain = isGlass
        ? hexToRgba(c.surface, opacityAlpha * 0.56)
        : c.surface;
      const surfaceLow = isGlass
        ? hexToRgba(c.surfaceLow, Math.min(0.9, opacityAlpha * 0.72))
        : c.surfaceLow;
      const surfaceMid = pillSurfaceColor;
      const surfaceHigh = menuSurfaceColor;
      const accentTintBg = hexToRgba(
        isHexColor(c.accent) ? c.accent : "#a8c7fa",
        c.isLight ? 0.16 : 0.2
      );
      const userBubbleBg = glassOn
        ? hexToRgba(c.userBubble, c.isLight ? 0.85 : 0.78)
        : c.userBubble;

      css += `
        :root,
        body,
        .dark-theme,
        .light-theme,
        .cdk-overlay-container {
          --gem-sys-color--surface: ${surfaceMain} !important;
          --gem-sys-color--surface-dim: ${surfaceLow} !important;
          --gem-sys-color--surface-bright: ${surfaceHigh} !important;
          --gem-sys-color--surface-container-lowest: ${surfaceLow} !important;
          --gem-sys-color--surface-container-low: ${surfaceLow} !important;
          --gem-sys-color--surface-container: ${surfaceMid} !important;
          --gem-sys-color--surface-container-high: ${surfaceHigh} !important;
          --gem-sys-color--surface-container-highest: ${surfaceHigh} !important;
          --gem-sys-color--on-surface: ${c.text} !important;
          --gem-sys-color--on-surface-variant: ${c.muted} !important;
          --gem-sys-color--primary: ${c.accent} !important;
          --gem-sys-color--on-primary: ${c.accentText} !important;
          --gem-sys-color--primary-container: ${accentTintBg} !important;
          --gem-sys-color--on-primary-container: ${c.text} !important;
          --gem-sys-color--secondary-container: ${accentTintBg} !important;
          --gem-sys-color--on-secondary-container: ${c.text} !important;
          --gem-sys-color--outline: ${c.border} !important;
          --gem-sys-color--outline-variant: ${c.border} !important;

          --gm3-sys-color-surface: ${surfaceMain} !important;
          --gm3-sys-color-surface-container: ${surfaceMid} !important;
          --gm3-sys-color-surface-container-low: ${surfaceLow} !important;
          --gm3-sys-color-surface-container-high: ${surfaceHigh} !important;
          --gm3-sys-color-surface-container-highest: ${surfaceHigh} !important;
          --gm3-sys-color-on-surface: ${c.text} !important;
          --gm3-sys-color-on-surface-variant: ${c.muted} !important;
          --gm3-sys-color-primary: ${c.accent} !important;
          --gm3-sys-color-primary-container: ${accentTintBg} !important;
          --gm3-sys-color-on-primary-container: ${c.text} !important;
          --gm3-sys-color-secondary-container: ${accentTintBg} !important;
          --gm3-sys-color-on-secondary-container: ${c.text} !important;

          --bard-color-surface: ${surfaceMain} !important;
          --bard-color-main-background: ${surfaceMain} !important;
          --bard-color-sidenav-background: ${surfaceLow} !important;
          --bard-color-surface-container: ${surfaceMid} !important;
          --bard-color-surface-container-high: ${surfaceHigh} !important;
          --bard-color-surface-container-low: ${surfaceLow} !important;
          --bard-color-on-surface: ${c.text} !important;
          --bard-color-on-surface-variant: ${c.muted} !important;
          --bard-color-code-block-background: ${c.codeBg} !important;
          --bard-color-inline-code-background: ${c.codeBg} !important;
          --bard-color-user-query-bubble: ${userBubbleBg} !important;

          --mat-app-background-color: ${c.bg} !important;
          --mat-sidenav-container-background-color: ${isGlass ? "transparent" : surfaceMain} !important;
          --mat-sidenav-content-background-color: ${isGlass ? "transparent" : surfaceMain} !important;
          --mat-sidenav-container-text-color: ${c.text} !important;
          --mat-menu-container-color: ${surfaceHigh} !important;
          --mdc-menu-container-color: ${surfaceHigh} !important;
          --mat-dialog-container-color: ${surfaceHigh} !important;
          --mdc-dialog-container-color: ${surfaceHigh} !important;
          scrollbar-color: ${c.border} transparent;
        }

        html,
        body {
          background-color: ${c.bg} !important;
          color: ${c.text} !important;
          color-scheme: ${c.isLight ? "light" : "dark"} !important;
        }

        chat-app,
        main,
        bard-sidenav-container,
        bard-sidenav-content,
        mat-sidenav-container,
        mat-sidenav-content {
          background-color: ${isGlass ? "transparent" : surfaceMain} !important;
          ${isGlass ? "background-image: none !important;" : ""}
          color: ${c.text} !important;
        }

        ${
          isGlass
            ? `
        /* Remove Gemini's default blue zero-state glow so custom glass meshes stay color-pure */
        chat-window,
        chat-window-content,
        .chat-container,
        .chat-history-scroll-container,
        infinite-scroller,
        zero-state,
        .zero-state-container {
          background-color: transparent !important;
          background-image: none !important;
        }
        `
            : ""
        }

        bard-sidenav,
        side-navigation-content,
        .sidenav-with-history-container {
          background-color: ${surfaceLow} !important;
          border-right: 1px solid ${c.border} !important;
        }

        /* Fix mismatched dark gray scroll-fade bar under "New chat" inside the left sidebar */
        bard-sidenav .top-gradient,
        bard-sidenav .bottom-gradient,
        bard-sidenav .scroll-gradient,
        bard-sidenav .gradient-overlay,
        bard-sidenav .overflow-container::before,
        bard-sidenav .overflow-container::after,
        side-navigation-content::before,
        side-navigation-content::after,
        side-navigation-content [class*="gradient"],
        side-navigation-content [class*="fade"],
        bard-sidenav [class*="gradient"] {
          background: transparent !important;
          background-image: none !important;
        }

        /* Strip dark corner background/fade and prevent shadow clipping on top-right Share & menu */
        top-bar-actions,
        .top-bar-actions {
          overflow: visible !important;
        }

        top-bar-actions,
        top-bar-actions > :not(button),
        top-bar-actions .left-section,
        top-bar-actions .center-section,
        top-bar-actions .right-section,
        top-bar-actions .buttons-container,
        top-bar-actions .conversation-actions-container,
        top-bar-actions [class*="section"],
        top-bar-actions [class*="gradient"],
        top-bar-actions::before,
        top-bar-actions::after,
        .top-bar-actions,
        .top-bar-actions > :not(button),
        .top-bar-actions .right-section,
        .top-bar-actions .buttons-container,
        .top-bar-actions::before,
        .top-bar-actions::after,
        bard-header,
        bard-header .right-section,
        conversation-actions-menu,
        share-button {
          background-color: transparent !important;
          background-image: none !important;
          box-shadow: none !important;
        }

        /* Smooth bottom fade gradient under the Ask Gemini bar matching the active theme background */
        input-container,
        .input-gradient,
        .input-gradient-overlay {
          max-width: none !important;
          width: 100% !important;
          background-color: transparent !important;
          background-image: linear-gradient(
            to bottom,
            ${hexToRgba(c.bg, 0)} 0%,
            ${hexToRgba(c.bg, isGlass ? 0.52 : 0.72)} 38%,
            ${hexToRgba(c.bg, isGlass ? 0.86 : 0.96)} 74%,
            ${hexToRgba(c.bg, isGlass ? 0.94 : 1.0)} 100%
          ) !important;
          box-shadow: none !important;
        }

        .input-area-container,
        .bottom-container,
        input-container::before,
        input-container::after,
        .input-gradient::before,
        .input-gradient::after,
        .input-gradient-overlay::before,
        .input-gradient-overlay::after,
        .overlay-input-gradient::after {
          background: transparent !important;
          background-image: none !important;
          box-shadow: none !important;
        }

        /* Style the actual 32px rounded pill (<input-area-v2>) cleanly with theme surface */
        input-area-v2 {
          background-color: ${surfaceMid} !important;
          border: 1px solid ${c.border} !important;
          border-radius: 32px !important;
          box-shadow: ${glassOn ? glassRim : "0 4px 20px rgba(0, 0, 0, 0.28)"} !important;
        }

        .user-query-bubble-with-background {
          background-color: ${userBubbleBg} !important;
          color: ${c.text} !important;
          border: ${glassOn ? "1px solid " + c.border : "none"} !important;
        }

        /* Fix mismatched fade behind the expand chevron ("v") on long user prompt bubbles */
        user-query [class*="gradient"],
        user-query [class*="fade"],
        user-query .toggle-button-gradient,
        user-query .query-text-fade,
        .user-query-bubble-with-background [class*="gradient"],
        .user-query-bubble-with-background [class*="fade"],
        .user-query-bubble-with-background::after {
          background: linear-gradient(to right, transparent, ${userBubbleBg} 52%) !important;
        }

        user-query .expand-button,
        user-query button[aria-label*="Expand" i],
        user-query button[aria-label*="Show more" i],
        .user-query-bubble-with-background button {
          background-color: ${userBubbleBg} !important;
          color: ${c.text} !important;
        }

        /* Harmonize inline code pills & Markdown tables with active theme */
        .markdown :not(pre) > code,
        message-content :not(pre) > code {
          background-color: ${c.codeBg} !important;
          color: ${c.text} !important;
          border: 1px solid ${c.border} !important;
          border-radius: 6px !important;
        }

        .markdown table,
        .table-block table {
          border-color: ${c.border} !important;
        }

        .markdown table th,
        .table-block table th {
          background-color: ${c.surfaceMid} !important;
          color: ${c.text} !important;
          border-color: ${c.border} !important;
        }

        .markdown table td,
        .table-block table td {
          border-color: ${c.border} !important;
        }

        /* Unified rounded code block container (flush edge-to-edge header bar, zero outer black ring) */
        code-block {
          background: transparent !important;
          border: none !important;
          padding: 0 !important;
        }

        code-block .code-block,
        .code-block {
          background-color: ${c.codeBg} !important;
          border: 1px solid ${c.border} !important;
          border-radius: 16px !important;
          padding: 0 !important;
          overflow: hidden !important;
        }

        code-block .code-block-decoration,
        .code-block-decoration {
          background-color: ${c.surfaceMid} !important;
          color: ${c.muted} !important;
          border-bottom: 1px solid ${c.border} !important;
          border-radius: 0 !important;
          margin: 0 !important;
          padding: 8px 14px !important;
        }

        code-block .formatted-code-block-internal-container {
          background-color: ${c.codeBg} !important;
          border: none !important;
          border-radius: 0 !important;
          margin: 0 !important;
          padding: 12px 16px !important;
        }

        code-block pre,
        .code-block pre {
          background-color: transparent !important;
          border: none !important;
          border-radius: 0 !important;
          margin: 0 !important;
        }

        code-block code,
        .code-block code {
          background-color: transparent !important;
        }
      `;

      if (glassKind === "mesh") {
        const meshStrength = (0.18 + (1 - opacityAlpha) * 0.25).toFixed(2);
        css += `
          body {
            background-color: ${c.bg} !important;
            background-image:
              radial-gradient(60% 52% at 15% 12%, rgba(99, 102, 241, ${meshStrength}), transparent 70%),
              radial-gradient(50% 45% at 86% 18%, rgba(56, 189, 248, ${meshStrength}), transparent 68%),
              radial-gradient(55% 50% at 52% 92%, rgba(168, 85, 247, ${meshStrength}), transparent 72%) !important;
            background-size: 100% 100% !important;
            background-repeat: no-repeat !important;
          }
        `;
      } else if (glassKind === "stained-green") {
        // Silky modern deep black + botanical emerald/mint glass mesh (zero grid lines, pure CSS)
        css += `
          body {
            background-color: ${c.bg} !important;
            background-image:
              radial-gradient(58% 52% at 14% 12%, rgba(34, 197, 94, 0.25), transparent 68%),
              radial-gradient(52% 48% at 86% 16%, rgba(16, 185, 129, 0.22), transparent 66%),
              radial-gradient(56% 46% at 52% 94%, rgba(132, 204, 22, 0.15), transparent 70%),
              radial-gradient(40% 36% at 32% 58%, rgba(20, 83, 45, 0.26), transparent 72%),
              linear-gradient(155deg, rgba(5, 16, 10, 0.45) 0%, rgba(4, 8, 6, 0.72) 52%, rgba(6, 22, 13, 0.5) 100%) !important;
            background-size: 100% 100% !important;
            background-repeat: no-repeat !important;
            background-attachment: fixed !important;
          }
        `;
      }
    }

    const floatingActionBtnSelectors = [
      "button.scroll-to-bottom-button",
      ".scroll-to-bottom-button:not(:has(button))",
      ".scroll-to-bottom-button button",
      "scroll-to-bottom button",
      'main [class*="scroll"][class*="bottom"] button',
      "main button.mat-mdc-mini-fab",
      "main button.mdc-fab",
      'main button[aria-label*="scroll" i]',
      'main button[aria-label*="bottom" i]',
      'main button[aria-label*="cuộn" i]',
      'main button:has(mat-icon[fonticon="arrow_downward"])',
      'main button:has(mat-icon[data-mat-icon-name="arrow_downward"])',
      'main button:has(.google-symbols[data-mat-icon-name="arrow_downward"])',
      "share-button button",
      "button.share-button",
      'button[data-test-id*="share" i]:not([role="menuitem"]):not(.mat-mdc-icon-button)',
      'top-bar-actions button[aria-label*="share" i]',
      'top-bar-actions button[aria-label*="chia sẻ" i]',
      'top-bar-actions button:has(mat-icon[fonticon="share"])',
      'top-bar-actions button:has(mat-icon[data-mat-icon-name="share"])',
      'top-bar-actions button:has(.google-symbols[data-mat-icon-name="share"])',
      'header button[aria-label*="share" i]',
      'header button[aria-label*="chia sẻ" i]',
      'header button:has(mat-icon[fonticon="share"])',
      'header button:has(mat-icon[data-mat-icon-name="share"])',
      'bard-sidenav-content button.mdc-button:has(mat-icon[fonticon="share"])',
      'bard-sidenav-content button.mdc-button:has(mat-icon[data-mat-icon-name="share"])',
      'bard-sidenav-content button.mat-mdc-button-base:not(.mat-mdc-icon-button):has(mat-icon[fonticon="share"])',
      'bard-sidenav-content button.mat-mdc-button-base:not(.mat-mdc-icon-button):has(mat-icon[data-mat-icon-name="share"])',
      'bard-sidenav-content button.mat-mdc-button-base:not(.mat-mdc-icon-button):has(.google-symbols[data-mat-icon-name="share"])',
    ].join(",\n        ");

    /* Unified floating menus, model selector (<gem-menu>), dialogs, snackbar, scroll-to-bottom FAB & Share pill */
    if (resolved.isOverride || glassOn) {
      const hoverBg = c.isLight ? "rgba(31, 31, 31, 0.06)" : "rgba(255, 255, 255, 0.08)";
      const scrollBtnBg = glassOn ? pillSurfaceColor : menuSurfaceColor;
      const pillGlassRim = c.isLight
        ? "inset 0 1px 0 rgba(255, 255, 255, 0.75), 0 4px 12px rgba(0, 0, 0, 0.12)"
        : "inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 4px 14px rgba(0, 0, 0, 0.28)";
      css += `
        ${floatingActionBtnSelectors} {
          background-color: ${scrollBtnBg} !important;
          color: ${c.text} !important;
          border: 1px solid ${c.border} !important;
          box-shadow: ${glassOn ? pillGlassRim : "0 4px 14px rgba(0, 0, 0, 0.28)"} !important;
          --mdc-fab-small-container-color: ${scrollBtnBg} !important;
          --mdc-fab-container-color: ${scrollBtnBg} !important;
          --gm3-fab-container-color: ${scrollBtnBg} !important;
          --mdc-filled-button-container-color: ${scrollBtnBg} !important;
          --mdc-protected-button-container-color: ${scrollBtnBg} !important;
          --mat-filled-button-container-color: ${scrollBtnBg} !important;
          --mat-protected-button-container-color: ${scrollBtnBg} !important;
          --mat-tonal-button-container-color: ${scrollBtnBg} !important;
          --gm3-button-tonal-container-color: ${scrollBtnBg} !important;
          --mdc-filled-button-label-text-color: ${c.text} !important;
          --mdc-protected-button-label-text-color: ${c.text} !important;
          --mat-fab-small-foreground-color: ${c.text} !important;
          --mat-fab-foreground-color: ${c.text} !important;
          --mdc-icon-button-icon-color: ${c.text} !important;
        }

        ${floatingActionBtnSelectors.replace(/,\n\s+/g, " span,\n        ")} span,
        ${floatingActionBtnSelectors.replace(/,\n\s+/g, " mat-icon,\n        ")} mat-icon,
        ${floatingActionBtnSelectors.replace(/,\n\s+/g, " .google-symbols,\n        ")} .google-symbols,
        ${floatingActionBtnSelectors.replace(/,\n\s+/g, " svg,\n        ")} svg {
          color: ${c.text} !important;
          fill: currentColor;
        }

        [data-gd-account-iframe-wrap="1"] {
          background: transparent !important;
          background-color: transparent !important;
          border-radius: 28px !important;
          border: 1px solid ${c.border} !important;
          overflow: hidden !important;
          box-shadow: none !important;
        }

        iframe[data-gd-account-iframe="1"] {
          display: block !important;
          box-sizing: border-box !important;
          width: 100% !important;
          height: 100% !important;
          background-color: ${menuSurfaceColor} !important;
          border-radius: 27px !important;
          clip-path: inset(0 round 27px) !important;
          border: none !important;
          box-shadow: ${
            glassOn
              ? c.isLight
                ? "inset 0 1px 0 rgba(255, 255, 255, 0.75)"
                : "inset 0 1px 0 rgba(255, 255, 255, 0.14)"
              : "none"
          } !important;
          overflow: hidden !important;
          color-scheme: ${c.isLight ? "light" : "dark"} !important;
        }

        gem-menu,
        .cdk-overlay-container .mat-mdc-menu-panel,
        .cdk-overlay-container .mdc-menu-surface,
        .cdk-overlay-container .mat-mdc-select-panel,
        .cdk-overlay-container .mat-mdc-dialog-surface,
        .cdk-overlay-container .mdc-dialog__surface,
        .cdk-overlay-container .gds-mode-switch-menu,
        .cdk-overlay-container .gds-menu-panel,
        .cdk-overlay-container .bard-mode-list-container,
        .cdk-overlay-container .mat-mdc-card {
          background-color: ${menuSurfaceColor} !important;
          color: ${c.text} !important;
          border: 1px solid ${c.border} !important;
          box-shadow: ${glassOn ? glassRim : "0 12px 32px rgba(0, 0, 0, 0.42)"} !important;
          --mat-menu-item-label-text-color: ${c.text} !important;
          --mat-menu-item-icon-color: ${c.text} !important;
          --mat-menu-item-hover-state-layer-color: ${hoverBg} !important;
          --gm3-menu-container-color: ${menuSurfaceColor} !important;
          --gm3-menu-list-item-label-text-color: ${c.text} !important;
          --gm3-menu-list-item-leading-icon-color: ${c.text} !important;
          --gm3-menu-list-item-trailing-icon-color: ${c.muted} !important;
          --mdc-list-list-item-label-text-color: ${c.text} !important;
          --mdc-list-list-item-leading-icon-color: ${c.text} !important;
          --gem-sys-color--on-surface: ${c.text} !important;
          --gem-sys-color--on-surface-variant: ${c.muted} !important;
          --gm3-sys-color-on-surface: ${c.text} !important;
          --gm3-sys-color-on-surface-variant: ${c.muted} !important;
        }

        .cdk-overlay-container .mat-mdc-menu-content,
        .cdk-overlay-container .mat-mdc-menu-content > *,
        .cdk-overlay-container .mat-mdc-nav-list,
        .cdk-overlay-container .mat-mdc-list-base,
        .cdk-overlay-container .mdc-list,
        .cdk-overlay-container .mat-mdc-menu-panel > div,
        .cdk-overlay-container .gds-mode-switch-menu > div,
        .cdk-overlay-container .bard-mode-list-container > div {
          background-color: transparent !important;
          color: ${c.text} !important;
        }

        gem-menu-item,
        gem-menu-item-content,
        gem-menu-item mat-icon,
        gem-menu-item .mat-icon,
        gem-menu-item .google-symbols,
        gem-menu-item svg,
        gem-menu-item [class*="title"],
        gem-menu-item [class*="label"],
        .cdk-overlay-container .mat-mdc-menu-item,
        .cdk-overlay-container .mat-mdc-menu-item-text,
        .cdk-overlay-container .mat-mdc-menu-item span,
        .cdk-overlay-container .mat-mdc-menu-item mat-icon,
        .cdk-overlay-container .mat-mdc-menu-item .mat-icon,
        .cdk-overlay-container .mat-mdc-menu-item .google-symbols,
        .cdk-overlay-container .mat-mdc-menu-item .material-symbols-outlined,
        .cdk-overlay-container .mat-mdc-menu-item svg,
        .cdk-overlay-container [role="menuitem"],
        .cdk-overlay-container [role="menuitem"] span,
        .cdk-overlay-container [role="menuitem"] mat-icon,
        .cdk-overlay-container [role="menuitem"] .mat-icon,
        .cdk-overlay-container [role="menuitem"] .google-symbols,
        .cdk-overlay-container [role="menuitem"] .material-symbols-outlined,
        .cdk-overlay-container [role="menuitem"] svg,
        .cdk-overlay-container [role="menuitemradio"],
        .cdk-overlay-container [role="menuitemradio"] span,
        .cdk-overlay-container [role="menuitemradio"] mat-icon,
        .cdk-overlay-container [role="menuitemradio"] svg,
        .cdk-overlay-container [role="menu"] button,
        .cdk-overlay-container [role="menu"] button span,
        .cdk-overlay-container [role="menu"] button mat-icon,
        .cdk-overlay-container [role="menu"] button .google-symbols,
        .cdk-overlay-container [role="menu"] button svg,
        .cdk-overlay-container [role="menu"] a,
        .cdk-overlay-container [role="menu"] a span,
        .cdk-overlay-container [role="menu"] a mat-icon,
        .cdk-overlay-container [role="menu"] a .google-symbols,
        .cdk-overlay-container [role="menu"] a svg,
        .cdk-overlay-container .mat-mdc-menu-panel mat-icon,
        .cdk-overlay-container .mat-mdc-menu-panel .mat-icon,
        .cdk-overlay-container .mat-mdc-menu-panel .google-symbols,
        .cdk-overlay-container .mat-mdc-menu-panel .material-symbols-outlined {
          color: ${c.text} !important;
        }

        gem-menu-item:hover,
        gem-menu-item-content:hover,
        .cdk-overlay-container .mat-mdc-menu-item:hover,
        .cdk-overlay-container [role="menuitem"]:hover,
        .cdk-overlay-container [role="menuitemradio"]:hover {
          background-color: ${hoverBg} !important;
        }

        .mat-mdc-snack-bar-container .mdc-snackbar__surface,
        .mdc-snackbar__surface {
          background-color: ${menuSurfaceColor} !important;
          color: ${c.text} !important;
          border: 1px solid ${c.border} !important;
          --mdc-snackbar-container-color: ${menuSurfaceColor} !important;
          --mdc-snackbar-supporting-text-color: ${c.text} !important;
          --mat-snack-bar-button-color: ${c.accent} !important;
        }

        .mat-mdc-snack-bar-container .mdc-snackbar__label,
        .mat-mdc-snack-bar-container button,
        .mat-mdc-snack-bar-container mat-icon,
        .mat-mdc-snack-bar-container svg {
          color: ${c.text} !important;
        }
      `;
    }

    /* Single-layer Glassmorphism frosted blur (avoids double-nested blur shader passes on WebKitGTK GPU) */
    if (glassOn) {
      css += `
        input-area-v2,
        ${floatingActionBtnSelectors},
        iframe[data-gd-account-iframe="1"],
        gem-menu,
        .mdc-snackbar__surface,
        .cdk-overlay-container .mat-mdc-menu-panel,
        .cdk-overlay-container .mat-mdc-select-panel,
        .cdk-overlay-container .mat-mdc-dialog-surface,
        .cdk-overlay-container .mdc-dialog__surface,
        .cdk-overlay-container .gds-mode-switch-menu,
        .cdk-overlay-container .bard-mode-list-container {
          backdrop-filter: blur(${blurPx}px) saturate(145%) !important;
          -webkit-backdrop-filter: blur(${blurPx}px) saturate(145%) !important;
        }
      `;

      if (!resolved.isOverride) {
        css += `
          input-area-v2 {
            background-color: ${pillSurfaceColor} !important;
            border: 1px solid ${c.border} !important;
            box-shadow: ${glassRim} !important;
          }
        `;
      }
    }

    return css;
  }

  function buildSubframeThemePayload() {
    const resolved = resolveActivePalette();
    return {
      type: "gd-subframe-theme",
      palette: resolved.palette,
      isOverride: resolved.isOverride,
      glassOn: !!prefs.glassyEffect,
      blurPx: prefs.glassBlur,
      hideUpgradeUltra: !!prefs.hideUpgradeUltra,
    };
  }

  function broadcastThemeToSubframes(targetWin) {
    const payload = buildSubframeThemePayload();
    if (targetWin && typeof targetWin.postMessage === "function") {
      try {
        targetWin.postMessage(payload, "*");
      } catch (_) {}
      return;
    }
    const frames = document.querySelectorAll("iframe");
    for (let i = 0; i < frames.length; i++) {
      try {
        if (frames[i].contentWindow) {
          frames[i].contentWindow.postMessage(payload, "*");
        }
      } catch (_) {}
    }
  }

  function tagAccountIframeForWindow(sourceWin) {
    if (!sourceWin) return;
    const frames = document.querySelectorAll("iframe");
    for (let i = 0; i < frames.length; i++) {
      const f = frames[i];
      if (f.contentWindow === sourceWin) {
        if (f.getAttribute("data-gd-account-iframe") !== "1") {
          f.setAttribute("data-gd-account-iframe", "1");
          f.setAttribute("allowtransparency", "true");
        }
        // Clear opaque gray backdrop on the immediate popup wrapper div around the iframe
        const p = f.parentElement;
        if (p && p !== document.body) {
          const r = p.getBoundingClientRect();
          if (r.width > 0 && r.width <= 480 && r.height > 0 && r.height <= 700) {
            p.setAttribute("data-gd-account-iframe-wrap", "1");
          }
        }
        break;
      }
    }
  }

  function onSubframeMessage(event) {
    if (!event || !event.data || event.data.type !== "gd-subframe-theme-request") return;
    if (event.source && event.source !== window) {
      if (event.data.isAccountWidget) {
        tagAccountIframeForWindow(event.source);
      }
      broadcastThemeToSubframes(event.source);
    }
  }
  window.addEventListener("message", onSubframeMessage);

  function applyThemeAndLayout() {
    if (!document.documentElement) return;
    const resolved = resolveActivePalette();
    syncGeminiNativeBodyClass(resolved.palette, resolved.isOverride);

    let style = document.getElementById(THEME_STYLE_ID);
    if (!style) {
      style = document.createElement("style");
      style.id = THEME_STYLE_ID;
      (document.head || document.documentElement).appendChild(style);
    }
    style.textContent = buildInjectedCss();
    updateModalThemeVars(resolved.palette);
    broadcastThemeToSubframes();
  }

  function applyAntiLag() {
    if (
      window.__GEMINI_DESKTOP_ANTILAG__ &&
      typeof window.__GEMINI_DESKTOP_ANTILAG__.updateConfig === "function"
    ) {
      window.__GEMINI_DESKTOP_ANTILAG__.updateConfig({
        focusMode: prefs.focusMode,
        keepLastTurns: prefs.keepLastTurns,
        reducedMotionStreaming: prefs.reducedMotionStreaming,
      });
    }
  }

  function applyTelemetry() {
    if (
      window.__GEMINI_DESKTOP_TELEMETRY__ &&
      typeof window.__GEMINI_DESKTOP_TELEMETRY__.updateConfig === "function"
    ) {
      window.__GEMINI_DESKTOP_TELEMETRY__.updateConfig({
        blockClearcutLogs: prefs.blockClearcutLogs,
        blockGen204Pings: prefs.blockGen204Pings,
        blockAnalyticsAds: prefs.blockAnalyticsAds,
        blockCrashCspReports: prefs.blockCrashCspReports,
        blockLinkPings: prefs.blockLinkPings,
        blockOgsWidget: prefs.blockOgsWidget,
        hideUpgradeUltra: prefs.hideUpgradeUltra,
        hideAvatarMenu: prefs.hideAvatarMenu,
        hideFeedbackMenu: prefs.hideFeedbackMenu,
        hideHelpMenu: prefs.hideHelpMenu,
      });
    }
    enhanceSettingsMenu();
    broadcastThemeToSubframes();
  }

  function applyExtensions() {
    if (
      window.__GEMINI_DESKTOP_WATERMARK__ &&
      typeof window.__GEMINI_DESKTOP_WATERMARK__.updateConfig === "function"
    ) {
      window.__GEMINI_DESKTOP_WATERMARK__.updateConfig({
        extWatermarkRemover: prefs.extWatermarkRemover,
        extWatermarkCleanDownload: prefs.extWatermarkCleanDownload,
        extWatermarkCleanCopy: prefs.extWatermarkCleanCopy,
        extWatermarkCleanPreview: prefs.extWatermarkCleanPreview,
      });
    }
  }

  function applyAll() {
    applyThemeAndLayout();
    applyAntiLag();
    applyTelemetry();
    applyExtensions();
  }

  const THEME_KEYS = new Set([
    "theme",
    "customBg",
    "glassyEffect",
    "glassBlur",
    "chatWidth",
    "matchInputWidth",
    "fontSize",
    "fontFamily",
    "hideUpgradeUltra",
  ]);
  const ANTILAG_KEYS = new Set(["focusMode", "keepLastTurns", "reducedMotionStreaming"]);
  const TELEMETRY_KEYS = new Set([
    "blockClearcutLogs",
    "blockGen204Pings",
    "blockAnalyticsAds",
    "blockCrashCspReports",
    "blockLinkPings",
    "blockOgsWidget",
    "hideUpgradeUltra",
    "hideAvatarMenu",
    "hideFeedbackMenu",
    "hideHelpMenu",
  ]);
  const EXTENSION_KEYS = new Set([
    "extWatermarkRemover",
    "extWatermarkCleanDownload",
    "extWatermarkCleanCopy",
    "extWatermarkCleanPreview",
  ]);

  function updatePref(patch) {
    prefs = sanitizePrefs(Object.assign({}, prefs, patch));
    const keys = Object.keys(patch || {});
    if (keys.some(function (k) { return THEME_KEYS.has(k); })) applyThemeAndLayout();
    if (keys.some(function (k) { return ANTILAG_KEYS.has(k); })) applyAntiLag();
    if (keys.some(function (k) { return TELEMETRY_KEYS.has(k); })) applyTelemetry();
    if (keys.some(function (k) { return EXTENSION_KEYS.has(k); })) applyExtensions();
    persistPrefs();
  }

  // --- Intercept Gemini Settings -> "Theme" button directly (Hình 1 & 2) ---
  function getCleanMenuItemLabel(el) {
    if (!el) return "";
    const clone = el.cloneNode(true);
    const icons = clone.querySelectorAll(
      ".mat-mdc-menu-submenu-icon, mat-icon, .mat-icon, .google-symbols, .material-symbols-outlined, .material-icons, svg"
    );
    for (let i = 0; i < icons.length; i++) {
      if (icons[i].parentNode) icons[i].parentNode.removeChild(icons[i]);
    }
    return (clone.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
  }

  function isGeminiThemeMenuTrigger(target) {
    if (!target || !target.closest) return null;
    const item = target.closest(
      'button.mat-mdc-menu-item, [role="menuitem"], [role="menuitemradio"], button[mat-menu-item]'
    );
    if (!item) return null;

    // Must live inside an overlay/settings menu
    const inOverlay = !!item.closest(
      '.cdk-overlay-container, .cdk-overlay-pane, [role="menu"], .mat-mdc-menu-panel'
    );
    if (!inOverlay) return null;

    const label = getCleanMenuItemLabel(item);
    if (label === "theme" || label === "giao diện" || label === "chủ đề") {
      return item;
    }
    return null;
  }

  function closeGeminiOverlays() {
    const backdrops = document.querySelectorAll(".cdk-overlay-backdrop");
    for (let i = 0; i < backdrops.length; i++) {
      if (typeof backdrops[i].click === "function") {
        backdrops[i].click();
      }
    }
    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true })
    );
  }

  let overlayObserver = null;

  // Capture clicks on Settings -> Theme BEFORE Angular opens its 3-item System/Light/Dark flyout
  function onDocumentClick(event) {
    if (activeModal) return;
    const trigger = isGeminiThemeMenuTrigger(event.target);
    if (!trigger) return;

    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    closeGeminiOverlays();
    openModal("theme");
  }
  document.addEventListener("click", onDocumentClick, true);

  // Completely block hover/focus events on Settings -> Theme so Angular's System/Light/Dark popout never opens
  const BLOCKED_HOVER_EVENTS = [
    "mouseenter",
    "mouseover",
    "pointerenter",
    "pointerover",
    "pointerdown",
    "mousedown",
  ];
  function onBlockedThemeHover(event) {
    if (activeModal) return;
    const trigger = isGeminiThemeMenuTrigger(event.target);
    if (!trigger) return;
    event.stopPropagation();
    event.stopImmediatePropagation();
  }
  BLOCKED_HOVER_EVENTS.forEach(function (evtName) {
    document.addEventListener(evtName, onBlockedThemeHover, true);
  });

  const TELEMETRY_MENU_ID = "gd-settings-telemetry-item";
  const EXTENSIONS_MENU_ID = "gd-settings-extensions-item";

  function isThemeFlyoutPanel(panel) {
    if (!panel || panel.nodeType !== 1) return false;
    const items = panel.querySelectorAll(
      '[role="menuitem"], [role="menuitemradio"], button.mat-mdc-menu-item'
    );
    if (items.length < 2 || items.length > 4) return false;
    const labels = Array.from(items).map(getCleanMenuItemLabel);
    const hasLight = labels.some(function (t) {
      return t === "light" || t === "sáng";
    });
    const hasDark = labels.some(function (t) {
      return t === "dark" || t === "tối";
    });
    const hasSystem = labels.some(function (t) {
      return t === "system" || t.includes("hệ thống");
    });
    return hasLight && hasDark && (items.length === 2 || hasSystem);
  }

  function createShieldIconSvg(size) {
    const px = String(size || 18);
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("width", px);
    svg.setAttribute("height", px);
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.65");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.style.flexShrink = "0";
    svg.style.opacity = "0.9";

    const shield = document.createElementNS(svgNS, "path");
    shield.setAttribute("d", "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z");
    const check = document.createElementNS(svgNS, "path");
    check.setAttribute("d", "m9 12 2 2 4-4");

    svg.appendChild(shield);
    svg.appendChild(check);
    return svg;
  }

  function createPuzzleIconSvg(size) {
    const px = String(size || 18);
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("width", px);
    svg.setAttribute("height", px);
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.65");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.style.flexShrink = "0";
    svg.style.opacity = "0.9";

    const path = document.createElementNS(svgNS, "path");
    path.setAttribute(
      "d",
      "M19.439 7.85c-.049.322.059.648.289.878l1.568 1.568c.47.47.706 1.087.706 1.704s-.235 1.233-.706 1.704l-1.611 1.611a.98.98 0 0 1-.837.276c-.47-.07-.802-.48-.968-.925a2.501 2.501 0 1 0-3.214 3.214c.446.166.855.497.925.968a.979.979 0 0 1-.276.837l-1.61 1.61a2.404 2.404 0 0 1-1.705.707 2.402 2.402 0 0 1-1.704-.706l-1.568-1.568a1.026 1.026 0 0 0-.877-.29c-.493.074-.84.504-1.02.968a2.5 2.5 0 1 1-3.237-3.237c.464-.18.894-.527.967-1.02a1.026 1.026 0 0 0-.289-.877l-1.568-1.568A2.402 2.402 0 0 1 1.998 12c0-.617.236-1.234.706-1.704L4.23 8.77c.24-.24.581-.353.917-.303.515.077.877.528 1.073 1.01a2.5 2.5 0 1 0 3.259-3.259c-.482-.196-.933-.558-1.01-1.073-.05-.336.062-.676.303-.917l1.525-1.525A2.402 2.402 0 0 1 12 1.998c.617 0 1.234.236 1.704.706l1.568 1.568c.23.23.556.338.877.29.493-.074.84-.504 1.02-.968a2.5 2.5 0 1 1 3.237 3.237c-.464.18-.894.527-.967 1.02Z"
    );
    svg.appendChild(path);
    return svg;
  }

  function findMenuItemLabelNode(el) {
    if (!el) return null;
    const spans = el.querySelectorAll("span");
    for (let i = 0; i < spans.length; i++) {
      const s = spans[i];
      if (
        !s.closest("mat-icon, .mat-icon, svg") &&
        s.children.length === 0 &&
        (s.textContent || "").trim().length > 2
      ) {
        return s;
      }
    }
    return el.querySelector(".mat-mdc-menu-item-text, .mdc-list-item__primary-text") || el;
  }

  function createCustomSettingsMenuItem(referenceBtn, opts) {
    const refStyle = referenceBtn ? getComputedStyle(referenceBtn) : null;
    const refLabel = findMenuItemLabelNode(referenceBtn);
    const refLabelStyle = refLabel ? getComputedStyle(refLabel) : refStyle;
    const refIcon = referenceBtn
      ? referenceBtn.querySelector("mat-icon, .mat-icon, svg")
      : null;

    let iconSize = 18;
    let iconGap = "10px";
    if (refIcon && refLabel) {
      const icRect = refIcon.getBoundingClientRect();
      const lbRect = refLabel.getBoundingClientRect();
      if (icRect.width >= 15 && icRect.width <= 22) {
        iconSize = Math.round(icRect.width);
      }
      if (lbRect.left > icRect.right && lbRect.left - icRect.right <= 24) {
        iconGap = Math.max(8, Math.min(16, Math.round(lbRect.left - icRect.right))) + "px";
      }
    }

    const labelFontSize =
      refLabelStyle && refLabelStyle.fontSize && parseFloat(refLabelStyle.fontSize) <= 15
        ? refLabelStyle.fontSize
        : "14px";
    const labelFontWeight = (refLabelStyle && refLabelStyle.fontWeight) || "400";
    const labelLetterSpacing = (refLabelStyle && refLabelStyle.letterSpacing) || "normal";
    const labelColor =
      (refLabelStyle && refLabelStyle.color) || (refStyle && refStyle.color) || "inherit";
    const labelFontFamily =
      (refLabelStyle && refLabelStyle.fontFamily) ||
      (refStyle && refStyle.fontFamily) ||
      '"Google Sans", system-ui, sans-serif';

    const btn = h(
      "button",
      {
        id: opts.id,
        type: "button",
        role: "menuitem",
        "data-gd-ui": "1",
        style: {
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "8px",
          width: "100%",
          minHeight: "36px",
          height:
            refStyle && refStyle.height && refStyle.height !== "auto" && refStyle.height !== "0px"
              ? refStyle.height
              : "36px",
          margin: "0",
          paddingTop: "0",
          paddingBottom: "0",
          paddingLeft: (refStyle && refStyle.paddingLeft) || "8px",
          paddingRight: (refStyle && refStyle.paddingRight) || "8px",
          border: "none",
          borderRadius:
            refStyle && refStyle.borderRadius && refStyle.borderRadius !== "0px"
              ? refStyle.borderRadius
              : "9999px",
          background: "transparent",
          color: labelColor,
          fontFamily: labelFontFamily,
          fontSize: labelFontSize,
          fontWeight: labelFontWeight,
          letterSpacing: labelLetterSpacing,
          lineHeight: (refLabelStyle && refLabelStyle.lineHeight) || "20px",
          textAlign: "left",
          cursor: "pointer",
          boxSizing: "border-box",
          transition: "background-color 120ms ease",
        },
        onMouseenter: function () {
          const isLight = resolveActivePalette().palette.isLight;
          btn.style.backgroundColor = isLight
            ? "rgba(0, 0, 0, 0.06)"
            : "rgba(255, 255, 255, 0.08)";
        },
        onMouseleave: function () {
          btn.style.backgroundColor = "transparent";
        },
        onClick: function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          closeGeminiOverlays();
          openModal(opts.modalKind);
        },
      },
      [
        h(
          "span",
          {
            style: {
              display: "inline-flex",
              alignItems: "center",
              gap: iconGap,
              minWidth: "0",
              fontSize: labelFontSize,
              fontWeight: labelFontWeight,
              letterSpacing: labelLetterSpacing,
              color: labelColor,
            },
          },
          [opts.iconFactory(iconSize), h("span", { text: opts.label })]
        ),
        h("span", {
          text: opts.shortcut,
          style: {
            fontSize: "12px",
            opacity: "0.65",
            fontWeight: "400",
            marginLeft: "auto",
          },
        }),
      ]
    );
    return btn;
  }

  function shouldHideClutterLabel(lbl) {
    if (
      prefs.hideUpgradeUltra &&
      (lbl.startsWith("upgrade to google ai") ||
        lbl.includes("google ai ultra") ||
        lbl.startsWith("nâng cấp lên google ai"))
    ) {
      return true;
    }
    if (prefs.hideAvatarMenu && (lbl === "avatar" || lbl === "ảnh đại diện")) {
      return true;
    }
    if (
      prefs.hideFeedbackMenu &&
      (lbl === "send feedback" || lbl === "gửi ý kiến phản hồi" || lbl === "gửi phản hồi")
    ) {
      return true;
    }
    if (prefs.hideHelpMenu && (lbl === "help" || lbl === "trợ giúp")) {
      return true;
    }
    return false;
  }

  function enhanceSettingsMenu() {
    const panels = document.querySelectorAll(
      '.cdk-overlay-container .mat-mdc-menu-panel, .cdk-overlay-container [role="menu"]'
    );
    for (let i = 0; i < panels.length; i++) {
      const panel = panels[i];
      if (isThemeFlyoutPanel(panel)) {
        const pane = panel.closest(".cdk-overlay-pane") || panel;
        pane.style.setProperty("display", "none", "important");
        pane.style.setProperty("pointer-events", "none", "important");
        continue;
      }

      const items = panel.querySelectorAll(
        'button.mat-mdc-menu-item, [role="menuitem"], button[mat-menu-item], a.mat-mdc-menu-item'
      );

      let themeBtn = null;
      let dataPrivacyAnchor = null;

      for (let j = 0; j < items.length; j++) {
        const btn = items[j];
        if (btn.id === TELEMETRY_MENU_ID || btn.id === EXTENSIONS_MENU_ID) continue;
        const lbl = getCleanMenuItemLabel(btn);

        // Apply clutter-hiding preferences live
        if (shouldHideClutterLabel(lbl)) {
          btn.setAttribute("data-gd-clutter-hidden", "1");
        } else if (btn.hasAttribute("data-gd-clutter-hidden")) {
          btn.removeAttribute("data-gd-clutter-hidden");
        }

        if (
          lbl.startsWith("import memory") ||
          lbl.startsWith("your public links") ||
          lbl.startsWith("nhập bộ nhớ") ||
          lbl.startsWith("liên kết công khai")
        ) {
          if (!dataPrivacyAnchor) dataPrivacyAnchor = btn;
        }

        if (lbl === "theme" || lbl === "giao diện" || lbl === "chủ đề") {
          themeBtn = btn;
          btn.setAttribute("data-gd-theme-trigger", "1");
          const btnRect = btn.getBoundingClientRect();
          const candidates = btn.querySelectorAll(
            ".mat-mdc-menu-submenu-icon, mat-icon, .mat-icon, .google-symbols, .material-symbols-outlined, .material-icons, svg"
          );
          for (let k = 0; k < candidates.length; k++) {
            const ic = candidates[k];
            const icRect = ic.getBoundingClientRect();
            const icText = (ic.textContent || "").toLowerCase();
            const icAttr = (
              (ic.getAttribute("fonticon") || "") +
              " " +
              (ic.getAttribute("data-mat-icon-name") || "") +
              " " +
              (ic.className && typeof ic.className === "string" ? ic.className : "")
            ).toLowerCase();
            const isRightSide =
              btnRect.width > 0 && icRect.width > 0 && icRect.left > btnRect.left + btnRect.width * 0.5;
            const isChevron =
              icText.includes("chevron") ||
              icText.includes("arrow") ||
              icText.includes("navigate_next") ||
              icAttr.includes("submenu") ||
              icAttr.includes("chevron") ||
              icAttr.includes("arrow");
            if (isRightSide || isChevron) {
              ic.setAttribute("data-gd-hidden-arrow", "1");
            }
          }
        }
      }

      // Inject standalone "Extensions" item right below "Theme" under Preferences
      if (themeBtn && !panel.querySelector("#" + EXTENSIONS_MENU_ID)) {
        const themeParent = themeBtn.parentElement;
        if (themeParent) {
          const extItem = createCustomSettingsMenuItem(themeBtn, {
            id: EXTENSIONS_MENU_ID,
            label: "Extensions",
            shortcut: "Ctrl+;",
            iconFactory: createPuzzleIconSvg,
            modalKind: "extensions",
          });
          if (themeBtn.nextSibling) {
            themeParent.insertBefore(extItem, themeBtn.nextSibling);
          } else {
            themeParent.appendChild(extItem);
          }
        }
      }

      // Inject standalone "Telemetry" item under Data & privacy (or after Extensions/Theme)
      if (themeBtn && !panel.querySelector("#" + TELEMETRY_MENU_ID)) {
        const anchor = dataPrivacyAnchor || themeBtn;
        const parent = anchor.parentElement;
        if (parent) {
          const telemetryItem = createCustomSettingsMenuItem(anchor, {
            id: TELEMETRY_MENU_ID,
            label: "Telemetry",
            shortcut: "Ctrl+.",
            iconFactory: createShieldIconSvg,
            modalKind: "telemetry",
          });
          if (dataPrivacyAnchor) {
            parent.insertBefore(telemetryItem, dataPrivacyAnchor);
          } else {
            const afterNode = panel.querySelector("#" + EXTENSIONS_MENU_ID) || themeBtn;
            if (afterNode.nextSibling) {
              parent.insertBefore(telemetryItem, afterNode.nextSibling);
            } else {
              parent.appendChild(telemetryItem);
            }
          }
        }
      }
    }
  }

  const RELOAD_BTN_ID = "gd-sidebar-reload-btn";
  const SPLIT_BTN_ID = "gd-sidebar-split-btn";
  const SPLIT_HANDLE_ID = "gd-split-grab-handle";
  const SPLIT_OVERLAY_ID = "gd-split-drag-overlay";
  const SPLIT_SNAP_POINTS = [0.25, 0.5, 0.75];
  function isRightSplitPane() {
    return window.__GEMINI_DESKTOP_SPLIT_PANE__ === "right";
  }
  let splitViewOpen = false;
  let splitViewRatio = 0.5;
  let splitDragLocalActive = false;
  let splitDragOverlayVisible = false;
  let splitDragPointerId = null;
  let splitDragRatio = 0.5;
  let splitDragSnapped = false;
  let splitDragLastWindowX = null;
  let splitDragLastSentRatio = -1;
  let splitDragLastSentSnapped = null;
  let splitDragRaf = 0;
  let splitDragPendingArgs = null;
  let suppressContextMenuUntil = 0;
  let splitDragOverlayEls = null;

  function clampSplitRatio(r) {
    if (typeof r !== "number" || !isFinite(r)) return 0.5;
    return Math.min(0.8, Math.max(0.2, r));
  }

  function getSplitMetrics() {
    const w = Math.max(1, window.innerWidth || 1);
    const r = clampSplitRatio(splitViewRatio);
    if (isRightSplitPane()) {
      const roomW = w / (1 - r);
      return { roomW: roomW, offsetX: roomW - w };
    }
    return { roomW: w / r, offsetX: 0 };
  }

  function computeSplitDragRatio(windowX, roomW, shiftHeld) {
    let ratio = clampSplitRatio(windowX / Math.max(1, roomW));
    if (shiftHeld) {
      let best = SPLIT_SNAP_POINTS[0];
      let bestDist = Math.abs(ratio - best);
      for (let i = 1; i < SPLIT_SNAP_POINTS.length; i++) {
        const d = Math.abs(ratio - SPLIT_SNAP_POINTS[i]);
        if (d < bestDist) {
          best = SPLIT_SNAP_POINTS[i];
          bestDist = d;
        }
      }
      ratio = best;
    }
    return ratio;
  }

  function ensureSplitDragOverlay() {
    if (splitDragOverlayEls && splitDragOverlayEls.root.isConnected) {
      return splitDragOverlayEls;
    }
    const existing = document.getElementById(SPLIT_OVERLAY_ID);
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);

    const scrim = h("div", { id: "gd-split-drag-scrim" });
    const ticks = SPLIT_SNAP_POINTS.map(function (pt) {
      return h("div", {
        className: "gd-split-snap-tick",
        "data-snap": String(pt),
      });
    });
    const line = h("div", { id: "gd-split-drag-line" });
    const ratioLabel = h("div", { className: "gd-split-badge-ratio" }, ["50% · 50%"]);
    const hintLabel = h("div", { className: "gd-split-badge-hint" }, [
      "Shift: 25/50/75% · Right-click: cancel",
    ]);
    const badge = h("div", { id: "gd-split-drag-badge" }, [ratioLabel, hintLabel]);

    const children = [scrim].concat(ticks, [line, badge]);
    const root = h(
      "div",
      { id: SPLIT_OVERLAY_ID, "data-gd-ui": "1", "data-open": "0", "data-snapped": "0" },
      children
    );
    (document.body || document.documentElement).appendChild(root);
    splitDragOverlayEls = {
      root: root,
      ticks: ticks,
      line: line,
      badge: badge,
      ratioLabel: ratioLabel,
    };
    return splitDragOverlayEls;
  }

  function renderSplitDragOverlay(active, targetRatio, snapped) {
    splitDragOverlayVisible = !!active;
    if (document.documentElement) {
      if (splitDragOverlayVisible) {
        document.documentElement.setAttribute("data-gd-split-dragging", "1");
      } else {
        document.documentElement.removeAttribute("data-gd-split-dragging");
      }
    }

    if (!splitDragOverlayVisible) {
      if (splitDragOverlayEls && splitDragOverlayEls.root) {
        splitDragOverlayEls.root.setAttribute("data-open", "0");
        splitDragOverlayEls.root.setAttribute("data-snapped", "0");
      }
      return;
    }

    const els = ensureSplitDragOverlay();
    const safeRatio = clampSplitRatio(targetRatio);
    splitDragRatio = safeRatio;
    splitDragSnapped = !!snapped;

    const metrics = getSplitMetrics();
    const targetWinX = Math.round(safeRatio * metrics.roomW);
    const localX = targetWinX - metrics.offsetX;
    const badgeWinX = Math.max(120, Math.min(metrics.roomW - 120, targetWinX));
    const badgeLocalX = Math.round(badgeWinX - metrics.offsetX);

    els.root.setAttribute("data-open", "1");
    els.root.setAttribute("data-snapped", splitDragSnapped ? "1" : "0");
    els.line.style.transform = "translate3d(" + localX + "px, 0, 0)";
    els.badge.style.setProperty("--gd-drag-badge-x", badgeLocalX + "px");

    const leftPct = Math.round(safeRatio * 100);
    const rightPct = 100 - leftPct;
    els.ratioLabel.textContent = splitDragSnapped
      ? leftPct + "% · " + rightPct + "%  (Snap)"
      : leftPct + "% · " + rightPct + "%";

    for (let i = 0; i < SPLIT_SNAP_POINTS.length; i++) {
      const pt = SPLIT_SNAP_POINTS[i];
      const tickLocalX = Math.round(pt * metrics.roomW) - metrics.offsetX;
      els.ticks[i].style.transform = "translate3d(" + tickLocalX + "px, 0, 0)";
      els.ticks[i].setAttribute(
        "data-active",
        splitDragSnapped && Math.abs(safeRatio - pt) < 0.01 ? "1" : "0"
      );
    }
  }

  function sendSplitDragBroadcast(active, ratio, snapped) {
    const invoke = getTauriInvoke();
    if (typeof invoke !== "function") return;
    if (
      active &&
      splitDragLastSentSnapped === !!snapped &&
      Math.abs(ratio - splitDragLastSentRatio) < 0.0008
    ) {
      return;
    }
    splitDragLastSentRatio = active ? ratio : -1;
    splitDragLastSentSnapped = active ? !!snapped : null;
    invoke("broadcast_split_drag", {
      active: !!active,
      ratio: clampSplitRatio(ratio),
      snapped: !!snapped,
    }).catch(function () {});
  }

  function scheduleSplitDragPreview(ratio, snapped) {
    splitDragPendingArgs = { ratio: ratio, snapped: !!snapped };
    if (splitDragRaf) return;
    splitDragRaf = window.requestAnimationFrame(function () {
      splitDragRaf = 0;
      if (!splitDragPendingArgs || !splitDragOverlayVisible) return;
      const args = splitDragPendingArgs;
      splitDragPendingArgs = null;
      renderSplitDragOverlay(true, args.ratio, args.snapped);
      sendSplitDragBroadcast(true, args.ratio, args.snapped);
    });
  }

  function releaseSplitDragCapture() {
    if (splitDragPointerId === null) return;
    const handle = document.getElementById(SPLIT_HANDLE_ID);
    if (handle && typeof handle.releasePointerCapture === "function") {
      try {
        handle.releasePointerCapture(splitDragPointerId);
      } catch (_) {}
    }
    splitDragPointerId = null;
  }

  function cancelSplitDrag() {
    if (!splitDragLocalActive && !splitDragOverlayVisible) return;
    if (splitDragRaf) {
      window.cancelAnimationFrame(splitDragRaf);
      splitDragRaf = 0;
    }
    splitDragPendingArgs = null;
    splitDragLocalActive = false;
    splitDragLastWindowX = null;
    releaseSplitDragCapture();
    renderSplitDragOverlay(false, splitViewRatio, false);
    sendSplitDragBroadcast(false, splitViewRatio, false);
  }

  function commitSplitDrag(finalRatio) {
    if (!splitDragLocalActive && !splitDragOverlayVisible) return;
    if (splitDragRaf) {
      window.cancelAnimationFrame(splitDragRaf);
      splitDragRaf = 0;
    }
    splitDragPendingArgs = null;
    splitDragLocalActive = false;
    splitDragLastWindowX = null;
    releaseSplitDragCapture();
    const target = clampSplitRatio(finalRatio);
    renderSplitDragOverlay(false, target, false);
    const invoke = getTauriInvoke();
    if (typeof invoke === "function") {
      invoke("set_split_ratio", { ratio: target }).catch(function () {
        sendSplitDragBroadcast(false, splitViewRatio, false);
      });
    } else {
      sendSplitDragBroadcast(false, splitViewRatio, false);
    }
  }

  function onSplitHandlePointerDown(ev) {
    if (!splitViewOpen) return;
    if (ev.button === 2) {
      if (splitDragOverlayVisible) {
        ev.preventDefault();
        ev.stopPropagation();
        suppressContextMenuUntil = Date.now() + 450;
        cancelSplitDrag();
      }
      return;
    }
    if (ev.button !== 0) return;

    ev.preventDefault();
    ev.stopPropagation();
    splitDragLocalActive = true;
    splitDragPointerId = ev.pointerId;
    splitDragLastSentRatio = -1;
    splitDragLastSentSnapped = null;

    const handle = ev.currentTarget;
    if (handle && typeof handle.setPointerCapture === "function") {
      try {
        handle.setPointerCapture(ev.pointerId);
      } catch (_) {}
    }

    const metrics = getSplitMetrics();
    const winX = metrics.offsetX + ev.clientX;
    splitDragLastWindowX = winX;
    const snapped = !!ev.shiftKey;
    const ratio = computeSplitDragRatio(winX, metrics.roomW, snapped);
    renderSplitDragOverlay(true, ratio, snapped);
    sendSplitDragBroadcast(true, ratio, snapped);
  }

  function onSplitDragPointerMove(ev) {
    if (!splitViewOpen) return;
    if (!splitDragLocalActive && !splitDragOverlayVisible) return;

    // Right-click pressed while dragging -> cancel cleanly without resizing either pane
    if ((ev.buttons & 2) !== 0) {
      ev.preventDefault();
      ev.stopPropagation();
      suppressContextMenuUntil = Date.now() + 450;
      cancelSplitDrag();
      return;
    }

    // If LMB was already released outside window without pointerup, cancel safely
    if ((ev.buttons & 1) === 0) {
      cancelSplitDrag();
      return;
    }

    const metrics = getSplitMetrics();
    const winX = metrics.offsetX + ev.clientX;
    splitDragLastWindowX = winX;
    const snapped = !!ev.shiftKey;
    const ratio = computeSplitDragRatio(winX, metrics.roomW, snapped);
    scheduleSplitDragPreview(ratio, snapped);
  }

  function onSplitDragPointerUp(ev) {
    if (!splitDragLocalActive && !splitDragOverlayVisible) return;
    if (ev.button === 2) {
      ev.preventDefault();
      ev.stopPropagation();
      suppressContextMenuUntil = Date.now() + 450;
      cancelSplitDrag();
      return;
    }
    if (ev.button !== 0) return;
    ev.preventDefault();
    ev.stopPropagation();
    const metrics = getSplitMetrics();
    const winX = metrics.offsetX + ev.clientX;
    const ratio = computeSplitDragRatio(winX, metrics.roomW, !!ev.shiftKey);
    commitSplitDrag(ratio);
  }

  function onSplitDragMouseDownGlobal(ev) {
    if (!splitDragOverlayVisible) return;
    if (ev.button === 2) {
      ev.preventDefault();
      ev.stopPropagation();
      suppressContextMenuUntil = Date.now() + 450;
      cancelSplitDrag();
    }
  }

  function onSplitDragContextMenu(ev) {
    if (splitDragOverlayVisible || Date.now() < suppressContextMenuUntil) {
      ev.preventDefault();
      ev.stopPropagation();
      if (splitDragOverlayVisible) cancelSplitDrag();
    }
  }

  function onSplitDragKeyChange(ev) {
    if (!splitDragOverlayVisible) return;
    if (ev.key === "Escape") {
      ev.preventDefault();
      ev.stopPropagation();
      cancelSplitDrag();
      return;
    }
    if (ev.key === "Shift" && splitDragLastWindowX !== null) {
      const metrics = getSplitMetrics();
      const snapped = !!ev.shiftKey;
      const ratio = computeSplitDragRatio(splitDragLastWindowX, metrics.roomW, snapped);
      renderSplitDragOverlay(true, ratio, snapped);
      sendSplitDragBroadcast(true, ratio, snapped);
    }
  }

  function onSplitDragWindowBlur() {
    if (splitDragLocalActive) cancelSplitDrag();
  }

  function syncSplitGrabHandle() {
    const existing = document.getElementById(SPLIT_HANDLE_ID);
    if (!splitViewOpen) {
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
      if (splitDragOverlayVisible || splitDragLocalActive) {
        splitDragLocalActive = false;
        releaseSplitDragCapture();
        renderSplitDragOverlay(false, 0.5, false);
      }
      return;
    }
    if (existing && existing.isConnected) return;
    const handle = h("div", {
      id: SPLIT_HANDLE_ID,
      "data-gd-ui": "1",
      "data-side": isRightSplitPane() ? "left" : "right",
      title: "Drag to resize · Shift: snap 25/50/75% · Right-click: cancel",
    });
    handle.addEventListener("pointerdown", onSplitHandlePointerDown);
    (document.body || document.documentElement).appendChild(handle);
  }

  window.__GD_SPLIT_DRAG__ = function (active, ratio, snapped) {
    if (!active) {
      splitDragLocalActive = false;
      splitDragLastWindowX = null;
      releaseSplitDragCapture();
    }
    renderSplitDragOverlay(!!active, ratio, !!snapped);
  };

  window.addEventListener("pointermove", onSplitDragPointerMove, true);
  window.addEventListener("pointerup", onSplitDragPointerUp, true);
  window.addEventListener("pointercancel", cancelSplitDrag, true);
  window.addEventListener("mousedown", onSplitDragMouseDownGlobal, true);
  window.addEventListener("contextmenu", onSplitDragContextMenu, true);
  window.addEventListener("keydown", onSplitDragKeyChange, true);
  window.addEventListener("keyup", onSplitDragKeyChange, true);
  window.addEventListener("blur", onSplitDragWindowBlur);

  function createSplitButton() {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("width", "16");
    svg.setAttribute("height", "16");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.75");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");

    const rect = document.createElementNS(svgNS, "rect");
    rect.setAttribute("x", "3");
    rect.setAttribute("y", "4");
    rect.setAttribute("width", "18");
    rect.setAttribute("height", "16");
    rect.setAttribute("rx", "2.5");
    const divider = document.createElementNS(svgNS, "line");
    divider.setAttribute("x1", "12");
    divider.setAttribute("y1", "4");
    divider.setAttribute("x2", "12");
    divider.setAttribute("y2", "20");

    svg.appendChild(rect);
    svg.appendChild(divider);

    const btn = h(
      "button",
      {
        id: SPLIT_BTN_ID,
        type: "button",
        title: "Split View: 2 chats side-by-side (Ctrl+\\)",
        "aria-label": "Toggle Split View",
        "data-gd-ui": "1",
        "data-active": splitViewOpen ? "1" : "0",
        onClick: function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          const invoke = getTauriInvoke();
          if (typeof invoke === "function") {
            invoke("toggle_split_view").catch(function () {});
          }
        },
      },
      [svg]
    );
    return btn;
  }

  function syncSplitButtonState(open, ratio) {
    splitViewOpen = !!open;
    if (typeof ratio === "number" && isFinite(ratio)) {
      splitViewRatio = clampSplitRatio(ratio);
    }
    const btn = document.getElementById(SPLIT_BTN_ID);
    if (btn) {
      btn.setAttribute("data-active", splitViewOpen ? "1" : "0");
      btn.title = splitViewOpen
        ? "Close Split View (Ctrl+\\)"
        : "Split View: 2 chats side-by-side (Ctrl+\\)";
    }
    syncSplitGrabHandle();
  }

  function createReloadButton() {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("width", "16");
    svg.setAttribute("height", "16");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.75");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");

    const path = document.createElementNS(svgNS, "path");
    path.setAttribute("d", "M21 12a9 9 0 1 1-2.64-6.36L21 8");
    const poly = document.createElementNS(svgNS, "polyline");
    poly.setAttribute("points", "21 3 21 8 16 8");

    svg.appendChild(path);
    svg.appendChild(poly);

    const btn = h(
      "button",
      {
        id: RELOAD_BTN_ID,
        type: "button",
        title: "Reload Gemini (Ctrl+R)",
        "aria-label": "Reload Gemini",
        "data-gd-ui": "1",
        onClick: function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          window.location.reload();
        },
      },
      [svg]
    );
    return btn;
  }

  function findSidebarSearchButton() {
    const nav = document.querySelector("side-navigation-v2, bard-sidenav, side-navigation-content");
    if (!nav) return null;

    const buttons = nav.querySelectorAll("button, a[role='button']");
    for (let i = 0; i < buttons.length; i++) {
      const b = buttons[i];
      if (b.id === RELOAD_BTN_ID || b.id === SPLIT_BTN_ID) continue;
      const aria = (b.getAttribute("aria-label") || b.getAttribute("mattooltip") || "").toLowerCase();
      if (
        aria.includes("search") ||
        aria.includes("tìm kiếm") ||
        b.querySelector('mat-icon[fonticon="search"], mat-icon[data-mat-icon-name="search"]')
      ) {
        return b;
      }
      const ic = b.querySelector("mat-icon, .google-symbols, .material-symbols-outlined");
      if (ic && (ic.textContent || "").trim().toLowerCase() === "search") {
        return b;
      }
    }
    return null;
  }

  function syncSidebarButtonSizes(searchBtn, splitBtn, reloadBtn) {
    if (!searchBtn) return;
    const sr = searchBtn.getBoundingClientRect();
    let measured = sr.width;
    if (!(measured >= 24 && measured <= 56)) {
      const cs = window.getComputedStyle(searchBtn);
      measured = parseFloat(cs.width) || 32;
    }
    const rawSize = measured >= 26 && measured <= 56 ? Math.round(measured) : 32;
    const btnPx = Math.min(rawSize, 40);
    const iconPx = Math.max(16, Math.min(22, Math.round(btnPx * 0.54)));

    [splitBtn, reloadBtn].forEach(function (btn) {
      if (!btn) return;
      btn.style.width = btnPx + "px";
      btn.style.height = btnPx + "px";
      btn.style.minWidth = btnPx + "px";
      const svg = btn.querySelector("svg");
      if (svg) {
        svg.setAttribute("width", String(iconPx));
        svg.setAttribute("height", String(iconPx));
      }
    });
    if (splitBtn) {
      splitBtn.style.marginLeft = splitBtn.previousElementSibling ? "6px" : "";
    }
  }

  function ensureSidebarReloadButton() {
    const existingReload = document.getElementById(RELOAD_BTN_ID);
    const existingSplit = document.getElementById(SPLIT_BTN_ID);
    const searchBtn = findSidebarSearchButton();
    if (!searchBtn) return;

    // Insert Split View + Reload buttons right next to the Search button's wrapper
    const anchor = searchBtn.closest("gem-icon-button, search-nav-button") || searchBtn;
    const parent = anchor.parentElement;
    if (!parent) return;

    const splitBtn = existingSplit || createSplitButton();
    const reloadBtn = existingReload || createReloadButton();
    if (!existingSplit || existingSplit.parentElement !== parent) {
      parent.insertBefore(splitBtn, existingReload && existingReload.parentElement === parent ? existingReload : anchor);
    }
    if (!existingReload || existingReload.parentElement !== parent) {
      parent.insertBefore(reloadBtn, anchor);
    }
    syncSidebarButtonSizes(searchBtn, splitBtn, reloadBtn);
    syncSplitButtonState(splitViewOpen, splitViewRatio);
  }

  let sidebarResizeTimer = 0;
  function onWindowResizeSyncButtons() {
    if (sidebarResizeTimer) return;
    sidebarResizeTimer = window.setTimeout(function () {
      sidebarResizeTimer = 0;
      const searchBtn = findSidebarSearchButton();
      if (searchBtn) {
        syncSidebarButtonSizes(
          searchBtn,
          document.getElementById(SPLIT_BTN_ID),
          document.getElementById(RELOAD_BTN_ID)
        );
      }
    }, 120);
  }
  window.addEventListener("resize", onWindowResizeSyncButtons);

  const SNACKBAR_FILES_BTN_ID = "gd-snackbar-open-files-btn";
  let lastDownloadInfo = null;
  let downloadToastWatchUntil = 0;

  function onPotentialDownloadClick(ev) {
    const t = ev.target;
    if (!t || typeof t.closest !== "function") return;
    const btn = t.closest('button, [role="button"], [role="menuitem"], gem-menu-item, a[download]');
    if (!btn) return;
    const lbl = (
      (btn.getAttribute("aria-label") || "") +
      " " +
      (btn.getAttribute("title") || "") +
      " " +
      (btn.textContent || "")
    ).toLowerCase();
    if (btn.hasAttribute("download") || lbl.includes("download") || lbl.includes("tải")) {
      downloadToastWatchUntil = Date.now() + 12000;
    }
  }
  document.addEventListener("click", onPotentialDownloadClick, true);

  function createFolderIconSvg(size) {
    const px = String(size || 16);
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("width", px);
    svg.setAttribute("height", px);
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.8");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.style.flexShrink = "0";

    const path = document.createElementNS(svgNS, "path");
    path.setAttribute(
      "d",
      "M3 7a2 2 0 0 1 2-2h4.6a2 2 0 0 1 1.4.58l1.42 1.42a2 2 0 0 0 1.41.58H19a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"
    );
    svg.appendChild(path);
    return svg;
  }

  function revealLastDownloadInFiles() {
    const invoke = getTauriInvoke();
    if (typeof invoke === "function") {
      invoke("reveal_last_download").catch(function () {});
    }
  }

  function isDownloadToastText(rawText) {
    const t = String(rawText || "").replace(/\s+/g, " ").trim().toLowerCase();
    if (!t || t.length > 48) return false;
    return (
      t === "image downloaded" ||
      t === "downloaded" ||
      t.includes("image downloaded") ||
      t.includes("đã tải xuống") ||
      t.includes("đã tải hình") ||
      t.includes("đã tải ảnh")
    );
  }

  function findSnackbarCloseButton(container) {
    const buttons = container.querySelectorAll("button");
    if (!buttons || buttons.length === 0) return null;
    for (let i = buttons.length - 1; i >= 0; i--) {
      const b = buttons[i];
      if (b.id === SNACKBAR_FILES_BTN_ID) continue;
      const aria = (
        (b.getAttribute("aria-label") || "") +
        " " +
        (b.getAttribute("title") || "") +
        " " +
        (b.textContent || "")
      ).toLowerCase();
      if (
        aria.includes("close") ||
        aria.includes("dismiss") ||
        aria.includes("đóng") ||
        aria.includes("×") ||
        b.querySelector('mat-icon[fonticon="close"], mat-icon[data-mat-icon-name="close"], svg')
      ) {
        return b;
      }
    }
    for (let j = buttons.length - 1; j >= 0; j--) {
      if (buttons[j].id !== SNACKBAR_FILES_BTN_ID) return buttons[j];
    }
    return null;
  }

  function findDownloadPopupContainers() {
    if (!document.body) return [];
    const found = [];
    const seen = new Set();

    // Fast TreeWalker over shell/overlay text nodes (skips long chat turns & our own Shadow host)
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        const p = node.parentElement;
        if (!p) return NodeFilter.FILTER_REJECT;
        if (
          p.id === HOST_ID ||
          p.tagName === "SCRIPT" ||
          p.tagName === "STYLE" ||
          p.closest("conversation-container, infinite-scroller, #" + HOST_ID)
        ) {
          return NodeFilter.FILTER_REJECT;
        }
        return isDownloadToastText(node.nodeValue)
          ? NodeFilter.FILTER_ACCEPT
          : NodeFilter.FILTER_SKIP;
      },
    });

    let textNode;
    while ((textNode = walker.nextNode())) {
      let cur = textNode.parentElement;
      for (let depth = 0; cur && cur !== document.body && depth < 6; depth++) {
        const rect = cur.getBoundingClientRect();
        if (
          rect.width >= 140 &&
          rect.width <= 760 &&
          rect.height >= 32 &&
          rect.height <= 120 &&
          findSnackbarCloseButton(cur)
        ) {
          if (!seen.has(cur)) {
            seen.add(cur);
            found.push(cur);
          }
          break;
        }
        cur = cur.parentElement;
      }
    }

    return found;
  }

  function enhanceDownloadSnackbars() {
    const popups = findDownloadPopupContainers();
    const tooltip = lastDownloadInfo
      ? "Open in Files: " + lastDownloadInfo.fileName
      : "Open in Files (Downloads)";

    for (let i = 0; i < popups.length; i++) {
      const el = popups[i];
      const existing = el.querySelector("#" + SNACKBAR_FILES_BTN_ID);
      if (existing) {
        existing.title = tooltip;
        existing.setAttribute("aria-label", tooltip);
        continue;
      }

      const closeBtn = findSnackbarCloseButton(el);
      if (!closeBtn || !closeBtn.parentElement) continue;

      const cs = getComputedStyle(closeBtn);
      const closeRect = closeBtn.getBoundingClientRect();
      const sizePx = Math.max(28, Math.min(44, Math.round(closeRect.height || parseFloat(cs.height) || 34)));
      const btnSize = sizePx + "px";
      const hasBorder = cs.borderStyle && cs.borderStyle !== "none" && parseFloat(cs.borderWidth) > 0;
      const btnBorder = hasBorder ? cs.border : "1px solid currentColor";

      const openBtn = h(
        "button",
        {
          id: SNACKBAR_FILES_BTN_ID,
          type: "button",
          title: tooltip,
          "aria-label": tooltip,
          "data-gd-ui": "1",
          style: {
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: btnSize,
            height: btnSize,
            minWidth: btnSize,
            minHeight: btnSize,
            padding: "0",
            borderRadius: "9999px",
            border: btnBorder,
            background: cs.backgroundColor || "transparent",
            color: cs.color || "inherit",
            cursor: "pointer",
            flexShrink: "0",
            opacity: "0.9",
            boxSizing: "border-box",
            transition: "transform 100ms ease, opacity 120ms ease",
          },
          onMouseenter: function () {
            openBtn.style.opacity = "1";
          },
          onMouseleave: function () {
            openBtn.style.opacity = "0.9";
          },
          onClick: function (ev) {
            ev.preventDefault();
            ev.stopPropagation();
            revealLastDownloadInFiles();
          },
        },
        [createFolderIconSvg(Math.round(sizePx * 0.48))]
      );

      const parent = closeBtn.parentElement;
      if (cs.position === "absolute") {
        const rightPx = parseFloat(cs.right);
        openBtn.style.position = "absolute";
        openBtn.style.top = cs.top;
        openBtn.style.transform = cs.transform;
        openBtn.style.right = (Number.isFinite(rightPx) ? rightPx : 12) + sizePx + 8 + "px";
        parent.insertBefore(openBtn, closeBtn);
      } else {
        const parentStyle = getComputedStyle(parent);
        if (parentStyle.display !== "flex" && parentStyle.display !== "inline-flex") {
          parent.style.display = "inline-flex";
          parent.style.alignItems = "center";
        }
        // Pin folder button tightly next to X even if parent uses justify-content: space-between
        openBtn.style.marginLeft = "auto";
        openBtn.style.marginRight = "8px";
        closeBtn.style.marginLeft = "0";
        parent.insertBefore(openBtn, closeBtn);
      }
    }

    return popups.length > 0;
  }

  function isOverlayElement(node) {
    if (!node || node.nodeType !== 1) return false;
    if (
      node.classList &&
      (node.classList.contains("cdk-overlay-container") ||
        node.classList.contains("cdk-overlay-pane") ||
        node.classList.contains("mat-mdc-menu-panel"))
    ) {
      return true;
    }
    if (
      node.getAttribute &&
      (node.getAttribute("role") === "menu" || node.getAttribute("role") === "dialog")
    ) {
      return true;
    }
    if (node.tagName === "DIALOG") return true;
    return !!(
      node.querySelector &&
      node.querySelector('.cdk-overlay-pane, .mat-mdc-menu-panel, [role="menu"], [role="dialog"]')
    );
  }

  function startOverlayGuard() {
    if (overlayObserver) overlayObserver.disconnect();
    let menuTimer = null;
    let sawOverlay = false;
    let sawShell = false;

    overlayObserver = new MutationObserver(function (mutations) {
      let instantOverlay = false;
      for (let i = 0; i < mutations.length; i++) {
        const m = mutations[i];
        if (m.addedNodes.length === 0 && m.removedNodes.length === 0) continue;
        const t = m.target;
        if (!t || t.nodeType !== 1) continue;
        // Skip high-frequency chat streaming & our own UI mutations
        if (
          t.id === HOST_ID ||
          t.id === RELOAD_BTN_ID ||
          t.id === SPLIT_BTN_ID ||
          t.id === SNACKBAR_FILES_BTN_ID ||
          (t.closest && t.closest("conversation-container, infinite-scroller, #" + HOST_ID))
        ) {
          continue;
        }
        if (
          (t.classList && t.classList.contains("cdk-overlay-container")) ||
          (t.closest && t.closest(".cdk-overlay-container"))
        ) {
          sawOverlay = true;
          instantOverlay = true;
        } else {
          let addedOverlay = false;
          for (let j = 0; j < m.addedNodes.length; j++) {
            if (isOverlayElement(m.addedNodes[j])) {
              addedOverlay = true;
              break;
            }
          }
          if (addedOverlay) {
            sawOverlay = true;
            instantOverlay = true;
          } else {
            sawShell = true;
          }
        }
      }

      // Inject Settings menu items synchronously in the microtask before first paint (zero pop-in delay)
      if (instantOverlay) {
        enhanceSettingsMenu();
      }

      if (!sawOverlay && !sawShell) return;
      if (!menuTimer) {
        menuTimer = setTimeout(function () {
          const checkOverlay = sawOverlay;
          const checkShell = sawShell;
          sawOverlay = false;
          sawShell = false;
          menuTimer = null;

          if (checkOverlay) enhanceSettingsMenu();
          if (checkShell) {
            ensureSidebarReloadButton();
          }
          if (checkOverlay || Date.now() <= downloadToastWatchUntil) {
            enhanceDownloadSnackbars();
          }
        }, 60);
      }
    });
    overlayObserver.observe(document.body || document.documentElement, {
      childList: true,
      subtree: true,
    });
  }

  // --- Gemini Material-3 Modal Styles (adapts to Light & Dark Gemini themes) ---
  function getModalStyles() {
    return `
      :host {
        all: initial;
        --m-surface: #1e1f20;
        --m-card: #282a2c;
        --m-input: #131314;
        --m-text: #e3e3e3;
        --m-muted: #c4c7c5;
        --m-accent: #a8c7fa;
        --m-accent-bg: #004a77;
        --m-accent-on: #c2e7ff;
        --m-border: rgba(255, 255, 255, 0.1);
        --m-hover: rgba(255, 255, 255, 0.08);
        --m-track: #3c4043;
        --m-close-border: rgba(255, 255, 255, 0.72);
        font-family: "Google Sans", "Inter", "Segoe UI", Roboto, system-ui, -apple-system, sans-serif;
        color: var(--m-text);
      }

      * { box-sizing: border-box; }

      #gd-backdrop {
        position: fixed;
        inset: 0;
        z-index: 2147483646;
        display: none;
        align-items: center;
        justify-content: center;
        padding: 20px;
        background: rgba(0, 0, 0, 0.56);
      }

      #gd-backdrop.open {
        display: flex;
      }

      /* Centered Material-3 Rectangular Dialog (adapts to active theme + Glassy Effect) */
      .gd-dialog {
        width: min(620px, 100%);
        max-height: min(86vh, 760px);
        display: flex;
        flex-direction: column;
        border-radius: 28px;
        background: var(--m-surface);
        color: var(--m-text);
        border: 1px solid var(--m-border);
        box-shadow: var(--m-shadow, 0 24px 64px rgba(0, 0, 0, 0.52));
        backdrop-filter: var(--m-blur, none);
        -webkit-backdrop-filter: var(--m-blur, none);
        overflow: hidden;
      }

      .gd-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 24px 28px 14px 28px;
      }

      .gd-title {
        margin: 0;
        font-size: 22px;
        font-weight: 400;
        letter-spacing: -0.01em;
        color: var(--m-text);
      }

      .gd-kbd {
        padding: 3px 9px;
        border-radius: 8px;
        background: var(--m-card);
        border: 1px solid var(--m-border);
        color: var(--m-muted);
        font-size: 12px;
        font-weight: 500;
      }

      .gd-body {
        flex: 1 1 auto;
        overflow-y: auto;
        padding: 6px 28px 18px 28px;
        scrollbar-width: thin;
      }

      .gd-section {
        margin-bottom: 20px;
      }

      .gd-section:last-child {
        margin-bottom: 4px;
      }

      .gd-section-label {
        font-size: 12.5px;
        font-weight: 500;
        color: var(--m-muted);
        margin: 0 0 10px 2px;
      }

      .gd-card {
        background: var(--m-card);
        border: 1px solid var(--m-border);
        border-radius: 18px;
        padding: 14px 16px;
      }

      /* 3-way Default Gemini Mode Selector (System / Light / Dark) */
      .gd-segmented {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 8px;
      }

      .gd-seg-btn {
        appearance: none;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        height: 42px;
        border-radius: 999px;
        border: 1.5px solid var(--m-border);
        background: var(--m-card);
        color: var(--m-text);
        font-family: inherit;
        font-size: 13.5px;
        font-weight: 500;
        cursor: pointer;
        transition: background 120ms ease, border-color 120ms ease;
      }

      .gd-seg-btn:hover {
        background: var(--m-hover);
      }

      .gd-seg-btn.active {
        background: var(--m-accent-bg);
        border-color: var(--m-accent);
        color: var(--m-accent-on);
      }

      /* Color Preset Grid */
      .gd-theme-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 8px;
        margin-top: 10px;
      }

      @media (max-width: 520px) {
        .gd-theme-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
      }

      .gd-theme-card {
        appearance: none;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 6px;
        padding: 10px 12px;
        border-radius: 14px;
        border: 1.5px solid var(--m-border);
        background: var(--m-card);
        color: var(--m-text);
        font-family: inherit;
        text-align: left;
        cursor: pointer;
        transition: border-color 120ms ease, background 120ms ease;
      }

      .gd-theme-card:hover {
        border-color: var(--m-muted);
      }

      .gd-theme-card.active {
        border-color: var(--m-accent);
        background: var(--m-accent-bg);
        color: var(--m-accent-on);
      }

      .gd-swatches {
        display: flex;
        gap: 5px;
      }

      .gd-swatch {
        width: 13px;
        height: 13px;
        border-radius: 50%;
        border: 1px solid rgba(128, 128, 128, 0.45);
      }

      .gd-theme-name {
        font-size: 13px;
        font-weight: 500;
      }

      /* Custom Background Picker Row */
      .gd-bg-row {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
      }

      .gd-color-input {
        width: 36px;
        height: 36px;
        padding: 2px;
        border-radius: 10px;
        border: 1px solid var(--m-border);
        background: var(--m-input);
        cursor: pointer;
      }

      .gd-hex-input {
        width: 104px;
        height: 36px;
        padding: 0 10px;
        border-radius: 10px;
        border: 1px solid var(--m-border);
        background: var(--m-input);
        color: var(--m-text);
        font-family: ui-monospace, SFMono-Regular, monospace;
        font-size: 13px;
        outline: none;
      }

      .gd-hex-input:focus,
      .gd-text-input:focus {
        border-color: var(--m-accent);
      }

      .gd-bg-dots {
        display: flex;
        align-items: center;
        gap: 7px;
        flex-wrap: wrap;
      }

      .gd-bg-dot {
        width: 22px;
        height: 22px;
        border-radius: 50%;
        border: 1.5px solid rgba(140, 140, 140, 0.5);
        cursor: pointer;
        padding: 0;
      }

      .gd-bg-dot.active {
        outline: 2px solid var(--m-accent);
        outline-offset: 2px;
      }

      .gd-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 14px;
        min-height: 36px;
      }

      .gd-divider {
        height: 1px;
        background: var(--m-border);
        margin: 12px 0;
      }

      .gd-row-text {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }

      .gd-row-title {
        font-size: 14px;
        font-weight: 400;
        color: var(--m-text);
      }

      .gd-row-sub {
        font-size: 12px;
        color: var(--m-muted);
      }

      .gd-value-pill {
        padding: 3px 10px;
        border-radius: 999px;
        background: var(--m-surface);
        border: 1px solid var(--m-border);
        color: var(--m-accent);
        font-size: 12.5px;
        font-weight: 500;
        white-space: nowrap;
      }

      .gd-slider-wrap {
        margin-top: 10px;
      }

      input[type="range"].gd-slider {
        -webkit-appearance: none;
        appearance: none;
        width: 100%;
        height: 6px;
        border-radius: 999px;
        background: var(--m-track);
        outline: none;
        cursor: pointer;
      }

      input[type="range"].gd-slider::-webkit-slider-thumb {
        -webkit-appearance: none;
        appearance: none;
        width: 18px;
        height: 18px;
        border-radius: 50%;
        background: var(--m-accent);
        border: 2px solid var(--m-surface);
        box-shadow: 0 1px 5px rgba(0, 0, 0, 0.4);
        cursor: pointer;
      }

      .gd-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-top: 10px;
      }

      .gd-chip {
        appearance: none;
        border: 1px solid var(--m-border);
        background: var(--m-surface);
        color: var(--m-muted);
        border-radius: 999px;
        padding: 5px 11px;
        font-family: inherit;
        font-size: 12px;
        font-weight: 500;
        cursor: pointer;
      }

      .gd-chip:hover {
        color: var(--m-text);
        border-color: var(--m-muted);
      }

      .gd-chip.active {
        background: var(--m-accent-bg);
        border-color: var(--m-accent);
        color: var(--m-accent-on);
      }

      .gd-text-input {
        width: 100%;
        margin-top: 8px;
        padding: 9px 12px;
        border-radius: 12px;
        border: 1px solid var(--m-border);
        background: var(--m-input);
        color: var(--m-text);
        font-family: inherit;
        font-size: 13.5px;
        outline: none;
      }

      .gd-switch {
        position: relative;
        display: inline-block;
        width: 42px;
        height: 24px;
        flex-shrink: 0;
      }

      .gd-switch input {
        opacity: 0;
        width: 0;
        height: 0;
      }

      .gd-switch-track {
        position: absolute;
        inset: 0;
        border-radius: 999px;
        background: var(--m-track);
        border: 1.5px solid var(--m-muted);
        cursor: pointer;
        transition: background 140ms ease, border-color 140ms ease;
      }

      .gd-switch-track::after {
        content: "";
        position: absolute;
        left: 3px;
        top: 50%;
        width: 14px;
        height: 14px;
        border-radius: 50%;
        background: var(--m-muted);
        transform: translateY(-50%);
        transition: transform 140ms ease, background 140ms ease;
      }

      .gd-switch input:checked + .gd-switch-track {
        background: var(--m-accent);
        border-color: var(--m-accent);
      }

      .gd-switch input:checked + .gd-switch-track::after {
        background: var(--m-surface);
        transform: translate(17px, -50%);
      }

      .gd-stats-text {
        font-size: 12px;
        color: var(--m-muted);
        margin-top: 8px;
      }

      /* Footer matching Gemini Keyboard Shortcuts modal */
      .gd-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 14px 28px 20px 28px;
        border-top: 1px solid var(--m-border);
      }

      .gd-btn-text {
        appearance: none;
        border: none;
        background: transparent;
        color: var(--m-accent);
        padding: 8px 14px;
        border-radius: 999px;
        font-family: inherit;
        font-size: 13.5px;
        font-weight: 500;
        cursor: pointer;
      }

      .gd-btn-text:hover {
        background: var(--m-hover);
      }

      .gd-btn-close {
        appearance: none;
        border: 1.5px solid var(--m-close-border);
        background: transparent;
        color: var(--m-text);
        padding: 8px 22px;
        border-radius: 999px;
        font-family: inherit;
        font-size: 14px;
        font-weight: 500;
        cursor: pointer;
      }

      .gd-btn-close:hover {
        background: var(--m-hover);
      }
    `;
  }

  function updateModalThemeVars(palette) {
    const host = document.getElementById(HOST_ID);
    if (!host) return;
    const glassOn = !!prefs.glassyEffect;
    const blurCss = glassOn ? "blur(" + prefs.glassBlur + "px) saturate(145%)" : "none";

    if (palette.isLight) {
      const accent = isHexColor(palette.accent) ? palette.accent : "#0b57d0";
      host.style.setProperty("--m-surface", glassOn ? hexToRgba(palette.surface || "#ffffff", 0.84) : (palette.surface || "#ffffff"));
      host.style.setProperty("--m-card", glassOn ? hexToRgba(palette.surfaceLow || "#f0f4f9", 0.72) : (palette.surfaceLow || "#f0f4f9"));
      host.style.setProperty("--m-input", palette.bg || "#ffffff");
      host.style.setProperty("--m-text", palette.text || "#1f1f1f");
      host.style.setProperty("--m-muted", palette.muted || "#444746");
      host.style.setProperty("--m-accent", accent);
      host.style.setProperty("--m-accent-bg", hexToRgba(accent, 0.16));
      host.style.setProperty("--m-accent-on", palette.text || "#1f1f1f");
      host.style.setProperty("--m-border", palette.border || "rgba(31, 31, 31, 0.12)");
      host.style.setProperty("--m-hover", "rgba(31, 31, 31, 0.06)");
      host.style.setProperty("--m-track", palette.surfaceHigh || "#c4c7c5");
      host.style.setProperty("--m-close-border", "rgba(31, 31, 31, 0.55)");
      host.style.setProperty("--m-blur", blurCss);
      host.style.setProperty("--m-shadow", glassOn ? "inset 0 1px 0 rgba(255,255,255,0.75), 0 24px 64px rgba(0,0,0,0.2)" : "0 24px 64px rgba(0,0,0,0.22)");
    } else {
      const surf = isHexColor(palette.surfaceLow) ? palette.surfaceLow : "#1e1f20";
      const card = isHexColor(palette.surfaceMid) ? palette.surfaceMid : "#282a2c";
      const track = isHexColor(palette.surfaceHigh) ? palette.surfaceHigh : "#3c4043";
      const accent = isHexColor(palette.accent) ? palette.accent : "#a8c7fa";
      host.style.setProperty("--m-surface", glassOn ? hexToRgba(surf, 0.76) : surf);
      host.style.setProperty("--m-card", glassOn ? hexToRgba(card, 0.62) : card);
      host.style.setProperty("--m-input", isHexColor(palette.bg) ? palette.bg : "#131314");
      host.style.setProperty("--m-text", palette.text || "#e3e3e3");
      host.style.setProperty("--m-muted", palette.muted || "#c4c7c5");
      host.style.setProperty("--m-accent", accent);
      host.style.setProperty("--m-accent-bg", hexToRgba(accent, 0.2));
      host.style.setProperty("--m-accent-on", palette.text || "#e3e3e3");
      host.style.setProperty("--m-border", palette.border || "rgba(255, 255, 255, 0.12)");
      host.style.setProperty("--m-hover", "rgba(255, 255, 255, 0.08)");
      host.style.setProperty("--m-track", track);
      host.style.setProperty("--m-close-border", "rgba(255, 255, 255, 0.72)");
      host.style.setProperty("--m-blur", blurCss);
      host.style.setProperty("--m-shadow", glassOn ? "inset 0 1px 0 rgba(255,255,255,0.1), 0 24px 64px rgba(0,0,0,0.56)" : "0 24px 64px rgba(0,0,0,0.52)");
    }
  }

  function makeSwitch(onChange) {
    const input = h("input", { type: "checkbox", onChange: function () { onChange(input.checked); } });
    const wrap = h("label", { className: "gd-switch" }, [
      input,
      h("span", { className: "gd-switch-track" }),
    ]);
    return { wrap: wrap, input: input };
  }

  function buildModalDOM() {
    refs = {
      defaultButtons: {},
      presetCards: {},
      widthChips: [],
      fontChips: [],
      bgDots: [],
    };

    const styleEl = h("style", { text: getModalStyles() });

    // --- Section 1: Theme (Default System/Light/Dark + Color Themes) ---
    const defaultModes = [
      { key: "system", label: "System" },
      { key: "light", label: "Light" },
      { key: "dark", label: "Dark" },
    ];

    const segRow = h(
      "div",
      { className: "gd-segmented" },
      defaultModes.map(function (m) {
        const btn = h("button", {
          type: "button",
          className: "gd-seg-btn",
          text: m.label,
          onClick: function () {
            updatePref({ theme: m.key, customBg: "" });
            syncControlsToUI();
          },
        });
        refs.defaultButtons[m.key] = btn;
        return btn;
      })
    );

    const presetGrid = h(
      "div",
      { className: "gd-theme-grid" },
      Object.keys(COLOR_PRESETS).map(function (key) {
        const p = COLOR_PRESETS[key];
        const card = h(
          "button",
          {
            type: "button",
            className: "gd-theme-card",
            onClick: function () {
              updatePref({ theme: key, customBg: "" });
              syncControlsToUI();
            },
          },
          [
            h(
              "div",
              { className: "gd-swatches" },
              p.swatches.map(function (hex) {
                return h("span", { className: "gd-swatch", style: { backgroundColor: hex } });
              })
            ),
            h("div", { className: "gd-theme-name", text: p.name }),
          ]
        );
        refs.presetCards[key] = card;
        return card;
      })
    );

    const secTheme = h("div", { className: "gd-section" }, [
      h("div", { className: "gd-section-label", text: "Theme (Gemini Default & Presets)" }),
      segRow,
      presetGrid,
    ]);

    // --- Section 2: Custom Background Color ---
    refs.bgPicker = h("input", {
      type: "color",
      className: "gd-color-input",
      title: "Pick custom background color",
      onInput: function () {
        updatePref({ customBg: refs.bgPicker.value });
        syncControlsToUI();
      },
    });

    refs.bgHexInput = h("input", {
      type: "text",
      className: "gd-hex-input",
      placeholder: "#131314",
      maxlength: "7",
      onInput: function () {
        const val = refs.bgHexInput.value.trim();
        if (isHexColor(val)) {
          updatePref({ customBg: val });
          syncControlsToUI();
        }
      },
    });

    const bgClearBtn = h("button", {
      type: "button",
      className: "gd-chip",
      text: "Auto",
      onClick: function () {
        updatePref({ customBg: "" });
        syncControlsToUI();
      },
    });

    const bgDotsRow = h(
      "div",
      { className: "gd-bg-dots" },
      QUICK_BG_SWATCHES.map(function (sw) {
        const dot = h("button", {
          type: "button",
          className: "gd-bg-dot",
          title: sw.label + " (" + sw.hex + ")",
          style: { backgroundColor: sw.hex },
          onClick: function () {
            updatePref({ customBg: sw.hex });
            syncControlsToUI();
          },
        });
        refs.bgDots.push({ hex: sw.hex.toLowerCase(), el: dot });
        return dot;
      })
    );

    const glassSw = makeSwitch(function (checked) {
      updatePref({ glassyEffect: checked });
      syncControlsToUI();
    });
    refs.glassyEffect = glassSw.input;

    refs.blurPill = h("span", { className: "gd-value-pill", text: "16px" });
    refs.blurSlider = h("input", {
      type: "range",
      className: "gd-slider",
      min: "4",
      max: "28",
      step: "1",
      onInput: function () {
        updatePref({ glassBlur: Number(refs.blurSlider.value) });
        syncControlsToUI();
      },
    });
    refs.blurWrap = h("div", {}, [
      h("div", { className: "gd-row", style: { marginTop: "10px" } }, [
        h("span", { className: "gd-row-sub", text: "Glass blur intensity" }),
        refs.blurPill,
      ]),
      h("div", { className: "gd-slider-wrap" }, [refs.blurSlider]),
    ]);

    const secBg = h("div", { className: "gd-section" }, [
      h("div", { className: "gd-section-label", text: "Background & Glassy effect" }),
      h("div", { className: "gd-card" }, [
        h("div", { className: "gd-bg-row" }, [
          refs.bgPicker,
          refs.bgHexInput,
          bgClearBtn,
          bgDotsRow,
        ]),
        h("div", { className: "gd-divider" }),
        h("div", { className: "gd-row" }, [
          h("div", { className: "gd-row-text" }, [
            h("span", { className: "gd-row-title", text: "Glassy effect (Glassmorphism)" }),
            h("span", {
              className: "gd-row-sub",
              text: "Frosted glass look on Settings menu, model switcher, Ask bar & dialog",
            }),
          ]),
          glassSw.wrap,
        ]),
        refs.blurWrap,
      ]),
    ]);

    // --- Section 3: Conversation Padding / Width Slider ---
    refs.widthPill = h("span", { className: "gd-value-pill", text: "760px" });
    refs.widthSlider = h("input", {
      type: "range",
      className: "gd-slider",
      min: "760",
      max: String(FULL_WIDTH_SENTINEL),
      step: "20",
      onInput: function () {
        updatePref({ chatWidth: Number(refs.widthSlider.value) });
        syncControlsToUI();
      },
    });

    const widthPresets = [
      { label: "Default (760px)", value: 760 },
      { label: "Wide (1040px)", value: 1040 },
      { label: "Ultra (1320px)", value: 1320 },
      { label: "Full (100%)", value: FULL_WIDTH_SENTINEL },
    ];

    const widthChipsRow = h(
      "div",
      { className: "gd-chips" },
      widthPresets.map(function (wp) {
        const chip = h("button", {
          type: "button",
          className: "gd-chip",
          text: wp.label,
          onClick: function () {
            updatePref({ chatWidth: wp.value });
            syncControlsToUI();
          },
        });
        refs.widthChips.push({ value: wp.value, el: chip });
        return chip;
      })
    );

    const matchInputSw = makeSwitch(function (checked) {
      updatePref({ matchInputWidth: checked });
    });
    refs.matchInput = matchInputSw.input;

    const secLayout = h("div", { className: "gd-section" }, [
      h("div", { className: "gd-section-label", text: "Conversation width & side padding" }),
      h("div", { className: "gd-card" }, [
        h("div", { className: "gd-row" }, [
          h("div", { className: "gd-row-text" }, [
            h("span", { className: "gd-row-title", text: "Chat content width" }),
            h("span", {
              className: "gd-row-sub",
              text: "Slide right to shrink left/right empty margins and fit more text per line",
            }),
          ]),
          refs.widthPill,
        ]),
        h("div", { className: "gd-slider-wrap" }, [refs.widthSlider]),
        widthChipsRow,
        h("div", { className: "gd-divider" }),
        h("div", { className: "gd-row" }, [
          h("div", { className: "gd-row-text" }, [
            h("span", { className: "gd-row-title", text: "Match prompt box width" }),
            h("span", {
              className: "gd-row-sub",
              text: "Resize the bottom Ask Gemini bar together with the chat",
            }),
          ]),
          matchInputSw.wrap,
        ]),
      ]),
    ]);

    // --- Section 4: Typography (Font Size + Font Family) ---
    refs.fontSizePill = h("span", { className: "gd-value-pill", text: "16px" });
    refs.fontSizeSlider = h("input", {
      type: "range",
      className: "gd-slider",
      min: "13",
      max: "22",
      step: "1",
      onInput: function () {
        updatePref({ fontSize: Number(refs.fontSizeSlider.value) });
        syncControlsToUI();
      },
    });

    refs.fontFamilyInput = h("input", {
      type: "text",
      className: "gd-text-input",
      placeholder: 'Custom font name (e.g. Inter, Roboto, "Noto Sans")',
      onInput: function () {
        updatePref({ fontFamily: refs.fontFamilyInput.value });
        syncFontChipHighlights();
      },
    });

    const fontChipsRow = h(
      "div",
      { className: "gd-chips" },
      FONT_CHIPS.map(function (fc) {
        const chip = h("button", {
          type: "button",
          className: "gd-chip",
          text: fc.label,
          onClick: function () {
            updatePref({ fontFamily: fc.value });
            syncControlsToUI();
          },
        });
        refs.fontChips.push({ value: fc.value, el: chip });
        return chip;
      })
    );

    const secTypo = h("div", { className: "gd-section" }, [
      h("div", { className: "gd-section-label", text: "Typography" }),
      h("div", { className: "gd-card" }, [
        h("div", { className: "gd-row" }, [
          h("div", { className: "gd-row-text" }, [
            h("span", { className: "gd-row-title", text: "Font size" }),
            h("span", { className: "gd-row-sub", text: "Adjust message text size (13px - 22px)" }),
          ]),
          refs.fontSizePill,
        ]),
        h("div", { className: "gd-slider-wrap" }, [refs.fontSizeSlider]),
        h("div", { className: "gd-divider" }),
        h("div", { className: "gd-row-text" }, [
          h("span", { className: "gd-row-title", text: "Font family" }),
        ]),
        fontChipsRow,
        refs.fontFamilyInput,
      ]),
    ]);

    // --- Section 5: Performance (Anti-Lag) ---
    const focusSw = makeSwitch(function (checked) {
      updatePref({ focusMode: checked });
    });
    refs.focusMode = focusSw.input;

    refs.turnsPill = h("span", { className: "gd-value-pill", text: "6 turns" });
    refs.turnsSlider = h("input", {
      type: "range",
      className: "gd-slider",
      min: "2",
      max: "30",
      step: "1",
      onInput: function () {
        updatePref({ keepLastTurns: Number(refs.turnsSlider.value) });
        syncControlsToUI();
      },
    });

    const motionSw = makeSwitch(function (checked) {
      updatePref({ reducedMotionStreaming: checked });
    });
    refs.reduceMotion = motionSw.input;

    const dmabufSw = makeSwitch(function (checked) {
      linuxDmabufDisabled = checked;
      const invoke = getTauriInvoke();
      if (typeof invoke === "function") {
        invoke("set_linux_dmabuf_disabled", { disabled: checked }).catch(function () {});
      }
      if (refs.dmabufNote) {
        refs.dmabufNote.textContent =
          "Saved to config.json — restart app to apply WebKitGTK renderer change";
      }
    });
    refs.dmabufInput = dmabufSw.input;
    refs.dmabufNote = h("span", {
      className: "gd-row-sub",
      text: "Fixes black images & scroll freezes on Wayland / Intel / NVIDIA (requires restart)",
    });
    refs.dmabufSection = h("div", { style: { display: "none" } }, [
      h("div", { className: "gd-divider" }),
      h("div", { className: "gd-row" }, [
        h("div", { className: "gd-row-text" }, [
          h("span", { className: "gd-row-title", text: "Disable WebKit DMABUF Renderer (Linux)" }),
          refs.dmabufNote,
        ]),
        dmabufSw.wrap,
      ]),
    ]);

    refs.statsLine = h("div", { className: "gd-stats-text", text: "" });

    const secPerf = h("div", { className: "gd-section" }, [
      h("div", { className: "gd-section-label", text: "Performance (Anti-Lag)" }),
      h("div", { className: "gd-card" }, [
        h("div", { className: "gd-row" }, [
          h("div", { className: "gd-row-text" }, [
            h("span", { className: "gd-row-title", text: "Focus Mode (hide older turns)" }),
            h("span", {
              className: "gd-row-sub",
              text: "Keeps long text & image threads smooth without deleting chat history",
            }),
          ]),
          focusSw.wrap,
        ]),
        h("div", { className: "gd-row", style: { marginTop: "8px" } }, [
          h("span", { className: "gd-row-sub", text: "Visible turns limit" }),
          refs.turnsPill,
        ]),
        h("div", { className: "gd-slider-wrap" }, [refs.turnsSlider]),
        h("div", { className: "gd-divider" }),
        h("div", { className: "gd-row" }, [
          h("div", { className: "gd-row-text" }, [
            h("span", { className: "gd-row-title", text: "Reduced motion & image blur off" }),
            h("span", {
              className: "gd-row-sub",
              text: "Disables heavy shimmers and image overlay blur during scrolling",
            }),
          ]),
          motionSw.wrap,
        ]),
        refs.dmabufSection,
        refs.statsLine,
      ]),
    ]);

    // --- Standalone Telemetry & Debloat Modal Content ---
    const clearcutSw = makeSwitch(function (checked) {
      updatePref({ blockClearcutLogs: checked });
      updateTelemetryStatsText();
    });
    refs.blockClearcutLogs = clearcutSw.input;

    const gen204Sw = makeSwitch(function (checked) {
      updatePref({ blockGen204Pings: checked });
      updateTelemetryStatsText();
    });
    refs.blockGen204Pings = gen204Sw.input;

    const analyticsSw = makeSwitch(function (checked) {
      updatePref({ blockAnalyticsAds: checked });
      updateTelemetryStatsText();
    });
    refs.blockAnalyticsAds = analyticsSw.input;

    const crashSw = makeSwitch(function (checked) {
      updatePref({ blockCrashCspReports: checked });
      updateTelemetryStatsText();
    });
    refs.blockCrashCspReports = crashSw.input;

    const pingSw = makeSwitch(function (checked) {
      updatePref({ blockLinkPings: checked });
      updateTelemetryStatsText();
    });
    refs.blockLinkPings = pingSw.input;

    const ogsSw = makeSwitch(function (checked) {
      updatePref({ blockOgsWidget: checked });
    });
    refs.blockOgsWidget = ogsSw.input;

    const hideUltraSw = makeSwitch(function (checked) {
      updatePref({ hideUpgradeUltra: checked });
    });
    refs.hideUpgradeUltra = hideUltraSw.input;

    const hideAvatarSw = makeSwitch(function (checked) {
      updatePref({ hideAvatarMenu: checked });
    });
    refs.hideAvatarMenu = hideAvatarSw.input;

    const hideFeedbackSw = makeSwitch(function (checked) {
      updatePref({ hideFeedbackMenu: checked });
    });
    refs.hideFeedbackMenu = hideFeedbackSw.input;

    const hideHelpSw = makeSwitch(function (checked) {
      updatePref({ hideHelpMenu: checked });
    });
    refs.hideHelpMenu = hideHelpSw.input;

    refs.telemetryStatsLine = h("div", {
      className: "gd-card",
      style: {
        marginBottom: "18px",
        padding: "11px 14px",
        fontSize: "12.5px",
        color: "var(--m-accent)",
      },
      text: "Blocked 0 telemetry requests this session",
    });

    const secTrackers = h("div", { className: "gd-section" }, [
      h("div", { className: "gd-section-label", text: "Telemetry & Tracking Blockers (safe allowlist active)" }),
      h("div", { className: "gd-card" }, [
        h("div", { className: "gd-row" }, [
          h("div", { className: "gd-row-text" }, [
            h("span", { className: "gd-row-title", text: "Google Clearcut & Play logs" }),
            h("span", {
              className: "gd-row-sub",
              text: "Blocks background JSON activity logs (play.google.com/log, logs.google.com)",
            }),
          ]),
          clearcutSw.wrap,
        ]),
        h("div", { className: "gd-divider" }),
        h("div", { className: "gd-row" }, [
          h("div", { className: "gd-row-text" }, [
            h("span", { className: "gd-row-title", text: "204 interaction & performance pings" }),
            h("span", {
              className: "gd-row-sub",
              text: "Drops gen_204, generate_204, client_204, csi_204 telemetry beacons",
            }),
          ]),
          gen204Sw.wrap,
        ]),
        h("div", { className: "gd-divider" }),
        h("div", { className: "gd-row" }, [
          h("div", { className: "gd-row-text" }, [
            h("span", { className: "gd-row-title", text: "Google Analytics, Tag Manager & Ads" }),
            h("span", {
              className: "gd-row-sub",
              text: "Blocks google-analytics, googletagmanager, doubleclick & ad beacons",
            }),
          ]),
          analyticsSw.wrap,
        ]),
        h("div", { className: "gd-divider" }),
        h("div", { className: "gd-row" }, [
          h("div", { className: "gd-row-text" }, [
            h("span", { className: "gd-row-title", text: "Crash, JS error & CSP telemetry reports" }),
            h("span", {
              className: "gd-row-sub",
              text: "Blocks csp.withgoogle.com, firebaselogging-pa, crashlytics & /jserror",
            }),
          ]),
          crashSw.wrap,
        ]),
        h("div", { className: "gd-divider" }),
        h("div", { className: "gd-row" }, [
          h("div", { className: "gd-row-text" }, [
            h("span", { className: "gd-row-title", text: "Link ping & beacon tracking" }),
            h("span", {
              className: "gd-row-sub",
              text: "Strips <a ping> click tracking and non-essential telemetry beacons",
            }),
          ]),
          pingSw.wrap,
        ]),
        h("div", { className: "gd-divider" }),
        h("div", { className: "gd-row" }, [
          h("div", { className: "gd-row-text" }, [
            h("span", { className: "gd-row-title", text: "Disable One Google widget (ogs.google.com)" }),
            h("span", {
              className: "gd-row-sub",
              text: "Saves extra subframe RAM (turn off if you need Google account switcher)",
            }),
          ]),
          ogsSw.wrap,
        ]),
        h("div", { className: "gd-chips", style: { marginTop: "12px" } }, [
          h("button", {
            type: "button",
            className: "gd-chip",
            text: "Block all telemetry",
            onClick: function () {
              updatePref({
                blockClearcutLogs: true,
                blockGen204Pings: true,
                blockAnalyticsAds: true,
                blockCrashCspReports: true,
                blockLinkPings: true,
              });
              syncControlsToUI();
            },
          }),
          h("button", {
            type: "button",
            className: "gd-chip",
            text: "Allow all telemetry",
            onClick: function () {
              updatePref({
                blockClearcutLogs: false,
                blockGen204Pings: false,
                blockAnalyticsAds: false,
                blockCrashCspReports: false,
                blockLinkPings: false,
                blockOgsWidget: false,
              });
              syncControlsToUI();
            },
          }),
        ]),
      ]),
    ]);

    const secMenuClutter = h("div", { className: "gd-section" }, [
      h("div", { className: "gd-section-label", text: "Hide unused menu clutter" }),
      h("div", { className: "gd-card" }, [
        h("div", { className: "gd-row" }, [
          h("div", { className: "gd-row-text" }, [
            h("span", { className: "gd-row-title", text: 'Hide "Upgrade to Google AI Ultra"' }),
            h("span", {
              className: "gd-row-sub",
              text: "Removes upgrade promos from Settings, Account switcher, and banners",
            }),
          ]),
          hideUltraSw.wrap,
        ]),
        h("div", { className: "gd-divider" }),
        h("div", { className: "gd-row" }, [
          h("div", { className: "gd-row-text" }, [
            h("span", { className: "gd-row-title", text: 'Hide "Avatar"' }),
            h("span", { className: "gd-row-sub", text: "Hides Avatar menu item under Preferences" }),
          ]),
          hideAvatarSw.wrap,
        ]),
        h("div", { className: "gd-divider" }),
        h("div", { className: "gd-row" }, [
          h("div", { className: "gd-row-text" }, [
            h("span", { className: "gd-row-title", text: 'Hide "Send feedback"' }),
            h("span", { className: "gd-row-sub", text: "Hides Send feedback under Data & privacy" }),
          ]),
          hideFeedbackSw.wrap,
        ]),
        h("div", { className: "gd-divider" }),
        h("div", { className: "gd-row" }, [
          h("div", { className: "gd-row-text" }, [
            h("span", { className: "gd-row-title", text: 'Hide "Help"' }),
            h("span", { className: "gd-row-sub", text: "Hides Help submenu under Data & privacy" }),
          ]),
          hideHelpSw.wrap,
        ]),
      ]),
    ]);

    // --- Dialog Shell 1: Theme & Appearance ---
    refs.themeDialog = h(
      "div",
      {
        className: "gd-dialog",
        onClick: function (ev) {
          ev.stopPropagation();
        },
      },
      [
        h("div", { className: "gd-header" }, [
          h("h2", { className: "gd-title", text: "Theme & Appearance" }),
          h("span", { className: "gd-kbd", text: "Ctrl + ," }),
        ]),
        h("div", { className: "gd-body" }, [
          secTheme,
          secBg,
          secLayout,
          secTypo,
          secPerf,
        ]),
        h("div", { className: "gd-footer" }, [
          h("button", {
            type: "button",
            className: "gd-btn-text",
            text: "Reset theme defaults",
            onClick: function () {
              updatePref({
                theme: DEFAULT_PREFS.theme,
                customBg: DEFAULT_PREFS.customBg,
                glassyEffect: DEFAULT_PREFS.glassyEffect,
                glassBlur: DEFAULT_PREFS.glassBlur,
                chatWidth: DEFAULT_PREFS.chatWidth,
                matchInputWidth: DEFAULT_PREFS.matchInputWidth,
                fontSize: DEFAULT_PREFS.fontSize,
                fontFamily: DEFAULT_PREFS.fontFamily,
                focusMode: DEFAULT_PREFS.focusMode,
                keepLastTurns: DEFAULT_PREFS.keepLastTurns,
                reducedMotionStreaming: DEFAULT_PREFS.reducedMotionStreaming,
              });
              syncControlsToUI();
            },
          }),
          h("button", {
            type: "button",
            className: "gd-btn-close",
            text: "Close",
            onClick: closeModal,
          }),
        ]),
      ]
    );

    // --- Dialog Shell 2: Telemetry & Debloat ---
    refs.telemetryDialog = h(
      "div",
      {
        className: "gd-dialog",
        style: { display: "none" },
        onClick: function (ev) {
          ev.stopPropagation();
        },
      },
      [
        h("div", { className: "gd-header" }, [
          h("h2", { className: "gd-title", text: "Telemetry & Debloat" }),
          h("span", { className: "gd-kbd", text: "Ctrl + ." }),
        ]),
        h("div", { className: "gd-body" }, [
          refs.telemetryStatsLine,
          secTrackers,
          secMenuClutter,
        ]),
        h("div", { className: "gd-footer" }, [
          h("button", {
            type: "button",
            className: "gd-btn-text",
            text: "Reset defaults",
            onClick: function () {
              updatePref({
                blockClearcutLogs: DEFAULT_PREFS.blockClearcutLogs,
                blockGen204Pings: DEFAULT_PREFS.blockGen204Pings,
                blockAnalyticsAds: DEFAULT_PREFS.blockAnalyticsAds,
                blockCrashCspReports: DEFAULT_PREFS.blockCrashCspReports,
                blockLinkPings: DEFAULT_PREFS.blockLinkPings,
                blockOgsWidget: DEFAULT_PREFS.blockOgsWidget,
                hideUpgradeUltra: DEFAULT_PREFS.hideUpgradeUltra,
                hideAvatarMenu: DEFAULT_PREFS.hideAvatarMenu,
                hideFeedbackMenu: DEFAULT_PREFS.hideFeedbackMenu,
                hideHelpMenu: DEFAULT_PREFS.hideHelpMenu,
              });
              syncControlsToUI();
            },
          }),
          h("button", {
            type: "button",
            className: "gd-btn-close",
            text: "Close",
            onClick: closeModal,
          }),
        ]),
      ]
    );

    // --- Standalone Extensions Modal Content ---
    const extWmMasterSw = makeSwitch(function (checked) {
      updatePref({ extWatermarkRemover: checked });
      syncControlsToUI();
    });
    refs.extWatermarkRemover = extWmMasterSw.input;

    const extWmDownloadSw = makeSwitch(function (checked) {
      updatePref({ extWatermarkCleanDownload: checked });
    });
    refs.extWatermarkCleanDownload = extWmDownloadSw.input;

    const extWmCopySw = makeSwitch(function (checked) {
      updatePref({ extWatermarkCleanCopy: checked });
    });
    refs.extWatermarkCleanCopy = extWmCopySw.input;

    const extWmPreviewSw = makeSwitch(function (checked) {
      updatePref({ extWatermarkCleanPreview: checked });
    });
    refs.extWatermarkCleanPreview = extWmPreviewSw.input;

    refs.watermarkStatsLine = h("div", {
      className: "gd-card",
      style: {
        marginBottom: "18px",
        padding: "11px 14px",
        fontSize: "12.5px",
        color: "var(--m-accent)",
      },
      text: "Gemini Watermark Remover is OFF",
    });

    refs.watermarkLocalStatus = h("span", {
      className: "gd-row-sub",
      text: "Process any already-downloaded Gemini image 100% locally (nothing is uploaded)",
    });

    const localFileInput = h("input", {
      type: "file",
      accept: "image/png,image/jpeg,image/webp",
      style: { display: "none" },
      onChange: function () {
        const file = localFileInput.files && localFileInput.files[0];
        localFileInput.value = "";
        if (!file) return;
        const wm = window.__GEMINI_DESKTOP_WATERMARK__;
        if (!wm || typeof wm.processBlob !== "function") {
          refs.watermarkLocalStatus.textContent = "Watermark engine unavailable — reload page";
          return;
        }
        refs.watermarkLocalStatus.textContent = "Processing " + file.name + "...";
        wm.processBlob(file)
          .then(function (res) {
            if (!res || !res.removed) {
              refs.watermarkLocalStatus.textContent =
                "No Gemini watermark detected in " + file.name + " (file untouched)";
              return;
            }
            const outUrl = URL.createObjectURL(res.blob);
            const a = document.createElement("a");
            a.href = outUrl;
            const base = file.name.replace(/\.[^.]+$/, "");
            const ext = res.blob.type === "image/jpeg" ? ".jpg" : res.blob.type === "image/webp" ? ".webp" : ".png";
            a.download = base + "-clean" + ext;
            a.setAttribute("data-gd-wm-direct", "1");
            document.body.appendChild(a);
            a.click();
            if (a.parentNode) a.parentNode.removeChild(a);
            setTimeout(function () {
              URL.revokeObjectURL(outUrl);
            }, 3000);
            refs.watermarkLocalStatus.textContent =
              "Removed " +
              res.logoSize +
              "x" +
              res.logoSize +
              " watermark (" +
              Math.round((res.confidence || 0) * 100) +
              "% match) — downloaded " +
              a.download;
            updateWatermarkStatsText();
          })
          .catch(function (err) {
            refs.watermarkLocalStatus.textContent =
              "Failed to process image: " + (err && err.message ? err.message : "unknown error");
          });
      },
    });

    refs.extWatermarkSubGroup = h("div", {}, [
      h("div", { className: "gd-divider" }),
      h("div", { className: "gd-row" }, [
        h("div", { className: "gd-row-text" }, [
          h("span", { className: "gd-row-title", text: "Clean downloaded images" }),
          h("span", {
            className: "gd-row-sub",
            text: "Automatically removes corner sparkle logo when clicking Download",
          }),
        ]),
        extWmDownloadSw.wrap,
      ]),
      h("div", { className: "gd-divider" }),
      h("div", { className: "gd-row" }, [
        h("div", { className: "gd-row-text" }, [
          h("span", { className: "gd-row-title", text: "Clean copied images (Clipboard)" }),
          h("span", {
            className: "gd-row-sub",
            text: "Removes watermark automatically when clicking Copy image",
          }),
        ]),
        extWmCopySw.wrap,
      ]),
      h("div", { className: "gd-divider" }),
      h("div", { className: "gd-row" }, [
        h("div", { className: "gd-row-text" }, [
          h("span", { className: "gd-row-title", text: "Clean inline chat previews" }),
          h("span", {
            className: "gd-row-sub",
            text: "Replaces visible thumbnails in chat (off by default to keep memory low)",
          }),
        ]),
        extWmPreviewSw.wrap,
      ]),
    ]);

    const secWatermark = h("div", { className: "gd-section" }, [
      h("div", { className: "gd-section-label", text: "Gemini Watermark Remover" }),
      h("div", { className: "gd-card" }, [
        h("div", { className: "gd-row" }, [
          h("div", { className: "gd-row-text" }, [
            h("span", { className: "gd-row-title", text: "Enable Watermark Remover" }),
            h("span", {
              className: "gd-row-sub",
              text: "Lossless local Reverse Alpha Blending (removes visible corner sparkle only)",
            }),
          ]),
          extWmMasterSw.wrap,
        ]),
        refs.extWatermarkSubGroup,
        h("div", { className: "gd-divider" }),
        h("div", { className: "gd-row" }, [
          h("div", { className: "gd-row-text" }, [
            h("span", { className: "gd-row-title", text: "Clean a local image file" }),
            refs.watermarkLocalStatus,
          ]),
          h("button", {
            type: "button",
            className: "gd-chip",
            text: "Choose image...",
            style: { flexShrink: "0" },
            onClick: function () {
              localFileInput.click();
            },
          }),
        ]),
        localFileInput,
      ]),
    ]);

    const secExtCredits = h("div", { className: "gd-section" }, [
      h("div", { className: "gd-section-label", text: "Attribution & License" }),
      h("div", { className: "gd-card" }, [
        h("div", { className: "gd-row-text", style: { gap: "4px" } }, [
          h(
            "a",
            {
              href: "https://github.com/GargantuaX/gemini-watermark-remover",
              target: "_blank",
              rel: "noopener noreferrer",
              text: "GargantuaX/gemini-watermark-remover (MIT License)",
              style: {
                fontSize: "13px",
                fontWeight: "500",
                color: "var(--m-accent)",
                textDecoration: "none",
              },
            }
          ),
          h("span", {
            className: "gd-row-sub",
            text: "Reverse Alpha Blending algorithm, calibrated alpha maps (36/48/96px) & official Gemini size catalog — Copyright (c) 2025 Jad, Copyright (c) 2024 AllenK (Kwyshell). All processing happens locally on your machine.",
          }),
        ]),
      ]),
    ]);

    // --- Dialog Shell 3: Extensions ---
    refs.extensionsDialog = h(
      "div",
      {
        className: "gd-dialog",
        style: { display: "none" },
        onClick: function (ev) {
          ev.stopPropagation();
        },
      },
      [
        h("div", { className: "gd-header" }, [
          h("h2", { className: "gd-title", text: "Extensions" }),
          h("span", { className: "gd-kbd", text: "Ctrl + ;" }),
        ]),
        h("div", { className: "gd-body" }, [
          refs.watermarkStatsLine,
          secWatermark,
          secExtCredits,
        ]),
        h("div", { className: "gd-footer" }, [
          h("button", {
            type: "button",
            className: "gd-btn-text",
            text: "Reset defaults",
            onClick: function () {
              updatePref({
                extWatermarkRemover: DEFAULT_PREFS.extWatermarkRemover,
                extWatermarkCleanDownload: DEFAULT_PREFS.extWatermarkCleanDownload,
                extWatermarkCleanCopy: DEFAULT_PREFS.extWatermarkCleanCopy,
                extWatermarkCleanPreview: DEFAULT_PREFS.extWatermarkCleanPreview,
              });
              syncControlsToUI();
            },
          }),
          h("button", {
            type: "button",
            className: "gd-btn-close",
            text: "Close",
            onClick: closeModal,
          }),
        ]),
      ]
    );

    refs.backdrop = h(
      "div",
      {
        id: "gd-backdrop",
        role: "dialog",
        "aria-modal": "true",
        "aria-label": "Gemini Desktop Settings",
        onClick: function (ev) {
          if (ev.target === refs.backdrop) closeModal();
        },
      },
      [refs.themeDialog, refs.telemetryDialog, refs.extensionsDialog]
    );

    shadowRoot.appendChild(styleEl);
    shadowRoot.appendChild(refs.backdrop);
  }

  function syncFontChipHighlights() {
    if (!refs.fontChips) return;
    const current = prefs.fontFamily.trim();
    for (let i = 0; i < refs.fontChips.length; i++) {
      refs.fontChips[i].el.classList.toggle("active", refs.fontChips[i].value === current);
    }
  }

  function updateStatsText(detail) {
    if (!refs.statsLine) return;
    const s =
      detail ||
      (window.__GEMINI_DESKTOP_ANTILAG__ &&
        window.__GEMINI_DESKTOP_ANTILAG__.getStats()) ||
      null;
    if (!s || s.totalTurns === 0) {
      refs.statsLine.textContent = "Current chat: waiting for conversation turns";
      return;
    }
    refs.statsLine.textContent =
      "Current chat: " +
      s.totalTurns +
      " turns (" +
      s.visibleTurns +
      " visible, " +
      s.hiddenTurns +
      " hidden" +
      (s.imageTurns > 0 ? ", " + s.imageTurns + " with images" : "") +
      ")";
  }

  function updateTelemetryStatsText(detail) {
    if (!refs.telemetryStatsLine) return;
    const s =
      detail ||
      (window.__GEMINI_DESKTOP_TELEMETRY__ &&
        window.__GEMINI_DESKTOP_TELEMETRY__.getStats()) ||
      null;
    if (!s) {
      refs.telemetryStatsLine.textContent = "Telemetry monitor initializing...";
      return;
    }
    const anyOn =
      prefs.blockClearcutLogs ||
      prefs.blockGen204Pings ||
      prefs.blockAnalyticsAds ||
      prefs.blockCrashCspReports ||
      prefs.blockLinkPings ||
      prefs.blockOgsWidget;
    if (!anyOn) {
      refs.telemetryStatsLine.textContent =
        "All telemetry blockers are OFF (blocked " + s.blockedTotal + " earlier this session)";
      return;
    }
    const topStr =
      s.topBlocked && s.topBlocked.length > 0
        ? " — " +
          s.topBlocked
            .slice(0, 3)
            .map(function (x) {
              return x.endpoint + " (" + x.count + ")";
            })
            .join(", ")
        : "";
    refs.telemetryStatsLine.textContent =
      "Blocked " + s.blockedTotal + " tracking/telemetry requests this session" + topStr;
  }

  function updateWatermarkStatsText(detail) {
    if (!refs.watermarkStatsLine) return;
    const s =
      detail ||
      (window.__GEMINI_DESKTOP_WATERMARK__ &&
        window.__GEMINI_DESKTOP_WATERMARK__.getStats()) ||
      null;
    if (!prefs.extWatermarkRemover) {
      const prev = s && s.cleanedCount > 0 ? " (cleaned " + s.cleanedCount + " earlier this session)" : "";
      refs.watermarkStatsLine.textContent =
        "Gemini Watermark Remover is OFF — enable below to auto-clean downloads or copies" + prev;
      return;
    }
    if (!s) {
      refs.watermarkStatsLine.textContent = "Watermark Remover active (initializing...)";
      return;
    }
    refs.watermarkStatsLine.textContent =
      "Active · Cleaned " +
      s.cleanedCount +
      (s.cleanedCount === 1 ? " image" : " images") +
      " this session" +
      (s.lastStatus ? " — " + s.lastStatus : "");
  }

  function syncControlsToUI() {
    if (!shadowRoot) return;

    for (const k in refs.defaultButtons) {
      refs.defaultButtons[k].classList.toggle("active", prefs.theme === k && !prefs.customBg);
    }
    for (const k in refs.presetCards) {
      refs.presetCards[k].classList.toggle("active", prefs.theme === k && !prefs.customBg);
    }

    const resolved = resolveActivePalette();
    const effectiveBg = isHexColor(prefs.customBg) ? prefs.customBg : resolved.palette.bg;
    if (refs.bgPicker && isHexColor(effectiveBg)) refs.bgPicker.value = effectiveBg;
    if (refs.bgHexInput && document.activeElement !== refs.bgHexInput) {
      refs.bgHexInput.value = prefs.customBg || effectiveBg;
    }
    for (let i = 0; i < refs.bgDots.length; i++) {
      refs.bgDots[i].el.classList.toggle("active", prefs.customBg === refs.bgDots[i].hex);
    }

    if (refs.widthSlider) refs.widthSlider.value = String(prefs.chatWidth);
    if (refs.widthPill) refs.widthPill.textContent = formatWidthLabel(prefs.chatWidth);
    for (let i = 0; i < refs.widthChips.length; i++) {
      refs.widthChips[i].el.classList.toggle("active", refs.widthChips[i].value === prefs.chatWidth);
    }
    if (refs.matchInput) refs.matchInput.checked = !!prefs.matchInputWidth;

    if (refs.fontSizeSlider) refs.fontSizeSlider.value = String(prefs.fontSize);
    if (refs.fontSizePill) {
      refs.fontSizePill.textContent =
        prefs.fontSize === 16 ? "16px (Default)" : prefs.fontSize + "px";
    }
    if (refs.fontFamilyInput && document.activeElement !== refs.fontFamilyInput) {
      refs.fontFamilyInput.value = prefs.fontFamily;
    }
    syncFontChipHighlights();

    if (refs.glassyEffect) refs.glassyEffect.checked = !!prefs.glassyEffect;
    if (refs.blurSlider) refs.blurSlider.value = String(prefs.glassBlur);
    if (refs.blurPill) refs.blurPill.textContent = prefs.glassBlur + "px";
    if (refs.blurWrap) refs.blurWrap.style.display = prefs.glassyEffect ? "block" : "none";

    if (refs.focusMode) refs.focusMode.checked = !!prefs.focusMode;
    if (refs.turnsSlider) refs.turnsSlider.value = String(prefs.keepLastTurns);
    if (refs.turnsPill) refs.turnsPill.textContent = prefs.keepLastTurns + " turns";
    if (refs.reduceMotion) refs.reduceMotion.checked = !!prefs.reducedMotionStreaming;

    if (refs.blockClearcutLogs) refs.blockClearcutLogs.checked = !!prefs.blockClearcutLogs;
    if (refs.blockGen204Pings) refs.blockGen204Pings.checked = !!prefs.blockGen204Pings;
    if (refs.blockAnalyticsAds) refs.blockAnalyticsAds.checked = !!prefs.blockAnalyticsAds;
    if (refs.blockCrashCspReports) refs.blockCrashCspReports.checked = !!prefs.blockCrashCspReports;
    if (refs.blockLinkPings) refs.blockLinkPings.checked = !!prefs.blockLinkPings;
    if (refs.blockOgsWidget) refs.blockOgsWidget.checked = !!prefs.blockOgsWidget;
    if (refs.hideUpgradeUltra) refs.hideUpgradeUltra.checked = !!prefs.hideUpgradeUltra;
    if (refs.hideAvatarMenu) refs.hideAvatarMenu.checked = !!prefs.hideAvatarMenu;
    if (refs.hideFeedbackMenu) refs.hideFeedbackMenu.checked = !!prefs.hideFeedbackMenu;
    if (refs.hideHelpMenu) refs.hideHelpMenu.checked = !!prefs.hideHelpMenu;

    if (refs.extWatermarkRemover) refs.extWatermarkRemover.checked = !!prefs.extWatermarkRemover;
    if (refs.extWatermarkCleanDownload) {
      refs.extWatermarkCleanDownload.checked = !!prefs.extWatermarkCleanDownload;
    }
    if (refs.extWatermarkCleanCopy) {
      refs.extWatermarkCleanCopy.checked = !!prefs.extWatermarkCleanCopy;
    }
    if (refs.extWatermarkCleanPreview) {
      refs.extWatermarkCleanPreview.checked = !!prefs.extWatermarkCleanPreview;
    }
    if (refs.extWatermarkSubGroup) {
      refs.extWatermarkSubGroup.style.opacity = prefs.extWatermarkRemover ? "1" : "0.48";
      refs.extWatermarkSubGroup.style.pointerEvents = prefs.extWatermarkRemover ? "auto" : "none";
    }

    if (refs.dmabufSection && refs.dmabufInput) {
      if (typeof linuxDmabufDisabled === "boolean") {
        refs.dmabufSection.style.display = "block";
        refs.dmabufInput.checked = linuxDmabufDisabled;
      } else {
        refs.dmabufSection.style.display = "none";
      }
    }

    updateModalThemeVars(resolved.palette);
    updateStatsText();
    updateTelemetryStatsText();
    updateWatermarkStatsText();
  }

  function ensureHudMounted() {
    const existingHost = document.getElementById(HOST_ID);
    if (shadowRoot && existingHost && refs.backdrop && refs.backdrop.isConnected) return;
    if (!document.body) return;

    let host = existingHost;
    if (!host) {
      host = document.createElement("div");
      host.id = HOST_ID;
      host.setAttribute("data-gd-ui", "1");
      document.body.appendChild(host);
    }

    shadowRoot = host.shadowRoot || host.attachShadow({ mode: "open" });
    while (shadowRoot.firstChild) shadowRoot.removeChild(shadowRoot.firstChild);
    buildModalDOM();
    syncControlsToUI();
  }

  function normalizeModalKind(kind) {
    if (kind === "telemetry") return "telemetry";
    if (kind === "extensions") return "extensions";
    return "theme";
  }

  function openModal(kind) {
    ensureHudMounted();
    activeModal = normalizeModalKind(kind);
    syncControlsToUI();
    if (refs.themeDialog) {
      refs.themeDialog.style.display = activeModal === "theme" ? "flex" : "none";
    }
    if (refs.telemetryDialog) {
      refs.telemetryDialog.style.display = activeModal === "telemetry" ? "flex" : "none";
    }
    if (refs.extensionsDialog) {
      refs.extensionsDialog.style.display = activeModal === "extensions" ? "flex" : "none";
    }
    if (refs.backdrop) refs.backdrop.classList.add("open");
  }

  function closeModal() {
    activeModal = null;
    if (refs.backdrop) refs.backdrop.classList.remove("open");
  }

  function toggleModal(kind) {
    const target = normalizeModalKind(kind);
    if (activeModal === target) closeModal();
    else openModal(target);
  }

  // Global keyboard shortcuts: Ctrl+, Theme; Ctrl+; Extensions; Ctrl+. Telemetry; Esc closes
  function onWindowKeydown(event) {
    if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey) {
      if (event.key === ",") {
        event.preventDefault();
        toggleModal("theme");
        return;
      }
      if (event.key === ";") {
        event.preventDefault();
        toggleModal("extensions");
        return;
      }
      if (event.key === ".") {
        event.preventDefault();
        toggleModal("telemetry");
        return;
      }
    }
    if (event.key === "Escape" && activeModal) {
      event.preventDefault();
      closeModal();
    }
  }
  window.addEventListener("keydown", onWindowKeydown, true);

  function onAntiLagStats(ev) {
    updateStatsText(ev.detail);
  }
  window.addEventListener("gd-antilag-stats", onAntiLagStats);

  function onTelemetryStats(ev) {
    updateTelemetryStatsText(ev.detail);
  }
  window.addEventListener("gd-telemetry-stats", onTelemetryStats);

  function onWatermarkStats(ev) {
    updateWatermarkStatsText(ev.detail);
  }
  window.addEventListener("gd-watermark-stats", onWatermarkStats);

  function onDownloadFinished(ev) {
    if (!ev || !ev.detail) return;
    lastDownloadInfo = ev.detail;
    downloadToastWatchUntil = Date.now() + 10000;
    enhanceDownloadSnackbars();
  }
  window.addEventListener("gd-download-finished", onDownloadFinished);

  function onSplitState(ev) {
    const detail = ev && ev.detail ? ev.detail : {};
    syncSplitButtonState(!!detail.open, typeof detail.ratio === "number" ? detail.ratio : splitViewRatio);
  }
  window.addEventListener("gd-split-state", onSplitState);

  // Sync live theme/layout/extension changes automatically between left & right Split View panes
  function onCrossPaneStorage(ev) {
    if (!ev || ev.key !== STORAGE_KEY || !ev.newValue) return;
    try {
      prefs = sanitizePrefs(JSON.parse(ev.newValue));
      applyAll();
      if (shadowRoot) syncControlsToUI();
    } catch (_) {}
  }
  window.addEventListener("storage", onCrossPaneStorage);

  window.__GEMINI_DESKTOP_HUD_CLEANUP__ = function () {
    document.removeEventListener("click", onDocumentClick, true);
    document.removeEventListener("click", onPotentialDownloadClick, true);
    BLOCKED_HOVER_EVENTS.forEach(function (evtName) {
      document.removeEventListener(evtName, onBlockedThemeHover, true);
    });
    window.removeEventListener("keydown", onWindowKeydown, true);
    window.removeEventListener("message", onSubframeMessage);
    window.removeEventListener("gd-antilag-stats", onAntiLagStats);
    window.removeEventListener("gd-telemetry-stats", onTelemetryStats);
    window.removeEventListener("gd-watermark-stats", onWatermarkStats);
    window.removeEventListener("gd-download-finished", onDownloadFinished);
    window.removeEventListener("gd-split-state", onSplitState);
    window.removeEventListener("storage", onCrossPaneStorage);
    window.removeEventListener("pointermove", onSplitDragPointerMove, true);
    window.removeEventListener("pointerup", onSplitDragPointerUp, true);
    window.removeEventListener("pointercancel", cancelSplitDrag, true);
    window.removeEventListener("mousedown", onSplitDragMouseDownGlobal, true);
    window.removeEventListener("contextmenu", onSplitDragContextMenu, true);
    window.removeEventListener("keydown", onSplitDragKeyChange, true);
    window.removeEventListener("keyup", onSplitDragKeyChange, true);
    window.removeEventListener("blur", onSplitDragWindowBlur);
    window.removeEventListener("resize", onWindowResizeSyncButtons);
    if (sidebarResizeTimer) {
      window.clearTimeout(sidebarResizeTimer);
      sidebarResizeTimer = 0;
    }
    if (splitDragRaf) {
      window.cancelAnimationFrame(splitDragRaf);
      splitDragRaf = 0;
    }
    try {
      delete window.__GD_SPLIT_DRAG__;
    } catch (_) {
      window.__GD_SPLIT_DRAG__ = undefined;
    }
    if (document.documentElement) {
      document.documentElement.removeAttribute("data-gd-split-dragging");
    }
    const oldHandle = document.getElementById(SPLIT_HANDLE_ID);
    if (oldHandle && oldHandle.parentNode) oldHandle.parentNode.removeChild(oldHandle);
    const oldDragOverlay = document.getElementById(SPLIT_OVERLAY_ID);
    if (oldDragOverlay && oldDragOverlay.parentNode) {
      oldDragOverlay.parentNode.removeChild(oldDragOverlay);
    }
    if (overlayObserver) {
      overlayObserver.disconnect();
      overlayObserver = null;
    }
    const oldReload = document.getElementById(RELOAD_BTN_ID);
    if (oldReload && oldReload.parentNode) oldReload.parentNode.removeChild(oldReload);
    const oldSplit = document.getElementById(SPLIT_BTN_ID);
    if (oldSplit && oldSplit.parentNode) oldSplit.parentNode.removeChild(oldSplit);
    const oldFilesBtn = document.getElementById(SNACKBAR_FILES_BTN_ID);
    if (oldFilesBtn && oldFilesBtn.parentNode) oldFilesBtn.parentNode.removeChild(oldFilesBtn);
    const oldTelemetryMenu = document.getElementById(TELEMETRY_MENU_ID);
    if (oldTelemetryMenu && oldTelemetryMenu.parentNode) {
      oldTelemetryMenu.parentNode.removeChild(oldTelemetryMenu);
    }
    const oldExtMenu = document.getElementById(EXTENSIONS_MENU_ID);
    if (oldExtMenu && oldExtMenu.parentNode) {
      oldExtMenu.parentNode.removeChild(oldExtMenu);
    }
    window.__GEMINI_DESKTOP_HUD_INSTALLED__ = false;
  };

  function loadLinuxDmabufState() {
    const invoke = getTauriInvoke();
    if (typeof invoke !== "function") return;
    invoke("get_linux_dmabuf_disabled")
      .then(function (val) {
        if (typeof val === "boolean") {
          linuxDmabufDisabled = val;
          if (shadowRoot) syncControlsToUI();
        }
      })
      .catch(function () {});
  }

  function loadSplitViewState() {
    if (window.__GEMINI_DESKTOP_SPLIT_PANE__ === "right" && document.documentElement) {
      document.documentElement.setAttribute("data-gd-split-pane", "right");
    }
    const invoke = getTauriInvoke();
    if (typeof invoke !== "function") return;
    invoke("get_split_view_state")
      .then(function (state) {
        if (state && typeof state === "object") {
          syncSplitButtonState(!!state.open, state.ratio);
        } else {
          syncSplitButtonState(!!state, 0.5);
        }
      })
      .catch(function () {});
  }

  function init() {
    applyAll();
    ensureSidebarReloadButton();
    startOverlayGuard();
    syncFromBackendConfig();
    loadLinuxDmabufState();
    loadSplitViewState();
  }

  applyThemeAndLayout();

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
