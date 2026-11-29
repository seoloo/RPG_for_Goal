//! Narrow bridge to the OS credential store for the auth session.
//! Only keys used by supabase-js (prefix `sb-`) are accepted, so the webview
//! cannot use these commands to read arbitrary credentials.

const SERVICE: &str = "com.seoloo.rpgforgoal";
const ALLOWED_PREFIX: &str = "sb-";
const MAX_KEY_LEN: usize = 128;
const MAX_VALUE_LEN: usize = 2_000; // Windows Credential Manager limit is 2560 bytes

fn entry(key: &str) -> Result<keyring::Entry, String> {
    let valid = key.starts_with(ALLOWED_PREFIX)
        && key.len() <= MAX_KEY_LEN
        && key.chars().all(|c| c.is_ascii_alphanumeric() || "-_.".contains(c));
    if !valid {
        return Err("key not allowed".into());
    }
    keyring::Entry::new(SERVICE, key).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn secret_get(key: String) -> Result<Option<String>, String> {
    match entry(&key)?.get_password() {
        Ok(value) => Ok(Some(value)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
pub fn secret_set(key: String, value: String) -> Result<(), String> {
    if value.len() > MAX_VALUE_LEN {
        return Err("value too large".into());
    }
    entry(&key)?.set_password(&value).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn secret_delete(key: String) -> Result<(), String> {
    match entry(&key)?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(e.to_string()),
    }
}
