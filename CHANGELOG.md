# Changelog

All notable changes to **Gemini Debloated** are documented in this file.

## [0.2.0] - 2026-12-13

### Renamed
- Renamed the repository and crate from `gemini-desktop-rust` to **`gemini-debloated`** (the binary name `gemini-desktop` and Tauri app identifier `com.dasnegros.gemini-desktop` remain unchanged so existing logins and `config.json` carry over seamlessly).

### Memory & Performance (Linux WebKitGTK)
- **WebKitGTK Cache & Pressure Tuning**: Switched cache model to `DocumentBrowser`, disabled Back-Forward full-DOM page caching (`enable_page_cache = false`), and added `MemoryPressureSettings` for `WebKitNetworkProcess`.
- **Automatic Memory Trim on Chat Switch & Minimize**: Added a `trim_webview_memory` IPC command triggered automatically (debounced) when switching conversations or hiding the window — flushes volatile `WebsiteDataTypes::MEMORY_CACHE` and runs `malloc_trim(0)` without touching cookies, login sessions, or disk cache.
- **Allocator, JSC & Skia Tuning**: Applied `mallopt` (`M_ARENA_MAX=2`, `128 KiB` mmap/trim thresholds) directly in `main()` for the host process alongside child env defaults (`MALLOC_*`, `JSC_forceRAMSize=1 GiB`, `JSC_criticalGCMemoryThreshold=0.6`, `JSC_useFTLJIT=false`, `WEBKIT_SKIA_GPU_PAINTING_THREADS=1`), cutting active memory and GPU footprint significantly on multi-chat sessions.
- **Auto NVIDIA DMA-BUF Safety**: Automatically sets `WEBKIT_DISABLE_DMABUF_RENDERER=1` on Linux systems with `/proc/driver/nvidia/version` present (still overridable via shell env or `config.json`).
- **Leaner Runtime Observers & HUD**: Filtered chat-streaming mutations out of the overlay observer, removed duplicate nested `backdrop-filter` blur passes, lazy-mounted Settings Shadow DOM modals, and dispatched preference updates only to the affected subsystem during slider drags.

### Downloads & Watermark Remover
- **Native Download Handler + Inline Reveal**: Saved downloaded images cleanly into your system `Downloads` folder with filename sanitization, auto-deduplication, and URL-keyed concurrent download tracking; injected an inline **Open in Files** folder button directly inside Gemini's `"Image downloaded"` toast right next to `X`.
- **Adaptive Alpha-Gain Fitting**: Added binary-search alpha-gain estimation (`fitOptimalAlphaGain`) so newer Gemini image outputs clean cleanly without dark residual sparkle artifacts.
- **Linux Clipboard Copy Fix**: Fixed **Copy image** watermark removal on WebKitGTK using synchronous Promise-valued `ClipboardItem` plus an async native GTK3 clipboard IPC fallback (`copy_png_to_clipboard`).
- **Zero Preview Leak**: Automatically revokes detached preview `blob:` URLs and binds scroll/wheel preview listeners only while inline preview cleaning is explicitly enabled.

### UI Polish & Build Hygiene
- **High-Contrast Image Viewer Menus & Snackbars**: Fixed unreadable dark-on-dark menu items/icons in Gemini's Image Viewer under custom themes and Glassy mode.
- **Themed Scroll-to-Bottom Button (`↓`)**: Styled Gemini's floating scroll-to-bottom button to match active themes and frosted Glassmorphism.
- **`Ctrl + R` Reload Shortcut**: Added `Ctrl + R` / `Ctrl + Shift + R` to reload the Gemini WebView cleanly.
- **Debug-Only Dev Hooks**: Split `F8` (DOM dump) and `F9` (JS hot-reload) into `inject/dev_debug.js` gated behind `#[cfg(debug_assertions)]` so release binaries never bundle dev IPC hooks.

## [0.1.0] - 2026-12-12

- Initial release of lightweight pure-Rust + Tauri v2 Google Gemini desktop wrapper with Theme & Glassmorphism HUD, Anti-Lag Focus Mode, Granular Telemetry Blocker & UI Debloat, and opt-in local Gemini Watermark Remover extension.
