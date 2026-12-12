#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [[ -x "$SCRIPT_DIR/target/release/gemini-desktop" ]]; then
  BIN_SRC="$SCRIPT_DIR/target/release/gemini-desktop"
elif [[ -x "$SCRIPT_DIR/gemini-desktop" ]]; then
  BIN_SRC="$SCRIPT_DIR/gemini-desktop"
else
  echo "Error: Release binary not found. Run 'cargo build --release' first." >&2
  exit 1
fi

if [[ -f "$SCRIPT_DIR/icons/icon.png" ]]; then
  ICON_SRC="$SCRIPT_DIR/icons/icon.png"
elif [[ -f "$SCRIPT_DIR/gemini-desktop.png" ]]; then
  ICON_SRC="$SCRIPT_DIR/gemini-desktop.png"
else
  echo "Error: Icon file not found." >&2
  exit 1
fi

BIN_DIR="$HOME/.local/bin"
ICON_DIR="$HOME/.local/share/icons/hicolor/256x256/apps"
APP_DIR="$HOME/.local/share/applications"

install -Dm755 "$BIN_SRC" "$BIN_DIR/gemini-desktop"
install -Dm644 "$ICON_SRC" "$ICON_DIR/gemini-desktop.png"

if [[ -f "$SCRIPT_DIR/icons/128x128.png" ]]; then
  install -Dm644 "$SCRIPT_DIR/icons/128x128.png" "$HOME/.local/share/icons/hicolor/128x128/apps/gemini-desktop.png"
fi
if [[ -f "$SCRIPT_DIR/icons/32x32.png" ]]; then
  install -Dm644 "$SCRIPT_DIR/icons/32x32.png" "$HOME/.local/share/icons/hicolor/32x32/apps/gemini-desktop.png"
fi

mkdir -p "$APP_DIR"
cat > "$APP_DIR/gemini-desktop.desktop" <<EOF
[Desktop Entry]
Name=Gemini
Comment=Lightweight native desktop wrapper for Google Gemini
Exec=$BIN_DIR/gemini-desktop
Icon=gemini-desktop
Terminal=false
Type=Application
Categories=Network;Chat;Utility;
StartupNotify=true
StartupWMClass=gemini-desktop
EOF

if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "$APP_DIR" 2>/dev/null || true
fi
if command -v gtk-update-icon-cache >/dev/null 2>&1; then
  gtk-update-icon-cache -f -t "$HOME/.local/share/icons/hicolor" 2>/dev/null || true
fi

echo "Installed Gemini Desktop to $BIN_DIR/gemini-desktop"
echo "Installed GNOME desktop entry and icon (StartupWMClass=gemini-desktop)"
