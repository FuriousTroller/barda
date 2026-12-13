use serde::{Deserialize, Serialize};
use std::fs;
use std::path::Path;

const DEFAULT_WIDTH: f64 = 1280.0;
const DEFAULT_HEIGHT: f64 = 860.0;
const MIN_WIDTH: f64 = 480.0;
const MIN_HEIGHT: f64 = 360.0;
const MAX_DIMENSION: f64 = 16384.0;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct AppConfig {
    pub user_agent: String,
    pub devtools: bool,
    pub window: WindowState,
    #[cfg(target_os = "linux")]
    pub linux: LinuxConfig,
    /// Reserved for Phase 2 UI and Anti-Lag preferences synced from the HUD.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub ui_prefs: Option<serde_json::Value>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct WindowState {
    pub width: f64,
    pub height: f64,
    pub maximized: bool,
}

#[cfg(target_os = "linux")]
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct LinuxConfig {
    /// Set `WEBKIT_DISABLE_DMABUF_RENDERER=1` before WebView creation (helps with NVIDIA/EGL quirks).
    pub disable_dmabuf_renderer: bool,
    /// Set `WEBKIT_DISABLE_COMPOSITING_MODE=1` before WebView creation (fallback for severe GPU glitches).
    pub disable_compositing_mode: bool,
    /// Optional additional WebKitGTK/GTK environment variable overrides.
    pub env_overrides: std::collections::BTreeMap<String, String>,
}

impl Default for WindowState {
    fn default() -> Self {
        Self {
            width: DEFAULT_WIDTH,
            height: DEFAULT_HEIGHT,
            maximized: false,
        }
    }
}

impl Default for AppConfig {
    fn default() -> Self {
        Self {
            user_agent: default_user_agent().to_string(),
            devtools: false,
            window: WindowState::default(),
            #[cfg(target_os = "linux")]
            linux: LinuxConfig::default(),
            ui_prefs: None,
        }
    }
}

/// Clean OS-specific desktop Chrome User-Agent strings so Google OAuth
/// never rejects the embedded WebView as an unsupported/insecure browser.
#[cfg(target_os = "linux")]
pub fn default_user_agent() -> &'static str {
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36"
}

#[cfg(target_os = "windows")]
pub fn default_user_agent() -> &'static str {
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36"
}

#[cfg(not(any(target_os = "linux", target_os = "windows")))]
pub fn default_user_agent() -> &'static str {
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36"
}

impl AppConfig {
    pub fn load_or_create(path: &Path) -> Self {
        let mut config = if path.exists() {
            match fs::read_to_string(path) {
                Ok(raw) => match serde_json::from_str::<Self>(&raw) {
                    Ok(parsed) => parsed,
                    Err(err) => {
                        eprintln!(
                            "[gemini-desktop] Failed to parse {}: {err}. Using defaults.",
                            path.display()
                        );
                        Self::default()
                    }
                },
                Err(err) => {
                    eprintln!(
                        "[gemini-desktop] Failed to read {}: {err}. Using defaults.",
                        path.display()
                    );
                    Self::default()
                }
            }
        } else {
            let defaults = Self::default();
            if let Err(err) = defaults.save(path) {
                eprintln!(
                    "[gemini-desktop] Failed to write initial config {}: {err}",
                    path.display()
                );
            }
            defaults
        };

        config.sanitize();
        config
    }

    pub fn sanitize(&mut self) {
        if self.user_agent.trim().is_empty() {
            self.user_agent = default_user_agent().to_string();
        }
        if !self.window.width.is_finite() {
            self.window.width = DEFAULT_WIDTH;
        }
        if !self.window.height.is_finite() {
            self.window.height = DEFAULT_HEIGHT;
        }
        self.window.width = self.window.width.clamp(MIN_WIDTH, MAX_DIMENSION);
        self.window.height = self.window.height.clamp(MIN_HEIGHT, MAX_DIMENSION);
    }

    pub fn save(&self, path: &Path) -> std::io::Result<()> {
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent)?;
        }

        let payload = serde_json::to_string_pretty(self)
            .map_err(|err| std::io::Error::new(std::io::ErrorKind::InvalidData, err))?;

        let tmp_path = path.with_extension("json.tmp");
        fs::write(&tmp_path, &payload)?;
        if fs::rename(&tmp_path, path).is_err() {
            let _ = fs::remove_file(&tmp_path);
            fs::write(path, &payload)?;
        }
        Ok(())
    }
}

/// Apply Linux/WebKitGTK memory & rendering environment defaults and user overrides
/// before the WebView is constructed. Shell env vars win over `config.json` overrides,
/// which in turn win over built-in defaults.
#[cfg(target_os = "linux")]
pub fn apply_linux_env(config: &AppConfig) {
    for (key, value) in &config.linux.env_overrides {
        let key = key.trim();
        if !key.is_empty() && !key.contains('=') && std::env::var_os(key).is_none() {
            std::env::set_var(key, value);
        }
    }

    let disable_dmabuf = config.linux.disable_dmabuf_renderer
        || Path::new("/proc/driver/nvidia/version").exists();
    if disable_dmabuf && std::env::var_os("WEBKIT_DISABLE_DMABUF_RENDERER").is_none() {
        std::env::set_var("WEBKIT_DISABLE_DMABUF_RENDERER", "1");
    }

    if config.linux.disable_compositing_mode
        && std::env::var_os("WEBKIT_DISABLE_COMPOSITING_MODE").is_none()
    {
        std::env::set_var("WEBKIT_DISABLE_COMPOSITING_MODE", "1");
    }

    // Curb glibc heap fragmentation & return large freed image/Mesa buffers (>=128 KiB) to the OS,
    // tighten JavaScriptCore GC/JIT memory ceiling for SPA route switches, and cap Skia GPU worker
    // threads to avoid multiplying GL contexts/atlases on integrated GPUs.
    for (key, value) in [
        ("MALLOC_ARENA_MAX", "2"),
        ("MALLOC_MMAP_THRESHOLD_", "131072"),
        ("MALLOC_TRIM_THRESHOLD_", "131072"),
        ("JSC_forceRAMSize", "1073741824"),
        ("JSC_criticalGCMemoryThreshold", "0.6"),
        ("JSC_useFTLJIT", "false"),
        ("WEBKIT_SKIA_GPU_PAINTING_THREADS", "1"),
    ] {
        if std::env::var_os(key).is_none() {
            std::env::set_var(key, value);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::{default_user_agent, AppConfig, MIN_HEIGHT, MIN_WIDTH};
    use std::fs;

    #[test]
    fn sanitize_clamps_invalid_dimensions_and_blank_ua() {
        let mut cfg = AppConfig {
            user_agent: "   ".to_string(),
            window: super::WindowState {
                width: 10.0,
                height: f64::NAN,
                maximized: false,
            },
            ..Default::default()
        };

        cfg.sanitize();

        assert_eq!(cfg.user_agent, default_user_agent());
        assert_eq!(cfg.window.width, MIN_WIDTH);
        assert!(cfg.window.height >= MIN_HEIGHT);
    }

    #[test]
    fn save_load_and_recover_from_corrupt_json() {
        let dir = std::env::temp_dir().join("gemini-desktop-rust-config-test");
        let _ = fs::remove_dir_all(&dir);
        let path = dir.join("config.json");

        let original = AppConfig {
            devtools: true,
            window: super::WindowState {
                width: 1440.0,
                height: 900.0,
                maximized: true,
            },
            ..Default::default()
        };
        original.save(&path).expect("save should succeed");

        let loaded = AppConfig::load_or_create(&path);
        assert!(loaded.devtools);
        assert_eq!(loaded.window.width, 1440.0);
        assert_eq!(loaded.window.height, 900.0);
        assert!(loaded.window.maximized);

        // Corrupt JSON should cleanly fall back to sanitized defaults without panicking
        fs::write(&path, "{ invalid json").expect("write corrupt test file");
        let recovered = AppConfig::load_or_create(&path);
        assert!(!recovered.devtools);
        assert_eq!(recovered.user_agent, default_user_agent());

        let _ = fs::remove_dir_all(&dir);
    }

    #[cfg(target_os = "linux")]
    #[test]
    fn linux_env_applies_memory_defaults_and_respects_overrides() {
        let mut cfg = AppConfig::default();
        cfg.linux
            .env_overrides
            .insert("JSC_useFTLJIT".to_string(), "true".to_string());
        std::env::remove_var("JSC_useFTLJIT");
        std::env::remove_var("MALLOC_TRIM_THRESHOLD_");

        super::apply_linux_env(&cfg);

        assert_eq!(std::env::var("JSC_useFTLJIT").as_deref(), Ok("true"));
        assert_eq!(
            std::env::var("MALLOC_TRIM_THRESHOLD_").as_deref(),
            Ok("131072")
        );
    }
}
