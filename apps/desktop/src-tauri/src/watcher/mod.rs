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
const POLL_INTERVAL: Duration = Duration::from_secs(2);
const MAX_SEGMENT_MS: u64 = 60_000;

#[derive(Clone, PartialEq, Eq)]
pub struct Foreground {
    pub exe: String,
    pub title: String,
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
        loop {
            let now = now_ms();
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
                current = fg.map(|f| (f, now));
            }

            std::thread::sleep(POLL_INTERVAL);
        }
    });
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
