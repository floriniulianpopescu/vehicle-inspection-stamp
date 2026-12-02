//! English / Romanian for texts produced by the Rust side: the Explorer menu
//! and error messages (shown in the app, or in a message box when run from
//! the right-click menu).

use std::sync::atomic::{AtomicBool, Ordering};

static ROMANIAN: AtomicBool = AtomicBool::new(false);

pub const SUPPORTED: [&str; 2] = ["en", "ro"];

/// The language to use: the saved choice, or the system language the first time.
pub fn resolve(saved: Option<&str>) -> &'static str {
    let wanted = saved.map(str::to_owned).or_else(sys_locale::get_locale).unwrap_or_default();
    if wanted.to_lowercase().starts_with("ro") { "ro" } else { "en" }
}

pub fn set(lang: &str) {
    ROMANIAN.store(lang == "ro", Ordering::Relaxed);
}

pub fn is_ro() -> bool {
    ROMANIAN.load(Ordering::Relaxed)
}

/// `tr!("English {x}", "Română {x}", args...)`: formats the text in the current language.
#[macro_export]
macro_rules! tr {
    ($en:literal, $ro:literal $(, $arg:expr)* $(,)?) => {
        if $crate::i18n::is_ro() { format!($ro $(, $arg)*) } else { format!($en $(, $arg)*) }
    };
}
