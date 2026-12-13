#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    // Tune glibc malloc for the host process before Tauri/GTK spawns threads
    // (MALLOC_* env vars are only read before main(), so they only affect child WebKit processes).
    #[cfg(all(target_os = "linux", target_env = "gnu"))]
    {
        if std::env::var_os("MALLOC_ARENA_MAX").is_none() {
            unsafe { libc::mallopt(libc::M_ARENA_MAX, 2) };
        }
        if std::env::var_os("MALLOC_MMAP_THRESHOLD_").is_none() {
            unsafe { libc::mallopt(libc::M_MMAP_THRESHOLD, 128 * 1024) };
        }
        if std::env::var_os("MALLOC_TRIM_THRESHOLD_").is_none() {
            unsafe { libc::mallopt(libc::M_TRIM_THRESHOLD, 128 * 1024) };
        }
    }

    gemini_debloated_lib::run();
}
