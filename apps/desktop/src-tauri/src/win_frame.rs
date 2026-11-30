//! Rounded corners for the undecorated main window on Windows.
//!
//! Windows 11: DWM rounds the window (anti-aliased, keeps the shadow) and draws a 1px border in a soft grey that follows
//! the app theme (the page reports it through `frame_theme`); without one the window edge vanished against light backgrounds.
//! Windows 10 has no such attribute, so the window is clipped to a rounded region instead; that region has to follow
//! every resize, and is removed while maximized (a maximized window must fill the screen edge to edge).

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
/// Corner radius in logical pixels, the same as Windows 11 uses for its own windows.
const RADIUS: i32 = 8;

#[repr(C)]
#[derive(Default)]
struct Rect {
    left: i32,
    top: i32,
    right: i32,
    bottom: i32,
}

#[link(name = "dwmapi")]
extern "system" {
    fn DwmSetWindowAttribute(hwnd: isize, attr: u32, value: *const c_void, size: u32) -> i32;
}

#[link(name = "gdi32")]
extern "system" {
    fn CreateRoundRectRgn(x1: i32, y1: i32, x2: i32, y2: i32, w: i32, h: i32) -> isize;
    fn DeleteObject(handle: isize) -> i32;
}

#[link(name = "user32")]
extern "system" {
    fn SetWindowRgn(hwnd: isize, region: isize, redraw: i32) -> i32;
    fn GetWindowRect(hwnd: isize, rect: *mut Rect) -> i32;
    fn IsZoomed(hwnd: isize) -> i32;
    fn GetDpiForWindow(hwnd: isize) -> u32;
}

/// Set once DWM refused the corner attribute (Windows 10): from then on corners come from a window region.
static USE_REGION: AtomicBool = AtomicBool::new(false);

/// Rounds the window. Safe to call more than once (it is called again after the first show).
pub fn soften<R: tauri::Runtime>(window: &tauri::WebviewWindow<R>) {
    let Ok(hwnd) = window.hwnd() else { return };
    let hwnd = hwnd.0 as isize;
    let (round, border) = unsafe {
        let round = DWMWCP_ROUND;
        let r = DwmSetWindowAttribute(hwnd, DWMWA_WINDOW_CORNER_PREFERENCE, &round as *const u32 as *const c_void, 4);
        let color = BORDER.load(Ordering::SeqCst);
        let b = DwmSetWindowAttribute(hwnd, DWMWA_BORDER_COLOR, &color as *const u32 as *const c_void, 4);
        (r, b)
    };
    if round != 0 {
        eprintln!("[prometheus] window frame: no DWM corners (hr=0x{round:08X}, border hr=0x{border:08X}); using a rounded region");
        // A region drops the DWM shadow anyway, and on Windows 10 "shadow" also draws a 1px white line along the top.
        if !USE_REGION.swap(true, Ordering::SeqCst) {
            let _ = window.set_shadow(false);
        }
    }
    apply_region(hwnd);
}

/// Recolours the border for the app theme. Windows 10 ignores the attribute (its region has no border to colour).
pub fn set_theme<R: tauri::Runtime>(window: &tauri::WebviewWindow<R>, dark: bool) {
    let color = if dark { BORDER_DARK } else { BORDER_LIGHT };
    BORDER.store(color, Ordering::SeqCst);
    let Ok(hwnd) = window.hwnd() else { return };
    unsafe {
        DwmSetWindowAttribute(hwnd.0 as isize, DWMWA_BORDER_COLOR, &color as *const u32 as *const c_void, 4);
    }
}

/// True where the corners come from a window region (Windows 10): there is no system border or shadow, so the page draws
/// its own edge.
pub fn uses_region() -> bool {
    USE_REGION.load(Ordering::SeqCst)
}

/// Keeps the Windows 10 region in step with the window size; a no-op where DWM does the rounding.
pub fn on_resized<R: tauri::Runtime>(window: &tauri::Window<R>) {
    if let Ok(hwnd) = window.hwnd() {
        apply_region(hwnd.0 as isize);
    }
}

fn apply_region(hwnd: isize) {
    if !USE_REGION.load(Ordering::SeqCst) {
        return;
    }
    unsafe {
        if IsZoomed(hwnd) != 0 {
            SetWindowRgn(hwnd, 0, 1);
            return;
        }
        let mut rect = Rect::default();
        if GetWindowRect(hwnd, &mut rect) == 0 {
            return;
        }
        let dpi = match GetDpiForWindow(hwnd) {
            0 => 96,
            d => d as i32,
        };
        let diameter = 2 * RADIUS * dpi / 96;
        // The region is in window coordinates; the extra pixel is because the right and bottom edges are exclusive.
        let region = CreateRoundRectRgn(0, 0, rect.right - rect.left + 1, rect.bottom - rect.top + 1, diameter, diameter);
        if region == 0 {
            return;
        }
        // On success the window owns the region; otherwise it is ours to free.
        if SetWindowRgn(hwnd, region, 1) == 0 {
            DeleteObject(region);
        }
    }
}
