// Windows-style middle-click autoscroll for platforms without native WebView autoscroll (Linux/macOS).
// Supports both click-to-toggle and hold-and-drag modes while preserving middle-click links & text-input paste.
(function () {
  "use strict";
  if (window.self !== window.top) return;
  if (window.__GEMINI_DESKTOP_AUTOSCROLL_INSTALLED__) return;
  window.__GEMINI_DESKTOP_AUTOSCROLL_INSTALLED__ = true;

  const DEADZONE = 12;
  const DRAG_THRESHOLD = 8;
  const MAX_STEP_PER_FRAME = 96;
  const ANCHOR_ID = "gd-autoscroll-anchor";

  let active = false;
  let scrollEl = null;
  let canY = false;
  let canX = false;
  let originX = 0;
  let originY = 0;
  let curX = 0;
  let curY = 0;
  let draggedBeyondThreshold = false;
  let buttonDown = false;
  let rafId = 0;
  let lastTs = 0;
  let anchorEl = null;
  let prevCursor = "";
  let suppressAuxClickUntil = 0;

  function isInteractiveOrEditable(node) {
    if (!node || typeof node.closest !== "function") return false;
    return !!node.closest(
      'a[href], area[href], input, textarea, select, [contenteditable="true"], [contenteditable=""], [role="textbox"]'
    );
  }

  function isScrollableAxis(overflow, scrollSize, clientSize) {
    if (scrollSize <= clientSize + 2) return false;
    return overflow === "auto" || overflow === "scroll" || overflow === "overlay";
  }

  function findScrollableTarget(startNode) {
    let el = startNode && startNode.nodeType === 1 ? startNode : startNode && startNode.parentElement;
    while (el && el !== document.documentElement && el !== document.body) {
      const cs = window.getComputedStyle(el);
      const y = isScrollableAxis(cs.overflowY, el.scrollHeight, el.clientHeight);
      const x = isScrollableAxis(cs.overflowX, el.scrollWidth, el.clientWidth);
      if (y || x) {
        return { el: el, canY: y, canX: x };
      }
      el = el.parentElement;
    }
    const root = document.scrollingElement || document.documentElement;
    if (root) {
      const y = root.scrollHeight > root.clientHeight + 2;
      const x = root.scrollWidth > root.clientWidth + 2;
      if (y || x) {
        return { el: root, canY: y, canX: x };
      }
    }
    return null;
  }

  function createAnchorIndicator(x, y, showY, showX) {
    removeAnchorIndicator();
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("width", "24");
    svg.setAttribute("height", "24");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");

    const dot = document.createElementNS(svgNS, "circle");
    dot.setAttribute("cx", "12");
    dot.setAttribute("cy", "12");
    dot.setAttribute("r", "2.1");
    dot.setAttribute("fill", "currentColor");
    svg.appendChild(dot);

    function addArrow(d) {
      const p = document.createElementNS(svgNS, "path");
      p.setAttribute("d", d);
      p.setAttribute("stroke", "currentColor");
      p.setAttribute("stroke-width", "1.7");
      p.setAttribute("stroke-linecap", "round");
      p.setAttribute("stroke-linejoin", "round");
      svg.appendChild(p);
    }

    if (showY) {
      addArrow("M9.2 6.8 L12 4 L14.8 6.8");
      addArrow("M9.2 17.2 L12 20 L14.8 17.2");
    }
    if (showX) {
      addArrow("M6.8 9.2 L4 12 L6.8 14.8");
      addArrow("M17.2 9.2 L20 12 L17.2 14.8");
    }

    const box = document.createElement("div");
    box.id = ANCHOR_ID;
    box.setAttribute("data-gd-ui", "1");
    box.style.position = "fixed";
    box.style.left = Math.round(x - 15) + "px";
    box.style.top = Math.round(y - 15) + "px";
    box.style.width = "30px";
    box.style.height = "30px";
    box.style.borderRadius = "9999px";
    box.style.display = "flex";
    box.style.alignItems = "center";
    box.style.justifyContent = "center";
    box.style.pointerEvents = "none";
    box.style.zIndex = "2147483643";
    box.style.background = "color-mix(in srgb, var(--gd-surface-low, #1e1f20) 84%, black)";
    box.style.color = "var(--gd-on-surface, #e3e3e3)";
    box.style.border = "1px solid color-mix(in srgb, var(--gd-accent, #a8c7fa) 65%, rgba(255,255,255,0.35))";
    box.style.boxShadow = "0 4px 16px rgba(0, 0, 0, 0.45)";
    box.appendChild(svg);

    (document.body || document.documentElement).appendChild(box);
    anchorEl = box;
  }

  function removeAnchorIndicator() {
    if (anchorEl && anchorEl.parentNode) {
      anchorEl.parentNode.removeChild(anchorEl);
    }
    anchorEl = null;
    const stale = document.getElementById(ANCHOR_ID);
    if (stale && stale.parentNode) stale.parentNode.removeChild(stale);
  }

  function computeVelocity(delta) {
    const mag = Math.abs(delta);
    if (mag <= DEADZONE) return 0;
    const excess = mag - DEADZONE;
    const speed = Math.min(MAX_STEP_PER_FRAME, excess * 0.14 + excess * excess * 0.0022);
    return delta < 0 ? -speed : speed;
  }

  function updateDirectionCursor(dx, dy) {
    if (!document.documentElement) return;
    const ax = canX && Math.abs(dx) > DEADZONE ? (dx < 0 ? -1 : 1) : 0;
    const ay = canY && Math.abs(dy) > DEADZONE ? (dy < 0 ? -1 : 1) : 0;
    let cursor = canX && canY ? "all-scroll" : canY ? "ns-resize" : "ew-resize";
    if (ay < 0 && ax === 0) cursor = "n-resize";
    else if (ay > 0 && ax === 0) cursor = "s-resize";
    else if (ax < 0 && ay === 0) cursor = "w-resize";
    else if (ax > 0 && ay === 0) cursor = "e-resize";
    else if (ax < 0 && ay < 0) cursor = "nw-resize";
    else if (ax > 0 && ay < 0) cursor = "ne-resize";
    else if (ax < 0 && ay > 0) cursor = "sw-resize";
    else if (ax > 0 && ay > 0) cursor = "se-resize";
    document.documentElement.style.cursor = cursor;
  }

  function stopAutoscroll() {
    if (!active) return;
    active = false;
    buttonDown = false;
    draggedBeyondThreshold = false;
    scrollEl = null;
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastTs = 0;
    removeAnchorIndicator();
    if (document.documentElement) {
      document.documentElement.style.cursor = prevCursor;
    }
  }

  function tick(ts) {
    if (!active || !scrollEl || !scrollEl.isConnected) {
      stopAutoscroll();
      return;
    }
    const dt = lastTs ? Math.min(64, Math.max(4, ts - lastTs)) : 16.667;
    lastTs = ts;
    const scale = dt / 16.667;

    const rawDx = curX - originX;
    const rawDy = curY - originY;
    updateDirectionCursor(rawDx, rawDy);

    const vx = canX ? computeVelocity(rawDx) * scale : 0;
    const vy = canY ? computeVelocity(rawDy) * scale : 0;

    if (vx !== 0 || vy !== 0) {
      if (typeof scrollEl.scrollBy === "function") {
        scrollEl.scrollBy({ left: vx, top: vy, behavior: "instant" });
      } else {
        scrollEl.scrollLeft += vx;
        scrollEl.scrollTop += vy;
      }
    }

    rafId = window.requestAnimationFrame(tick);
  }

  function onMouseDown(ev) {
    if (active) {
      ev.preventDefault();
      ev.stopPropagation();
      if (ev.button === 1) suppressAuxClickUntil = Date.now() + 400;
      stopAutoscroll();
      return;
    }

    if (ev.button !== 1 || ev.ctrlKey || ev.altKey || ev.metaKey) return;
    if (isInteractiveOrEditable(ev.target)) return;

    const found = findScrollableTarget(ev.target);
    if (!found) return;

    ev.preventDefault();
    ev.stopPropagation();
    suppressAuxClickUntil = Date.now() + 400;

    active = true;
    buttonDown = true;
    draggedBeyondThreshold = false;
    scrollEl = found.el;
    canY = found.canY;
    canX = found.canX;
    originX = ev.clientX;
    originY = ev.clientY;
    curX = originX;
    curY = originY;
    lastTs = 0;

    prevCursor = document.documentElement ? document.documentElement.style.cursor : "";
    updateDirectionCursor(0, 0);
    createAnchorIndicator(originX, originY, canY, canX);
    rafId = window.requestAnimationFrame(tick);
  }

  function onMouseMove(ev) {
    if (!active) return;
    curX = ev.clientX;
    curY = ev.clientY;
    if (
      buttonDown &&
      !draggedBeyondThreshold &&
      (Math.abs(curX - originX) > DRAG_THRESHOLD || Math.abs(curY - originY) > DRAG_THRESHOLD)
    ) {
      draggedBeyondThreshold = true;
    }
  }

  function onMouseUp(ev) {
    if (!active) return;
    if (ev.button === 1) {
      buttonDown = false;
      suppressAuxClickUntil = Date.now() + 400;
      if (draggedBeyondThreshold) {
        ev.preventDefault();
        ev.stopPropagation();
        stopAutoscroll();
      }
    }
  }

  function onAuxClick(ev) {
    if (ev.button === 1 && (active || Date.now() < suppressAuxClickUntil)) {
      ev.preventDefault();
      ev.stopPropagation();
    }
  }

  function onWheel() {
    if (active) stopAutoscroll();
  }

  function onKeyDown(ev) {
    if (active && ev.key === "Escape") {
      ev.preventDefault();
      ev.stopPropagation();
      stopAutoscroll();
    }
  }

  function onBlurOrHide() {
    if (active) stopAutoscroll();
  }

  window.addEventListener("mousedown", onMouseDown, true);
  window.addEventListener("mousemove", onMouseMove, true);
  window.addEventListener("mouseup", onMouseUp, true);
  window.addEventListener("auxclick", onAuxClick, true);
  window.addEventListener("wheel", onWheel, { capture: true, passive: true });
  window.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("blur", onBlurOrHide);
  document.addEventListener("visibilitychange", onBlurOrHide);

  window.__GEMINI_DESKTOP_AUTOSCROLL_CLEANUP__ = function () {
    stopAutoscroll();
    window.removeEventListener("mousedown", onMouseDown, true);
    window.removeEventListener("mousemove", onMouseMove, true);
    window.removeEventListener("mouseup", onMouseUp, true);
    window.removeEventListener("auxclick", onAuxClick, true);
    window.removeEventListener("wheel", onWheel, { capture: true });
    window.removeEventListener("keydown", onKeyDown, true);
    window.removeEventListener("blur", onBlurOrHide);
    document.removeEventListener("visibilitychange", onBlurOrHide);
    window.__GEMINI_DESKTOP_AUTOSCROLL_INSTALLED__ = false;
  };
})();
