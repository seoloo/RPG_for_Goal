//! Win32 foreground window lookup, minimize and close. Needs no special permission on Windows.

use super::Foreground;
use std::path::Path;
use windows::core::PWSTR;
use windows::Win32::Foundation::{CloseHandle, HWND, LPARAM, WPARAM};
use windows::Win32::System::Threading::{
    OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION,
};
use windows::Win32::UI::WindowsAndMessaging::{
    GetForegroundWindow, GetWindowTextW, GetWindowThreadProcessId, IsIconic, PostMessageW, ShowWindow,
    SW_MINIMIZE, WM_CLOSE,
};

pub fn foreground() -> Option<Foreground> {
    foreground_window().map(|(_, fg)| fg)
}

/// Minimizes the foreground window only if it is still exactly `expected`
/// (same exe and title), so a window that changed in the meantime is never touched.
pub fn minimize_if_foreground(expected: &Foreground) -> bool {
    match foreground_window() {
        Some((hwnd, fg)) if &fg == expected => {
            // SAFETY: hwnd was just returned by GetForegroundWindow. ShowWindow
            // returns the previous visibility, not an error, so it is ignored.
            unsafe {
                let _ = ShowWindow(hwnd, SW_MINIMIZE);
            }
            true
        }
        _ => false,
    }
}

/// Asks the foreground window to close if it is still exactly `expected`, and
/// minimizes it too, so it is out of sight even if the app asks "close all tabs?".
pub fn close_if_foreground(expected: &Foreground) -> bool {
    match foreground_window() {
        Some((hwnd, fg)) if &fg == expected => {
            // SAFETY: hwnd was just returned by GetForegroundWindow. WM_CLOSE is
            // the same request as the window's own X button. A failed post still
            // leaves the minimize below.
            unsafe {
                let _ = PostMessageW(hwnd, WM_CLOSE, WPARAM(0), LPARAM(0));
                let _ = ShowWindow(hwnd, SW_MINIMIZE);
            }
            true
        }
        _ => false,
    }
}

fn foreground_window() -> Option<(HWND, Foreground)> {
    // SAFETY: plain Win32 queries with stack buffers of known size; the process
    // handle is closed on every path.
    unsafe {
        let hwnd = GetForegroundWindow();
        if hwnd.0.is_null() {
            return None;
        }
        // A minimized window can stay "foreground" when nothing else takes focus
        // (e.g. right after the blocker minimized it on an otherwise empty desktop).
        // It is out of sight, so nothing is in front.
        if IsIconic(hwnd).as_bool() {
            return None;
        }

        let mut pid = 0u32;
        GetWindowThreadProcessId(hwnd, Some(&mut pid));
        if pid == 0 {
            return None;
        }

        let mut title_buf = [0u16; 512];
        let title_len = GetWindowTextW(hwnd, &mut title_buf).max(0) as usize;
        let title = String::from_utf16_lossy(&title_buf[..title_len]);

        let handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid).ok()?;
        let mut path_buf = [0u16; 1024];
        let mut path_len = path_buf.len() as u32;
        let queried = QueryFullProcessImageNameW(
            handle,
            PROCESS_NAME_WIN32,
            PWSTR(path_buf.as_mut_ptr()),
            &mut path_len,
        );
        let _ = CloseHandle(handle);
        queried.ok()?;

        // Keep only the executable name; the full path never leaves this function.
        let full = String::from_utf16_lossy(&path_buf[..path_len as usize]);
        let exe = Path::new(&full).file_name()?.to_string_lossy().into_owned();

        Some((hwnd, Foreground { exe, title }))
    }
}
