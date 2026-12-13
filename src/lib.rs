mod config;
mod navigation;

use config::AppConfig;
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::webview::{DownloadEvent, NewWindowResponse};
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent};
use tauri_plugin_opener::OpenerExt;

const GEMINI_URL: &str = "https://gemini.google.com";

const DEBLOAT_TELEMETRY_SCRIPT: &str = include_str!("../inject/debloat_telemetry.js");
const WATERMARK_REMOVER_SCRIPT: &str = include_str!("../inject/watermark_remover.js");
const DEVTOOLS_SHORTCUT_SCRIPT: &str = include_str!("../inject/devtools_shortcut.js");
#[cfg(debug_assertions)]
const DEV_DEBUG_SCRIPT: &str = include_str!("../inject/dev_debug.js");
const ANTI_LAG_SCRIPT: &str = include_str!("../inject/anti_lag.js");
const THEME_HUD_SCRIPT: &str = include_str!("../inject/theme_hud.js");
const ACCOUNT_FRAME_SCRIPT: &str = include_str!("../inject/account_frame.js");

pub struct AppState {
    pub config: Mutex<AppConfig>,
    pub config_path: PathBuf,
    pub last_download_path: Mutex<Option<PathBuf>>,
    pub pending_downloads: Mutex<HashMap<String, PathBuf>>,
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
    window: WebviewWindow,
    state: tauri::State<'_, AppState>,
) -> Result<bool, String> {
    if !state.devtools_allowed() {
        return Ok(false);
    }

    if window.is_devtools_open() {
        window.close_devtools();
        Ok(false)
    } else {
        window.open_devtools();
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
fn trim_webview_memory(window: WebviewWindow) -> Result<bool, String> {
    #[cfg(target_os = "linux")]
    {
        use webkit2gtk::{
            gio, glib, WebViewExt as _, WebsiteDataManagerExtManual as _, WebsiteDataTypes,
        };

        window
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
        let _ = window;
        Ok(false)
    }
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
        "[gemini-desktop] Saved DOM layout dump to {}",
        out_path.display()
    );
    Ok(out_path.display().to_string())
}

#[cfg(debug_assertions)]
#[tauri::command]
fn hot_reload_dev_scripts(window: WebviewWindow) -> Result<(), String> {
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
      window.__GEMINI_DESKTOP_ANTILAG_INSTALLED__ = false;
      window.__GEMINI_DESKTOP_WATERMARK_INSTALLED__ = false;
      window.__GEMINI_DESKTOP_HUD_INSTALLED__ = false;
      ['gd-anti-lag-style','gd-theme-layout-style','gd-hud-host','gd-focus-window-bar'].forEach(function(id){
        var el = document.getElementById(id);
        if (el && el.parentNode) el.parentNode.removeChild(el);
      });
    "#;
    window.eval(reset_js).map_err(|e| e.to_string())?;

    for file in ["watermark_remover.js", "anti_lag.js", "theme_hud.js"] {
        let script = std::fs::read_to_string(root.join(file))
            .map_err(|err| format!("failed to read inject/{file}: {err}"))?;
        window.eval(&script).map_err(|e| e.to_string())?;
    }
    eprintln!(
        "[gemini-desktop] Hot-reloaded watermark_remover.js, anti_lag.js & theme_hud.js from disk"
    );
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default().plugin(tauri_plugin_opener::init());

    #[cfg(debug_assertions)]
    let builder = builder.invoke_handler(tauri::generate_handler![
        toggle_devtools,
        get_ui_prefs,
        save_ui_prefs,
        get_linux_dmabuf_disabled,
        set_linux_dmabuf_disabled,
        reveal_last_download,
        copy_png_to_clipboard,
        trim_webview_memory,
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
        reveal_last_download,
        copy_png_to_clipboard,
        trim_webview_memory
    ]);

    builder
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
            let user_agent = app_config.user_agent.clone();

            app.manage(AppState {
                config: Mutex::new(app_config),
                config_path,
                last_download_path: Mutex::new(None),
                pending_downloads: Mutex::new(HashMap::new()),
            });

            let nav_handle = app.handle().clone();
            let new_win_handle = app.handle().clone();

            let gemini_url = GEMINI_URL
                .parse()
                .expect("GEMINI_URL constant must be a valid URL");

            let window_builder =
                WebviewWindowBuilder::new(app, "main", WebviewUrl::External(gemini_url))
                    .title("Gemini")
                    .inner_size(initial_width, initial_height)
                    .min_inner_size(480.0, 360.0)
                    .maximized(initial_maximized)
                    .data_directory(webview_data_dir)
                    .user_agent(&user_agent)
                    .initialization_script(DEBLOAT_TELEMETRY_SCRIPT)
                    .initialization_script(WATERMARK_REMOVER_SCRIPT)
                    .initialization_script(DEVTOOLS_SHORTCUT_SCRIPT)
                    .initialization_script(ANTI_LAG_SCRIPT)
                    .initialization_script(THEME_HUD_SCRIPT)
                    .initialization_script_for_all_frames(ACCOUNT_FRAME_SCRIPT);

            #[cfg(debug_assertions)]
            let window_builder = window_builder.initialization_script(DEV_DEBUG_SCRIPT);

            let window = window_builder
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
                .build()?;

            #[cfg(target_os = "linux")]
            {
                use std::sync::atomic::{AtomicU8, Ordering};
                use std::sync::Arc;
                use webkit2gtk::{
                    gio, glib, CacheModel, LoadEvent, NetworkError, SettingsExt as _,
                    WebContextExt as _, WebViewExt as _,
                };
                let _ = window.with_webview(|wv| {
                    let wk = wv.inner();
                    if let Some(ctx) = wk.context() {
                        ctx.set_cache_model(CacheModel::DocumentBrowser);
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
                WindowEvent::CloseRequested { .. } => {
                    let is_max = tracked_window.is_maximized().unwrap_or(false);
                    let scale = tracked_window.scale_factor().unwrap_or(1.0);
                    let state = event_app_handle.state::<AppState>();

                    if let Ok(mut cfg) = state.config.lock() {
                        cfg.window.maximized = is_max;
                        if !is_max {
                            if let Ok(physical_size) = tracked_window.inner_size() {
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
                                "[gemini-desktop] Failed to persist window state to {}: {err}",
                                state.config_path.display()
                            );
                        }
                    };
                }
                _ => {}
            });

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Gemini Desktop");
}

#[cfg(test)]
mod tests {
    use super::{deduplicate_download_path, sanitize_download_filename};
    use std::path::Path;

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
        let dir = std::env::temp_dir().join("gemini-desktop-rust-dl-test");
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
