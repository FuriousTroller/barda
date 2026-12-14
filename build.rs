fn main() {
    println!("cargo:rerun-if-changed=icons");

    let manifest = tauri_build::AppManifest::new().commands(&[
        "toggle_devtools",
        "get_ui_prefs",
        "save_ui_prefs",
        "get_linux_dmabuf_disabled",
        "set_linux_dmabuf_disabled",
        "get_fast_startup",
        "set_fast_startup",
        "reveal_last_download",
        "copy_png_to_clipboard",
        "trim_webview_memory",
        "toggle_split_view",
        "get_split_view_state",
        "set_split_ratio",
        "broadcast_split_drag",
        "save_custom_bg",
        "load_custom_bg",
        "clear_custom_bg",
        "save_dom_layout_dump",
        "hot_reload_dev_scripts",
    ]);

    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(manifest))
        .expect("failed to run tauri-build");
}
