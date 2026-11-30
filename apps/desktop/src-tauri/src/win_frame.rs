//! Window frame on Windows: rounded corners, a themed 1px edge and a system drop shadow.
//!
//! Windows 11: DWM does all three itself (anti-aliased corners, and a border it can recolour to follow the app theme, which
//! `frame_theme` reports). Nothing else is needed here.
//!
//! Windows 10 has no corner attribute. It used to be clipped with `SetWindowRgn`, which throws the DWM shadow and the
//! system border away with it — a flat, edgeless window. Instead the corners are now drawn by the page: the window keeps
//! its DWM shadow, and its client area is inset by the resize frame, so the shadow and the rounded edge of the page land in
//! the same place, with the desktop showing through the corners.
//!
//! The inset must be exactly the resize frame, because that is what tao's `WM_NCCALCSIZE` handler subtracts from the client
//! area: the page is already drawn inside it and the shadow around it. Ask for more and a strip of desktop appears inside
//! the window; ask for less and the rounded corner is cut off.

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

#[link(name = "dwmapi")]
extern "system" {
    fn DwmSetWindowAttribute(hwnd: isize, attr: u32, value: *const c_void, size: u32) -> i32;
    fn DwmGetWindowAttribute(hwnd: isize, attr: u32, value: *mut c_void, size: u32) -> i32;
}

#[link(name = "user32")]
extern "system" {
    fn IsZoomed(hwnd: isize) -> i32;
    fn GetDpiForWindow(hwnd: isize) -> u32;
    fn GetSystemMetricsForDpi(index: i32, dpi: u32) -> i32;
}

/// `DWMWA_EXTENDED_FRAME_BOUNDS`: the window rect DWM actually composes (a maximized window hangs off the top by a frame).
const DWMWA_EXTENDED_FRAME_BOUNDS: u32 = 9;
const SM_CXSIZEFRAME: i32 = 32;
const SM_CYSIZEFRAME: i32 = 33;
const SM_CXPADDEDBORDER: i32 = 92;
/// The resize frame tao subtracts from the client area (resize border + padded border), the same value that grows the
/// window when it is created with an undecorated shadow.
const FRAME_FALLBACK: i32 = 8;

/// Set once DWM refused the corner attribute (Windows 10): the page draws the frame instead.
static PAGE_FRAME: AtomicBool = AtomicBool::new(false);

#[repr(C)]
#[derive(Default)]
struct Rect {
    left: i32,
    top: i32,
    right: i32,
    bottom: i32,
}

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
        if !PAGE_FRAME.swap(true, Ordering::SeqCst) {
            eprintln!("[prometheus] window frame: no DWM corners (hr=0x{round:08X}, border hr=0x{border:08X}); the page draws the frame, the DWM shadow stays");
        }
        // The shadow was never a problem — the region that used to hide it is gone — and DWM keeps it without help. Asking
        // for it again also covers a window whose shadow was switched off by an earlier build of this module.
        let _ = window.set_shadow(true);
    }
}

/// Recolours the border for the app theme. Windows 10 ignores the attribute (the page draws its own edge from the theme
/// it already knows).
pub fn set_theme<R: tauri::Runtime>(window: &tauri::WebviewWindow<R>, dark: bool) {
    let color = if dark { BORDER_DARK } else { BORDER_LIGHT };
    BORDER.store(color, Ordering::SeqCst);
    let Ok(hwnd) = window.hwnd() else { return };
    unsafe {
        DwmSetWindowAttribute(hwnd.0 as isize, DWMWA_BORDER_COLOR, &color as *const u32 as *const c_void, 4);
    }
}

/// True where the page draws the frame and the page needs the frame details (Windows 10).
pub fn draws_page_frame() -> bool {
    PAGE_FRAME.load(Ordering::SeqCst)
}

/// The frame the page must leave free around itself: the resize border it gets from the window, plus the shadow the user
/// sees beyond it. Returns CSS pixels, measured on the window that is alive right now (a maximized window has neither).
pub fn page_frame<R: tauri::Runtime>(window: &tauri::WebviewWindow<R>) -> PageFrame {
    let none = PageFrame { corner: 0, border: 0, top: 0, right: 0, bottom: 0, left: 0 };
    if !draws_page_frame() {
        return none;
    }
    let Ok(hwnd) = window.hwnd() else { return none };
    let hwnd = hwnd.0 as isize;
    unsafe {
        if IsZoomed(hwnd) != 0 {
            return none;
        }
        let scale = match window.scale_factor() {
            s if s > 0.0 => s,
            _ => 1.0,
        };
        let to_css = |v: i32| ((v as f64) / scale).round().max(0.0) as u32;
        let dpi = match GetDpiForWindow(hwnd) {
            0 => 96,
            d => d,
        };
        let mut border = (GetSystemMetricsForDpi(SM_CXSIZEFRAME, dpi) + GetSystemMetricsForDpi(SM_CXPADDEDBORDER, dpi)).max(0);
        if border == 0 {
            border = FRAME_FALLBACK;
        }
        // How far outside the composed window DWM would paint the shadow: HWND rect minus the extended frame bounds.
        // Riding along with whatever Windows considers a frame keeps high contrast and custom border settings intact.
        let mut window_rect = Rect::default();
        let mut frame_rect = Rect::default();
        let (ok_window, ok_frame) = if let Ok(rc) = window.outer_position() {
            let size = window.outer_size().unwrap_or_default();
            window_rect.left = rc.x;
            window_rect.top = rc.y;
            window_rect.right = rc.x + size.width as i32;
            window_rect.bottom = rc.y + size.height as i32;
            (1, DwmGetWindowAttribute(hwnd, DWMWA_EXTENDED_FRAME_BOUNDS, &mut frame_rect as *mut Rect as *mut c_void, std::mem::size_of::<Rect>() as u32))
        } else {
            (0, 1)
        };
        let mut shadow = 0;
        if ok_window != 0 && ok_frame == 0 {
            let left = frame_rect.left - window_rect.left;
            let top = frame_rect.top - window_rect.top;
            let right = window_rect.right - frame_rect.right;
            let bottom = window_rect.bottom - frame_rect.bottom;
            shadow = left.max(top).max(right).max(bottom).max(0);
        }
        if shadow == 0 {
            // DWM would not say (or draws it inside the frame): the usual Windows 10 shadow is a frame wide.
            shadow = border;
        }
        // It is a drop shadow, below and beside the window; the top of a window already sits under its own frame.
        let side = to_css((shadow / 2).clamp(border / 4, border));
        PageFrame {
            corner: 8,
            border: to_css(border.min(10)).max(1),
            top: to_css(border),
            right: to_css(border + side),
            bottom: to_css(border + side),
            left: to_css(border + side),
        }
    }
}

/// What the page needs to draw the frame (styles.css, `data-frame="drawn"`), in CSS pixels.
#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PageFrame {
    /// Corner radius, matching the rounded edge the page draws.
    pub corner: u32,
    /// Width of the 1px edge in CSS pixels (1 at 100%, 2 at 200% zoom).
    pub border: u32,
    /// Space between the page content and the window edge: resize frame plus shadow.
    pub top: u32,
    pub right: u32,
    pub bottom: u32,
    pub left: u32,
}
