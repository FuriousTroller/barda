mod config;
mod navigation;

use config::AppConfig;
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::webview::{DownloadEvent, NewWindowResponse};
use tauri::window::Color;
use tauri::{
    AppHandle, LogicalPosition, LogicalSize, Manager, Rect, Webview, WebviewBuilder, WebviewUrl,
    Window, WindowBuilder, WindowEvent,
};
use tauri_plugin_opener::OpenerExt;

// Load `/app` directly to avoid an initial 302 redirect round-trip on cold startup.
const GEMINI_URL: &str = "https://gemini.google.com/app";
const MAIN_WEBVIEW_LABEL: &str = "main";
const SPLIT_WEBVIEW_LABEL: &str = "split";
const TRAY_ID: &str = "barda-tray";

const DEBLOAT_TELEMETRY_SCRIPT: &str = include_str!("../inject/debloat_telemetry.js");
const WATERMARK_REMOVER_SCRIPT: &str = include_str!("../inject/watermark_remover.js");
const DEVTOOLS_SHORTCUT_SCRIPT: &str = include_str!("../inject/devtools_shortcut.js");
#[cfg(debug_assertions)]
const DEV_DEBUG_SCRIPT: &str = include_str!("../inject/dev_debug.js");
const ANTI_LAG_SCRIPT: &str = include_str!("../inject/anti_lag.js");
const THEME_HUD_SCRIPT: &str = include_str!("../inject/theme_hud.js");
const WORKSPACE_TOOLS_SCRIPT: &str = include_str!("../inject/workspace_tools.js");
const ACCOUNT_FRAME_SCRIPT: &str = include_str!("../inject/account_frame.js");
#[cfg(not(target_os = "windows"))]
const AUTOSCROLL_SCRIPT: &str = include_str!("../inject/autoscroll.js");

pub struct AppState {
    pub config: Mutex<AppConfig>,
    pub config_path: PathBuf,
    pub webview_data_dir: PathBuf,
    pub user_agent: String,
    pub last_download_path: Mutex<Option<PathBuf>>,
    pub pending_downloads: Mutex<HashMap<String, PathBuf>>,
    pub split_toggle_busy: AtomicBool,
    pub split_ratio: Mutex<f64>,
    pub quitting: AtomicBool,
}

impl AppState {
    fn devtools_allowed(&self) -> bool {
        if cfg!(debug_assertions) {
            return true;
        }
        self.config
            .lock()
            .map(|cfg| cfg.devtools)
            .unwrap_or(false)
    }
}

#[tauri::command]
fn toggle_devtools(
    webview: Webview,
    state: tauri::State<'_, AppState>,
) -> Result<bool, String> {
    if !state.devtools_allowed() {
        return Ok(false);
    }

    if webview.is_devtools_open() {
        webview.close_devtools();
        Ok(false)
    } else {
        webview.open_devtools();
        Ok(true)
    }
}

#[tauri::command]
fn get_ui_prefs(state: tauri::State<'_, AppState>) -> Result<Option<serde_json::Value>, String> {
    let cfg = state
        .config
        .lock()
        .map_err(|_| "failed to lock app config".to_string())?;
    Ok(cfg.ui_prefs.clone())
}

#[tauri::command]
fn save_ui_prefs(
    prefs: serde_json::Value,
    state: tauri::State<'_, AppState>,
) -> Result<(), String> {
    let mut cfg = state
        .config
        .lock()
        .map_err(|_| "failed to lock app config".to_string())?;
    cfg.ui_prefs = Some(prefs);
    cfg.save(&state.config_path)
        .map_err(|err| format!("failed to save config.json: {err}"))
}

fn custom_bg_ext_for_mime(mime: &str) -> Option<&'static str> {
    match mime.trim().to_ascii_lowercase().as_str() {
        "image/jpeg" | "image/jpg" => Some("jpg"),
        "image/png" => Some("png"),
        "image/webp" => Some("webp"),
        _ => None,
    }
}

fn broadcast_custom_bg_changed(app: &AppHandle) {
    if let Some(window) = app.get_window(MAIN_WEBVIEW_LABEL) {
        let js = "window.dispatchEvent(new CustomEvent('gd-custom-bg-changed'));";
        for wv in window.webviews() {
            let _ = wv.eval(js);
        }
    }
}

#[tauri::command]
fn save_custom_bg(
    app: AppHandle,
    data_base64: String,
    mime: String,
    state: tauri::State<'_, AppState>,
) -> Result<bool, String> {
    use base64::Engine as _;

    let ext = custom_bg_ext_for_mime(&mime)
        .ok_or_else(|| "unsupported wallpaper format (use PNG, JPG, or WebP)".to_string())?;
    if data_base64.len() > 8 * 1024 * 1024 {
        return Err("wallpaper image too large (max ~6 MiB)".to_string());
    }
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(data_base64.trim())
        .map_err(|err| format!("invalid base64 wallpaper: {err}"))?;
    let dir = state
        .config_path
        .parent()
        .ok_or_else(|| "config directory unavailable".to_string())?;
    std::fs::create_dir_all(dir)
        .map_err(|err| format!("failed to create config dir: {err}"))?;

    for old_ext in ["webp", "jpg", "png"] {
        let p = dir.join(format!("custom_bg.{old_ext}"));
        if p.exists() {
            let _ = std::fs::remove_file(p);
        }
    }

    std::fs::write(dir.join(format!("custom_bg.{ext}")), &bytes)
        .map_err(|err| format!("failed to write wallpaper: {err}"))?;
    broadcast_custom_bg_changed(&app);
    Ok(true)
}

#[tauri::command]
fn load_custom_bg(state: tauri::State<'_, AppState>) -> Result<Option<serde_json::Value>, String> {
    use base64::Engine as _;

    let Some(dir) = state.config_path.parent() else {
        return Ok(None);
    };
    for (ext, mime) in [
        ("webp", "image/webp"),
        ("jpg", "image/jpeg"),
        ("png", "image/png"),
    ] {
        let p = dir.join(format!("custom_bg.{ext}"));
        if let Ok(meta) = std::fs::metadata(&p) {
            if meta.len() > 0 && meta.len() <= 6 * 1024 * 1024 {
                if let Ok(bytes) = std::fs::read(&p) {
                    let encoded = base64::engine::general_purpose::STANDARD.encode(&bytes);
                    return Ok(Some(serde_json::json!({
                        "mime": mime,
                        "base64": encoded,
                    })));
                }
            }
        }
    }
    Ok(None)
}

#[tauri::command]
fn clear_custom_bg(app: AppHandle, state: tauri::State<'_, AppState>) -> Result<(), String> {
    if let Some(dir) = state.config_path.parent() {
        for old_ext in ["webp", "jpg", "png"] {
            let p = dir.join(format!("custom_bg.{old_ext}"));
            if p.exists() {
                let _ = std::fs::remove_file(p);
            }
        }
    }
    broadcast_custom_bg_changed(&app);
    Ok(())
}

#[tauri::command]
fn get_linux_dmabuf_disabled(state: tauri::State<'_, AppState>) -> Result<Option<bool>, String> {
    #[cfg(target_os = "linux")]
    {
        let cfg = state
            .config
            .lock()
            .map_err(|_| "failed to lock app config".to_string())?;
        Ok(Some(cfg.linux.disable_dmabuf_renderer))
    }
    #[cfg(not(target_os = "linux"))]
    {
        let _ = state;
        Ok(None)
    }
}

#[tauri::command]
fn set_linux_dmabuf_disabled(
    disabled: bool,
    state: tauri::State<'_, AppState>,
) -> Result<(), String> {
    #[cfg(target_os = "linux")]
    {
        let mut cfg = state
            .config
            .lock()
            .map_err(|_| "failed to lock app config".to_string())?;
        cfg.linux.disable_dmabuf_renderer = disabled;
        cfg.save(&state.config_path)
            .map_err(|err| format!("failed to save config.json: {err}"))
    }
    #[cfg(not(target_os = "linux"))]
    {
        let _ = (disabled, state);
        Ok(())
    }
}

#[tauri::command]
fn get_fast_startup(state: tauri::State<'_, AppState>) -> Result<bool, String> {
    let cfg = state
        .config
        .lock()
        .map_err(|_| "failed to lock app config".to_string())?;
    Ok(cfg.fast_startup)
}

#[tauri::command]
fn set_fast_startup(
    app: AppHandle,
    enabled: bool,
    state: tauri::State<'_, AppState>,
) -> Result<(), String> {
    {
        let mut cfg = state
            .config
            .lock()
            .map_err(|_| "failed to lock app config".to_string())?;
        cfg.fast_startup = enabled;
        cfg.save(&state.config_path)
            .map_err(|err| format!("failed to save config.json: {err}"))?;
    }
    sync_tray_icon(&app, enabled);
    Ok(())
}

fn wake_main_window(app: &AppHandle) {
    if let Some(window) = app.get_window(MAIN_WEBVIEW_LABEL) {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

fn persist_window_state(window: &Window, state: &AppState) {
    let is_max = window.is_maximized().unwrap_or(false);
    let scale = window.scale_factor().unwrap_or(1.0);
    if let Ok(mut cfg) = state.config.lock() {
        cfg.window.maximized = is_max;
        if !is_max {
            if let Ok(physical_size) = window.inner_size() {
                if physical_size.width > 0 && physical_size.height > 0 {
                    let logical = physical_size.to_logical::<f64>(scale);
                    cfg.window.width = logical.width;
                    cfg.window.height = logical.height;
                }
            }
        }
        cfg.sanitize();
        if let Err(err) = cfg.save(&state.config_path) {
            eprintln!(
                "[barda] Failed to persist window state to {}: {err}",
                state.config_path.display()
            );
        }
    }
}

fn sync_tray_icon(app: &AppHandle, enabled: bool) {
    if !enabled {
        let _ = app.remove_tray_by_id(TRAY_ID);
        return;
    }
    if app.tray_by_id(TRAY_ID).is_some() {
        return;
    }

    let Ok(open_item) = MenuItem::with_id(app, "tray-open", "Open Barda", true, None::<&str>) else {
        return;
    };
    let Ok(quit_item) = MenuItem::with_id(app, "tray-quit", "Quit Barda", true, None::<&str>) else {
        return;
    };
    let Ok(menu) = Menu::with_items(app, &[&open_item, &quit_item]) else {
        return;
    };

    let mut tray_builder = TrayIconBuilder::with_id(TRAY_ID)
        .tooltip("Barda")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id().as_ref() {
            "tray-open" => wake_main_window(app),
            "tray-quit" => {
                let state = app.state::<AppState>();
                state.quitting.store(true, Ordering::SeqCst);
                if let Some(window) = app.get_window(MAIN_WEBVIEW_LABEL) {
                    persist_window_state(&window, &state);
                }
                app.exit(0);
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                wake_main_window(tray.app_handle());
            }
        });

    if let Some(icon) = app.default_window_icon().cloned() {
        tray_builder = tray_builder.icon(icon);
    }
    if let Err(err) = tray_builder.build(app) {
        eprintln!("[barda] System tray unavailable (single-instance launcher wake still active): {err}");
    }
}

fn trim_window_webviews(window: &Window) {
    for wv in window.webviews() {
        let _ = trim_webview_memory(wv);
    }
}

fn resolve_downloads_dir(app: &AppHandle) -> PathBuf {
    if let Ok(dir) = app.path().download_dir() {
        return dir;
    }
    if let Ok(home) = app.path().home_dir() {
        return home.join("Downloads");
    }
    app.path()
        .app_data_dir()
        .map(|d| d.join("downloads"))
        .unwrap_or_else(|_| std::env::temp_dir())
}

fn sanitize_download_filename(suggested: &Path) -> String {
    let raw = suggested
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("")
        .trim();

    let cleaned: String = raw
        .chars()
        .filter(|c| !matches!(c, '/' | '\\' | '\0' | ':' | '*' | '?' | '"' | '<' | '>' | '|'))
        .collect();
    let cleaned = cleaned.trim_matches('.');

    if cleaned.is_empty() {
        return "gemini-image.png".to_string();
    }

    let p = Path::new(cleaned);
    if p.extension().is_none() {
        return format!("{cleaned}.png");
    }
    cleaned.to_string()
}

fn deduplicate_download_path(dir: &Path, filename: &str) -> PathBuf {
    let candidate = dir.join(filename);
    if !candidate.exists() {
        return candidate;
    }

    let path = Path::new(filename);
    let stem = path
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("gemini-image");
    let ext = path.extension().and_then(|e| e.to_str());

    for idx in 1..=999 {
        let next_name = match ext {
            Some(e) if !e.is_empty() => format!("{stem} ({idx}).{e}"),
            _ => format!("{stem} ({idx})"),
        };
        let next_path = dir.join(next_name);
        if !next_path.exists() {
            return next_path;
        }
    }
    candidate
}

#[tauri::command]
fn reveal_last_download(
    app: AppHandle,
    state: tauri::State<'_, AppState>,
) -> Result<String, String> {
    let candidate = state
        .last_download_path
        .lock()
        .ok()
        .and_then(|g| g.clone())
        .or_else(|| {
            state
                .pending_downloads
                .lock()
                .ok()
                .and_then(|g| g.values().next().cloned())
        });

    if let Some(file_path) = candidate {
        if file_path.exists() {
            if app.opener().reveal_item_in_dir(&file_path).is_ok() {
                return Ok(file_path.display().to_string());
            }
            if let Some(parent) = file_path.parent() {
                if app
                    .opener()
                    .open_path(parent.to_string_lossy().as_ref(), None::<&str>)
                    .is_ok()
                {
                    return Ok(parent.display().to_string());
                }
            }
        }
    }

    let downloads_dir = resolve_downloads_dir(&app);
    let _ = std::fs::create_dir_all(&downloads_dir);
    app.opener()
        .open_path(downloads_dir.to_string_lossy().as_ref(), None::<&str>)
        .map_err(|err| format!("failed to open downloads folder: {err}"))?;
    Ok(downloads_dir.display().to_string())
}

#[tauri::command]
async fn copy_png_to_clipboard(png_base64: String, app: AppHandle) -> Result<bool, String> {
    #[cfg(target_os = "linux")]
    {
        use base64::Engine as _;
        use gtk::gdk_pixbuf::prelude::PixbufLoaderExt as _;

        // Reject oversized payloads (> 64 MiB base64)
        if png_base64.len() > 64 * 1024 * 1024 {
            return Err("image payload too large".to_string());
        }
        let bytes = base64::engine::general_purpose::STANDARD
            .decode(png_base64.trim())
            .map_err(|err| format!("invalid base64 image: {err}"))?;

        let (tx, rx) = std::sync::mpsc::channel::<Result<(), String>>();
        app.run_on_main_thread(move || {
            let res = (|| -> Result<(), String> {
                let loader = gtk::gdk_pixbuf::PixbufLoader::new();
                loader
                    .write(&bytes)
                    .map_err(|err| format!("pixbuf write failed: {err}"))?;
                loader
                    .close()
                    .map_err(|err| format!("pixbuf close failed: {err}"))?;
                let pixbuf = loader
                    .pixbuf()
                    .ok_or_else(|| "failed to decode image into pixbuf".to_string())?;
                let clipboard = gtk::Clipboard::get(&gtk::gdk::SELECTION_CLIPBOARD);
                clipboard.set_image(&pixbuf);
                clipboard.store();
                Ok(())
            })();
            let _ = tx.send(res);
        })
        .map_err(|err| format!("failed to schedule clipboard copy on main thread: {err}"))?;

        rx.recv()
            .map_err(|_| "clipboard thread channel closed".to_string())??;
        Ok(true)
    }
    #[cfg(not(target_os = "linux"))]
    {
        let _ = (png_base64, app);
        Ok(false)
    }
}

#[tauri::command]
fn trim_webview_memory(webview: Webview) -> Result<bool, String> {
    #[cfg(target_os = "linux")]
    {
        use webkit2gtk::{
            gio, glib, WebViewExt as _, WebsiteDataManagerExtManual as _, WebsiteDataTypes,
        };

        webview
            .with_webview(|wv| {
                if let Some(dm) = wv.inner().website_data_manager() {
                    // Flush only volatile in-memory resource/image cache; preserve cookies, storage & disk cache.
                    dm.clear(
                        WebsiteDataTypes::MEMORY_CACHE,
                        glib::TimeSpan::from_seconds(0),
                        gio::Cancellable::NONE,
                        |_| {},
                    );
                }
            })
            .map_err(|err| format!("failed to access webview for memory trim: {err}"))?;
        #[cfg(target_env = "gnu")]
        unsafe {
            libc::malloc_trim(0);
        }
        Ok(true)
    }
    #[cfg(not(target_os = "linux"))]
    {
        let _ = webview;
        Ok(false)
    }
}

// Query the exact logical room of Tauri's WebviewContainer (`gtk::Fixed` on Linux Wayland, where
// `window.inner_size()` includes CSD decorations/shadows; `window.inner_size()` elsewhere).
fn webview_room_logical(window: &Window, reference: Option<&Webview>) -> (f64, f64) {
    #[cfg(target_os = "linux")]
    if let Some(wv) = reference {
        if !gtk::is_initialized_main_thread() {
            use gtk::prelude::{ObjectExt as _, WidgetExt as _};
            let (tx, rx) = std::sync::mpsc::channel::<Option<(f64, f64)>>();
            if wv
                .with_webview(move |platform_wv| {
                    let mut found = None;
                    let mut cur = platform_wv.inner().parent();
                    while let Some(w) = cur {
                        if w.is::<gtk::Fixed>() {
                            let a = w.allocation();
                            if a.width() > 1 && a.height() > 1 {
                                found = Some((a.width() as f64, a.height() as f64));
                            }
                            break;
                        }
                        cur = w.parent();
                    }
                    let _ = tx.send(found);
                })
                .is_ok()
            {
                if let Ok(Some(room)) = rx.recv() {
                    return room;
                }
            }
        }
    }
    #[cfg(not(target_os = "linux"))]
    let _ = reference;

    let scale = window.scale_factor().unwrap_or(1.0);
    window
        .inner_size()
        .ok()
        .filter(|s| s.width > 0 && s.height > 0)
        .map(|s| {
            let l = s.to_logical::<f64>(scale);
            (l.width, l.height)
        })
        .unwrap_or((1280.0, 860.0))
}

fn clamp_split_ratio(ratio: f64) -> f64 {
    if !ratio.is_finite() {
        return 0.5;
    }
    ratio.clamp(0.20, 0.80)
}

fn broadcast_split_state(window: &Window, open: bool, ratio: f64) {
    let safe_ratio = clamp_split_ratio(ratio);
    let js = format!(
        "window.dispatchEvent(new CustomEvent('gd-split-state', {{ detail: {{ open: {open}, ratio: {safe_ratio:.4} }} }}));"
    );
    for wv in window.webviews() {
        let _ = wv.eval(&js);
    }
}

fn broadcast_split_drag_to(window: &Window, skip_label: Option<&str>, active: bool, ratio: f64, snapped: bool) {
    let safe_ratio = clamp_split_ratio(ratio);
    let js = format!(
        "if (typeof window.__GD_SPLIT_DRAG__ === 'function') window.__GD_SPLIT_DRAG__({active}, {safe_ratio:.4}, {snapped});"
    );
    for wv in window.webviews() {
        if skip_label.is_some_and(|s| s == wv.label()) {
            continue;
        }
        let _ = wv.eval(&js);
    }
}

fn build_gemini_webview(
    app: &AppHandle,
    label: &str,
    data_dir: PathBuf,
    user_agent: &str,
    bg_color: Color,
    is_split_pane: bool,
) -> WebviewBuilder<tauri::Wry> {
    let nav_handle = app.clone();
    let new_win_handle = app.clone();
    let gemini_url = GEMINI_URL
        .parse()
        .expect("GEMINI_URL constant must be a valid URL");

    let mut builder = WebviewBuilder::new(label, WebviewUrl::External(gemini_url))
        .auto_resize()
        .background_color(bg_color)
        .data_directory(data_dir)
        .user_agent(user_agent);

    // Must run BEFORE `THEME_HUD_SCRIPT` so the right pane knows its side during initialization.
    if is_split_pane {
        builder = builder.initialization_script("window.__GEMINI_DESKTOP_SPLIT_PANE__ = 'right';");
    }

    builder = builder
        .initialization_script(DEBLOAT_TELEMETRY_SCRIPT)
        .initialization_script(WATERMARK_REMOVER_SCRIPT)
        .initialization_script(DEVTOOLS_SHORTCUT_SCRIPT)
        .initialization_script(ANTI_LAG_SCRIPT)
        .initialization_script(THEME_HUD_SCRIPT)
        .initialization_script(WORKSPACE_TOOLS_SCRIPT)
        .initialization_script_for_all_frames(ACCOUNT_FRAME_SCRIPT);

    #[cfg(not(target_os = "windows"))]
    {
        builder = builder.initialization_script(AUTOSCROLL_SCRIPT);
    }

    #[cfg(debug_assertions)]
    {
        builder = builder.initialization_script(DEV_DEBUG_SCRIPT);
    }

    builder
        .on_navigation(move |url| {
            if navigation::is_allowed_internal_url(url) {
                true
            } else {
                navigation::open_external(&nav_handle, url);
                false
            }
        })
        .on_new_window(move |url, _features| {
            if navigation::is_allowed_internal_url(&url) {
                NewWindowResponse::Allow
            } else {
                navigation::open_external(&new_win_handle, &url);
                NewWindowResponse::Deny
            }
        })
        .on_download(|webview, event| {
            let app_handle = webview.app_handle();
            let state = app_handle.state::<AppState>();
            match event {
                DownloadEvent::Requested { url, destination } => {
                    let downloads_dir = resolve_downloads_dir(app_handle);
                    let _ = std::fs::create_dir_all(&downloads_dir);
                    let filename = sanitize_download_filename(destination);
                    let resolved = deduplicate_download_path(&downloads_dir, &filename);
                    *destination = resolved.clone();
                    if let Ok(mut pending) = state.pending_downloads.lock() {
                        pending.insert(url.as_str().to_string(), resolved);
                    }
                    true
                }
                DownloadEvent::Finished { url, path, success } => {
                    let pending = state
                        .pending_downloads
                        .lock()
                        .ok()
                        .and_then(|mut g| g.remove(url.as_str()));
                    if success {
                        if let Some(saved_path) = path.or(pending) {
                            let file_name = saved_path
                                .file_name()
                                .and_then(|n| n.to_str())
                                .unwrap_or("image.png")
                                .to_string();
                            let dir_str = saved_path
                                .parent()
                                .map(|p| p.display().to_string())
                                .unwrap_or_default();
                            let path_str = saved_path.display().to_string();

                            if let Ok(mut last) = state.last_download_path.lock() {
                                *last = Some(saved_path);
                            }

                            let detail = serde_json::json!({
                                "path": path_str,
                                "fileName": file_name,
                                "dir": dir_str,
                            });
                            let js = format!(
                                "window.dispatchEvent(new CustomEvent('gd-download-finished', {{ detail: {detail} }}));"
                            );
                            let _ = webview.eval(&js);
                        }
                    }
                    true
                }
                _ => true,
            }
        })
}

fn configure_linux_webview(webview: &Webview) {
    #[cfg(target_os = "linux")]
    {
        use std::sync::atomic::{AtomicU8, Ordering};
        use std::sync::Arc;
        use webkit2gtk::{
            gio, glib, CacheModel, LoadEvent, NetworkError, SettingsExt as _, WebContextExt as _,
            WebViewExt as _,
        };
        let _ = webview.with_webview(|wv| {
            let wk = wv.inner();
            if let Some(ctx) = wk.context() {
                // Enable full persistent HTTP + JS bytecode disk cache so repeat cold starts skip
                // re-downloading & re-parsing Gemini's Angular bundles, while keeping back-forward
                // page cache off and flushing volatile MEMORY_CACHE on chat switch / hide.
                ctx.set_cache_model(CacheModel::WebBrowser);
            }
            if let Some(settings) = wk.settings() {
                settings.set_enable_page_cache(false);
            }

            let retry_count = Arc::new(AtomicU8::new(0));
            let retry_reset = Arc::clone(&retry_count);
            wk.connect_load_changed(move |_view, event| {
                if event == LoadEvent::Finished {
                    retry_reset.store(0, Ordering::Relaxed);
                }
            });
            wk.connect_load_failed(move |view, load_event, failing_uri, error| {
                let is_cancelled = error.matches(NetworkError::Cancelled)
                    || error.matches(gio::IOErrorEnum::Cancelled)
                    || error.message().contains("Operation was cancelled");
                if !is_cancelled {
                    return false;
                }
                let has_committed_page = view.uri().is_some_and(|u| {
                    u.starts_with("https://") && load_event != LoadEvent::Started
                });
                if !has_committed_page && retry_count.fetch_add(1, Ordering::Relaxed) < 2 {
                    let target = if failing_uri.starts_with("https://") {
                        failing_uri.to_string()
                    } else {
                        GEMINI_URL.to_string()
                    };
                    let view_clone = view.clone();
                    glib::timeout_add_local_once(
                        std::time::Duration::from_millis(600),
                        move || {
                            if !view_clone.is_loading() {
                                view_clone.load_uri(&target);
                            }
                        },
                    );
                }
                true
            });
        });
    }
    #[cfg(not(target_os = "linux"))]
    {
        let _ = webview;
    }
}

#[tauri::command]
fn get_split_view_state(
    app: AppHandle,
    state: tauri::State<'_, AppState>,
) -> serde_json::Value {
    let open = app.get_webview(SPLIT_WEBVIEW_LABEL).is_some();
    let ratio = state
        .split_ratio
        .lock()
        .map(|r| clamp_split_ratio(*r))
        .unwrap_or(0.5);
    serde_json::json!({ "open": open, "ratio": ratio })
}

#[tauri::command]
fn broadcast_split_drag(
    webview: Webview,
    app: AppHandle,
    active: bool,
    ratio: f64,
    snapped: bool,
) {
    if let Some(window) = app.get_window(MAIN_WEBVIEW_LABEL) {
        if app.get_webview(SPLIT_WEBVIEW_LABEL).is_none() && active {
            return;
        }
        broadcast_split_drag_to(&window, Some(webview.label()), active, ratio, snapped);
    }
}

#[tauri::command]
async fn set_split_ratio(
    app: AppHandle,
    state: tauri::State<'_, AppState>,
    ratio: f64,
) -> Result<f64, String> {
    let clamped = clamp_split_ratio(ratio);
    let window = app
        .get_window(MAIN_WEBVIEW_LABEL)
        .ok_or_else(|| "main window not found".to_string())?;
    let (Some(main_wv), Some(split_wv)) = (
        app.get_webview(MAIN_WEBVIEW_LABEL),
        app.get_webview(SPLIT_WEBVIEW_LABEL),
    ) else {
        broadcast_split_drag_to(&window, None, false, 0.5, false);
        return Ok(0.5);
    };

    let (room_w, room_h) = webview_room_logical(&window, Some(&main_wv));
    let min_pane = (room_w * 0.20).max(200.0).min((room_w * 0.45).max(1.0));
    let left_w = (room_w * clamped)
        .round()
        .clamp(min_pane, (room_w - min_pane).max(min_pane));
    let right_w = (room_w - left_w).max(1.0);
    let actual_ratio = if room_w > 1.0 {
        clamp_split_ratio(left_w / room_w)
    } else {
        clamped
    };

    if let Ok(mut guard) = state.split_ratio.lock() {
        *guard = actual_ratio;
    }

    let _ = main_wv.set_bounds(Rect {
        position: LogicalPosition::new(0.0, 0.0).into(),
        size: LogicalSize::new(left_w, room_h).into(),
    });
    let _ = split_wv.set_bounds(Rect {
        position: LogicalPosition::new(left_w, 0.0).into(),
        size: LogicalSize::new(right_w, room_h).into(),
    });

    broadcast_split_drag_to(&window, None, false, actual_ratio, false);
    broadcast_split_state(&window, true, actual_ratio);
    Ok(actual_ratio)
}

// Must stay `async` so `Window::add_child` runs off the UI thread and never deadlocks WebView2/GTK.
#[tauri::command]
async fn toggle_split_view(
    app: AppHandle,
    state: tauri::State<'_, AppState>,
) -> Result<bool, String> {
    if state
        .split_toggle_busy
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_err()
    {
        return Ok(app.get_webview(SPLIT_WEBVIEW_LABEL).is_some());
    }
    struct ResetBusy<'a>(&'a AtomicBool);
    impl Drop for ResetBusy<'_> {
        fn drop(&mut self) {
            self.0.store(false, Ordering::SeqCst);
        }
    }
    let _busy_guard = ResetBusy(&state.split_toggle_busy);

    let window = app
        .get_window(MAIN_WEBVIEW_LABEL)
        .ok_or_else(|| "main window not found".to_string())?;
    let main_wv = app.get_webview(MAIN_WEBVIEW_LABEL);
    let (room_w, room_h) = webview_room_logical(&window, main_wv.as_ref());

    if let Some(split) = app.get_webview(SPLIT_WEBVIEW_LABEL) {
        broadcast_split_drag_to(&window, None, false, 0.5, false);
        split
            .close()
            .map_err(|err| format!("failed to close split webview: {err}"))?;
        if let Ok(mut guard) = state.split_ratio.lock() {
            *guard = 0.5;
        }
        if let Some(main_wv) = main_wv {
            let _ = main_wv.set_bounds(Rect {
                position: LogicalPosition::new(0.0, 0.0).into(),
                size: LogicalSize::new(room_w, room_h).into(),
            });
        }
        broadcast_split_state(&window, false, 0.5);
        return Ok(false);
    }

    let left_w = (room_w / 2.0).floor().max(1.0);
    let right_w = (room_w - left_w).max(1.0);
    if let Ok(mut guard) = state.split_ratio.lock() {
        *guard = 0.5;
    }

    if let Some(main_wv) = main_wv {
        let _ = main_wv.set_bounds(Rect {
            position: LogicalPosition::new(0.0, 0.0).into(),
            size: LogicalSize::new(left_w, room_h).into(),
        });
    }

    let bg_rgba = state
        .config
        .lock()
        .map(|c| c.initial_bg_rgba())
        .unwrap_or((19, 19, 20, 255));
    let split_builder = build_gemini_webview(
        &app,
        SPLIT_WEBVIEW_LABEL,
        state.webview_data_dir.clone(),
        &state.user_agent,
        Color(bg_rgba.0, bg_rgba.1, bg_rgba.2, bg_rgba.3),
        true,
    );
    let split = window
        .add_child(
            split_builder,
            LogicalPosition::new(left_w, 0.0),
            LogicalSize::new(right_w, room_h),
        )
        .map_err(|err| format!("failed to create split webview: {err}"))?;
    configure_linux_webview(&split);
    broadcast_split_state(&window, true, 0.5);
    Ok(true)
}

#[cfg(debug_assertions)]
#[tauri::command]
fn save_dom_layout_dump(dump: serde_json::Value) -> Result<String, String> {
    let out_path = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("dom_layout_dump.json");
    let pretty = serde_json::to_string_pretty(&dump)
        .map_err(|err| format!("failed to serialize dump: {err}"))?;
    std::fs::write(&out_path, pretty)
        .map_err(|err| format!("failed to write {}: {err}", out_path.display()))?;
    eprintln!(
        "[barda] Saved DOM layout dump to {}",
        out_path.display()
    );
    Ok(out_path.display().to_string())
}

#[cfg(debug_assertions)]
#[tauri::command]
fn hot_reload_dev_scripts(webview: Webview) -> Result<(), String> {
    let root = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("inject");
    let reset_js = r#"
      if (typeof window.__GEMINI_DESKTOP_HUD_CLEANUP__ === 'function') {
        try { window.__GEMINI_DESKTOP_HUD_CLEANUP__(); } catch (_) {}
      }
      if (typeof window.__GEMINI_DESKTOP_ANTILAG_CLEANUP__ === 'function') {
        try { window.__GEMINI_DESKTOP_ANTILAG_CLEANUP__(); } catch (_) {}
      }
      if (typeof window.__GEMINI_DESKTOP_WATERMARK_CLEANUP__ === 'function') {
        try { window.__GEMINI_DESKTOP_WATERMARK_CLEANUP__(); } catch (_) {}
      }
      if (typeof window.__GEMINI_DESKTOP_WORKSPACE_CLEANUP__ === 'function') {
        try { window.__GEMINI_DESKTOP_WORKSPACE_CLEANUP__(); } catch (_) {}
      }
      if (typeof window.__GEMINI_DESKTOP_DEV_DEBUG_CLEANUP__ === 'function') {
        try { window.__GEMINI_DESKTOP_DEV_DEBUG_CLEANUP__(); } catch (_) {}
      }
      window.__GEMINI_DESKTOP_ANTILAG_INSTALLED__ = false;
      window.__GEMINI_DESKTOP_WATERMARK_INSTALLED__ = false;
      window.__GEMINI_DESKTOP_HUD_INSTALLED__ = false;
      window.__GEMINI_DESKTOP_WORKSPACE_INSTALLED__ = false;
      window.__GEMINI_DESKTOP_DEV_DEBUG_HOOK__ = false;
      ['gd-anti-lag-style','gd-theme-layout-style','gd-custom-user-css','gd-custom-bg-layer','gd-hud-host','gd-workspace-host','gd-workspace-page-style','gd-sidebar-folders-section','gd-barda-sync-panel','gd-import-memory-subhead','gd-first-run-sync-btn','gd-focus-window-bar'].forEach(function(id){
        var el = document.getElementById(id);
        if (el && el.parentNode) el.parentNode.removeChild(el);
      });
    "#;

    let mut scripts = Vec::with_capacity(5);
    for file in [
        "watermark_remover.js",
        "anti_lag.js",
        "theme_hud.js",
        "workspace_tools.js",
        "dev_debug.js",
    ] {
        let script = std::fs::read_to_string(root.join(file))
            .map_err(|err| format!("failed to read inject/{file}: {err}"))?;
        scripts.push(script);
    }

    for target in webview.window().webviews() {
        target.eval(reset_js).map_err(|e| e.to_string())?;
        for script in &scripts {
            target.eval(script).map_err(|e| e.to_string())?;
        }
    }
    eprintln!(
        "[barda] Hot-reloaded watermark_remover.js, anti_lag.js, theme_hud.js, workspace_tools.js & dev_debug.js across all panes"
    );
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default().plugin(tauri_plugin_opener::init());

    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    let builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
        wake_main_window(app);
    }));

    #[cfg(debug_assertions)]
    let builder = builder.invoke_handler(tauri::generate_handler![
        toggle_devtools,
        get_ui_prefs,
        save_ui_prefs,
        get_linux_dmabuf_disabled,
        set_linux_dmabuf_disabled,
        get_fast_startup,
        set_fast_startup,
        reveal_last_download,
        copy_png_to_clipboard,
        trim_webview_memory,
        toggle_split_view,
        get_split_view_state,
        set_split_ratio,
        broadcast_split_drag,
        save_custom_bg,
        load_custom_bg,
        clear_custom_bg,
        save_dom_layout_dump,
        hot_reload_dev_scripts
    ]);

    #[cfg(not(debug_assertions))]
    let builder = builder.invoke_handler(tauri::generate_handler![
        toggle_devtools,
        get_ui_prefs,
        save_ui_prefs,
        get_linux_dmabuf_disabled,
        set_linux_dmabuf_disabled,
        get_fast_startup,
        set_fast_startup,
        reveal_last_download,
        copy_png_to_clipboard,
        trim_webview_memory,
        toggle_split_view,
        get_split_view_state,
        set_split_ratio,
        broadcast_split_drag,
        save_custom_bg,
        load_custom_bg,
        clear_custom_bg
    ]);

    let app = builder
        .setup(|app| {
            let config_dir = app.path().app_config_dir()?;
            let data_dir = app.path().app_data_dir()?;

            let config_path = config_dir.join("config.json");
            let webview_data_dir = data_dir.join("webview");
            std::fs::create_dir_all(&webview_data_dir)?;

            let app_config = AppConfig::load_or_create(&config_path);

            #[cfg(target_os = "linux")]
            config::apply_linux_env(&app_config);

            #[cfg(target_os = "linux")]
            if gtk::is_initialized_main_thread() {
                let mut mp = webkit2gtk::MemoryPressureSettings::new();
                mp.set_memory_limit(128);
                mp.set_conservative_threshold(0.5);
                mp.set_strict_threshold(0.75);
                mp.set_kill_threshold(0.0);
                mp.set_poll_interval(15.0);
                webkit2gtk::WebsiteDataManager::set_memory_pressure_settings(&mut mp);
            }

            let initial_width = app_config.window.width;
            let initial_height = app_config.window.height;
            let initial_maximized = app_config.window.maximized;
            let initial_fast_startup = app_config.fast_startup;
            let bg_rgba = app_config.initial_bg_rgba();
            let bg_color = Color(bg_rgba.0, bg_rgba.1, bg_rgba.2, bg_rgba.3);
            let user_agent = app_config.user_agent.clone();

            app.manage(AppState {
                config: Mutex::new(app_config),
                config_path,
                webview_data_dir: webview_data_dir.clone(),
                user_agent: user_agent.clone(),
                last_download_path: Mutex::new(None),
                pending_downloads: Mutex::new(HashMap::new()),
                split_toggle_busy: AtomicBool::new(false),
                split_ratio: Mutex::new(0.5),
                quitting: AtomicBool::new(false),
            });

            let window = WindowBuilder::new(app, MAIN_WEBVIEW_LABEL)
                .title("Barda")
                .background_color(bg_color)
                .inner_size(initial_width, initial_height)
                .min_inner_size(480.0, 360.0)
                .maximized(initial_maximized)
                .build()?;

            let (start_w, start_h) = webview_room_logical(&window, None);
            let main_builder = build_gemini_webview(
                app.handle(),
                MAIN_WEBVIEW_LABEL,
                webview_data_dir,
                &user_agent,
                bg_color,
                false,
            );
            let main_webview = window.add_child(
                main_builder,
                LogicalPosition::new(0.0, 0.0),
                LogicalSize::new(start_w, start_h),
            )?;
            configure_linux_webview(&main_webview);

            if initial_fast_startup {
                sync_tray_icon(app.handle(), true);
            }

            let tracked_window = window.clone();
            let event_app_handle = app.handle().clone();

            window.on_window_event(move |event| match event {
                WindowEvent::Resized(physical_size) => {
                    let is_max = tracked_window.is_maximized().unwrap_or(false);
                    let scale = tracked_window.scale_factor().unwrap_or(1.0);
                    let state = event_app_handle.state::<AppState>();

                    if let Ok(mut cfg) = state.config.lock() {
                        cfg.window.maximized = is_max;
                        if !is_max && physical_size.width > 0 && physical_size.height > 0 {
                            let logical = physical_size.to_logical::<f64>(scale);
                            cfg.window.width = logical.width;
                            cfg.window.height = logical.height;
                            cfg.sanitize();
                        }
                    };
                }
                WindowEvent::CloseRequested { api, .. } => {
                    let state = event_app_handle.state::<AppState>();
                    persist_window_state(&tracked_window, &state);

                    let keep_in_tray = !state.quitting.load(Ordering::SeqCst)
                        && state
                            .config
                            .lock()
                            .map(|cfg| cfg.fast_startup)
                            .unwrap_or(false);
                    if keep_in_tray {
                        api.prevent_close();
                        sync_tray_icon(&event_app_handle, true);
                        let _ = tracked_window.hide();
                        trim_window_webviews(&tracked_window);
                    }
                }
                _ => {}
            });

            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building Barda");

    app.run(|app_handle, event| {
        #[cfg(target_os = "macos")]
        if let tauri::RunEvent::Reopen {
            has_visible_windows,
            ..
        } = event
        {
            if !has_visible_windows {
                wake_main_window(app_handle);
            }
        }
        #[cfg(not(target_os = "macos"))]
        let _ = (app_handle, event);
    });
}

#[cfg(test)]
mod tests {
    use super::{
        clamp_split_ratio, custom_bg_ext_for_mime, deduplicate_download_path,
        sanitize_download_filename,
    };
    use std::path::Path;

    #[test]
    fn custom_bg_mime_validation() {
        assert_eq!(custom_bg_ext_for_mime("image/jpeg"), Some("jpg"));
        assert_eq!(custom_bg_ext_for_mime("IMAGE/PNG"), Some("png"));
        assert_eq!(custom_bg_ext_for_mime("image/webp"), Some("webp"));
        assert_eq!(custom_bg_ext_for_mime("image/svg+xml"), None);
        assert_eq!(custom_bg_ext_for_mime("text/html"), None);
    }

    #[test]
    fn split_ratio_clamps_bounds_and_non_finite() {
        assert_eq!(clamp_split_ratio(0.5), 0.5);
        assert_eq!(clamp_split_ratio(0.25), 0.25);
        assert_eq!(clamp_split_ratio(0.75), 0.75);
        assert_eq!(clamp_split_ratio(0.05), 0.20);
        assert_eq!(clamp_split_ratio(0.95), 0.80);
        assert_eq!(clamp_split_ratio(f64::NAN), 0.5);
        assert_eq!(clamp_split_ratio(f64::INFINITY), 0.5);
    }

    #[test]
    fn download_filename_sanitizes_and_adds_extension() {
        assert_eq!(sanitize_download_filename(Path::new("")), "gemini-image.png");
        assert_eq!(
            sanitize_download_filename(Path::new("blob-uuid-1234")),
            "blob-uuid-1234.png"
        );
        assert_eq!(
            sanitize_download_filename(Path::new("Gemini_Generated_Image.png")),
            "Gemini_Generated_Image.png"
        );
        assert_eq!(
            sanitize_download_filename(Path::new("bad:name*?.jpg")),
            "badname.jpg"
        );
    }

    #[test]
    fn download_path_deduplicates_existing_files() {
        let dir = std::env::temp_dir().join("barda-dl-test");
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).expect("create temp test dir");

        let first = deduplicate_download_path(&dir, "photo.png");
        assert_eq!(first, dir.join("photo.png"));
        std::fs::write(&first, b"test").expect("write first");

        let second = deduplicate_download_path(&dir, "photo.png");
        assert_eq!(second, dir.join("photo (1).png"));

        let _ = std::fs::remove_dir_all(&dir);
    }
}
