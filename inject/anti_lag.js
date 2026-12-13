// Phase 2: Non-destructive Anti-Lag & Anti-Freeze Engine for Google Gemini
// Tuned specifically for WebKitGTK (Linux) & WebView2 (Windows), including heavy image threads.
// Uses ZERO innerHTML (Trusted Types CSP safe) and never removes Angular/Lit nodes.
(function () {
  "use strict";

  if (window.self !== window.top) return;
  if (typeof window.__GEMINI_DESKTOP_ANTILAG_CLEANUP__ === "function") {
    try {
      window.__GEMINI_DESKTOP_ANTILAG_CLEANUP__();
    } catch (_) {}
  }
  if (window.__GEMINI_DESKTOP_ANTILAG_INSTALLED__) return;
  window.__GEMINI_DESKTOP_ANTILAG_INSTALLED__ = true;

  const STORAGE_KEY = "gemini_desktop_prefs_v1";
  const STYLE_ID = "gd-anti-lag-style";
  const BAR_ID = "gd-focus-window-bar";
  const HIDDEN_CLASS = "gd-turn-hidden";

  const DEFAULTS = {
    focusMode: true,
    keepLastTurns: 6,
    reducedMotionStreaming: true,
  };

  let config = loadInitialConfig();
  let extraRevealed = 0;
  let lastPath = location.pathname + location.search;
  let lastBarSignature = "";
  let scheduledTimer = null;
  let scrollIdleTimer = null;
  let trimMemoryTimer = null;
  let lastTrimAt = 0;
  let isScrolling = false;
  let rafId = 0;
  let observer = null;
  let origPushState = null;
  let origReplaceState = null;
  let stats = { totalTurns: 0, hiddenTurns: 0, visibleTurns: 0, imageTurns: 0 };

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
    if (typeof src.focusMode === "boolean") out.focusMode = src.focusMode;
    if (typeof src.reducedMotionStreaming === "boolean") {
      out.reducedMotionStreaming = src.reducedMotionStreaming;
    }
    if (typeof src.keepLastTurns === "number" && Number.isFinite(src.keepLastTurns)) {
      out.keepLastTurns = Math.max(2, Math.min(50, Math.round(src.keepLastTurns)));
    }
    return out;
  }

  function ensureStyleElement() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = [
      /* Text-only turns get layout+style containment (avoid content-visibility thrashing on WebKitGTK image heights) */
      'html[data-gd-containment="1"] [data-gd-turn="1"]:not([data-gd-has-img="1"]) {',
      "  content-visibility: auto;",
      "  contain-intrinsic-size: auto 360px;",
      "  contain: layout style;",
      "}",
      /* Image turns use pure layout+style containment without height-jumping intrinsic-size */
      'html[data-gd-containment="1"] [data-gd-turn="1"][data-gd-has-img="1"] {',
      "  contain: layout style;",
      "}",
      'html[data-gd-containment="1"] [data-gd-turn-last="1"] {',
      "  content-visibility: visible;",
      "}",
      /* Non-destructive focus window hiding */
      "." + HIDDEN_CLASS + " {",
      "  display: none !important;",
      "}",
      /* Prevent hidden turns' images from burning compositor layers */
      "." + HIDDEN_CLASS + " img, ." + HIDDEN_CLASS + " canvas, ." + HIDDEN_CLASS + " video {",
      "  visibility: hidden !important;",
      "}",
      /* Reduced motion for chat content & images */
      'html[data-gd-reduce-motion="1"] .conversation-container *,',
      'html[data-gd-reduce-motion="1"] model-response *,',
      'html[data-gd-reduce-motion="1"] generated-image *,',
      'html[data-gd-reduce-motion="1"] single-image * {',
      "  transition-duration: 0.001ms !important;",
      "  scroll-behavior: auto !important;",
      "}",
      "bard-sidenav, side-navigation-content {",
      "  contain: layout style;",
      "}",
      'html[data-gd-reduce-motion="1"] model-response .shimmer,',
      'html[data-gd-reduce-motion="1"] .loading-shimmer,',
      'html[data-gd-reduce-motion="1"] .image-loader-shimmer {',
      "  animation: none !important;",
      "}",
      /* Disable expensive backdrop-filter blur on image overlay buttons (Edit/Copy/Download) */
      /* which causes severe single-thread compositor stalls over 4K images in WebKitGTK */
      'html[data-gd-reduce-motion="1"] [data-gd-has-img="1"] button,',
      'html[data-gd-reduce-motion="1"] generated-image button,',
      'html[data-gd-reduce-motion="1"] single-image button,',
      'html[data-gd-reduce-motion="1"] .image-container button {',
      "  backdrop-filter: none !important;",
      "  -webkit-backdrop-filter: none !important;",
      "}",
      /* Lightweight static Focus Bar (NO position:sticky and NO backdrop-filter to avoid WebKitGTK single-thread blur stalls & overlapping image action buttons) */
      "#" + BAR_ID + " {",
      "  display: flex;",
      "  align-items: center;",
      "  justify-content: space-between;",
      "  gap: 10px;",
      "  flex-wrap: wrap;",
      "  width: min(calc(100% - 24px), var(--gd-chat-width, 760px));",
      "  margin: 4px auto 14px auto;",
      "  padding: 8px 14px;",
      "  border-radius: 999px;",
      "  background: var(--gd-surface-high, #282a2c);",
      "  color: var(--gd-on-surface, #e3e3e3);",
      "  border: 1px solid var(--gd-outline, rgba(255, 255, 255, 0.1));",
      '  font-family: "Google Sans", "Inter", system-ui, -apple-system, sans-serif;',
      "  font-size: 13px;",
      "  line-height: 1.3;",
      "  box-sizing: border-box;",
      "}",
      "#" + BAR_ID + " .gd-bar-info {",
      "  display: flex;",
      "  align-items: center;",
      "  gap: 8px;",
      "  color: var(--gd-on-surface-muted, #c4c7c5);",
      "}",
      "#" + BAR_ID + " .gd-bar-dot {",
      "  width: 7px;",
      "  height: 7px;",
      "  border-radius: 50%;",
      "  background: var(--gd-accent, #a8c7fa);",
      "  flex-shrink: 0;",
      "}",
      "#" + BAR_ID + " .gd-bar-actions {",
      "  display: flex;",
      "  align-items: center;",
      "  gap: 6px;",
      "  flex-wrap: wrap;",
      "}",
      "#" + BAR_ID + " button {",
      "  appearance: none;",
      "  border: 1px solid var(--gd-outline, rgba(255, 255, 255, 0.14));",
      "  background: color-mix(in srgb, var(--gd-accent, #a8c7fa) 14%, transparent);",
      "  color: var(--gd-accent, #a8c7fa);",
      "  border-radius: 999px;",
      "  padding: 4px 12px;",
      "  font-family: inherit;",
      "  font-size: 12px;",
      "  font-weight: 500;",
      "  cursor: pointer;",
      "}",
      "#" + BAR_ID + " button:hover {",
      "  background: color-mix(in srgb, var(--gd-accent, #a8c7fa) 24%, transparent);",
      "}",
      "#" + BAR_ID + " button.gd-bar-btn-ghost {",
      "  background: transparent;",
      "  color: var(--gd-on-surface-muted, #c4c7c5);",
      "}",
    ].join("\n");
    (document.head || document.documentElement).appendChild(style);
  }

  function applyRootFlags() {
    const root = document.documentElement;
    if (!root) return;
    root.setAttribute("data-gd-containment", "1");
    root.setAttribute("data-gd-reduce-motion", config.reducedMotionStreaming ? "1" : "0");
  }

  function findConversationTurns() {
    let nodes = Array.from(
      document.querySelectorAll("conversation-container, .conversation-container")
    );

    if (nodes.length > 1) {
      const set = new Set(nodes);
      nodes = nodes.filter(function (el) {
        let p = el.parentElement;
        while (p) {
          if (set.has(p)) return false;
          p = p.parentElement;
        }
        return true;
      });
    }

    if (nodes.length === 0) {
      const fallback = Array.from(
        document.querySelectorAll("main user-query, main model-response")
      );
      if (fallback.length > 0) {
        const set = new Set(fallback);
        nodes = fallback.filter(function (el) {
          let p = el.parentElement;
          while (p) {
            if (set.has(p)) return false;
            p = p.parentElement;
          }
          return true;
        });
      }
    }

    return nodes;
  }

  function optimizeTurnImages(turns) {
    let imageTurnCount = 0;
    for (let i = 0; i < turns.length; i++) {
      const turn = turns[i];
      const imgs = turn.querySelectorAll("img");
      let hasLargeImg = false;

      for (let j = 0; j < imgs.length; j++) {
        const img = imgs[j];
        if (!img.complete) {
          if (img.getAttribute("loading") !== "lazy") {
            img.setAttribute("loading", "lazy");
          }
          if (img.getAttribute("decoding") !== "async") {
            img.setAttribute("decoding", "async");
          }
        }
        // Detect generated / uploaded large images (exclude tiny avatars/icons <= 48px)
        const w = img.naturalWidth || img.width || 0;
        const h = img.naturalHeight || img.height || 0;
        if (w > 96 || h > 96 || img.closest("generated-image, single-image, .image-container")) {
          hasLargeImg = true;
        }
      }

      if (hasLargeImg) {
        imageTurnCount++;
        if (turn.getAttribute("data-gd-has-img") !== "1") {
          turn.setAttribute("data-gd-has-img", "1");
        }
      } else if (turn.hasAttribute("data-gd-has-img")) {
        turn.removeAttribute("data-gd-has-img");
      }
    }
    return imageTurnCount;
  }

  function removeFocusBar() {
    const existing = document.getElementById(BAR_ID);
    if (existing && existing.parentNode) {
      existing.parentNode.removeChild(existing);
    }
    lastBarSignature = "";
  }

  function upsertFocusBar(firstTurn, totalTurns, hiddenCount, effectiveKeep) {
    if (!firstTurn || !firstTurn.parentElement) {
      removeFocusBar();
      return;
    }

    const shouldShow =
      config.focusMode &&
      totalTurns > effectiveKeep &&
      (hiddenCount > 0 || extraRevealed > 0);

    if (!shouldShow) {
      removeFocusBar();
      return;
    }

    let bar = document.getElementById(BAR_ID);
    if (!bar) {
      bar = document.createElement("div");
      bar.id = BAR_ID;
      bar.setAttribute("data-gd-ui", "1");
    }

    if (bar.parentElement !== firstTurn.parentElement || bar.nextElementSibling !== firstTurn) {
      firstTurn.parentElement.insertBefore(bar, firstTurn);
    }

    const sig = totalTurns + ":" + hiddenCount + ":" + extraRevealed + ":" + effectiveKeep;
    if (sig === lastBarSignature) {
      return;
    }
    lastBarSignature = sig;

    const batchSize = effectiveKeep;
    const nextBatch = Math.min(batchSize, hiddenCount);
    const visibleCount = totalTurns - hiddenCount;

    while (bar.firstChild) bar.removeChild(bar.firstChild);

    const info = document.createElement("div");
    info.className = "gd-bar-info";

    const dot = document.createElement("span");
    dot.className = "gd-bar-dot";
    info.appendChild(dot);

    const label = document.createElement("span");
    if (hiddenCount > 0) {
      label.textContent =
        "Focus Mode: " +
        hiddenCount +
        " older " +
        (hiddenCount === 1 ? "turn" : "turns") +
        " hidden (showing " +
        visibleCount +
        " / " +
        totalTurns +
        ")";
    } else {
      label.textContent = "Focus Mode: showing all " + totalTurns + " turns";
    }
    info.appendChild(label);
    bar.appendChild(info);

    const actions = document.createElement("div");
    actions.className = "gd-bar-actions";

    if (hiddenCount > 0) {
      if (hiddenCount > batchSize) {
        const moreBtn = document.createElement("button");
        moreBtn.type = "button";
        moreBtn.textContent = "Show +" + nextBatch + " older";
        moreBtn.addEventListener("click", function () {
          extraRevealed += nextBatch;
          runPass();
        });
        actions.appendChild(moreBtn);
      }

      const allBtn = document.createElement("button");
      allBtn.type = "button";
      allBtn.textContent = "Show all (" + hiddenCount + ")";
      allBtn.addEventListener("click", function () {
        extraRevealed = totalTurns;
        runPass();
      });
      actions.appendChild(allBtn);
    }

    if (extraRevealed > 0) {
      const collapseBtn = document.createElement("button");
      collapseBtn.type = "button";
      collapseBtn.className = "gd-bar-btn-ghost";
      collapseBtn.textContent = "Collapse";
      collapseBtn.addEventListener("click", function () {
        extraRevealed = 0;
        runPass();
      });
      actions.appendChild(collapseBtn);
    }

    bar.appendChild(actions);
  }

  function getInvoke() {
    return (
      (window.__TAURI__ && window.__TAURI__.core && window.__TAURI__.core.invoke) ||
      (window.__TAURI_INTERNALS__ && window.__TAURI_INTERNALS__.invoke) ||
      null
    );
  }

  function scheduleMemoryTrim(delayMs) {
    if (trimMemoryTimer) clearTimeout(trimMemoryTimer);
    trimMemoryTimer = setTimeout(function () {
      trimMemoryTimer = null;
      const now = Date.now();
      if (now - lastTrimAt < 5000) return;
      const invoke = getInvoke();
      if (!invoke) return;
      lastTrimAt = now;
      invoke("trim_webview_memory").catch(function () {});
    }, delayMs);
  }

  function onVisibilityChange() {
    if (document.visibilityState === "hidden") {
      scheduleMemoryTrim(4000);
    } else if (trimMemoryTimer) {
      clearTimeout(trimMemoryTimer);
      trimMemoryTimer = null;
    }
  }

  function runPass() {
    if (!document.documentElement) return;
    ensureStyleElement();
    applyRootFlags();

    const currentPath = location.pathname + location.search;
    if (currentPath !== lastPath) {
      lastPath = currentPath;
      extraRevealed = 0;
      lastBarSignature = "";
      scheduleMemoryTrim(1500);
    }

    const turns = findConversationTurns();
    const total = turns.length;

    if (total === 0) {
      stats = { totalTurns: 0, hiddenTurns: 0, visibleTurns: 0, imageTurns: 0 };
      removeFocusBar();
      return;
    }

    const imageTurns = optimizeTurnImages(turns);

    // On image-heavy threads (>= 2 turns with large generated images), cap default window at
    // min(keepLastTurns, 3) unless the user expanded it, preventing WebKitGTK texture stalls.
    const effectiveKeep =
      imageTurns >= 2 ? Math.min(config.keepLastTurns, 3) : config.keepLastTurns;

    const keepCount = config.focusMode ? effectiveKeep + extraRevealed : total;
    const hideUntil = config.focusMode ? Math.max(0, total - keepCount) : 0;

    for (let i = 0; i < total; i++) {
      const el = turns[i];
      if (el.getAttribute("data-gd-turn") !== "1") {
        el.setAttribute("data-gd-turn", "1");
      }

      const isLast = i === total - 1;
      if (isLast) {
        if (el.getAttribute("data-gd-turn-last") !== "1") {
          el.setAttribute("data-gd-turn-last", "1");
        }
      } else if (el.hasAttribute("data-gd-turn-last")) {
        el.removeAttribute("data-gd-turn-last");
      }

      if (i < hideUntil) {
        if (!el.classList.contains(HIDDEN_CLASS)) {
          el.classList.add(HIDDEN_CLASS);
        }
      } else if (el.classList.contains(HIDDEN_CLASS)) {
        el.classList.remove(HIDDEN_CLASS);
      }
    }

    upsertFocusBar(turns[0], total, hideUntil, effectiveKeep);

    stats = {
      totalTurns: total,
      hiddenTurns: hideUntil,
      visibleTurns: total - hideUntil,
      imageTurns: imageTurns,
    };

    window.dispatchEvent(new CustomEvent("gd-antilag-stats", { detail: stats }));
  }

  function schedulePass(delayMs) {
    if (scheduledTimer) clearTimeout(scheduledTimer);
    scheduledTimer = setTimeout(function () {
      scheduledTimer = null;
      if (isScrolling) {
        schedulePass(320);
        return;
      }
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(function () {
        rafId = 0;
        runPass();
      });
    }, delayMs || 280);
  }

  function markScrolling() {
    isScrolling = true;
    if (scrollIdleTimer) clearTimeout(scrollIdleTimer);
    scrollIdleTimer = setTimeout(function () {
      scrollIdleTimer = null;
      isScrolling = false;
    }, 350);
  }

  function onPopState() {
    schedulePass(220);
  }

  function startObserver() {
    ensureStyleElement();
    applyRootFlags();
    runPass();

    // Pause DOM maintenance while actively scrolling so WebKitGTK compositor gets 100% main thread
    window.addEventListener("wheel", markScrolling, { passive: true, capture: true });
    window.addEventListener("scroll", markScrolling, { passive: true, capture: true });

    // Lightweight childList-only observer (no characterData storm!)
    observer = new MutationObserver(function (mutations) {
      let relevant = false;
      for (let i = 0; i < mutations.length; i++) {
        const m = mutations[i];
        if (m.addedNodes.length === 0 && m.removedNodes.length === 0) continue;
        const t = m.target;
        if (t && t.nodeType === 1) {
          if (
            t.id === BAR_ID ||
            t.id === "gd-hud-host" ||
            t.id === "gd-sidebar-reload-btn" ||
            (t.closest &&
              t.closest("#" + BAR_ID + ", bard-sidenav, side-navigation-v2, side-navigation-content"))
          ) {
            continue;
          }
        }
        relevant = true;
        break;
      }
      if (relevant) {
        schedulePass(300);
      }
    });

    observer.observe(document.body || document.documentElement, {
      childList: true,
      subtree: true,
    });

    origPushState = history.pushState;
    history.pushState = function () {
      const res = origPushState.apply(this, arguments);
      schedulePass(220);
      return res;
    };
    origReplaceState = history.replaceState;
    history.replaceState = function () {
      const res = origReplaceState.apply(this, arguments);
      schedulePass(220);
      return res;
    };
    window.addEventListener("popstate", onPopState);
    document.addEventListener("visibilitychange", onVisibilityChange);
  }

  window.__GEMINI_DESKTOP_ANTILAG_CLEANUP__ = function () {
    window.removeEventListener("wheel", markScrolling, true);
    window.removeEventListener("scroll", markScrolling, true);
    window.removeEventListener("popstate", onPopState);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    if (origPushState) {
      history.pushState = origPushState;
      origPushState = null;
    }
    if (origReplaceState) {
      history.replaceState = origReplaceState;
      origReplaceState = null;
    }
    if (scheduledTimer) {
      clearTimeout(scheduledTimer);
      scheduledTimer = null;
    }
    if (scrollIdleTimer) {
      clearTimeout(scrollIdleTimer);
      scrollIdleTimer = null;
    }
    if (trimMemoryTimer) {
      clearTimeout(trimMemoryTimer);
      trimMemoryTimer = null;
    }
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    window.__GEMINI_DESKTOP_ANTILAG_INSTALLED__ = false;
  };

  window.__GEMINI_DESKTOP_ANTILAG__ = {
    updateConfig: function (next) {
      const prevKeep = config.keepLastTurns;
      config = sanitizeConfig(next);
      if (config.keepLastTurns !== prevKeep) {
        extraRevealed = 0;
      }
      lastBarSignature = "";
      runPass();
    },
    getStats: function () {
      return Object.assign({}, stats);
    },
    refresh: function () {
      lastBarSignature = "";
      runPass();
    },
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startObserver, { once: true });
  } else {
    startObserver();
  }
})();
