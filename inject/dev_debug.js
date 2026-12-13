// Debug-only developer tools (excluded from release builds via #[cfg(debug_assertions)]):
// - F8: dump privacy-safe DOM layout geometry & telemetry stats to dom_layout_dump.json
// - F9: hot-reload inject/watermark_remover.js, anti_lag.js & theme_hud.js from disk in <0.1s
(function () {
  "use strict";
  if (window.self !== window.top) return;
  if (window.__GEMINI_DESKTOP_DEV_DEBUG_HOOK__) return;
  window.__GEMINI_DESKTOP_DEV_DEBUG_HOOK__ = true;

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
  function describePseudo(el, pseudo) {
    try {
      const cs = getComputedStyle(el, pseudo);
      if (!cs || cs.content === "none") return null;
      if (cs.backgroundColor === "rgba(0, 0, 0, 0)" && cs.backgroundImage === "none" && cs.boxShadow === "none") {
        return null;
      }
      return {
        bg: cs.backgroundColor,
        bgImg: cs.backgroundImage !== "none" ? cs.backgroundImage.slice(0, 120) : "none",
        shadow: cs.boxShadow !== "none" ? cs.boxShadow.slice(0, 100) : "none",
      };
    } catch (_) {
      return null;
    }
  }

  function describeEl(el) {
    if (!el || el.nodeType !== 1) return null;
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const before = describePseudo(el, "::before");
    const after = describePseudo(el, "::after");
    const out = {
      tag: el.tagName.toLowerCase(),
      id: el.id || "",
      cls: typeof el.className === "string" ? el.className.slice(0, 180) : "",
      role: el.getAttribute("role") || "",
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
      shadow: cs.boxShadow !== "none" ? cs.boxShadow.slice(0, 100) : "none",
      radius: cs.borderRadius,
      pos: cs.position,
      gdTag:
        (el.getAttribute("data-gd-subpage-bg") ? "bg" : "") +
        (el.getAttribute("data-gd-subpage-card") ? "card" : ""),
    };
    if (before) out.before = before;
    if (after) out.after = after;
    return out;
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
    const shareBtn =
      document.querySelector(
        'top-bar-actions button:has(mat-icon[fonticon="share"]), top-bar-actions button[aria-label*="share" i], share-button button, button.share-button'
      ) ||
      Array.from(document.querySelectorAll("button")).find(function (b) {
        const r = b.getBoundingClientRect();
        return r.top < 120 && r.left > window.innerWidth * 0.5 && /share|chia sẻ/i.test(b.textContent || b.getAttribute("aria-label") || "");
      }) ||
      null;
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
    const overlayRoots = document.querySelectorAll('.cdk-overlay-container, [role="dialog"], dialog[open]');
    for (let rIdx = 0; rIdx < overlayRoots.length; rIdx++) {
      const nodes = overlayRoots[rIdx].querySelectorAll("*");
      for (let i = 0; i < nodes.length && overlayNodes.length < 60; i++) {
        const d = describeEl(nodes[i]);
        if (d && d.rect.width > 40 && d.rect.height > 20 && (d.bg !== "rgba(0, 0, 0, 0)" || d.radius !== "0px" || d.tag === "iframe")) {
          if (nodes[i].tagName === "IFRAME") {
            try {
              const u = new URL(nodes[i].src || "", location.origin);
              d.iframeOriginPath = u.origin + u.pathname;
            } catch (_) {}
          }
          overlayNodes.push(d);
        }
      }
    }

    const iframes = Array.from(document.querySelectorAll("iframe")).map(function (f) {
      const d = describeEl(f);
      try {
        const u = new URL(f.src || "", location.origin);
        d.iframeOriginPath = u.origin + u.pathname;
      } catch (_) {}
      return d;
    });

    const subpageStyledNodes = [];
    const subRoot = document.querySelector("bard-sidenav-content, mat-sidenav-content, main");
    if (subRoot) {
      const nodes = subRoot.querySelectorAll("*");
      for (let i = 0; i < nodes.length && subpageStyledNodes.length < 40; i++) {
        const el = nodes[i];
        if (el.closest("chat-window, conversation-container, input-container, #gd-hud-host")) continue;
        const d = describeEl(el);
        if (d && d.rect.width > 120 && d.rect.height > 36 && (d.bg !== "rgba(0, 0, 0, 0)" || d.bgImg !== "none")) {
          subpageStyledNodes.push(d);
        }
      }
    }

    const sidebarHeaderNodes = [];
    const sidenavRoot = document.querySelector("mat-sidenav, side-navigation-content");
    if (sidenavRoot) {
      const nodes = sidenavRoot.querySelectorAll("*");
      for (let i = 0; i < nodes.length && sidebarHeaderNodes.length < 50; i++) {
        const el = nodes[i];
        const r = el.getBoundingClientRect();
        if (r.top < 90 && (r.width > 0 || r.height > 0 || el.tagName === "BUTTON")) {
          const d = describeEl(el);
          if (d) {
            d.ariaLabel = el.getAttribute("aria-label") || "";
            d.hasSvg = !!el.querySelector("svg");
            d.gdAttrs = Array.from(el.attributes)
              .filter(function (a) { return a.name.startsWith("data-gd-"); })
              .map(function (a) { return a.name + "=" + a.value; });
            sidebarHeaderNodes.push(d);
          }
        }
      }
    }

    return {
      viewport: { width: window.innerWidth, height: window.innerHeight },
      path: location.pathname,
      sidebarHeaderNodes: sidebarHeaderNodes,
      shareButtonChain: shareBtn ? ancestorChain(shareBtn, 14) : [],
      iframes: iframes,
      subpageStyledNodes: subpageStyledNodes,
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

  function onDevKeyDown(event) {
    if (event.key !== "F8" && event.key !== "F9") return;
    const invoke = getInvoke();
    if (typeof invoke !== "function") return;

    event.preventDefault();
    if (event.key === "F8") {
      invoke("save_dom_layout_dump", { dump: buildDomLayoutDump() })
        .then(function () {
          showToast("Saved DOM layout to dom_layout_dump.json");
        })
        .catch(function (err) {
          showToast("Dump failed: " + err);
        });
      return;
    }

    invoke("hot_reload_dev_scripts")
      .then(function () {
        showToast("Hot-reloaded JS from disk!");
      })
      .catch(function (err) {
        showToast("Hot-reload failed: " + err);
      });
  }

  window.addEventListener("keydown", onDevKeyDown, true);
  window.__GEMINI_DESKTOP_DEV_DEBUG_CLEANUP__ = function () {
    window.removeEventListener("keydown", onDevKeyDown, true);
    window.__GEMINI_DESKTOP_DEV_DEBUG_HOOK__ = false;
  };
})();
