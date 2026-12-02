//! The app used to be `dev.prometheus.desktop` and is now `dev.bambao.desktop`.
//!
//! Tauri and the system keep per-app data in a folder named after the identifier: the app's own files, and the web view's
//! profile (localStorage, IndexedDB, cookies). A new identifier would look like a fresh install and start with all of it
//! empty. So before the web view exists, each such folder that only has an old-identifier copy is copied to its new name.
//! The old folder stays where it is, so a rollback to the old version still finds its data.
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

/// Copies `<parent>/<OLD_ID>` to `<parent>/<NEW_ID>` when only the old one exists. Goes through a staging folder, so a
/// copy that is cut short (a locked file, the machine shutting down) leaves no half-filled new folder behind.
pub fn migrate_one(parent: &Path) -> Outcome {
    let old = parent.join(OLD_ID);
    let new = parent.join(NEW_ID);
    if !old.is_dir() || new.exists() {
        return Outcome::Skipped;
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
pub fn run() {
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
    fn copies_the_old_folder_and_leaves_it_in_place() {
        let parent = scratch("copy");
        let old = parent.join(OLD_ID);
        fs::create_dir_all(old.join("EBWebView/Default/Local Storage")).unwrap();
        fs::write(old.join("EBWebView/Default/Local Storage/leveldb.ldb"), "prefs").unwrap();
        fs::create_dir_all(old.join("EBWebView/Default/Cache")).unwrap();
        fs::write(old.join("EBWebView/Default/Cache/blob"), "cached").unwrap();

        assert_eq!(migrate_one(&parent), Outcome::Copied);
        assert_eq!(fs::read_to_string(parent.join(NEW_ID).join("EBWebView/Default/Local Storage/leveldb.ldb")).unwrap(), "prefs");
        assert!(!parent.join(NEW_ID).join("EBWebView/Default/Cache").exists(), "rebuilt caches are not copied");
        assert!(old.join("EBWebView/Default/Local Storage/leveldb.ldb").exists(), "the old folder stays");
        assert!(!parent.join(format!("{NEW_ID}.migrating")).exists());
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
