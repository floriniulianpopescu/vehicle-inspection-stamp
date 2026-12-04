//! Persistent storage of stamps and the image compositing logic.
//!
//! Everything lives in `<data dir>/VehicleInspectionStamp/`
//! (on Windows: `%APPDATA%\VehicleInspectionStamp\`):
//!   - `config.json`      list of stamps + settings
//!   - `stamps/<id>.png`  a private copy of every stamp image
//!
//! The same code is used by the GUI and by the `--apply` command that the
//! Explorer context menu runs, so both always see the same stamps.

use std::fs;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

use crate::{i18n, tr};

pub const APP_DIR_NAME: &str = "VehicleInspectionStamp";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Stamp {
    pub id: String,
    pub name: String,
    /// Left edge of the stamp on the photo, in photo pixels.
    pub x: i64,
    /// Top edge of the stamp on the photo, in photo pixels.
    pub y: i64,
    /// Size of the stamp image, informational (filled when the stamp is added).
    #[serde(default)]
    pub width: u32,
    #[serde(default)]
    pub height: u32,
    /// Size on the photo, in percent of the stamp image's own size (100 = as is).
    #[serde(default = "default_scale")]
    pub scale: f64,
}

pub const MIN_SCALE: f64 = 1.0;
pub const MAX_SCALE: f64 = 1000.0;

fn default_scale() -> f64 {
    100.0
}

impl Stamp {
    /// Size of the stamp once scaled, in photo pixels (at least 1×1).
    pub fn scaled_size(&self, width: u32, height: u32) -> (u32, u32) {
        let f = self.scale / 100.0;
        let w = (width as f64 * f).round().max(1.0) as u32;
        let h = (height as f64 * f).round().max(1.0) as u32;
        (w, h)
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Config {
    #[serde(default)]
    pub stamps: Vec<Stamp>,
    /// Whether the "Apply stamp" submenu should be present in Explorer.
    #[serde(default = "default_true")]
    pub explorer_menu: bool,
    /// "en" or "ro"; unset until chosen, then the system language is used.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub language: Option<String>,
    /// After stamping, move the original photo to the Recycle Bin and give
    /// the stamped copy its name.
    #[serde(default = "default_true")]
    pub recycle_originals: bool,
}

impl Config {
    pub fn language(&self) -> &'static str {
        i18n::resolve(self.language.as_deref())
    }
}

fn default_true() -> bool {
    true
}

impl Default for Config {
    fn default() -> Self {
        Self {
            stamps: Vec::new(),
            explorer_menu: true,
            language: None,
            recycle_originals: true,
        }
    }
}

pub fn app_dir() -> Result<PathBuf, String> {
    let base = dirs::data_dir().ok_or_else(|| tr!("Cannot find the user data folder", "Nu se găsește dosarul de date al utilizatorului"))?;
    let dir = base.join(APP_DIR_NAME);
    fs::create_dir_all(dir.join("stamps")).map_err(|e| tr!("Cannot create {}: {e}", "Nu se poate crea {}: {e}", dir.display()))?;
    Ok(dir)
}

fn config_path() -> Result<PathBuf, String> {
    Ok(app_dir()?.join("config.json"))
}

pub fn stamp_image_path(id: &str) -> Result<PathBuf, String> {
    Ok(app_dir()?.join("stamps").join(format!("{id}.png")))
}

pub fn load() -> Result<Config, String> {
    let path = config_path()?;
    let config = if path.exists() {
        let text = fs::read_to_string(&path)
            .map_err(|e| tr!("Cannot read {}: {e}", "Nu se poate citi {}: {e}", path.display()))?;
        serde_json::from_str::<Config>(&text)
            .map_err(|e| tr!("{} is corrupted: {e}", "{} este deteriorat: {e}", path.display()))?
    } else {
        Config::default()
    };
    i18n::set(config.language());
    Ok(config)
}

pub fn save(config: &Config) -> Result<(), String> {
    let path = config_path()?;
    let tmp = path.with_extension("json.tmp");
    let text = serde_json::to_string_pretty(config).map_err(|e| e.to_string())?;
    fs::write(&tmp, text).map_err(|e| tr!("Cannot write {}: {e}", "Nu se poate scrie {}: {e}", tmp.display()))?;
    fs::rename(&tmp, &path).map_err(|e| tr!("Cannot write {}: {e}", "Nu se poate scrie {}: {e}", path.display()))
}

/// Copies `source` into the app folder and registers it as a new stamp.
pub fn add_stamp(name: &str, source: &Path, x: i64, y: i64) -> Result<Stamp, String> {
    let img = image::open(source).map_err(|e| tr!("{} is not a valid PNG: {e}", "{} nu este un PNG valid: {e}", source.display()))?;
    let id = uuid::Uuid::new_v4().simple().to_string()[..12].to_string();
    let dest = stamp_image_path(&id)?;
    img.save_with_format(&dest, image::ImageFormat::Png)
        .map_err(|e| tr!("Cannot save stamp image: {e}", "Nu se poate salva imaginea ștampilei: {e}"))?;

    let stamp = Stamp {
        id,
        name: clean_name(name, source),
        x,
        y,
        width: img.width(),
        height: img.height(),
        scale: 100.0,
    };
    let mut config = load()?;
    config.stamps.push(stamp.clone());
    save(&config)?;
    Ok(stamp)
}

pub fn update_stamp(id: &str, name: &str, x: i64, y: i64, scale: f64) -> Result<Stamp, String> {
    if !(MIN_SCALE..=MAX_SCALE).contains(&scale) {
        return Err(tr!(
            "Size must be between {MIN_SCALE}% and {MAX_SCALE}%",
            "Dimensiunea trebuie să fie între {MIN_SCALE}% și {MAX_SCALE}%"
        ));
    }
    let mut config = load()?;
    let stamp = config
        .stamps
        .iter_mut()
        .find(|s| s.id == id)
        .ok_or_else(|| tr!("Stamp not found", "Ștampila nu a fost găsită"))?;
    let name = name.trim();
    if !name.is_empty() {
        stamp.name = name.to_string();
    }
    stamp.x = x;
    stamp.y = y;
    stamp.scale = scale;
    let updated = stamp.clone();
    save(&config)?;
    Ok(updated)
}

pub fn delete_stamp(id: &str) -> Result<(), String> {
    let mut config = load()?;
    config.stamps.retain(|s| s.id != id);
    save(&config)?;
    let _ = fs::remove_file(stamp_image_path(id)?);
    Ok(())
}

pub fn move_stamp(id: &str, delta: i32) -> Result<(), String> {
    let mut config = load()?;
    let Some(i) = config.stamps.iter().position(|s| s.id == id) else {
        return Err(tr!("Stamp not found", "Ștampila nu a fost găsită"));
    };
    let j = i as i64 + delta as i64;
    if j >= 0 && (j as usize) < config.stamps.len() {
        config.stamps.swap(i, j as usize);
        save(&config)?;
    }
    Ok(())
}

fn clean_name(name: &str, source: &Path) -> String {
    let name = name.trim();
    if !name.is_empty() {
        return name.to_string();
    }
    source
        .file_stem()
        .map(|s| s.to_string_lossy().into_owned())
        .unwrap_or_else(|| tr!("Stamp", "Ștampilă"))
}

/// Puts the stamp on a copy of `photo`.
///
/// The copy is first written next to the original, named the Windows way:
/// `car.png` -> `car (1).png`, `car (2).png`, ... The original is never
/// modified. Then, if `recycle_originals` is on, the original goes to the
/// Recycle Bin and the stamped copy is renamed to the original's name.
/// Returns the final path of the stamped photo.
pub fn apply_stamp(stamp_id: &str, photo: &Path) -> Result<PathBuf, String> {
    let config = load()?;
    let stamp = config
        .stamps
        .iter()
        .find(|s| s.id == stamp_id)
        .ok_or_else(|| {
            tr!(
                "This stamp no longer exists. Open the app to refresh the menu.",
                "Această ștampilă nu mai există. Deschideți aplicația pentru a actualiza meniul."
            )
        })?;

    let mut stamp_img = image::open(stamp_image_path(&stamp.id)?)
        .map_err(|e| tr!("Cannot open stamp image: {e}", "Nu se poate deschide imaginea ștampilei: {e}"))?
        .to_rgba8();
    let (w, h) = stamp.scaled_size(stamp_img.width(), stamp_img.height());
    if (w, h) != stamp_img.dimensions() {
        // Lanczos keeps edges and text sharp when shrinking or enlarging.
        stamp_img = image::imageops::resize(&stamp_img, w, h, image::imageops::FilterType::Lanczos3);
    }
    let mut photo_img = open_photo(photo)
        .map_err(|e| tr!("Cannot open {}: {e}", "Nu se poate deschide {}: {e}", photo.display()))?
        .to_rgba8();

    // Alpha-blends the stamp; parts outside the photo are clipped.
    image::imageops::overlay(&mut photo_img, &stamp_img, stamp.x, stamp.y);

    let out = next_free_name(photo);
    if let Err(e) = save_photo(photo_img, &out) {
        let _ = fs::remove_file(&out); // don't leave a half-written file behind
        return Err(tr!("Cannot write {}: {e}", "Nu se poate scrie {}: {e}", out.display()));
    }

    if !config.recycle_originals {
        return Ok(out);
    }
    // Only now that the stamped copy is safely on disk.
    if let Err(e) = trash::delete(photo) {
        return Err(tr!(
            "The stamped photo was saved as {}, but the original could not be moved to the Recycle Bin: {e}",
            "Fotografia cu ștampilă a fost salvată ca {}, dar originalul nu a putut fi mutat în Coșul de reciclare: {e}",
            file_name(&out)
        ));
    }
    // The original's name is free now. If the rename fails, the stamped
    // photo simply keeps its "(1)" name.
    match fs::rename(&out, photo) {
        Ok(()) => Ok(photo.to_path_buf()),
        Err(_) => Ok(out),
    }
}

fn file_name(path: &Path) -> String {
    path.file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_else(|| path.display().to_string())
}

/// Opens a PNG or JPEG photo. Phone/camera JPEGs are often stored sideways
/// with an EXIF "orientation" tag; it's applied here so the stamp lands where
/// it appears in the preview and in Explorer.
fn open_photo(path: &Path) -> image::ImageResult<image::DynamicImage> {
    use image::ImageDecoder;
    let mut decoder = image::ImageReader::open(path)?
        .with_guessed_format()?
        .into_decoder()?;
    let orientation = decoder.orientation()?;
    let mut img = image::DynamicImage::from_decoder(decoder)?;
    img.apply_orientation(orientation);
    Ok(img)
}

/// Saves in the same format as the file extension (JPEG for .jpg/.jpeg).
fn save_photo(img: image::RgbaImage, out: &Path) -> image::ImageResult<()> {
    let is_jpeg = out
        .extension()
        .map(|e| e.eq_ignore_ascii_case("jpg") || e.eq_ignore_ascii_case("jpeg"))
        .unwrap_or(false);
    if is_jpeg {
        // JPEG has no transparency; quality 95 keeps the stamp crisp.
        let rgb = image::DynamicImage::ImageRgba8(img).to_rgb8();
        let file = std::io::BufWriter::new(fs::File::create(out)?);
        image::codecs::jpeg::JpegEncoder::new_with_quality(file, 95).encode_image(&rgb)
    } else {
        img.save_with_format(out, image::ImageFormat::Png)
    }
}

fn next_free_name(original: &Path) -> PathBuf {
    let dir = original.parent().unwrap_or(Path::new("."));
    let stem = original
        .file_stem()
        .map(|s| s.to_string_lossy().into_owned())
        .unwrap_or_else(|| "photo".into());
    let ext = original
        .extension()
        .map(|e| e.to_string_lossy().into_owned())
        .unwrap_or_else(|| "png".into());
    (1..)
        .map(|n| dir.join(format!("{stem} ({n}).{ext}")))
        .find(|p| !p.exists())
        .expect("infinite iterator")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn scaled_size_rounds_and_never_hits_zero() {
        let mut s = Stamp { id: "a".into(), name: "a".into(), x: 0, y: 0, width: 200, height: 100, scale: 50.0 };
        assert_eq!(s.scaled_size(200, 100), (100, 50));
        s.scale = 150.0;
        assert_eq!(s.scaled_size(200, 100), (300, 150));
        s.scale = 1.0;
        assert_eq!(s.scaled_size(50, 30), (1, 1));
    }

    #[test]
    fn numbering_skips_existing_files() {
        let dir = std::env::temp_dir().join(format!("vis-test-{}", uuid::Uuid::new_v4()));
        fs::create_dir_all(&dir).unwrap();
        let photo = dir.join("car.png");
        fs::write(&photo, b"x").unwrap();
        assert_eq!(next_free_name(&photo), dir.join("car (1).png"));
        fs::write(dir.join("car (1).png"), b"x").unwrap();
        assert_eq!(next_free_name(&photo), dir.join("car (2).png"));
        fs::remove_dir_all(dir).unwrap();
    }
}
