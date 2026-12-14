<p align="center">
  <img src="assets/mockups/hero.png" alt="Barda — Debloated desktop client for Google Gemini" width="100%" />
</p>

<h1 align="center">Barda</h1>

<p align="center">
  <strong>A debloated, privacy-first desktop client for Google Gemini.</strong><br/>
  Pure <strong>Rust + Tauri v2</strong> (~9 MB binary) &mdash; built-in telemetry blocker, zero Electron or Node.js bloat.
</p>

<p align="center">
  <a href="https://github.com/FuriousTroller/barda/actions/workflows/ci.yml">
    <img src="https://img.shields.io/github/actions/workflow/status/FuriousTroller/barda/ci.yml?branch=main&style=for-the-badge&logo=githubactions&logoColor=white&label=BUILD" alt="Build Status" />
  </a>
  <a href="https://github.com/FuriousTroller/barda/releases/latest">
    <img src="https://img.shields.io/github/v/release/FuriousTroller/barda?style=for-the-badge&logo=github&logoColor=white&label=RELEASE&color=22c55e" alt="Latest Release" />
  </a>
  <a href="LICENSE">
    <img src="https://img.shields.io/github/license/FuriousTroller/barda?style=for-the-badge&color=0284c7" alt="License" />
  </a>
  <a href="#features">
    <img src="https://img.shields.io/badge/RUST_+_TAURI_V2-000000?style=for-the-badge&logo=rust&logoColor=white" alt="Rust + Tauri v2" />
  </a>
</p>

<p align="center">
  <img src="https://img.shields.io/github/repo-size/FuriousTroller/barda?style=flat-square&color=0284c7" alt="Repo size" />
  <a href="https://github.com/FuriousTroller/barda/stargazers">
    <img src="https://img.shields.io/github/stars/FuriousTroller/barda?style=flat-square&color=eab308" alt="Stars" />
  </a>
  <a href="https://github.com/FuriousTroller/barda/releases">
    <img src="https://img.shields.io/github/downloads/FuriousTroller/barda/total?style=flat-square&color=8b5cf6" alt="Downloads" />
  </a>
  <img src="https://img.shields.io/github/last-commit/FuriousTroller/barda?style=flat-square&color=4ade80" alt="Last commit" />
  <a href="https://github.com/FuriousTroller/barda/issues">
    <img src="https://img.shields.io/github/issues/FuriousTroller/barda?style=flat-square&color=f97316" alt="Open issues" />
  </a>
</p>

<p align="center">
  <a href="https://github.com/FuriousTroller/barda/releases/latest">
    <img src="https://img.shields.io/badge/DOWNLOAD-LATEST_RELEASE-0284c7?style=for-the-badge" alt="Download Latest Release" />
  </a>
</p>

<p align="center">
  <a href="#features">Features</a> &bull;
  <a href="#download">Install</a> &bull;
  <a href="#shortcuts">Shortcuts</a> &bull;
  <a href="CHANGELOG.md">Changelog</a>
</p>

> **Disclaimer:** Barda is an independent, unofficial open-source client and is not affiliated with or endorsed by Google LLC. *Gemini* is a trademark of Google LLC.

---

## Features

### Telemetry Blocker, UI Debloat & Streamer Privacy (`Ctrl + .`)

<p align="center">
  <img src="assets/mockups/privacy-architecture.png" alt="Barda Telemetry Blocker & Streamer Anti-Peeking" width="100%" />
</p>

- **Granular Telemetry Blocker *(ON by default)***: Blocks non-essential Clearcut logs (`play.google.com/log`), analytics/ad pixels, `gen_204`/`csi_204` beacons, crash/CSP reports, and link pings while allowlisting core auth and chat endpoints. Every rule is individually toggleable.
- **UI Debloat**: Removes clutter like *Upgrade to AI Ultra* upsells, *Send feedback*, *Help*, and optional avatar menu noise.
- **Anti-Peeking (Streamer Mode)**: Replaces inactive sidebar chat & notebook titles with minimal horizontal bars until clicked, blurs your avatar, and masks your account name & email.
- **Smooth Long Threads & Desktop QoL**: Built-in **Anti-Lag Focus Mode** & reduced-motion streaming for long conversations, optional **Minimize to System Tray**, direct downloads with inline **Open in Files**, `Ctrl + R` reload, and middle-click autoscroll on Linux & macOS.

---

### Zero-Server Account Sync (`Settings → Data Syncing`)

<p align="center">
  <img src="assets/mockups/account-sync.png" alt="Barda Zero-Server Account Sync & Visual CSS Preview" width="100%" />
</p>

- **Sync With Your Own Gemini Account**: Back up and restore your themes, glassmorphism, folders, Prompt Library, and privacy settings inside a dedicated hidden **`[BARDA-SYNC-VAULT]`** chat — no third-party servers or extra logins required.
- **First-Run Quick Sync**: On a fresh install, a clean **`Sync`** button appears next to Temporary Chat right after login so you can pull your setup immediately, then disappears automatically once synced or dismissed.
- **Per-Bubble Rollback**: Every backup message inside your Sync Vault gets a native **`Sync`** action next to Copy, letting you restore any older theme or folder snapshot in one click.
- **Visual CSS Sync Preview**: Before applying any restore (from Chat Sync, Bubble Sync, URL **Point & Restore**, or offline JSON), Barda renders a miniature CSS preview showing the exact theme colors, glass effect, font size, chat width, folders, and active modes.
- **Offline JSON Backup**: Export and import portable `barda-backup.json` snapshots anytime.

---

### 18 Glassmorphism Themes & Custom Studio (`Ctrl + ,`)

<p align="center">
  <img src="assets/mockups/themes.png" alt="Barda Theme Studio" width="100%" />
</p>

- **18 Built-in Themes**: 3-page carousel with OLED Black, Glass Dark, Stained Green, Velvet Red, Sunset Amber, Aurora Violet, Abyssal Ocean, Catppuccin, Nord, Tokyo Night, Rosé Pine, Dracula, Gruvbox, Kanagawa, Everforest, and more.
- **Glassy Effect**: Frosted blur across menus, model switcher, account popup, Data Syncing panel, prompt bar, and dialogs.
- **Custom Studio**: 3-color theme builder with named presets, local wallpapers (blur & dim sliders), custom CSS injection, adjustable chat width (`760px` → `100%`), and custom fonts.

---

### Native Split View, Folders, Prompt Library & Extensions (`Ctrl + \` · `Ctrl + ;`)

<p align="center">
  <img src="assets/mockups/split-workspace.png" alt="Barda Split View, Folders & Prompt Library" width="100%" />
</p>

- **Side-by-Side Split View (`Ctrl + \`)**: Run two independent Gemini chats in one window with a lag-free ghost divider (`Shift` snaps `25% / 50% / 75%`, Right-click cancels).
- **Chat Folders (`Ctrl + Shift + F`)**: Color-coded sidebar folders & subfolders, custom `▲▼` ordering, and a toggle to hide foldered chats from `All`.
- **Prompt Library (`Ctrl + Shift + P`)**: Save, tag, search, and reuse prompts with dynamic `{{variable}}` fill-in forms and 1-click insertion.
- **Local Watermark Remover *(opt-in)***: Cleanly removes the visible corner sparkle on downloaded, copied, or local Gemini images 100% offline via Reverse Alpha Blending.

---

## Download

Grab the latest release from [**GitHub Releases**](https://github.com/FuriousTroller/barda/releases):

- **Linux (AppImage)**: `barda-linux-x86_64.AppImage` (`chmod +x` and run)
- **Linux (Archive)**: `barda-linux-x86_64.tar.gz` (extract and run `./install-linux.sh` for app menu & icon)
- **Arch Linux / CachyOS (AUR template)**: [packaging/aur/PKGBUILD](packaging/aur/PKGBUILD) (`barda-bin`)
- **Windows**: `barda-windows-x86_64.zip` (uses built-in Edge WebView2)
- **macOS (Apple Silicon & Intel)**: `barda-macos-universal.dmg` — if unsigned Gatekeeper prompts after dragging `Barda.app` to Applications, run:
  ```bash
  xattr -cr /Applications/Barda.app
  ```

---

## Shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl + \` | Toggle **Split View** (drag to resize, `Shift` snaps `25/50/75%`, Right-click cancels) |
| `Ctrl + ,` | Open **Theme & Appearance** studio |
| `Ctrl + ;` | Open **Extensions** (Folders, Prompts, Sync, Watermark Remover) |
| `Ctrl + .` | Open **Privacy & Telemetry Blocker** (Anti-Peeking & Debloat) |
| `Ctrl + Shift + F` | Open **Chat Folders** |
| `Ctrl + Shift + P` | Open **Prompt Library** |
| `Ctrl + R` | Reload page (`Ctrl + Shift + R` hard reload) |
| `Middle-click` | Smooth **Autoscroll** *(Linux & macOS)* |
| `Esc` | Close active modal |

---

<details>
<summary><strong>Build from Source &amp; Configuration</strong></summary>

### Prerequisites (Arch Linux / CachyOS)
```bash
sudo pacman -S --needed base-devel webkit2gtk-4.1 gtk3 librsvg openssl libayatana-appindicator rustup
rustup default stable
```

### Build & Install
```bash
cargo test
cargo build --release   # output: target/release/barda (or barda.exe on Windows)
./install-linux.sh      # optional: installs GNOME .desktop entry & icon on Linux
```

### Configuration
Settings and persistent login sessions are stored automatically in your OS application config/data directory under `com.barda.desktop` (`config.json` & `webview/`). Debug builds also include `F12` (DevTools), `F8` (DOM layout dump), and `F9` (JS hot-reload).

</details>

---

## Credits

- **Watermark Remover**: Reverse Alpha Blending algorithm and alpha maps adapted from [**GargantuaX/gemini-watermark-remover**](https://github.com/GargantuaX/gemini-watermark-remover) (MIT License — © 2025 Jad, © 2024 AllenK / Kwyshell).
- Licensed under the [MIT License](LICENSE) — see [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).
