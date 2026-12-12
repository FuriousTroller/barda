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
    // "system" | "light" | "dark" | "oled" | "catppuccin" | "nord" | "tokyo" | "glass"
    theme: "system",
    customBg: "", // optional "#rrggbb" override
    glassyEffect: true, // frosted glassmorphism on menus, prompt pill, popups & modal
    bgOpacity: 82, // 40..100 %
    glassBlur: 16, // 4..28 px
    chatWidth: 760, // 760..1600 px, or 1640 === 100% Full
    matchInputWidth: true,
    fontSize: 16, // 13..22 px
    fontFamily: "",
    // Anti-Lag settings (shared with inject/anti_lag.js)
    focusMode: true,
    keepLastTurns: 6,
    cssContainment: true,
    lazyImages: true,
    reducedMotionStreaming: true,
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
      glass: true,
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
  let modalOpen = false;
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
    let isGlass = false;

    if (prefs.theme === "light") {
      base = GEMINI_LIGHT;
    } else if (prefs.theme === "dark") {
      base = GEMINI_DARK;
    } else if (prefs.theme === "system") {
      base = systemPrefersDark() ? GEMINI_DARK : GEMINI_LIGHT;
    } else if (COLOR_PRESETS[prefs.theme]) {
      base = COLOR_PRESETS[prefs.theme].colors;
      isGlass = !!COLOR_PRESETS[prefs.theme].glass;
    } else {
      base = GEMINI_DARK;
    }

    if (isHexColor(prefs.customBg)) {
      return {
        palette: derivePaletteFromCustomBg(prefs.customBg.trim(), base),
        isGlass: isGlass,
        isOverride: true,
      };
    }

    // For "system", only override colors if user picked a custom background;
    // for "light" and "dark", explicitly enforce Gemini's native Light/Dark tokens & body classes.
    const isOverride = prefs.theme !== "system";
    return { palette: base, isGlass: isGlass, isOverride: isOverride };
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
    if (typeof raw.bgOpacity === "number" && Number.isFinite(raw.bgOpacity)) {
      out.bgOpacity = Math.max(40, Math.min(100, Math.round(raw.bgOpacity)));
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
    if (typeof raw.cssContainment === "boolean") out.cssContainment = raw.cssContainment;
    if (typeof raw.lazyImages === "boolean") out.lazyImages = raw.lazyImages;
    if (typeof raw.reducedMotionStreaming === "boolean") {
      out.reducedMotionStreaming = raw.reducedMotionStreaming;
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
    const widthCss = getChatWidthCssValue();
    const isWide = prefs.chatWidth > 760;
    const opacityAlpha = prefs.bgOpacity / 100;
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

    /* Always hide the submenu chevron ">" on Gemini's Theme menu item */
    css += `
      [data-gd-theme-trigger="1"] .mat-mdc-menu-submenu-icon,
      [data-gd-theme-trigger="1"]::after,
      [data-gd-hidden-arrow="1"] {
        display: none !important;
      }

      /* Native-styled Reload button matched to Gemini's 32px Search & Collapse icons */
      #gd-sidebar-reload-btn {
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

      #gd-sidebar-reload-btn:hover {
        background-color: rgba(128, 128, 128, 0.16);
        color: var(--gd-on-surface, #e3e3e3);
        opacity: 1;
      }

      #gd-sidebar-reload-btn:active {
        transform: scale(0.92);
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
        ? hexToRgba(c.surface, opacityAlpha * 0.62)
        : c.surface;
      const surfaceLow = isGlass
        ? hexToRgba(c.surfaceLow, Math.min(0.92, opacityAlpha * 0.74))
        : c.surfaceLow;
      const surfaceMid = pillSurfaceColor;
      const surfaceHigh = menuSurfaceColor;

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
          --gem-sys-color--outline: ${c.border} !important;
          --gem-sys-color--outline-variant: ${c.border} !important;

          --gm3-sys-color-surface: ${surfaceMain} !important;
          --gm3-sys-color-surface-container: ${surfaceMid} !important;
          --gm3-sys-color-surface-container-low: ${surfaceLow} !important;
          --gm3-sys-color-surface-container-high: ${surfaceHigh} !important;
          --gm3-sys-color-on-surface: ${c.text} !important;
          --gm3-sys-color-on-surface-variant: ${c.muted} !important;
          --gm3-sys-color-primary: ${c.accent} !important;

          --bard-color-surface: ${surfaceMain} !important;
          --bard-color-main-background: ${surfaceMain} !important;
          --bard-color-sidenav-background: ${surfaceLow} !important;
          --bard-color-surface-container: ${surfaceMid} !important;
          --bard-color-surface-container-high: ${surfaceHigh} !important;
          --bard-color-surface-container-low: ${surfaceLow} !important;
          --bard-color-on-surface: ${c.text} !important;
          --bard-color-on-surface-variant: ${c.muted} !important;
          --bard-color-code-block-background: ${c.codeBg} !important;
          --bard-color-user-query-bubble: ${c.userBubble} !important;

          --mat-app-background-color: ${c.bg} !important;
          --mat-sidenav-container-background-color: ${isGlass ? "transparent" : surfaceMain} !important;
          --mat-sidenav-content-background-color: ${isGlass ? "transparent" : surfaceMain} !important;
          --mat-sidenav-container-text-color: ${c.text} !important;
          --mat-menu-container-color: ${surfaceHigh} !important;
          --mdc-menu-container-color: ${surfaceHigh} !important;
          --mat-dialog-container-color: ${surfaceHigh} !important;
          --mdc-dialog-container-color: ${surfaceHigh} !important;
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
          color: ${c.text} !important;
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

        /* Theme ALL floating menus & dialogs (Settings menu, Model Switcher <gem-menu>, Popovers, Context menus) */
        gem-menu,
        .popover-menu gem-menu,
        .cdk-overlay-container .mat-mdc-menu-panel,
        .cdk-overlay-container .mdc-menu-surface,
        .cdk-overlay-container .mat-mdc-select-panel,
        .cdk-overlay-container .mat-mdc-dialog-surface,
        .cdk-overlay-container .mdc-dialog__surface,
        .cdk-overlay-container [role="menu"],
        .cdk-overlay-container [role="listbox"],
        .cdk-overlay-container .gds-mode-switch-menu,
        .cdk-overlay-container .gds-menu-panel,
        .cdk-overlay-container .bard-mode-list-container,
        .cdk-overlay-container [class*="mode-switch"],
        .cdk-overlay-container [class*="menu-panel"],
        .cdk-overlay-container [class*="popover"],
        .cdk-overlay-container .mat-mdc-card {
          background-color: ${menuSurfaceColor} !important;
          color: ${c.text} !important;
          border: 1px solid ${c.border} !important;
          box-shadow: ${glassOn ? glassRim : "0 12px 32px rgba(0, 0, 0, 0.42)"} !important;
        }

        gem-menu-item,
        gem-menu-item-content {
          color: ${c.text} !important;
        }

        gem-menu-item:hover,
        gem-menu-item-content:hover {
          background-color: ${c.isLight ? "rgba(31, 31, 31, 0.06)" : "rgba(255, 255, 255, 0.08)"} !important;
        }

        /* Keep inner list/content wrappers transparent so they never mask the frosted glass panel */
        .cdk-overlay-container .mat-mdc-menu-content,
        .cdk-overlay-container .mat-mdc-menu-content > *,
        .cdk-overlay-container .mat-mdc-nav-list,
        .cdk-overlay-container .mat-mdc-list-base,
        .cdk-overlay-container .mdc-list,
        .cdk-overlay-container .mat-mdc-menu-panel > div,
        .cdk-overlay-container .mat-mdc-menu-panel [class*="container"],
        .cdk-overlay-container .mat-mdc-menu-panel [class*="content"],
        .cdk-overlay-container .mat-mdc-menu-panel [class*="list"],
        .cdk-overlay-container .gds-mode-switch-menu > div,
        .cdk-overlay-container .bard-mode-list-container > div {
          background-color: transparent !important;
          color: ${c.text} !important;
        }

        .cdk-overlay-container .mat-mdc-menu-item,
        .cdk-overlay-container [role="menuitem"],
        .cdk-overlay-container [role="menuitemradio"] {
          color: ${c.text} !important;
        }

        .cdk-overlay-container .mat-mdc-menu-item:hover,
        .cdk-overlay-container [role="menuitem"]:hover,
        .cdk-overlay-container [role="menuitemradio"]:hover {
          background-color: ${c.isLight ? "rgba(31, 31, 31, 0.06)" : "rgba(255, 255, 255, 0.08)"} !important;
        }

        .user-query-bubble-with-background {
          background-color: ${glassOn ? hexToRgba(c.userBubble, c.isLight ? 0.85 : 0.78) : c.userBubble} !important;
          color: ${c.text} !important;
          border: ${glassOn ? "1px solid " + c.border : "none"} !important;
        }

        /* Fix dark gray fade behind the expand chevron ("v") on long user prompt bubbles */
        user-query [class*="gradient"],
        user-query [class*="fade"],
        user-query .toggle-button-gradient,
        user-query .query-text-fade,
        .user-query-bubble-with-background [class*="gradient"],
        .user-query-bubble-with-background [class*="fade"],
        .user-query-bubble-with-background::after {
          background: linear-gradient(to right, transparent, ${c.userBubble} 48%) !important;
        }

        user-query .expand-button,
        user-query button[aria-label*="Expand" i],
        user-query button[aria-label*="Show more" i],
        .user-query-bubble-with-background button {
          background-color: ${c.userBubble} !important;
        }

        /* Unified rounded code block container */
        code-block {
          background: transparent !important;
          border: none !important;
        }

        code-block .code-block,
        .code-block {
          background-color: ${c.codeBg} !important;
          border: 1px solid ${c.border} !important;
          border-radius: 16px !important;
          overflow: hidden !important;
        }

        code-block .code-block-decoration,
        .code-block-decoration {
          background-color: ${c.surfaceMid} !important;
          color: ${c.muted} !important;
          border-bottom: 1px solid ${c.border} !important;
          border-radius: 0 !important;
        }

        code-block .formatted-code-block-internal-container,
        code-block pre,
        .code-block pre {
          background-color: ${c.codeBg} !important;
          border: none !important;
          border-radius: 0 !important;
        }

        code-block code,
        .code-block code {
          background-color: transparent !important;
        }
      `;

      if (isGlass) {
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
      }
    }

    /* Apply Glassmorphism frosted blur to menus, model selector (<gem-menu>), prompt pill & dialogs when enabled */
    if (glassOn) {
      css += `
        input-area-v2,
        gem-menu,
        .popover-menu gem-menu,
        .cdk-overlay-container .mat-mdc-menu-panel,
        .cdk-overlay-container .mdc-menu-surface,
        .cdk-overlay-container .mat-mdc-select-panel,
        .cdk-overlay-container .mat-mdc-dialog-surface,
        .cdk-overlay-container .mdc-dialog__surface,
        .cdk-overlay-container [role="menu"],
        .cdk-overlay-container [role="listbox"],
        .cdk-overlay-container .gds-mode-switch-menu,
        .cdk-overlay-container .gds-menu-panel,
        .cdk-overlay-container .bard-mode-list-container,
        .cdk-overlay-container [class*="mode-switch"],
        .cdk-overlay-container [class*="menu-panel"],
        .cdk-overlay-container [class*="popover"],
        .cdk-overlay-container .mat-mdc-card {
          backdrop-filter: blur(${blurPx}px) saturate(145%) !important;
          -webkit-backdrop-filter: blur(${blurPx}px) saturate(145%) !important;
        }
      `;

      if (!resolved.isOverride) {
        // Also apply subtle frosted glass surface when using System default + Glassy Effect ON
        css += `
          gem-menu,
          .popover-menu gem-menu,
          .cdk-overlay-container .mat-mdc-menu-panel,
          .cdk-overlay-container .mdc-menu-surface,
          .cdk-overlay-container .mat-mdc-select-panel,
          .cdk-overlay-container .mat-mdc-dialog-surface,
          .cdk-overlay-container [role="menu"],
          .cdk-overlay-container .gds-mode-switch-menu,
          .cdk-overlay-container .bard-mode-list-container {
            background-color: ${menuSurfaceColor} !important;
            border: 1px solid ${c.border} !important;
            box-shadow: ${glassRim} !important;
          }

          .cdk-overlay-container .mat-mdc-menu-content {
            background-color: transparent !important;
          }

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
  }

  function applyAntiLag() {
    if (
      window.__GEMINI_DESKTOP_ANTILAG__ &&
      typeof window.__GEMINI_DESKTOP_ANTILAG__.updateConfig === "function"
    ) {
      window.__GEMINI_DESKTOP_ANTILAG__.updateConfig({
        focusMode: prefs.focusMode,
        keepLastTurns: prefs.keepLastTurns,
        cssContainment: prefs.cssContainment,
        lazyImages: prefs.lazyImages,
        reducedMotionStreaming: prefs.reducedMotionStreaming,
      });
    }
  }

  function applyAll() {
    applyThemeAndLayout();
    applyAntiLag();
  }

  function updatePref(patch) {
    prefs = sanitizePrefs(Object.assign({}, prefs, patch));
    applyAll();
    persistPrefs();
  }

  // --- Intercept Gemini Settings -> "Theme" button directly (Hình 1 & 2) ---
  function getCleanMenuItemLabel(el) {
    if (!el) return "";
    const clone = el.cloneNode(true);
    const icons = clone.querySelectorAll(
      "mat-icon, .mat-icon, .google-symbols, .material-symbols-outlined, .material-icons, svg"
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
    if (modalOpen) return;
    const trigger = isGeminiThemeMenuTrigger(event.target);
    if (!trigger) return;

    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    closeGeminiOverlays();
    openModal();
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
    if (modalOpen) return;
    const trigger = isGeminiThemeMenuTrigger(event.target);
    if (!trigger) return;
    event.stopPropagation();
    event.stopImmediatePropagation();
  }
  BLOCKED_HOVER_EVENTS.forEach(function (evtName) {
    document.addEventListener(evtName, onBlockedThemeHover, true);
  });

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

  function suppressThemePopoutAndArrow() {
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
      // Hide the ">" submenu arrow on the Theme button regardless of icon element type
      const items = panel.querySelectorAll(
        'button.mat-mdc-menu-item, [role="menuitem"], button[mat-menu-item]'
      );
      for (let j = 0; j < items.length; j++) {
        const btn = items[j];
        const lbl = getCleanMenuItemLabel(btn);
        if (lbl === "theme" || lbl === "giao diện" || lbl === "chủ đề") {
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
    }
  }

  const RELOAD_BTN_ID = "gd-sidebar-reload-btn";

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
      if (b.id === RELOAD_BTN_ID) continue;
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

  function ensureSidebarReloadButton() {
    const existing = document.getElementById(RELOAD_BTN_ID);
    const searchBtn = findSidebarSearchButton();
    if (!searchBtn) return;

    // Insert right next to the Search button's wrapper (e.g. gem-icon-button or button itself)
    const anchor = searchBtn.closest("gem-icon-button, search-nav-button") || searchBtn;
    const parent = anchor.parentElement;
    if (!parent) return;

    if (existing && existing.parentElement === parent) return;
    const btn = existing || createReloadButton();
    parent.insertBefore(btn, anchor);
  }

  function startOverlayGuard() {
    if (overlayObserver) overlayObserver.disconnect();
    let menuTimer = null;
    overlayObserver = new MutationObserver(function () {
      if (!menuTimer) {
        menuTimer = setTimeout(function () {
          menuTimer = null;
          suppressThemePopoutAndArrow();
          ensureSidebarReloadButton();
        }, 40);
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
      #gd-dialog {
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
      host.style.setProperty("--m-surface", glassOn ? hexToRgba(palette.surface || "#ffffff", 0.84) : (palette.surface || "#ffffff"));
      host.style.setProperty("--m-card", glassOn ? hexToRgba(palette.surfaceLow || "#f0f4f9", 0.72) : (palette.surfaceLow || "#f0f4f9"));
      host.style.setProperty("--m-input", palette.bg || "#ffffff");
      host.style.setProperty("--m-text", palette.text || "#1f1f1f");
      host.style.setProperty("--m-muted", palette.muted || "#444746");
      host.style.setProperty("--m-accent", palette.accent || "#0b57d0");
      host.style.setProperty("--m-accent-bg", "#d3e3fd");
      host.style.setProperty("--m-accent-on", "#041e49");
      host.style.setProperty("--m-border", palette.border || "rgba(31, 31, 31, 0.12)");
      host.style.setProperty("--m-hover", "rgba(31, 31, 31, 0.06)");
      host.style.setProperty("--m-track", "#c4c7c5");
      host.style.setProperty("--m-close-border", "rgba(31, 31, 31, 0.55)");
      host.style.setProperty("--m-blur", blurCss);
      host.style.setProperty("--m-shadow", glassOn ? "inset 0 1px 0 rgba(255,255,255,0.75), 0 24px 64px rgba(0,0,0,0.2)" : "0 24px 64px rgba(0,0,0,0.22)");
    } else {
      const surf = isHexColor(palette.surfaceLow) ? palette.surfaceLow : "#1e1f20";
      const card = isHexColor(palette.surfaceMid) ? palette.surfaceMid : "#282a2c";
      host.style.setProperty("--m-surface", glassOn ? hexToRgba(surf, 0.76) : surf);
      host.style.setProperty("--m-card", glassOn ? hexToRgba(card, 0.62) : card);
      host.style.setProperty("--m-input", isHexColor(palette.bg) ? palette.bg : "#131314");
      host.style.setProperty("--m-text", palette.text || "#e3e3e3");
      host.style.setProperty("--m-muted", palette.muted || "#c4c7c5");
      host.style.setProperty("--m-accent", palette.accent || "#a8c7fa");
      host.style.setProperty("--m-accent-bg", hexToRgba(isHexColor(palette.accent) ? palette.accent : "#a8c7fa", 0.2));
      host.style.setProperty("--m-accent-on", palette.text || "#e3e3e3");
      host.style.setProperty("--m-border", palette.border || "rgba(255, 255, 255, 0.12)");
      host.style.setProperty("--m-hover", "rgba(255, 255, 255, 0.08)");
      host.style.setProperty("--m-track", "#3c4043");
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

    // --- Dialog Shell ---
    const dialog = h(
      "div",
      {
        id: "gd-dialog",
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
            text: "Reset defaults",
            onClick: function () {
              prefs = Object.assign({}, DEFAULT_PREFS);
              applyAll();
              persistPrefs();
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
        "aria-label": "Theme and Appearance Settings",
        onClick: function (ev) {
          if (ev.target === refs.backdrop) closeModal();
        },
      },
      [dialog]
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

  function openModal() {
    ensureHudMounted();
    modalOpen = true;
    syncControlsToUI();
    if (refs.backdrop) refs.backdrop.classList.add("open");
  }

  function closeModal() {
    modalOpen = false;
    if (refs.backdrop) refs.backdrop.classList.remove("open");
  }

  function toggleModal() {
    if (modalOpen) closeModal();
    else openModal();
  }

  // Global keyboard shortcuts: Ctrl+, opens Theme modal; Esc closes it
  function onWindowKeydown(event) {
    if (
      (event.ctrlKey || event.metaKey) &&
      !event.shiftKey &&
      !event.altKey &&
      event.key === ","
    ) {
      event.preventDefault();
      toggleModal();
      return;
    }
    if (event.key === "Escape" && modalOpen) {
      event.preventDefault();
      closeModal();
    }
  }
  window.addEventListener("keydown", onWindowKeydown, true);

  function onAntiLagStats(ev) {
    updateStatsText(ev.detail);
  }
  window.addEventListener("gd-antilag-stats", onAntiLagStats);

  window.__GEMINI_DESKTOP_HUD_CLEANUP__ = function () {
    document.removeEventListener("click", onDocumentClick, true);
    BLOCKED_HOVER_EVENTS.forEach(function (evtName) {
      document.removeEventListener(evtName, onBlockedThemeHover, true);
    });
    window.removeEventListener("keydown", onWindowKeydown, true);
    window.removeEventListener("gd-antilag-stats", onAntiLagStats);
    if (overlayObserver) {
      overlayObserver.disconnect();
      overlayObserver = null;
    }
    const oldReload = document.getElementById(RELOAD_BTN_ID);
    if (oldReload && oldReload.parentNode) oldReload.parentNode.removeChild(oldReload);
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

  function init() {
    applyAll();
    ensureHudMounted();
    ensureSidebarReloadButton();
    startOverlayGuard();
    syncFromBackendConfig();
    loadLinuxDmabufState();
  }

  applyThemeAndLayout();

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
