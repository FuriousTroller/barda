// Developer hooks:
// - F12 or Ctrl+Shift+I: toggle WebView DevTools (debug builds or `devtools: true`)
// - F8 (debug builds): dump privacy-safe DOM layout geometry (NO chat text) to dom_layout_dump.json
// - F9 (debug builds): hot-reload inject/anti_lag.js & inject/theme_hud.js from disk in <0.1s (no Rust recompile!)
(function () {
  "use strict";
  if (window.self !== window.top) return;
  if (window.__GEMINI_DESKTOP_DEVTOOLS_HOOK__) return;
  window.__GEMINI_DESKTOP_DEVTOOLS_HOOK__ = true;

  function getInvoke() {
    return (
      (window.__TAURI__ &&
        window.__TAURI__.core &&
        window.__TAURI__.core.invoke) ||
      (window.__TAURI_INTERNALS__ && window.__TAURI_INTERNALS__.invoke) ||
      null
    );
  }

  function showToast(msg) {
    if (!document.body) return;
    let el = document.getElementById("gd-dev-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "gd-dev-toast";
      el.style.cssText =
        "position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:2147483647;" +
        "padding:8px 16px;border-radius:999px;background:#1e1f20;color:#a8c7fa;" +
        "border:1px solid rgba(168,199,250,0.4);font:500 13px/1.3 system-ui,sans-serif;" +
        "box-shadow:0 6px 24px rgba(0,0,0,0.45);pointer-events:none;";
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.style.opacity = "1";
    clearTimeout(el.__t);
    el.__t = setTimeout(function () {
      el.style.opacity = "0";
    }, 2400);
  }

  // Captures ONLY tag names, classes, layout geometry, and computed box/background CSS.
  // Never captures message text, emails, or user content.
  function describeEl(el) {
    if (!el || el.nodeType !== 1) return null;
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return {
      tag: el.tagName.toLowerCase(),
      id: el.id || "",
      cls: typeof el.className === "string" ? el.className.slice(0, 180) : "",
      rect: {
        left: Math.round(r.left),
        right: Math.round(r.right),
        top: Math.round(r.top),
        width: Math.round(r.width),
        height: Math.round(r.height),
      },
      display: cs.display,
      flexDir: cs.flexDirection,
      justify: cs.justifyContent,
      alignItems: cs.alignItems,
      gridCols: cs.gridTemplateColumns,
      width: cs.width,
      maxWidth: cs.maxWidth,
      margin: cs.marginLeft + " / " + cs.marginRight,
      padding: cs.paddingLeft + " / " + cs.paddingRight,
      overflowY: cs.overflowY,
      bg: cs.backgroundColor,
      bgImg: cs.backgroundImage !== "none" ? cs.backgroundImage.slice(0, 120) : "none",
      radius: cs.borderRadius,
      pos: cs.position,
    };
  }

  function ancestorChain(startEl, limit) {
    const out = [];
    let cur = startEl;
    let n = 0;
    while (cur && cur.nodeType === 1 && n < (limit || 22)) {
      out.push(describeEl(cur));
      if (cur === document.body) break;
      cur = cur.parentElement;
      n++;
    }
    return out;
  }

  function buildDomLayoutDump() {
    const md = document.querySelector("model-response .markdown, .markdown-main-panel, message-content");
    const uq = document.querySelector(".user-query-bubble-with-background, user-query");
    const editor = document.querySelector(
      "rich-textarea, .ql-editor, textarea, [contenteditable='true']"
    );
    const actions = document.querySelector("model-response message-actions, .actions-container-v2");
    const inputRoot =
      (editor && editor.closest("input-container, bard-input-area, .bottom-container, .input-area-container")) ||
      document.querySelector(".bottom-container, input-container, bard-input-area");

    const inputDescendants = [];
    if (inputRoot) {
      const nodes = inputRoot.querySelectorAll("*");
      for (let i = 0; i < nodes.length && inputDescendants.length < 35; i++) {
        const d = describeEl(nodes[i]);
        if (d && (d.bg !== "rgba(0, 0, 0, 0)" || d.bgImg !== "none" || d.radius !== "0px")) {
          inputDescendants.push(d);
        }
      }
    }

    const overlayNodes = [];
    const overlayRoot = document.querySelector(".cdk-overlay-container");
    if (overlayRoot) {
      const nodes = overlayRoot.querySelectorAll("*");
      for (let i = 0; i < nodes.length && overlayNodes.length < 40; i++) {
        const d = describeEl(nodes[i]);
        if (d && d.rect.width > 40 && d.rect.height > 20 && (d.bg !== "rgba(0, 0, 0, 0)" || d.radius !== "0px")) {
          overlayNodes.push(d);
        }
      }
    }

    return {
      viewport: { width: window.innerWidth, height: window.innerHeight },
      markdownChain: md ? ancestorChain(md, 24) : [],
      actionsChain: actions ? ancestorChain(actions, 14) : [],
      userQueryChain: uq ? ancestorChain(uq, 18) : [],
      inputEditorChain: editor ? ancestorChain(editor, 16) : [],
      inputStyledNodes: inputDescendants,
      overlayNodes: overlayNodes,
      telemetryStats:
        window.__GEMINI_DESKTOP_TELEMETRY__ &&
        typeof window.__GEMINI_DESKTOP_TELEMETRY__.getStats === "function"
          ? window.__GEMINI_DESKTOP_TELEMETRY__.getStats()
          : null,
    };
  }

  window.addEventListener(
    "keydown",
    function (event) {
      const invoke = getInvoke();
      if (typeof invoke !== "function") return;

      const key = event.key;
      const isF12 = key === "F12";
      const isCtrlShiftI =
        (event.ctrlKey || event.metaKey) && event.shiftKey && (key === "I" || key === "i");
      const isDumpKey = key === "F8";
      const isReloadKey = key === "F9";

      if (isF12 || isCtrlShiftI) {
        event.preventDefault();
        invoke("toggle_devtools").catch(function () {});
        return;
      }

      if (isDumpKey) {
        event.preventDefault();
        const dump = buildDomLayoutDump();
        invoke("save_dom_layout_dump", { dump: dump })
          .then(function () {
            showToast("Saved DOM layout to dom_layout_dump.json");
          })
          .catch(function (err) {
            showToast("Dump failed (run target/debug/gemini-desktop): " + err);
          });
        return;
      }

      if (isReloadKey) {
        event.preventDefault();
        invoke("hot_reload_dev_scripts")
          .then(function () {
            showToast("Hot-reloaded JS from disk!");
          })
          .catch(function (err) {
            showToast("Hot-reload failed: " + err);
          });
      }
    },
    true
  );
})();
