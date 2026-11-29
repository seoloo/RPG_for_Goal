//! Narrow bridge to the OS credential store for the auth session.
//! Only keys used by supabase-js (prefix `sb-`) are accepted, so the webview
//! cannot use these commands to read arbitrary credentials.
//!
//! Windows Credential Manager stores at most 2560 bytes per credential and
//! keeps the secret as UTF-16, so one entry holds about 1280 characters. A
//! Supabase session is longer than that. A value is therefore split across
//! several credentials: the main entry holds a small header (`rpg-chunks:N`)
//! and the pieces live in `<key>.part0 .. <key>.part{N-1}`.

const SERVICE: &str = "com.seoloo.rpgforgoal";
const ALLOWED_PREFIX: &str = "sb-";
const MAX_KEY_LEN: usize = 100;
const MAX_VALUE_LEN: usize = 16_000; // bytes of the whole value
const CHUNK_UNITS: usize = 1_000; // UTF-16 code units per credential (limit is 1280)
const MAX_CHUNKS: usize = 20;
const HEADER_PREFIX: &str = "rpg-chunks:";

fn raw_entry(name: &str) -> Result<keyring::Entry, String> {
    keyring::Entry::new(SERVICE, name).map_err(|e| e.to_string())
}

/// Validates the key sent by the webview before it touches the credential store.
fn entry(key: &str) -> Result<keyring::Entry, String> {
    let valid = key.starts_with(ALLOWED_PREFIX)
        && key.len() <= MAX_KEY_LEN
        && key.chars().all(|c| c.is_ascii_alphanumeric() || "-_.".contains(c));
    if !valid {
        return Err("key not allowed".into());
    }
    raw_entry(key)
}

fn chunk_name(key: &str, index: usize) -> String {
    format!("{key}.part{index}")
}

fn parse_header(stored: &str) -> Option<usize> {
    stored
        .strip_prefix(HEADER_PREFIX)?
        .parse::<usize>()
        .ok()
        .filter(|n| (1..=MAX_CHUNKS).contains(n))
}

/// Splits on character boundaries so no piece exceeds `CHUNK_UNITS` UTF-16 units.
fn split_chunks(value: &str) -> Vec<String> {
    let mut chunks = Vec::new();
    let mut current = String::new();
    let mut units = 0;
    for c in value.chars() {
        let width = c.len_utf16();
        if units + width > CHUNK_UNITS {
            chunks.push(std::mem::take(&mut current));
            units = 0;
        }
        current.push(c);
        units += width;
    }
    if !current.is_empty() {
        chunks.push(current);
    }
    chunks
}

/// Number of pieces recorded in the main entry, or 0 when it is absent or unchunked.
fn stored_chunk_count(main: &keyring::Entry) -> Result<usize, String> {
    match main.get_password() {
        Ok(stored) => Ok(parse_header(&stored).unwrap_or(0)),
        Err(keyring::Error::NoEntry) => Ok(0),
        Err(e) => Err(e.to_string()),
    }
}

fn delete_entry(entry: &keyring::Entry) -> Result<(), String> {
    match entry.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
pub fn secret_get(key: String) -> Result<Option<String>, String> {
    let main = entry(&key)?;
    let stored = match main.get_password() {
        Ok(value) => value,
        Err(keyring::Error::NoEntry) => return Ok(None),
        Err(e) => return Err(e.to_string()),
    };
    let Some(count) = parse_header(&stored) else {
        return Ok(Some(stored)); // value written before chunking existed
    };
    let mut value = String::new();
    for index in 0..count {
        match raw_entry(&chunk_name(&key, index))?.get_password() {
            Ok(piece) => value.push_str(&piece),
            // A missing piece means the session is unusable: treat as signed out.
            Err(keyring::Error::NoEntry) => return Ok(None),
            Err(e) => return Err(e.to_string()),
        }
    }
    Ok(Some(value))
}

#[tauri::command]
pub fn secret_set(key: String, value: String) -> Result<(), String> {
    if value.is_empty() {
        return secret_delete(key);
    }
    if value.len() > MAX_VALUE_LEN {
        return Err("value too large".into());
    }
    let main = entry(&key)?;
    let previous = stored_chunk_count(&main)?;
    let chunks = split_chunks(&value);
    if chunks.len() > MAX_CHUNKS {
        return Err("value too large".into());
    }
    // Pieces first, header last: a half-written value is never read as complete.
    for (index, piece) in chunks.iter().enumerate() {
        raw_entry(&chunk_name(&key, index))?
            .set_password(piece)
            .map_err(|e| e.to_string())?;
    }
    main.set_password(&format!("{HEADER_PREFIX}{}", chunks.len()))
        .map_err(|e| e.to_string())?;
    for index in chunks.len()..previous {
        delete_entry(&raw_entry(&chunk_name(&key, index))?)?;
    }
    Ok(())
}

#[tauri::command]
pub fn secret_delete(key: String) -> Result<(), String> {
    let main = entry(&key)?;
    for index in 0..stored_chunk_count(&main)? {
        delete_entry(&raw_entry(&chunk_name(&key, index))?)?;
    }
    delete_entry(&main)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn units(s: &str) -> usize {
        s.chars().map(char::len_utf16).sum()
    }

    #[test]
    fn short_value_is_one_chunk() {
        assert_eq!(split_chunks("abc"), vec!["abc".to_string()]);
    }

    #[test]
    fn long_value_round_trips_within_limit() {
        let value = "a".repeat(2_500);
        let chunks = split_chunks(&value);
        assert_eq!(chunks.len(), 3);
        assert!(chunks.iter().all(|c| units(c) <= CHUNK_UNITS));
        assert_eq!(chunks.concat(), value);
    }

    #[test]
    fn surrogate_pairs_are_never_split() {
        let value = "😀".repeat(1_200); // 2 UTF-16 units each
        let chunks = split_chunks(&value);
        assert!(chunks.iter().all(|c| units(c) <= CHUNK_UNITS));
        assert_eq!(chunks.concat(), value);
    }

    #[test]
    fn header_parsing_rejects_bad_counts() {
        assert_eq!(parse_header("rpg-chunks:3"), Some(3));
        assert_eq!(parse_header("rpg-chunks:0"), None);
        assert_eq!(parse_header("rpg-chunks:999"), None);
        assert_eq!(parse_header("{\"access_token\":\"x\"}"), None);
    }

    #[test]
    fn keys_outside_the_session_prefix_are_rejected() {
        assert!(entry("other-secret").is_err());
        assert!(entry("sb-ok.session").is_ok());
        assert!(entry("sb-bad key").is_err());
    }
}
