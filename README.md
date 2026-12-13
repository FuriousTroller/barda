# Gemini Debloated

A lightweight, debloated cross-platform desktop wrapper for [Google Gemini](https://gemini.google.com) built with **Rust + Tauri v2** and embedded vanilla JS/CSS via `include_str!` (**zero Node.js, React, npm, or frontend bundler**).

*(Previously named `gemini-desktop-rust` — config and session paths remain identical for seamless upgrades.)*

## Features

### Native Shell & Session Persistence
- **Ultra-lightweight WebView**: Runs natively on `webkit2gtk-4.1` (Linux / GNOME Wayland), `WebView2` (Windows), and `WKWebView` (macOS), stripped release binary ~8 MB with LTO.
- **Persistent Login & Window State**: Cookies, Google OAuth sessions, IndexedDB, logical window size (HiDPI-aware), and maximized state are persisted via Tauri's cross-platform path APIs (`app_data_dir()` / `app_config_dir()`).
- **Direct Downloads + Inline Reveal**: Saves downloaded images cleanly to your system `Downloads` folder (sanitized, auto-deduplicated) and injects a mini **Open in Files** button directly inside Gemini's `"Image downloaded"` toast.
- **Google OAuth & External Links**: Keeps Gemini, regional Google OAuth redirects, and embedded internal widgets inside the WebView while routing all external links to your system default browser via `tauri-plugin-opener`.
- **Native Split View (`Ctrl + \`)**: Open two independent Gemini chats side-by-side in one window (isolated processes, shared login & live theme sync, zero idle RAM when closed) with a lag-free ghost-preview divider (**`Shift`** snaps to `25% / 50% / 75%`, **Right-click** cancels).
- **Windows-Style Middle-Click Autoscroll (Linux & macOS)**: Smooth click-toggle & hold-drag middle-click scrolling on platforms without native WebView autoscroll, while preserving middle-click links and input paste.
- **Sidebar Reload & Split Buttons**: Native-styled buttons matched dynamically to Gemini's Search icon in both desktop and compact drawer modes.

### Theme, Layout & Glassmorphism HUD (Isolated Shadow DOM)
- **Seamless Settings Integration**: Click **Settings → Theme** (or press **`Ctrl + ,`**) to open a centered Material-3 dialog consistent with Google Gemini's UI — zero `.innerHTML` (100% Trusted Types CSP safe).
- **Gemini Defaults + 6 Color Themes**: Keep native **System**, **Light**, and **Dark** modes, or switch live to **OLED Black**, **Catppuccin Mocha**, **Nord Frost**, **Tokyo Night**, **Glass Dark**, or **Stained Green** (dark obsidian & botanical emerald ambient glass gradient).
- **Custom Background & Glassy Effect**: Pick any custom hex background color (auto-adjusts surface contrast) and toggle **Glassy effect (Glassmorphism)** with adjustable blur intensity across floating menus, the model switcher, the scroll-to-bottom button, the rounded prompt pill, and the Theme modal.
- **Conversation Width & Typography**: Slide conversation width symmetrically from `760px (Default)` up to `100% (Full)` (reclaiming left/right whitespace), match prompt box width, and customize font size (`13px`–`22px`) and font family live.
- **Dual Persistence**: Instant startup via `localStorage`, synced automatically to `config.json` through Tauri v2 ACL-secured IPC commands.

### Non-Destructive Anti-Lag Engine
- **Focus / Virtual Window Mode**: Keeps the latest conversation turns visible (default `6`, auto-tightened on heavy image threads) while non-destructively hiding older turns via CSS with a lightweight `"Show older turns"` bar.
- **CSS Containment & Image Optimization**: Applies `content-visibility: auto` on text turns, `contain: layout style` on image turns, `loading="lazy"` + `decoding="async"` on images, and disables heavy shimmers/overlay blurs that stall WebKitGTK.
- **Linux GPU & Memory Discipline**: Configures `CacheModel::DocumentBrowser`, disables Back-Forward page cache, sets NetworkProcess memory pressure limits, flushes WebKit's volatile `MEMORY_CACHE` + `malloc_trim(0)` automatically on chat switches and when minimized, tunes `glibc`/`JavaScriptCore`/Skia thread limits, auto-detects NVIDIA drivers for DMA-BUF safety, and exposes a `Disable WebKit DMABUF Renderer (Linux)` toggle in **Theme → Performance**.

### Privacy, Telemetry Blocker & UI Debloat (`Settings → Telemetry` / `Ctrl + .`)
- **Granular Telemetry Blockers (ON by default, individually toggleable)**: Cleanly intercepts `sendBeacon`, `fetch`, `XMLHttpRequest`, and `<a ping>` to block non-essential Google telemetry (`play.google.com/log`, `gen_204`/`csi_204`, `google-analytics`, `doubleclick`, `google.*/ccm/collect`, `ogads-pa`, `/jserror`/CSP/crash reports, and optional `ogs.google.com` subframe) while protecting core chat, streaming, uploads, auth, and anti-abuse (`waa-pa`, `jnn-pa`, `signaler-pa`) behind a strict critical allowlist.
- **Live Blocked Counter**: Shows real-time blocked request counts & top blocked endpoints inside the **Telemetry & Debloat** modal.
- **Hide Settings Menu Clutter (ON by default, toggleable)**: Hides unused promotional/clutter entries (`Upgrade to Google AI Ultra`, `Avatar`, `Send feedback`, and `Help`) cleanly without touching Angular nodes.

### Built-in Extensions (`Settings → Extensions` / `Ctrl + ;`)
- **Gemini Watermark Remover *(opt-in, OFF by default)***: 100% local deterministic **Reverse Alpha Blending** (zero AI models, zero uploads) that restores the original pixels underneath the visible corner sparkle logo on Gemini-generated images:
  - Automatically cleans **downloaded images** (`Download`) and **copied images** (`Copy image` / Clipboard).
  - Optional toggle to clean **inline chat previews** in place (OFF by default to keep memory low).
  - Includes a built-in **"Clean a local image file"** button right inside the Extensions modal to process any already-downloaded Gemini PNG/JPG/WebP locally.
  - *Note: Removes only the visible corner sparkle overlay; does not modify invisible SynthID.*

---

## Shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl + \` | Toggle native side-by-side **Split View** (2 chats in 1 window; drag seam to resize, `Shift` snaps `25/50/75%`, Right-click cancels) |
| `Ctrl + ,` | Open / close **Theme & Appearance** modal |
| `Ctrl + ;` | Open / close **Extensions** modal |
| `Ctrl + .` | Open / close **Telemetry & Debloat** modal |
| `Ctrl + R` | Reload Gemini page |
| `Middle-click` *(Linux/macOS)* | Windows-style smooth **Autoscroll** (click-toggle or hold-drag; `Esc` / click / wheel to stop) |
| `Esc` | Close active modal |
| `F12` or `Ctrl + Shift + I` | Toggle WebView DevTools (debug builds, or release when `"devtools": true` in `config.json`) |
| `F8` *(debug build)* | Dump privacy-safe DOM layout geometry & telemetry stats to `dom_layout_dump.json` |
| `F9` *(debug build)* | Hot-reload `inject/watermark_remover.js`, `inject/anti_lag.js` & `inject/theme_hud.js` from disk without recompiling |

---

## Prerequisites

### Arch Linux / CachyOS

```bash
sudo pacman -S --needed base-devel webkit2gtk-4.1 gtk3 librsvg openssl libayatana-appindicator rustup
rustup default stable
```

*(Alternatively, install `rust` instead of `rustup` via `pacman -S --needed rust`.)*

---

## Build & Run

```bash
# Type-check & run unit tests
cargo check
cargo test

# Run debug build (F12 DevTools & F9 JS hot-reload enabled)
cargo run

# Build optimized release binary (LTO, stripped, single codegen unit)
cargo build --release
```

Release binary output:

```text
target/release/gemini-desktop
```

---

## Configuration (`config.json`)

Created automatically on first launch in Tauri's platform config directory:

- **Linux**: `$XDG_CONFIG_HOME/com.dasnegros.gemini-desktop/config.json` (typically `~/.config/com.dasnegros.gemini-desktop/config.json`)
- **Windows**: `%APPDATA%\com.dasnegros.gemini-desktop\config.json`

Persistent WebView session data (cookies, IndexedDB, login):

- **Linux**: `$XDG_DATA_HOME/com.dasnegros.gemini-desktop/webview`
- **Windows**: `%APPDATA%\com.dasnegros.gemini-desktop\webview`

Example `config.json` on Linux:

```json
{
  "user_agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36",
  "devtools": false,
  "window": {
    "width": 1280.0,
    "height": 860.0,
    "maximized": false
  },
  "linux": {
    "disable_dmabuf_renderer": false,
    "disable_compositing_mode": false,
    "env_overrides": {}
  }
}
```

---

## GNOME `.desktop` Entry & Icon (Arch / CachyOS Wayland)

On Linux Wayland, GNOME reads the Dock & Launcher icon from your `.desktop` entry (`StartupWMClass=gemini-desktop`). Run the included installer script after `cargo build --release`:

```bash
./install-linux.sh
```

Or install manually into `~/.local/share/applications/gemini-desktop.desktop`:

```bash
install -Dm755 target/release/gemini-desktop ~/.local/bin/gemini-desktop
install -Dm644 icons/icon.png ~/.local/share/icons/hicolor/256x256/apps/gemini-desktop.png
```

```ini
[Desktop Entry]
Name=Gemini
Comment=Lightweight native desktop wrapper for Google Gemini
Exec=/home/YOUR_USERNAME/.local/bin/gemini-desktop
Icon=gemini-desktop
Terminal=false
Type=Application
Categories=Network;Chat;Utility;
StartupNotify=true
StartupWMClass=gemini-desktop
```

Refresh the desktop database if needed:

```bash
update-desktop-database ~/.local/share/applications
```

---

## Prebuilt Releases (Linux, Windows & macOS)

Download ready-to-run packages from the [GitHub Releases](https://github.com/FuriousTroller/gemini-debloated/releases) page:

- **Linux AppImage**: `gemini-debloated-linux-x86_64.AppImage` (`chmod +x` and run on any x86_64 distro).
- **Linux Archive**: `gemini-debloated-linux-x86_64.tar.gz` (extract and run `./install-linux.sh` for GNOME icon/menu integration).
- **Arch Linux / CachyOS (AUR template)**: see [packaging/aur/PKGBUILD](packaging/aur/PKGBUILD) (`gemini-debloated-bin`).
- **Windows**: `gemini-debloated-windows-x86_64.zip` (requires Microsoft Edge WebView2 Runtime, built into Windows 10/11).
- **macOS (Apple Silicon & Intel Universal)**: `gemini-debloated-macos-universal.dmg`. Since the free community build is unsigned, run once after dragging `Gemini.app` to Applications:
  ```bash
  xattr -cr /Applications/Gemini.app
  ```

---

## Building for Windows (`WebView2`)

1. Install [Rust](https://rustup.rs/) (`x86_64-pc-windows-msvc`), **Visual Studio C++ Build Tools**, and ensure **Microsoft Edge WebView2 Runtime** is installed (pre-installed on Windows 10/11).
2. Install the pure-Rust Tauri CLI:
   ```powershell
   cargo install tauri-cli --version "^2" --locked
   ```
3. Build a standalone binary or installer:
   ```powershell
   # Standalone executable (target\release\gemini-desktop.exe)
   cargo build --release

   # Or full Windows installer (.msi / .exe)
   cargo tauri build
   ```

---

## Credits & Acknowledgments

- **Gemini Watermark Remover Extension**: Reverse Alpha Blending algorithm, calibrated alpha maps (`36-v2` / `48` / `96` / `96-20260520`), and official Gemini image size catalog are adapted from [**GargantuaX/gemini-watermark-remover**](https://github.com/GargantuaX/gemini-watermark-remover) under the **MIT License** (Copyright © 2025 **Jad**, Copyright © 2024 **AllenK / Kwyshell**). Huge thanks to the authors for their open-source research and lossless mathematical approach!
- See [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) for full third-party license notices and [LICENSE](LICENSE) for this project's MIT License.
