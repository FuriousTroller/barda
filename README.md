# Gemini Desktop Rust

A lightweight, cross-platform native desktop wrapper for [Google Gemini](https://gemini.google.com) built with **pure Rust + Tauri v2** and embedded vanilla JS/CSS via `include_str!` (**zero Node.js, React, npm, or frontend bundler**).

## Features

### Native Shell & Session Persistence
- **Ultra-lightweight WebView**: Runs natively on `webkit2gtk-4.1` (Linux / GNOME Wayland) and `WebView2` (Windows), stripped release binary ~7.7 MB with LTO.
- **Persistent Login & Window State**: Cookies, Google OAuth sessions, IndexedDB, logical window size (HiDPI-aware), and maximized state are persisted via Tauri's cross-platform path APIs (`app_data_dir()` / `app_config_dir()`).
- **Google OAuth & External Links**: Keeps Gemini, regional Google OAuth redirects, and embedded internal widgets inside the WebView while routing all external links to your system default browser via `tauri-plugin-opener`.
- **Sidebar Reload Button**: Native-styled reload button right next to Search in the left sidebar.

### Theme, Layout & Glassmorphism HUD (Isolated Shadow DOM)
- **Seamless Settings Integration**: Click **Settings → Theme** (or press **`Ctrl + ,`**) to open a centered Material-3 dialog consistent with Google Gemini's UI — zero `.innerHTML` (100% Trusted Types CSP safe).
- **Gemini Defaults + Color Themes**: Keep native **System**, **Light**, and **Dark** modes, or switch live to **OLED Black**, **Catppuccin Mocha**, **Nord Frost**, **Tokyo Night**, or **Glass Dark**.
- **Custom Background & Glassy Effect**: Pick any custom hex background color (auto-adjusts surface contrast) and toggle **Glassy effect (Glassmorphism)** with adjustable blur intensity across floating menus, the model switcher, the rounded prompt pill, and the Theme modal.
- **Conversation Width & Typography**: Slide conversation width symmetrically from `760px (Default)` up to `100% (Full)` (reclaiming left/right whitespace), match prompt box width, and customize font size (`13px`–`22px`) and font family live.
- **Dual Persistence**: Instant startup via `localStorage`, synced automatically to `config.json` through Tauri v2 ACL-secured IPC commands.

### Non-Destructive Anti-Lag Engine
- **Focus / Virtual Window Mode**: Keeps the latest conversation turns visible (default `6`, auto-tightened on heavy image threads) while non-destructively hiding older turns via CSS with a lightweight `"Show older turns"` bar.
- **CSS Containment & Image Optimization**: Applies `content-visibility: auto` on text turns, `contain: layout style` on image turns, `loading="lazy"` + `decoding="async"` on images, and disables heavy shimmers/overlay blurs that stall WebKitGTK.
- **Linux GPU Quirk Toggle**: Toggle `Disable WebKit DMABUF Renderer (Linux)` directly from the Theme → Performance section (saves to `config.json` under `linux.disable_dmabuf_renderer`).

---

## Shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl + ,` | Open / close **Theme & Appearance** modal |
| `Esc` | Close modal |
| `F12` or `Ctrl + Shift + I` | Toggle WebView DevTools (debug builds, or release when `"devtools": true` in `config.json`) |
| `F8` *(debug build)* | Dump privacy-safe DOM layout geometry to `dom_layout_dump.json` |
| `F9` *(debug build)* | Hot-reload `inject/anti_lag.js` & `inject/theme_hud.js` from disk without recompiling |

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
