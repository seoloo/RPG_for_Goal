//! Graceful offline signal. When Windows shuts down, logs off or goes to sleep,
//! the web UI tells the server "this PC went offline on purpose" so a study
//! session on the phone is not charged `agent_missing`. Killing the agent
//! sends nothing, so that path is still penalized.
//!
//! Windows announces these to top-level windows only, so a hidden top-level
//! window with its own message loop listens for them.

use std::sync::{Condvar, Mutex, OnceLock};
use std::time::Duration;
use tauri::{AppHandle, Emitter};

pub const GOING_OFFLINE_EVENT: &str = "app://going-offline";
pub const BACK_ONLINE_EVENT: &str = "app://back-online";
/// Windows waits a few seconds for shutdown/suspend handlers; stay well inside it.
const ACK_TIMEOUT: Duration = Duration::from_millis(3_500);

static APP: OnceLock<AppHandle> = OnceLock::new();
static ACK: (Mutex<bool>, Condvar) = (Mutex::new(false), Condvar::new());

/// Called by the web UI once the offline ping reached the server (or failed).
#[tauri::command]
pub fn ack_offline() {
    let (lock, cvar) = &ACK;
    if let Ok(mut done) = lock.lock() {
        *done = true;
        cvar.notify_all();
    }
}

/// Emits the offline event and blocks until the web UI acknowledges or the timeout passes.
fn announce_offline() {
    let Some(app) = APP.get() else { return };
    let (lock, cvar) = &ACK;
    let Ok(mut done) = lock.lock() else { return };
    *done = false;
    let _ = app.emit(GOING_OFFLINE_EVENT, ());
    let _ = cvar.wait_timeout_while(done, ACK_TIMEOUT, |d| !*d);
}

fn announce_online() {
    if let Some(app) = APP.get() {
        let _ = app.emit(BACK_ONLINE_EVENT, ());
    }
}

pub fn spawn(app: AppHandle) {
    let _ = APP.set(app);
    #[cfg(windows)]
    std::thread::spawn(win::run);
}

#[cfg(windows)]
mod win {
    use windows::core::w;
    use windows::Win32::Foundation::{BOOL, HWND, LPARAM, LRESULT, WPARAM};
    use windows::Win32::System::LibraryLoader::GetModuleHandleW;
    use windows::Win32::UI::WindowsAndMessaging::{
        CreateWindowExW, DefWindowProcW, DispatchMessageW, GetMessageW, RegisterClassW, TranslateMessage, MSG,
        PBT_APMRESUMEAUTOMATIC, PBT_APMRESUMESUSPEND, PBT_APMSUSPEND, WINDOW_EX_STYLE, WM_ENDSESSION,
        WM_POWERBROADCAST, WM_QUERYENDSESSION, WNDCLASSW, WS_OVERLAPPED,
    };

    pub fn run() {
        // SAFETY: standard Win32 window creation and message loop on this
        // thread; the window is never shown and lives as long as the process.
        unsafe {
            let Ok(module) = GetModuleHandleW(None) else { return };
            let class = w!("RpgForGoalPowerWatcher");
            let wc = WNDCLASSW {
                lpfnWndProc: Some(wndproc),
                hInstance: module.into(),
                lpszClassName: class,
                ..Default::default()
            };
            if RegisterClassW(&wc) == 0 {
                return;
            }
            let created = CreateWindowExW(
                WINDOW_EX_STYLE::default(),
                class,
                w!("RPG for Goal power watcher"),
                WS_OVERLAPPED,
                0,
                0,
                0,
                0,
                HWND::default(),
                None,
                module,
                None,
            );
            if created.is_err() {
                return;
            }
            let mut msg = MSG::default();
            while GetMessageW(&mut msg, HWND::default(), 0, 0).as_bool() {
                let _ = TranslateMessage(&msg);
                DispatchMessageW(&msg);
            }
        }
    }

    unsafe extern "system" fn wndproc(hwnd: HWND, msg: u32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
        match msg {
            // Shutdown or log-off is about to happen: report, then allow it.
            WM_QUERYENDSESSION => {
                super::announce_offline();
                LRESULT(BOOL::from(true).0 as isize)
            }
            // wparam == 0: the shutdown was cancelled, so we are still here.
            WM_ENDSESSION if wparam.0 == 0 => {
                super::announce_online();
                LRESULT(0)
            }
            WM_POWERBROADCAST => {
                match wparam.0 as u32 {
                    PBT_APMSUSPEND => super::announce_offline(),
                    PBT_APMRESUMEAUTOMATIC | PBT_APMRESUMESUSPEND => super::announce_online(),
                    _ => {}
                }
                LRESULT(1)
            }
            _ => DefWindowProcW(hwnd, msg, wparam, lparam),
        }
    }
}
