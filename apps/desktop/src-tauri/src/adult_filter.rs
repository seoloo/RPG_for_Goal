//! Checks that this PC's DNS blocks adult sites (Cloudflare for Families, set up
//! once by apps/desktop/scripts/block-adult-sites.ps1). That block works even
//! when this agent is not running; the agent only warns when it is gone.

use std::net::ToSocketAddrs;

/// A well-known adult domain. A family filter answers it with 0.0.0.0.
const PROBE_HOST: &str = "pornhub.com:443";

/// Some(true): blocked. Some(false): it resolves to a real address.
/// None: no answer at all (offline), so nothing can be said.
#[tauri::command]
pub async fn adult_filter_active() -> Option<bool> {
    tauri::async_runtime::spawn_blocking(|| {
        let addrs: Vec<_> = PROBE_HOST.to_socket_addrs().ok()?.collect();
        if addrs.is_empty() {
            return None;
        }
        Some(addrs.iter().all(|a| a.ip().is_unspecified()))
    })
    .await
    .ok()
    .flatten()
}
