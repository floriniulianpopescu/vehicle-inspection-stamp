//! Windows Explorer right-click menu for PNG and JPEG files.
//!
//! Writes, per user (no admin rights needed), for each of .png/.jpg/.jpeg:
//!
//! HKCU\Software\Classes\SystemFileAssociations\<ext>\shell\VehicleInspectionStamp
//!     MUIVerb     = "Apply stamp"
//!     SubCommands = ""
//!     shell\
//!         001\  MUIVerb = "Apply <stamp 1>"   command\(Default) = "<exe>" --apply <id> "%1"
//!         002\  MUIVerb = "Apply <stamp 2>"   ...
//!
//! On Windows 11 the entry appears under "Show more options" (Shift+F10),
//! like every classic, non-packaged context menu entry.

use crate::store::Config;
#[cfg(windows)]
use crate::tr;

#[cfg(windows)]
const EXTENSIONS: [&str; 3] = [".png", ".jpg", ".jpeg"];

#[cfg(windows)]
fn key(ext: &str) -> String {
    format!(r"Software\Classes\SystemFileAssociations\{ext}\shell\VehicleInspectionStamp")
}

/// Makes the registry match the config: rebuilds the menu, or removes it.
#[cfg(windows)]
pub fn sync(config: &Config) -> Result<(), String> {
    use winreg::RegKey;
    use winreg::enums::HKEY_CURRENT_USER;

    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    for ext in EXTENSIONS {
        match hkcu.delete_subkey_all(key(ext)) {
            Ok(()) => {}
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => {}
            Err(e) => return Err(tr!("Cannot clear old Explorer menu: {e}", "Nu se poate șterge vechiul meniu din Explorer: {e}")),
        }
    }
    if !config.explorer_menu || config.stamps.is_empty() {
        return Ok(());
    }

    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let exe = exe.to_string_lossy();
    let err = |e: std::io::Error| tr!("Cannot write Explorer menu: {e}", "Nu se poate scrie meniul din Explorer: {e}");

    for ext in EXTENSIONS {
        let (root, _) = hkcu.create_subkey(key(ext)).map_err(err)?;
        root.set_value("MUIVerb", &tr!("Apply stamp", "Aplică ștampila")).map_err(err)?;
        root.set_value("SubCommands", &"").map_err(err)?;
        root.set_value("Icon", &format!("\"{exe}\",0")).map_err(err)?;

        for (i, stamp) in config.stamps.iter().enumerate() {
            // Explorer orders sub-items by key name, so number them.
            let (item, _) = root
                .create_subkey(format!(r"shell\{:03}", i + 1))
                .map_err(err)?;
            // A single "&" would become a keyboard accelerator.
            item.set_value("MUIVerb", &tr!("Apply {}", "Aplică {}", stamp.name.replace('&', "&&")))
                .map_err(err)?;
            let (cmd, _) = item.create_subkey("command").map_err(err)?;
            cmd.set_value("", &format!("\"{exe}\" --apply {} \"%1\"", stamp.id))
                .map_err(err)?;
        }
    }
    Ok(())
}

#[cfg(not(windows))]
pub fn sync(_config: &Config) -> Result<(), String> {
    Ok(())
}

pub fn supported() -> bool {
    cfg!(windows)
}
