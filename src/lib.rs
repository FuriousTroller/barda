mod config;
mod navigation;

use config::AppConfig;
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::webview::NewWindowResponse;
use tauri::{Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent};

const GEMINI_URL: &str = "https://gemini.google.com";

const DEBLOAT_TELEMETRY_SCRIPT: &str = include_str!("../inject/debloat_telemetry.js");
const WATERMARK_REMOVER_SCRIPT: &str = include_str!("../inject/watermark_remover.js");
const DEVTOOLS_SHORTCUT_SCRIPT: &str = include_str!("../inject/devtools_shortcut.js");
const ANTI_LAG_SCRIPT: &str = include_str!("../inject/anti_lag.js");
const THEME_HUD_SCRIPT: &str = include_str!("../inject/theme_hud.js");

pub struct AppState {
    pub config: Mutex<AppConfig>,
    pub config_path: PathBuf,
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
        save_dom_layout_dump,
        hot_reload_dev_scripts
    ]);

    #[cfg(not(debug_assertions))]
    let builder = builder.invoke_handler(tauri::generate_handler![
        toggle_devtools,
        get_ui_prefs,
        save_ui_prefs,
        get_linux_dmabuf_disabled,
        set_linux_dmabuf_disabled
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

            let initial_width = app_config.window.width;
            let initial_height = app_config.window.height;
            let initial_maximized = app_config.window.maximized;
            let user_agent = app_config.user_agent.clone();

            app.manage(AppState {
                config: Mutex::new(app_config),
                config_path,
            });

            let nav_handle = app.handle().clone();
            let new_win_handle = app.handle().clone();

            let gemini_url = GEMINI_URL
                .parse()
                .expect("GEMINI_URL constant must be a valid URL");

            let window = WebviewWindowBuilder::new(app, "main", WebviewUrl::External(gemini_url))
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
                .build()?;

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
