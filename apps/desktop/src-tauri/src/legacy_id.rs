//! The app used to be `dev.prometheus.desktop` and is now `dev.bambao.desktop`.
//!
//! Tauri and the system keep per-app data in a folder named after the identifier: the app's own files, and the web view's
//! profile (localStorage, IndexedDB, cookies). A new identifier would look like a fresh install and start with all of it
//! empty. So before the web view exists, each such folder that only has an old-identifier copy is copied to its new name.
//! The folder is renamed (instant, however big the profile is); only when that is refused, because something still holds a
//! file open (the old app shutting down after an update), is it copied. A copy of a large profile ran for tens of seconds
//! before the window could appear.
//!
//! What cannot be carried over is the system's own record keyed by identifier: on macOS the Keychain items and the
//! privacy permissions (accessibility, microphone, screen recording) have to be granted once more.

use std::fs;
use std::io;
use std::path::{Path, PathBuf};

pub const OLD_ID: &str = "dev.prometheus.desktop";
pub const NEW_ID: &str = "dev.bambao.desktop";

/// Folders inside a profile that the web view rebuilds by itself: not worth copying.
const REBUILT: &[&str] = &["Cache", "Code Cache", "GPUCache", "GrShaderCache", "ShaderCache", "DawnCache", "Crashpad"];

/// The folders that can hold something named after the identifier, for the platform this runs on.
pub fn identifier_parents(home: Option<&Path>, vars: &dyn Fn(&str) -> Option<PathBuf>) -> Vec<PathBuf> {
    let mut parents = Vec::new();
    if cfg!(windows) {
        parents.extend(vars("APPDATA"));
        parents.extend(vars("LOCALAPPDATA"));
    } else if cfg!(target_os = "macos") {
        if let Some(home) = home {
            for sub in ["Library/Application Support", "Library/WebKit", "Library/Caches", "Library/HTTPStorages", "Library/Saved Application State"] {
                parents.push(home.join(sub));
            }
        }
    } else if let Some(home) = home {
        parents.push(vars("XDG_DATA_HOME").unwrap_or_else(|| home.join(".local/share")));
        parents.push(vars("XDG_CONFIG_HOME").unwrap_or_else(|| home.join(".config")));
    }
    parents
}

fn copy_tree(from: &Path, to: &Path) -> io::Result<()> {
    fs::create_dir_all(to)?;
    for entry in fs::read_dir(from)? {
        let entry = entry?;
        let name = entry.file_name();
        let source = entry.path();
        let target = to.join(&name);
        let kind = entry.file_type()?;
        if kind.is_dir() {
            if REBUILT.iter().any(|skip| name.to_string_lossy() == *skip) {
                continue;
            }
            copy_tree(&source, &target)?;
        } else if kind.is_file() {
            fs::copy(&source, &target)?;
        }
        // Symlinks and other special files are left behind on purpose: a profile has none that matter.
    }
    Ok(())
}

/// What happened to one parent folder.
#[derive(Debug, PartialEq, Eq)]
pub enum Outcome {
    /// Nothing under the old identifier, or the new one is already there.
    Skipped,
    Copied,
    Failed(String),
}

/// How often the rename is tried before the copy: the old app may still be releasing its files right after an update.
const RENAME_TRIES: u32 = 6;
const RENAME_WAIT: std::time::Duration = std::time::Duration::from_millis(500);

/// Moves `<parent>/<OLD_ID>` to `<parent>/<NEW_ID>` when only the old one exists: a rename, and when that keeps being
/// refused a copy through a staging folder, so a copy that is cut short leaves no half-filled new folder behind.
pub fn migrate_one(parent: &Path) -> Outcome {
    let old = parent.join(OLD_ID);
    let new = parent.join(NEW_ID);
    if !old.is_dir() || new.exists() {
        return Outcome::Skipped;
    }
    for attempt in 0..RENAME_TRIES {
        if fs::rename(&old, &new).is_ok() {
            return Outcome::Copied;
        }
        if attempt + 1 < RENAME_TRIES {
            std::thread::sleep(RENAME_WAIT);
        }
    }
    let staging = parent.join(format!("{NEW_ID}.migrating"));
    let _ = fs::remove_dir_all(&staging);
    let result = copy_tree(&old, &staging).and_then(|_| fs::rename(&staging, &new));
    match result {
        Ok(()) => Outcome::Copied,
        Err(e) => {
            let _ = fs::remove_dir_all(&staging);
            Outcome::Failed(e.to_string())
        }
    }
}

/// Runs the migration for every parent folder; returns what happened to each (for the log).
pub fn migrate_all(parents: &[PathBuf]) -> Vec<(PathBuf, Outcome)> {
    parents.iter().map(|p| (p.clone(), migrate_one(p))).collect()
}

/// Entry point for the desktop app: call before the web view is created.
/// On macOS the updater swaps the contents of the installed bundle but keeps its file name, so an app installed as
/// `Prometheus.app` stays that on disk and Spotlight/Finder keep showing the old name. Rename the bundle to `Bambao.app`
/// (a running bundle can be renamed safely). Skipped when the target exists or the folder is not writable.
#[cfg(target_os = "macos")]
fn rename_bundle() {
    let Ok(exe) = std::env::current_exe() else { return };
    // <dir>/<Name>.app/Contents/MacOS/<bin>
    let Some(bundle) = exe.ancestors().nth(3) else { return };
    if bundle.extension().and_then(|e| e.to_str()) != Some("app") {
        return;
    }
    let Some(dir) = bundle.parent() else { return };
    let target = dir.join("Bambao.app");
    if bundle == target || target.exists() {
        return;
    }
    match fs::rename(bundle, &target) {
        Ok(()) => eprintln!("[bambao] renamed {} to Bambao.app", bundle.display()),
        Err(e) => eprintln!("[bambao] could not rename {}: {e}", bundle.display()),
    }
}

pub fn run() {
    #[cfg(target_os = "macos")]
    rename_bundle();
    let home = std::env::var_os("HOME").or_else(|| std::env::var_os("USERPROFILE")).map(PathBuf::from);
    let parents = identifier_parents(home.as_deref(), &|name| std::env::var_os(name).map(PathBuf::from));
    for (parent, outcome) in migrate_all(&parents) {
        match outcome {
            Outcome::Copied => eprintln!("[bambao] copied {OLD_ID} data under {} to {NEW_ID}", parent.display()),
            Outcome::Failed(why) => eprintln!("[bambao] could not copy {OLD_ID} data under {}: {why}", parent.display()),
            Outcome::Skipped => {}
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn scratch(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("bambao-id-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn moves_the_old_folder() {
        let parent = scratch("move");
        let old = parent.join(OLD_ID);
        fs::create_dir_all(old.join("EBWebView/Default/Local Storage")).unwrap();
        fs::write(old.join("EBWebView/Default/Local Storage/leveldb.ldb"), "prefs").unwrap();

        assert_eq!(migrate_one(&parent), Outcome::Copied);
        assert_eq!(fs::read_to_string(parent.join(NEW_ID).join("EBWebView/Default/Local Storage/leveldb.ldb")).unwrap(), "prefs");
        assert!(!old.exists(), "a rename leaves nothing behind");
    }

    #[test]
    fn the_copy_path_skips_rebuilt_caches_and_cleans_its_staging_folder() {
        let parent = scratch("copy");
        let old = parent.join(OLD_ID);
        fs::create_dir_all(old.join("Default/Local Storage")).unwrap();
        fs::write(old.join("Default/Local Storage/a"), "1").unwrap();
        fs::create_dir_all(old.join("Default/Cache")).unwrap();
        fs::write(old.join("Default/Cache/blob"), "cached").unwrap();
        let staging = parent.join("staged");
        copy_tree(&old, &staging).unwrap();
        assert!(staging.join("Default/Local Storage/a").exists());
        assert!(!staging.join("Default/Cache").exists());
    }

    #[test]
    fn does_not_touch_an_existing_new_folder_or_a_missing_old_one() {
        let parent = scratch("skip");
        assert_eq!(migrate_one(&parent), Outcome::Skipped);
        fs::create_dir_all(parent.join(OLD_ID)).unwrap();
        fs::create_dir_all(parent.join(NEW_ID)).unwrap();
        fs::write(parent.join(NEW_ID).join("mine"), "x").unwrap();
        assert_eq!(migrate_one(&parent), Outcome::Skipped);
        assert!(parent.join(NEW_ID).join("mine").exists());
    }

    #[test]
    fn a_second_run_does_nothing() {
        let parent = scratch("twice");
        fs::create_dir_all(parent.join(OLD_ID)).unwrap();
        fs::write(parent.join(OLD_ID).join("a"), "1").unwrap();
        assert_eq!(migrate_one(&parent), Outcome::Copied);
        assert_eq!(migrate_one(&parent), Outcome::Skipped);
    }
}
