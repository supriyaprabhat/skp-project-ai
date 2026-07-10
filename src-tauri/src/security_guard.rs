use serde::{Deserialize, Serialize};
use std::{
    fs,
    path::{Component, Path, PathBuf},
};

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PathValidationInput {
    pub workspace_root: String,
    pub target_path: String,
    pub must_exist: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PathValidationResult {
    pub allowed: bool,
    pub reason: String,
    pub canonical_path: Option<String>,
    pub workspace_root: Option<String>,
}

pub fn validate_workspace_path(input: PathValidationInput) -> PathValidationResult {
    match resolve_workspace_child_path(&input.workspace_root, &input.target_path, input.must_exist)
    {
        Ok(path) => PathValidationResult {
            allowed: true,
            reason: "allowed".to_string(),
            canonical_path: Some(path.to_string_lossy().to_string()),
            workspace_root: canonical_workspace_root(&input.workspace_root)
                .ok()
                .map(|root| root.to_string_lossy().to_string()),
        },
        Err(reason) => PathValidationResult {
            allowed: false,
            reason,
            canonical_path: None,
            workspace_root: canonical_workspace_root(&input.workspace_root)
                .ok()
                .map(|root| root.to_string_lossy().to_string()),
        },
    }
}

pub fn resolve_workspace_child_path(
    workspace_root: &str,
    target_path: &str,
    must_exist: bool,
) -> Result<PathBuf, String> {
    let root = canonical_workspace_root(workspace_root)?;
    let target = target_path.trim();
    if target.is_empty() {
        return Err("empty_target_path".to_string());
    }
    if has_windows_device_prefix(target) {
        return Err("windows_device_path_blocked".to_string());
    }
    if target.contains('%') {
        return Err("environment_expansion_path_blocked".to_string());
    }
    let raw = PathBuf::from(target);
    if raw
        .components()
        .any(|component| matches!(component, Component::ParentDir))
    {
        return Err("parent_traversal_blocked".to_string());
    }
    let candidate = if raw.is_absolute() {
        raw
    } else {
        root.join(raw)
    };
    if must_exist {
        let canonical = fs::canonicalize(&candidate)
            .map_err(|_| "target_unavailable_or_permission_denied".to_string())?;
        ensure_child(&root, &canonical)?;
        return Ok(canonical);
    }
    let parent = candidate
        .parent()
        .ok_or_else(|| "invalid_target_path".to_string())?;
    let nearest = nearest_existing_parent(parent)?;
    let canonical_parent = fs::canonicalize(&nearest)
        .map_err(|_| "parent_unavailable_or_permission_denied".to_string())?;
    ensure_child(&root, &canonical_parent)?;
    Ok(candidate)
}

pub fn is_protected_relative_path(path: &str) -> bool {
    let normalized = path
        .replace('\\', "/")
        .trim_start_matches('/')
        .to_lowercase();
    let file_name = normalized.rsplit('/').next().unwrap_or("");
    normalized == ".git"
        || normalized.starts_with(".git/")
        || normalized == ".skp/backups"
        || normalized.starts_with(".skp/backups/")
        || normalized == ".skp/snapshots"
        || normalized.starts_with(".skp/snapshots/")
        || file_name == ".env"
        || file_name.starts_with(".env.")
        || file_name.ends_with(".pem")
        || file_name.ends_with(".key")
        || file_name.ends_with(".p12")
        || file_name.ends_with(".pfx")
        || file_name.ends_with(".keystore")
        || file_name == "id_rsa"
        || file_name == "id_ed25519"
        || file_name == "credentials.json"
        || (file_name.starts_with("service-account") && file_name.ends_with(".json"))
}

fn canonical_workspace_root(workspace_root: &str) -> Result<PathBuf, String> {
    let raw = workspace_root.trim();
    if raw.is_empty() {
        return Err("empty_workspace_root".to_string());
    }
    if is_unc_path(raw) {
        return Err("unsafe_workspace_root".to_string());
    }
    let root = fs::canonicalize(raw).map_err(|_| "workspace_unavailable".to_string())?;
    if !root.is_dir() {
        return Err("workspace_not_directory".to_string());
    }
    if is_dangerous_workspace_root(&root) {
        return Err("dangerous_workspace_root".to_string());
    }
    Ok(root)
}

fn ensure_child(root: &Path, candidate: &Path) -> Result<(), String> {
    if candidate.starts_with(root) {
        Ok(())
    } else {
        Err("path_outside_workspace".to_string())
    }
}

fn nearest_existing_parent(path: &Path) -> Result<PathBuf, String> {
    let mut current = path;
    loop {
        if current.exists() {
            return Ok(current.to_path_buf());
        }
        current = current
            .parent()
            .ok_or_else(|| "parent_unavailable".to_string())?;
    }
}

fn has_windows_device_prefix(path: &str) -> bool {
    let lower = path.to_ascii_lowercase();
    lower.starts_with("\\\\?\\") || lower.starts_with("\\\\.\\")
}

fn is_unc_path(path: &str) -> bool {
    path.starts_with("\\\\") && !has_windows_device_prefix(path)
}

fn is_dangerous_workspace_root(path: &Path) -> bool {
    if path.parent().is_none() {
        return true;
    }
    let lower = path
        .to_string_lossy()
        .replace('/', "\\")
        .to_ascii_lowercase();
    lower == "c:\\"
        || lower == "c:\\windows"
        || lower.starts_with("c:\\windows\\")
        || lower == "c:\\program files"
        || lower.starts_with("c:\\program files\\")
        || lower == "c:\\program files (x86)"
        || lower.starts_with("c:\\program files (x86)\\")
        || lower == "c:\\programdata"
        || lower.starts_with("c:\\programdata\\")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn blocks_parent_traversal() {
        let result = resolve_workspace_child_path(
            std::env::temp_dir().to_string_lossy().as_ref(),
            "../escape.txt",
            false,
        );
        assert_eq!(result.unwrap_err(), "parent_traversal_blocked");
    }

    #[test]
    fn detects_protected_secret_paths() {
        assert!(is_protected_relative_path(".env"));
        assert!(is_protected_relative_path("keys/private.pem"));
        assert!(is_protected_relative_path(".skp/snapshots/1.content"));
        assert!(!is_protected_relative_path("src/main.ts"));
    }
}
