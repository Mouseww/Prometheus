//! Window frame on Windows: rounded corners, a themed 1px edge and a system drop shadow, all drawn by DWM.
//!
//! Windows 11: DWM does all three itself (anti-aliased corners, and a border it can recolour to follow the app theme, which
//! `frame_theme` reports).
//!
//! Windows 10 has no corner attribute, and there is no robust way to round a WebView2 window there: clipping it with
//! `SetWindowRgn` gives jagged corners and throws the DWM shadow away, and a transparent window with the corners drawn by
//! the page needs per-pixel alpha that WebView2 does not reliably get (the gutter it leaves showed as a solid band around
//! the page). So Windows 10 keeps the system's own frame: square corners, DWM's 1px border and its drop shadow, the same
//! look as every other window on that system. The page always fills the whole client area.

use std::ffi::c_void;
use std::sync::atomic::{AtomicBool, AtomicU32, Ordering};

const DWMWA_WINDOW_CORNER_PREFERENCE: u32 = 33;
const DWMWA_BORDER_COLOR: u32 = 34;
const DWMWCP_ROUND: u32 = 2;
/// COLORREF (0x00BBGGRR) of the border: a light grey on the light theme, a dark grey on the dark one.
const BORDER_LIGHT: u32 = 0x00D3_D0D0;
const BORDER_DARK: u32 = 0x003E_3A3A;
/// The border for the current theme; the app starts dark until the page says otherwise.
static BORDER: AtomicU32 = AtomicU32::new(BORDER_DARK);
/// Set once DWM refused the corner attribute (Windows 10), so the note is logged only once.
static NO_CORNERS: AtomicBool = AtomicBool::new(false);

#[link(name = "dwmapi")]
extern "system" {
    fn DwmSetWindowAttribute(hwnd: isize, attr: u32, value: *const c_void, size: u32) -> i32;
}

/// Rounds the window where DWM can. Safe to call more than once (it is called again after the first show).
pub fn soften<R: tauri::Runtime>(window: &tauri::WebviewWindow<R>) {
    let Ok(hwnd) = window.hwnd() else { return };
    let hwnd = hwnd.0 as isize;
    let round = unsafe {
        let round = DWMWCP_ROUND;
        let r = DwmSetWindowAttribute(hwnd, DWMWA_WINDOW_CORNER_PREFERENCE, &round as *const u32 as *const c_void, 4);
        let color = BORDER.load(Ordering::SeqCst);
        DwmSetWindowAttribute(hwnd, DWMWA_BORDER_COLOR, &color as *const u32 as *const c_void, 4);
        r
    };
    if round != 0 {
        if !NO_CORNERS.swap(true, Ordering::SeqCst) {
            eprintln!("[prometheus] window frame: no DWM corners (hr=0x{round:08X}); keeping the system's square frame and shadow");
        }
        // Asking for the shadow again also covers a window whose shadow was switched off by an earlier build of this module.
        let _ = window.set_shadow(true);
    }
}

/// Recolours the border for the app theme. Windows 10 ignores the attribute and keeps its system border.
pub fn set_theme<R: tauri::Runtime>(window: &tauri::WebviewWindow<R>, dark: bool) {
    let color = if dark { BORDER_DARK } else { BORDER_LIGHT };
    BORDER.store(color, Ordering::SeqCst);
    let Ok(hwnd) = window.hwnd() else { return };
    unsafe {
        DwmSetWindowAttribute(hwnd.0 as isize, DWMWA_BORDER_COLOR, &color as *const u32 as *const c_void, 4);
    }
}
