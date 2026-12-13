<p align="center">
  <img src="assets/mockups/hero.png" alt="Barda — Lightweight, debloated desktop client for Google Gemini" width="100%" />
</p>

<h1 align="center">Barda</h1>

<p align="center">
  <strong>A lightweight, debloated cross-platform desktop client for Google Gemini</strong><br/>
  Built in pure <strong>Rust + Tauri v2</strong> with embedded vanilla JS/CSS via <code>include_str!</code> &mdash; zero Node.js, React, npm, or Electron overhead.
</p>

<p align="center">
  <a href="https://github.com/FuriousTroller/barda/releases">Releases</a> &bull;
  <a href="#features">Features</a> &bull;
  <a href="#shortcuts">Shortcuts</a> &bull;
  <a href="#prebuilt-releases-linux-windows--macos">Download</a> &bull;
  <a href="#build--run">Build from Source</a> &bull;
  <a href="CHANGELOG.md">Changelog</a>
</p>

> **Disclaimer:** Barda is an independent, unofficial open-source desktop client and is not affiliated with, endorsed by, or sponsored by Google LLC. *Gemini* is a trademark of Google LLC.
>
> *(Previously named `gemini-debloated` / `gemini-desktop-rust` — Tauri's app identifier `com.dasnegros.gemini-desktop`, `config.json`, `localStorage` data, and legacy chat-sync markers remain backward-compatible so existing logins, themes, folders, and prompts carry over automatically.)*

---

## Features

### Theme Studio, 18 Presets & Glassmorphism (`Settings → Theme` / `Ctrl + ,`)

<p align="center">
  <img src="assets/mockups/themes.png" alt="Barda Theme Studio & 18 Glassmorphism Presets" width="100%" />
</p>

- **18 Built-in Theme Presets Carousel**: Browse 3 pages of themes (`◀ • • • ▶`) alongside Gemini's native **System**, **Light**, and **Dark** modes:
  - *Core & Classics*: **OLED Black**, **Catppuccin Mocha**, **Nord Frost**, **Tokyo Night**, **Glass Dark**, **Stained Green**
  - *Ambient Glass Meshes*: **Velvet Red**, **Sunset Amber**, **Aurora Violet**, **Abyssal Ocean**, **Sakura Dusk**, **Cyber Teal**
  - *Community Dev & Light*: **Rosé Pine**, **Gruvbox Dark**, **Dracula**, **Kanagawa**, **Everforest**, **Catppuccin Latte**
- **Glassy Effect (Glassmorphism)**: Toggle frosted blur with adjustable intensity across floating menus, the model switcher, the Account Switcher iframe, the scroll-to-bottom button, the rounded prompt pill, and all Barda modals.
- **Advanced Theme Studio**:
  - **3-Color Custom Theme Builder**: Live-customize **Background**, **Surface**, and **Accent** and save up to 12 named themes.
  - **Custom Local Wallpaper**: Pick any local PNG/JPG/WebP background image (stored locally in `app_config_dir()`) with real-time **Dimmer** and **Blur** sliders.
  - **Custom CSS Injection**: Apply live custom CSS overrides safely without violating Gemini's Trusted Types CSP.
- **Conversation Width & Typography**: Slide chat & AI thinking width symmetrically from `760px (Default)` up to `100% (Full)` and adjust font size (`13px`–`22px`) and font family live.

---

### Native Split View & Workspace Extensions (`Ctrl + \` · `Ctrl + ;`)

<p align="center">
  <img src="assets/mockups/split-workspace.png" alt="Barda Native Split View, Chat Folders, Prompt Library & Zero-Server Chat Sync" width="100%" />
</p>

- **Native Dual-WebView Split View (`Ctrl + \`)**: Open two independent Gemini chats side-by-side in one native window via Tauri v2 child WebViews (`Window::add_child`) or the sidebar Split button.
  - Isolated processes with shared login & live theme sync; closing Split View destroys the 2nd WebView completely (`0 MB` idle RAM).
  - Lag-free ghost-preview divider: drag freely (`20%–80%`), hold **`Shift`** to snap to **`25% / 50% / 75%`**, or **Right-click / `Esc`** to cancel.
- **Chat Folders & Rearrange (`Ctrl + Shift + F`)**: Organize conversations into color-coded folders and 1-level subfolders right inside the sidebar above `All`, reorder folders and chats (`▲▼`), and optionally hide foldered chats from `All`.
- **Prompt Library (`Ctrl + Shift + P`)**: Save, tag, search, reorder (`▲▼`), and reuse prompts locally with dynamic **`{{variable}}`** fill-in forms and 1-click insertion into Gemini's editor.
- **Zero-Server Sync via Gemini Chat + Offline JSON**: Back up and sync folders, prompts, themes, and settings across devices with zero third-party servers — push a structured `---BARDA-SYNC-V1---` snapshot into any private Gemini chat and restore from it with confirmation, or export/import `barda-backup.json`.
- **Gemini Watermark Remover *(opt-in, OFF by default)***: 100% local deterministic **Reverse Alpha Blending** (zero AI models, zero uploads) restoring original pixels under the visible corner sparkle on downloaded images, copied images, optional inline previews, and local image files. *(Does not modify invisible SynthID.)*

---

### Privacy, Streamer Anti-Peeking & Pure Rust Core (`Settings → Privacy` / `Ctrl + .`)

<p align="center">
  <img src="assets/mockups/privacy-architecture.png" alt="Barda Streamer Anti-Peeking, Telemetry Blocker & Pure Rust Architecture" width="100%" />
</p>

- **Anti-Peeking (Streamer Mode)**: Instantly masks inactive sidebar chat & notebook titles into sleek horizontal bars (zero flash on sidebar expand/collapse) and reveals a title only when you enter that chat; also masks your account name, email, and blurs your avatar on the main page and inside Google's Account Switcher iframe.
- **Granular Telemetry Blocker (ON by default, individually toggleable)**: Cleanly intercepts `sendBeacon`, `fetch`, `XMLHttpRequest`, and `<a ping>` to block non-essential Google telemetry (`play.google.com/log`, `gen_204`/`csi_204`, `google-analytics`, `doubleclick`, `google.*/ccm/collect`, `ogads-pa`, `/jserror`/CSP/crash reports, and optional `ogs.google.com`) while keeping core chat, streaming, uploads, auth, and anti-abuse (`waa-pa`, `jnn-pa`, `signaler-pa`) strictly allowlisted.
- **Hide Settings & Promo Clutter**: Hides `Upgrade to Google AI Ultra` (including inside the Account Switcher and Usage limits page), `Avatar`, `Send feedback`, and `Help` without breaking Angular state.
- **Ultra-Lightweight Native Shell (~8 MB)**: Runs natively on `webkit2gtk-4.1` (Linux / GNOME Wayland), `WebView2` (Windows), and `WKWebView` (macOS) with stripped LTO compilation, automatic `MEMORY_CACHE` + `malloc_trim(0)` flushing on chat switch & minimize, Focus Mode turn virtualization, auto NVIDIA DMA-BUF safety, direct Downloads with inline **Open in Files**, and Windows-style middle-click autoscroll on Linux & macOS.

---

## Shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl + \` | Toggle native side-by-side **Split View** (drag seam to resize, `Shift` snaps `25/50/75%`, Right-click cancels) |
| `Ctrl + ,` | Open / close **Theme & Appearance** studio |
| `Ctrl + ;` | Open / close **Extensions** modal |
| `Ctrl + .` | Open / close **Privacy & Debloat** modal |
| `Ctrl + Shift + F` | Open / close **Chat Folders** manager |
| `Ctrl + Shift + P` | Open / close **Prompt Library** |
| `Ctrl + R` | Reload Gemini page (`Ctrl + Shift + R` hard reload) |
| `Middle-click` *(Linux/macOS)* | Windows-style smooth **Autoscroll** (click-toggle or hold-drag; `Esc` / click / wheel to stop) |
| `Esc` | Close active modal |
| `F12` or `Ctrl + Shift + I` | Toggle WebView DevTools (debug builds, or release when `"devtools": true` in `config.json`) |
| `F8` *(debug build)* | Dump privacy-safe DOM layout geometry & telemetry stats to `dom_layout_dump.json` |
| `F9` *(debug build)* | Hot-reload injected JS scripts from disk without recompiling |

---

## Prebuilt Releases (Linux, Windows & macOS)

Download ready-to-run packages from the [GitHub Releases](https://github.com/FuriousTroller/barda/releases) page:

- **Linux AppImage**: `barda-linux-x86_64.AppImage` (`chmod +x` and run on any x86_64 distro).
- **Linux Archive**: `barda-linux-x86_64.tar.gz` (extract and run `./install-linux.sh` for GNOME icon/menu integration).
- **Arch Linux / CachyOS (AUR template)**: see [packaging/aur/PKGBUILD](packaging/aur/PKGBUILD) (`barda-bin`).
- **Windows**: `barda-windows-x86_64.zip` (requires Microsoft Edge WebView2 Runtime, built into Windows 10/11).
- **macOS (Apple Silicon & Intel Universal)**: `barda-macos-universal.dmg`. Since the free community build is unsigned, run once after dragging `Barda.app` to Applications:
  ```bash
  xattr -cr /Applications/Barda.app
  ```

---

## Build & Run

### Prerequisites (Arch Linux / CachyOS)

```bash
sudo pacman -S --needed base-devel webkit2gtk-4.1 gtk3 librsvg openssl libayatana-appindicator rustup
rustup default stable
```

*(Alternatively, install `rust` instead of `rustup` via `pacman -S --needed rust`.)*

### Compile & Run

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
target/release/barda
```

### GNOME `.desktop` Entry & Icon (Linux Wayland)

On Linux Wayland, GNOME reads the Dock & Launcher icon from your `.desktop` entry (`StartupWMClass=barda`). Run the included installer script after `cargo build --release`:

```bash
./install-linux.sh
```

### Building for Windows (`WebView2`)

1. Install [Rust](https://rustup.rs/) (`x86_64-pc-windows-msvc`), **Visual Studio C++ Build Tools**, and ensure **Microsoft Edge WebView2 Runtime** is installed (pre-installed on Windows 10/11).
2. Build a standalone binary or installer:
   ```powershell
   # Standalone executable (target\release\barda.exe)
   cargo build --release

   # Or full Windows installer (.msi / .exe)
   cargo install tauri-cli --version "^2" --locked
   cargo tauri build
   ```

---

## Configuration (`config.json`)

Created automatically on first launch in Tauri's platform config directory (identifier preserved for seamless upgrades from `gemini-debloated`):

- **Linux**: `$XDG_CONFIG_HOME/com.dasnegros.gemini-desktop/config.json` (typically `~/.config/com.dasnegros.gemini-desktop/config.json`)
- **Windows**: `%APPDATA%\com.dasnegros.gemini-desktop\config.json`
- **macOS**: `~/Library/Application Support/com.dasnegros.gemini-desktop/config.json`

Persistent WebView session data (cookies, IndexedDB, login):

- **Linux**: `$XDG_DATA_HOME/com.dasnegros.gemini-desktop/webview`
- **Windows**: `%APPDATA%\com.dasnegros.gemini-desktop\webview`

---

## Credits & Acknowledgments

- **Gemini Watermark Remover Extension**: Reverse Alpha Blending algorithm, calibrated alpha maps (`36-v2` / `48` / `96` / `96-20260520`), and official Gemini image size catalog are adapted from [**GargantuaX/gemini-watermark-remover**](https://github.com/GargantuaX/gemini-watermark-remover) under the **MIT License** (Copyright © 2025 **Jad**, Copyright © 2024 **AllenK / Kwyshell**). Huge thanks to the authors for their open-source research and lossless mathematical approach!
- See [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) for full third-party license notices and [LICENSE](LICENSE) for this project's MIT License.
