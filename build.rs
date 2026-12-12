fn main() {
    println!("cargo:rerun-if-changed=icons");

    let manifest = tauri_build::AppManifest::new().commands(&[
        "toggle_devtools",
        "get_ui_prefs",
        "save_ui_prefs",
        "get_linux_dmabuf_disabled",
        "set_linux_dmabuf_disabled",
        "save_dom_layout_dump",
        "hot_reload_dev_scripts",
    ]);

    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(manifest))
        .expect("failed to run tauri-build");
}
