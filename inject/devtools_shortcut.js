// Core navigation & DevTools shortcuts (shipped in both debug and release builds):
// - Ctrl+R (or Ctrl+Shift+R): reload the WebView page
// - F12 or Ctrl+Shift+I: toggle WebView DevTools (debug builds or `devtools: true` in config.json)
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

  window.addEventListener(
    "keydown",
    function (event) {
      const key = event.key;

      // Ctrl+R / Ctrl+Shift+R: reload directly (works even on auth/error pages without Tauri IPC)
      if ((event.ctrlKey || event.metaKey) && !event.altKey && (key === "r" || key === "R")) {
        event.preventDefault();
        event.stopPropagation();
        window.location.reload();
        return;
      }

      // Ctrl+\: toggle native side-by-side Split View (2 chats in 1 window)
      if (
        !event.repeat &&
        (event.ctrlKey || event.metaKey) &&
        !event.shiftKey &&
        !event.altKey &&
        (key === "\\" || event.code === "Backslash")
      ) {
        const invoke = getInvoke();
        if (typeof invoke === "function") {
          event.preventDefault();
          event.stopPropagation();
          invoke("toggle_split_view").catch(function () {});
        }
        return;
      }

      const isF12 = key === "F12";
      const isCtrlShiftI =
        (event.ctrlKey || event.metaKey) && event.shiftKey && (key === "I" || key === "i");

      if (isF12 || isCtrlShiftI) {
        const invoke = getInvoke();
        if (typeof invoke !== "function") return;
        event.preventDefault();
        invoke("toggle_devtools").catch(function () {});
      }
    },
    true
  );
})();
