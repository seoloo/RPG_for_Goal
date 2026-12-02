//! Foreground-app watcher. Polls the OS every few seconds and emits a
//! completed segment whenever the foreground app changes (or every minute for
//! long stretches, so the server sees ongoing distraction in near real time).
//!
//! The window title is passed to the local webview only, where it is reduced
//! to an app key such as `web:youtube`. It is never uploaded.

#[cfg(windows)]
mod win32;

use serde::Serialize;
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter};

pub const SEGMENT_EVENT: &str = "activity://segment";
/// Emitted as soon as the foreground window changes, for the distraction blocker.
pub const FOREGROUND_EVENT: &str = "activity://foreground";
/// Steady clock for the web UI (study-session heartbeats). A hidden webview
/// throttles its own timers; an event from this thread still arrives on time.
pub const TICK_EVENT: &str = "app://tick";
const TICK_MS: u64 = 30_000;
const POLL_INTERVAL: Duration = Duration::from_secs(2);
const MAX_SEGMENT_MS: u64 = 60_000;
const MAX_EXE_LEN: usize = 260;
const MAX_TITLE_LEN: usize = 512;

#[derive(Clone, PartialEq, Eq)]
pub struct Foreground {
    pub exe: String,
    pub title: String,
}

#[derive(Clone, Serialize)]
struct ForegroundPayload {
    exe: String,
    title: String,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct SegmentPayload {
    exe: String,
    title: String,
    started_at_ms: u64,
    ended_at_ms: u64,
}

pub fn spawn(app: AppHandle) {
    std::thread::spawn(move || {
        let mut current: Option<(Foreground, u64)> = None;
        let mut last_tick = 0u64;
        loop {
            let now = now_ms();
            if now.saturating_sub(last_tick) >= TICK_MS {
                last_tick = now;
                let _ = app.emit(TICK_EVENT, ());
            }
            let fg = read_foreground();

            let changed = match (&current, &fg) {
                (Some((c, _)), Some(f)) => c != f,
                (None, None) => false,
                _ => true,
            };
            let too_long = matches!(&current, Some((_, started)) if now - *started >= MAX_SEGMENT_MS);

            if changed || too_long {
                if let Some((c, started)) = current.take() {
                    let _ = app.emit(
                        SEGMENT_EVENT,
                        SegmentPayload {
                            exe: c.exe,
                            title: c.title,
                            started_at_ms: started,
                            ended_at_ms: now,
                        },
                    );
                }
                if changed {
                    if let Some(f) = &fg {
                        let _ = app.emit(
                            FOREGROUND_EVENT,
                            ForegroundPayload {
                                exe: f.exe.clone(),
                                title: f.title.clone(),
                            },
                        );
                    }
                }
                current = fg.map(|f| (f, now));
            }

            std::thread::sleep(POLL_INTERVAL);
        }
    });
}

/// Minimizes the foreground window if it is still the one the web UI judged a
/// distraction (same exe and title, both taken from FOREGROUND_EVENT). Never
/// touches this agent's own windows. Returns whether a window was minimized.
#[tauri::command]
pub fn minimize_foreground(exe: String, title: String) -> Result<bool, String> {
    let expected = validate(exe, title)?;
    if is_own_exe(&expected.exe) {
        return Ok(false);
    }
    Ok(minimize_if_foreground(&expected))
}

/// Closes the foreground window (reset sites, docs/GAME_DESIGN.md "리셋") on the
/// same terms as `minimize_foreground`. Returns whether a window was closed.
#[tauri::command]
pub fn close_foreground(exe: String, title: String) -> Result<bool, String> {
    let expected = validate(exe, title)?;
    if is_own_exe(&expected.exe) {
        return Ok(false);
    }
    Ok(close_if_foreground(&expected))
}

fn validate(exe: String, title: String) -> Result<Foreground, String> {
    if exe.is_empty()
        || exe.len() > MAX_EXE_LEN
        || title.len() > MAX_TITLE_LEN * 4
        || exe.contains(['/', '\\', '\0'])
        || title.contains('\0')
    {
        return Err("invalid window".into());
    }
    Ok(Foreground { exe, title })
}

fn is_own_exe(exe: &str) -> bool {
    std::env::current_exe()
        .ok()
        .and_then(|p| p.file_name().map(|n| n.to_string_lossy().eq_ignore_ascii_case(exe)))
        .unwrap_or(false)
}

#[cfg(windows)]
fn minimize_if_foreground(expected: &Foreground) -> bool {
    win32::minimize_if_foreground(expected)
}

#[cfg(not(windows))]
fn minimize_if_foreground(_expected: &Foreground) -> bool {
    false
}

#[cfg(windows)]
fn close_if_foreground(expected: &Foreground) -> bool {
    win32::close_if_foreground(expected)
}

#[cfg(not(windows))]
fn close_if_foreground(_expected: &Foreground) -> bool {
    false
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

#[cfg(windows)]
fn read_foreground() -> Option<Foreground> {
    win32::foreground()
}

#[cfg(not(windows))]
fn read_foreground() -> Option<Foreground> {
    // macOS: NSWorkspace.frontmostApplication (planned)
    None
}
