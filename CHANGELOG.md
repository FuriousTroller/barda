# Changelog

All notable changes to **Barda** are documented in this file.

## [1.0.1] - 2026-12-14

First stable release of **Barda** — featuring zero-server account sync with visual CSS preview, per-bubble rollback, opt-in system tray mode, and a redesigned repository showcase.

### Zero-Server Account Sync (`Settings → Data Syncing`)
- **Hidden `[BARDA-SYNC-VAULT]` Chat Sync**: Back up and restore your themes, glassmorphism settings, chat folders, Prompt Library, and privacy preferences inside a dedicated hidden Gemini chat (`---BARDA-SYNC-B64-V1---` UTF-8 Base64 encoding, backward-compatible with legacy raw-JSON backups) — zero external servers or extra logins required.
- **Native `Data Syncing` Page**: Renamed Gemini's Settings → *Import memory to Gemini* to **`Data Syncing`** and pinned the theme- and glassmorphism-matched **Barda Syncing** card directly at the top above Google's native *Import Data to Gemini* and *Import chats* sections, complete with **Open Sync Chat**, **Push Sync**, **Restore Sync**, **Export/Import JSON**, and URL **Point & Restore**.
- **First-Run Quick Sync**: Shows a compact **`Sync`** button next to Temporary Chat after first login on a new install for 1-click setup recovery, then permanently hides itself after syncing or dismissing with a reminder to use **Settings → Data Syncing**.
- **Per-Bubble Rollback**: Adds a native borderless **`Sync`** action beside Copy & Edit on every backup bubble in `[BARDA-SYNC-VAULT]`, letting you preview and roll back to any previous theme or folder snapshot in one click.
- **Visual CSS Sync Preview & Confirm**: Before applying any restore (Chat Sync, Bubble Sync, Point & Restore, or JSON Import), Barda renders a miniature CSS mockup of the backup's theme colors, glass blur, font, chat width, folders, prompts, and active modes.
- Fixed an HUD bridge teardown bug that could produce empty preference snapshots during sync when Anti-Peeking was disabled.

### Folders, Startup & System Tray
- **Hide Foldered Chats**: Added a **`Hide foldered chats from "All"`** toggle right inside **Manage Folders (`Ctrl + Shift + F`)** and fixed initial sidebar hydration so **Folders** mounts cleanly below `All` with no jump from the footer.
- **Minimize to System Tray *(opt-in)***: Added a **Minimize to System Tray** toggle in **Theme → Performance** with native tray menu (**Open Barda** / **Quit Barda**) and single-instance launcher wake (`tauri-plugin-single-instance`).
- **Faster Cold Startup**: Direct `/app` launch URL, persistent WebKitGTK disk cache (`CacheModel::WebBrowser`), native initial window background matched to your active theme, `<link rel="preconnect">` hints, lazy IPC loading, and deferred sidebar hydration.

### Branding & Documentation
- Refreshed app icons across Linux, Windows, and macOS, redesigned README showcase mockups, and added live repository badges.

## [0.4.1] - 2026-12-13

### Rebranded to Barda
- Rebranded the project, crate, binary (`barda`), window title, installers, AUR `PKGBUILD`, and release artifacts from `gemini-debloated` to **Barda** — an independent, unofficial lightweight desktop client for Google Gemini.
- Switched the Tauri app identifier to **`com.barda.desktop`**; legacy chat-sync markers remain backward-compatible so existing chat backups restore seamlessly.

### Theme Studio, Carousel & Custom Wallpapers
- **18 Built-in Theme Presets Carousel**: Expanded the Theme selector into a 3-page carousel (`◀ • • • ▶`) featuring **OLED Black**, **Catppuccin Mocha**, **Nord Frost**, **Tokyo Night**, **Glass Dark**, **Stained Green**, **Velvet Red**, **Sunset Amber**, **Aurora Violet**, **Abyssal Ocean**, **Sakura Dusk**, **Cyber Teal**, **Rosé Pine**, **Gruvbox Dark**, **Dracula**, **Kanagawa**, **Everforest**, and **Catppuccin Latte**.
- **Collapsible `Advanced` Theme Studio**:
  - **3-Color Custom Theme Builder**: Customize **Background**, **Surface**, and **Accent** live and save up to 12 named custom themes directly into your Theme selector.
  - **Custom Local Wallpaper**: Pick any local PNG/JPG/WebP image (stored locally in `app_config_dir()` via Tauri IPC) with real-time **Dimmer** and **Blur** sliders designed for Glassmorphism.
  - **Custom CSS Injection**: Write live custom CSS overrides inside the Theme modal (100% Trusted Types CSP safe, persisted in `config.json`).

### Privacy & Streamer Anti-Peeking Mode (`Ctrl + .`)
- Renamed **Telemetry** → **Privacy** in Gemini's Settings menu.
- **Anti-Peeking (Streamer Mode)**: Instantly masks inactive sidebar chat & notebook titles into sleek horizontal bars (zero flash on sidebar expand/collapse) and reveals a title only when you enter that conversation; also masks your account name, email, and blurs your avatar both on the main page and inside Google's Account Switcher iframe.

### Workspace Extensions (`Ctrl + ;`)
- **Chat Folders & Rearrange (`Ctrl + Shift + F`)**: Organize conversations into color-coded folders & 1-level subfolders right inside the sidebar above `All`, reorder folders and chats (`▲▼`), optionally hide foldered chats from `All`, and respect Anti-Peeking mode automatically.
- **Prompt Library (`Ctrl + Shift + P`)**: Save, tag, search, reorder (`▲▼`), and reuse prompts locally with dynamic `{{variable}}` fill-in forms and 1-click insertion into Gemini's prompt box.
- **Zero-Server Sync via Gemini Chat + JSON Backup**: Sync your folders, prompts, themes, and preferences across devices with zero third-party servers — push a structured `---BARDA-SYNC-V1---` snapshot directly into any private Gemini chat and restore from it with confirmation, or export/import offline `barda-backup.json` files.

### UI & Developer Polish
- **AI Thinking Alignment**: Unlocked Gemini's `model-thoughts` / `.thoughts-header` container width so thinking blocks align cleanly with your custom Chat Content Width.
- **Cleaner 3-Button Sidebar Header**: Removed the redundant sidebar Reload button (replaced by `Ctrl + R` / `Ctrl + Shift + R`), giving both desktop and narrow Split View drawers crisp, uniform alignment for `[Split] [Search] [Close/Collapse]` without clipping.
- **Improved Debug Hot-Reload**: `F9` now hot-reloads `inject/dev_debug.js` alongside the core scripts.

## [0.3.2] - 2026-12-13

### Native Split View (2 Chats Side-by-Side)
- **Dual-WebView Split Screen (`Ctrl + \`)**: Open two independent Gemini chats side-by-side in one native window via Tauri v2 child WebViews (`Window::add_child`) or the new **Split View** button next to Reload & Search in the sidebar.
- **Zero-Idle-Cost Process Model**: Each pane runs in its own isolated `WebKitWebProcess` (no single-thread scrolling or streaming lag between chats), shares your Google session & live theme/glass changes automatically, and destroys the 2nd WebView process completely when closed to reclaim 100% of its memory.
- **Lag-Free Ghost-Preview Resizable Divider**: Drag the center seam to resize both panes freely (`20%–80%`) with a single dimmed GPU-composited preview bar at your cursor — both WebViews resize **once** on release with zero live-reflow stutter.
  - Hold **`Shift`** while dragging to snap cleanly to **`25%` / `50%` / `75%`** with visual snap guides.
  - Press **Right-click** (or `Esc`) while dragging to cancel immediately and restore the previous split without resizing.
- **Responsive Compact Sidebar Icons**: Split View & Reload buttons automatically match Gemini's native Search button size in both desktop and narrow split-screen drawer layouts.

### Input & Navigation
- **Windows-Style Middle-Click Autoscroll (Linux & macOS)**: Added smooth middle-click autoscroll (supporting both click-to-toggle and hold-and-drag modes with directional cursor & anchor badge) on platforms without native WebView autoscroll, while preserving middle-click link opening and Linux primary-selection paste inside text inputs.

### Theme & Visual Polish
- **New `Stained Green` Theme Preset**: Added a 6th color theme featuring a sleek dark obsidian-black & botanical emerald/mint ambient gradient built for Glassmorphism (zero images, pure CSS).
- **Theme Consistency Audit & Markdown Code-Block Fix**:
  - Removed the black outer padding ring around Markdown `.code-block-decoration` headers so code headers sit flush edge-to-edge inside rounded code containers.
  - Unified GM3 container tokens, inline `<code>` pills, Markdown table headers/borders, native `scrollbar-color`, Focus Mode bar colors, Settings modal track/accent variables, custom background glass compositing, and snackbar blur across all themes.

### Cross-Platform Packaging
- **macOS Universal `.dmg` & Linux `.AppImage`**: Extended GitHub Actions release builds to publish **Linux `.AppImage`** alongside `.tar.gz`, **Windows `.zip`**, and **macOS Universal (Apple Silicon + Intel) `.dmg`** (with bundled `icons/icon.icns`), plus an Arch Linux AUR `PKGBUILD` template (`packaging/aur/PKGBUILD`).

## [0.2.1] - 2026-12-13

### Renamed
- Renamed the repository and crate from `gemini-desktop-rust` to **`gemini-debloated`**.

### Memory, Startup & Stability (Linux WebKitGTK)
- **WebKitGTK Cache & Pressure Tuning**: Switched cache model to `DocumentBrowser`, disabled Back-Forward full-DOM page caching (`enable_page_cache = false`), and added `MemoryPressureSettings` for `WebKitNetworkProcess`.
- **Automatic Memory Trim on Chat Switch & Minimize**: Added a `trim_webview_memory` IPC command triggered automatically (debounced) when switching conversations or hiding the window — flushes volatile `WebsiteDataTypes::MEMORY_CACHE` and calls `malloc_trim(0)` without touching cookies, login sessions, or disk cache.
- **Allocator, JSC & Skia Tuning**: Applied `mallopt` (`M_ARENA_MAX=2`, `128 KiB` mmap/trim thresholds) in `main()` for the host process alongside child env defaults (`MALLOC_*`, `JSC_forceRAMSize=1.5 GiB`, `WEBKIT_SKIA_GPU_PAINTING_THREADS=1`), cutting active memory & GPU usage while keeping fast cold startup with FTL JIT enabled.
- **Auto NVIDIA DMA-BUF Safety**: Automatically enables `WEBKIT_DISABLE_DMABUF_RENDERER=1` on Linux systems with `/proc/driver/nvidia/version` present (overridable via shell env or `config.json`).
- **No More `"Operation was cancelled"` White Screen**: Added a Linux WebKitGTK `load-failed` handler that suppresses transient `Cancelled` error pages and auto-retries cleanly if the initial Gemini page load is aborted.

### UI, Theme & Glassmorphism Polish
- **Themed & Glassy Account Switcher Popup**: Added `inject/account_frame.js` via `initialization_script_for_all_frames` + parent-layer `backdrop-filter` glass compositing, symmetric card spacing, clean rounded borders, and live sync of its **"Upgrade to Google AI Ultra"** button with **Telemetry → Hide Upgrade to Ultra**.
- **Themed & Glassy Floating Controls**: Styled the floating **Scroll to bottom (`↓`)** button and top-right **Share** pill button to match active themes and frosted Glassmorphism, fixing clipped dark shadow artifacts on `top-bar-actions`.
- **Instant Settings Menu (`Extensions` & `Telemetry`)**: Fixed the ~0.5s pop-in delay by detecting newly mounted CDK overlay containers and injecting custom menu items synchronously before first paint.
- **High-Contrast Image Viewer & Faster HUD**: Fixed dark-on-dark menu/snackbar contrast in Gemini's Image Viewer, removed nested duplicate blur passes, filtered chat-streaming mutations out of the overlay observer, lazy-mounted Settings Shadow DOM modals, and dispatched preference updates only to the affected subsystem.

### Downloads, Watermark Remover & Shortcuts
- **Direct Downloads + Inline Open in Files**: Saves downloaded images cleanly to your `Downloads` folder (sanitized, auto-deduplicated, URL-keyed concurrent download tracking) and injects a mini **Open in Files** folder button right next to `X` inside Gemini's `"Image downloaded"` toast.
- **Adaptive Watermark Removal & Linux Copy Fix**: Added binary-search alpha-gain fitting (`fitOptimalAlphaGain`) to eliminate dark residual sparkle marks on newer Gemini outputs, fixed **Copy image** watermark removal on WebKitGTK via Promise-valued `ClipboardItem` + async native GTK3 clipboard IPC (`copy_png_to_clipboard`), and automatically revoked detached preview `blob:` URLs.
- **`Ctrl + R` Reload & Clean Release Builds**: Added `Ctrl + R` / `Ctrl + Shift + R` reload shortcut and split `F8` / `F9` developer hooks into debug-only `inject/dev_debug.js` (`#[cfg(debug_assertions)]`).

## [0.1.0] - 2026-12-12

- Initial release of lightweight Rust + Tauri v2 Google Gemini desktop wrapper with Theme & Glassmorphism HUD, Anti-Lag Focus Mode, Granular Telemetry Blocker & UI Debloat, and opt-in local Gemini Watermark Remover extension.
