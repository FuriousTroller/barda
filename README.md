<p align="center">
  <img src="assets/mockups/hero.png" alt="Barda — Lightweight desktop client for Google Gemini" width="100%" />
</p>

<h1 align="center">Barda</h1>

<p align="center">
  <strong>A fast, lightweight, debloated desktop client for Google Gemini</strong><br/>
  Pure <strong>Rust + Tauri v2</strong> (~8 MB binary) &mdash; zero Electron, zero Node.js bloat.
</p>

<p align="center">
  <a href="https://github.com/FuriousTroller/barda/releases">Download</a> &bull;
  <a href="#features">Features</a> &bull;
  <a href="#shortcuts">Shortcuts</a> &bull;
  <a href="CHANGELOG.md">Changelog</a>
</p>

> **Disclaimer:** Barda is an independent, unofficial open-source client and is not affiliated with or endorsed by Google LLC. *Gemini* is a trademark of Google LLC.

---

## Features

### 18 Glassmorphism Themes & Custom Studio (`Ctrl + ,`)

<p align="center">
  <img src="assets/mockups/themes.png" alt="Barda Theme Studio" width="100%" />
</p>

- **18 Built-in Themes**: 3-page carousel with OLED Black, Glass Dark, Stained Green, Velvet Red, Sunset Amber, Aurora Violet, Abyssal Ocean, Catppuccin, Nord, Tokyo Night, Rosé Pine, Dracula, Gruvbox, Kanagawa, Everforest, and more.
- **Glassy Effect**: Frosted blur across floating menus, model switcher, account popup, prompt bar, and dialogs.
- **Custom Studio**: 3-color theme builder with named presets, local background wallpapers (blur & dim sliders), custom CSS, adjustable chat width (`760px` → `100%`), and custom fonts.

---

### Native Split View, Folders & Prompt Library (`Ctrl + \` · `Ctrl + ;`)

<p align="center">
  <img src="assets/mockups/split-workspace.png" alt="Barda Split View & Workspace" width="100%" />
</p>

- **Side-by-Side Split View (`Ctrl + \`)**: Run two independent Gemini chats in one window with a lag-free resizable divider (`Shift` snaps `25% / 50% / 75%`, Right-click cancels) and `0 MB` idle RAM when closed.
- **Chat Folders (`Ctrl + Shift + F`)**: Color-coded sidebar folders & subfolders, custom `▲▼` ordering, and an option to hide foldered chats from `All`.
- **Prompt Library (`Ctrl + Shift + P`)**: Save, tag, search, and reuse prompts with dynamic `{{variable}}` fill-in forms and 1-click insertion.
- **Zero-Server Sync**: Back up & restore your folders, prompts, and settings inside any private Gemini chat (`---BARDA-SYNC-V1---`) or as an offline `barda-backup.json` file.
- **Local Watermark Remover *(opt-in)***: Cleanly removes the visible corner sparkle on downloaded, copied, or local Gemini images 100% offline via Reverse Alpha Blending.

---

### Privacy, Streamer Anti-Peeking & Lightweight Core (`Ctrl + .`)

<p align="center">
  <img src="assets/mockups/privacy-architecture.png" alt="Barda Privacy & Rust Core" width="100%" />
</p>

- **Anti-Peeking (Streamer Mode)**: Replaces inactive sidebar chat & notebook titles with minimal horizontal bars until clicked, blurs your avatar, and masks your account name & email.
- **Granular Telemetry Blocker**: Blocks non-essential Google analytics/logging endpoints by default (individually toggleable) and hides clutter like *Upgrade to AI Ultra*, *Send feedback*, and *Help*.
- **Fast & Low-Overhead**: ~8 MB native binary using your OS WebView, Focus Mode to keep long threads smooth, auto memory trimming on chat switch, direct Downloads with inline **Open in Files**, and middle-click autoscroll on Linux & macOS.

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
| `Ctrl + .` | Open **Privacy & Debloat** (Anti-Peeking & Telemetry) |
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
