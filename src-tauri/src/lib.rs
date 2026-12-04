mod explorer;
mod i18n;
mod store;

use std::path::PathBuf;

use base64::Engine;
use serde::Serialize;
use store::{Config, Stamp};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct AppState {
    stamps: Vec<Stamp>,
    explorer_menu: bool,
    recycle_originals: bool,
    explorer_supported: bool,
    data_dir: String,
    language: &'static str,
}

fn state(config: Config) -> Result<AppState, String> {
    Ok(AppState {
        language: config.language(),
        stamps: config.stamps,
        explorer_menu: config.explorer_menu,
        recycle_originals: config.recycle_originals,
        explorer_supported: explorer::supported(),
        data_dir: store::app_dir()?.to_string_lossy().into_owned(),
    })
}

/// Saves nothing itself: refreshes the Explorer menu from the saved config
/// and returns the full state for the UI.
fn synced() -> Result<AppState, String> {
    let config = store::load()?;
    explorer::sync(&config)?;
    state(config)
}

#[tauri::command]
fn get_state() -> Result<AppState, String> {
    synced()
}

#[tauri::command]
fn add_stamp(name: String, path: String, x: i64, y: i64) -> Result<AppState, String> {
    store::add_stamp(&name, &PathBuf::from(path), x, y)?;
    synced()
}

#[tauri::command]
fn update_stamp(id: String, name: String, x: i64, y: i64, scale: f64) -> Result<AppState, String> {
    store::update_stamp(&id, &name, x, y, scale)?;
    synced()
}

#[tauri::command]
fn delete_stamp(id: String) -> Result<AppState, String> {
    store::delete_stamp(&id)?;
    synced()
}

#[tauri::command]
fn move_stamp(id: String, delta: i32) -> Result<AppState, String> {
    store::move_stamp(&id, delta)?;
    synced()
}

#[tauri::command]
fn set_recycle_originals(enabled: bool) -> Result<AppState, String> {
    let mut config = store::load()?;
    config.recycle_originals = enabled;
    store::save(&config)?;
    synced()
}

#[tauri::command]
fn set_explorer_menu(enabled: bool) -> Result<AppState, String> {
    let mut config = store::load()?;
    config.explorer_menu = enabled;
    store::save(&config)?;
    synced()
}

#[tauri::command]
fn set_language(language: String) -> Result<AppState, String> {
    if !i18n::SUPPORTED.contains(&language.as_str()) {
        return Err(format!("Unsupported language: {language}"));
    }
    let mut config = store::load()?;
    config.language = Some(language);
    store::save(&config)?;
    synced() // also renames the Explorer menu entries
}

/// Applies a stamp from inside the app (same result as the Explorer menu).
#[tauri::command]
fn apply_stamp(id: String, photo: String) -> Result<String, String> {
    // Own thread: the Recycle Bin call sets up Windows COM for itself, which
    // can clash with the window's thread.
    let out = std::thread::spawn(move || store::apply_stamp(&id, &PathBuf::from(photo)))
        .join()
        .map_err(|_| "Unexpected error while stamping".to_string())??;
    Ok(out.to_string_lossy().into_owned())
}

/// Returns an image as a data URL so the UI can preview it.
#[tauri::command]
fn read_image(path: String) -> Result<String, String> {
    let bytes = std::fs::read(&path).map_err(|e| tr!("Cannot read {path}: {e}", "Nu se poate citi {path}: {e}"))?;
    let mime = if bytes.starts_with(&[0xFF, 0xD8, 0xFF]) { "image/jpeg" } else { "image/png" };
    Ok(format!(
        "data:{mime};base64,{}",
        base64::engine::general_purpose::STANDARD.encode(bytes)
    ))
}

#[tauri::command]
fn stamp_image(id: String) -> Result<String, String> {
    read_image(store::stamp_image_path(&id)?.to_string_lossy().into_owned())
}

/// `app.exe --apply <stamp id> <photo>`: what the Explorer menu runs.
/// Works without opening a window; errors are shown in a message box.
fn run_cli(args: &[String]) -> bool {
    let Some(pos) = args.iter().position(|a| a == "--apply") else {
        return false;
    };
    let result = match (args.get(pos + 1), args.get(pos + 2)) {
        (Some(id), Some(photo)) => store::apply_stamp(id, &PathBuf::from(photo)).map(|_| ()),
        _ => Err(tr!(
            "Usage: --apply <stamp id> <photo.png|jpg>",
            "Utilizare: --apply <id ștampilă> <fotografie.png|jpg>"
        )),
    };
    if let Err(message) = result {
        eprintln!("{message}");
        #[cfg(windows)]
        rfd::MessageDialog::new()
            .set_level(rfd::MessageLevel::Error)
            .set_title(tr!("Vehicle Inspection Stamp", "Ștampilă inspecție vehicul"))
            .set_description(message)
            .show();
    }
    true
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // Picks up the saved language before anything is shown.
    let _ = store::load();
    let args: Vec<String> = std::env::args().collect();
    if run_cli(&args) {
        return;
    }

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            get_state,
            add_stamp,
            update_stamp,
            delete_stamp,
            move_stamp,
            set_explorer_menu,
            set_recycle_originals,
            set_language,
            apply_stamp,
            read_image,
            stamp_image,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
