use std::{env, fs, path::Path};

fn main() {
    // The Google desktop client secret is compiled in via option_env! (see src/oauth.rs).
    println!("cargo:rerun-if-env-changed=PULSE_GOOGLE_DESKTOP_CLIENT_SECRET");
    println!("cargo:rerun-if-env-changed=PULSE_ENV_FILE");

    // `PULSE_ENV_FILE=.env.prod pnpm tauri ... build` feeds the web build, but cargo
    // only sees the real environment, so the secret would silently be missing and
    // Google sign-in would fail at the token exchange. Fall back to that one key
    // from the same env file (path is relative to the repo root).
    let from_env = env::var("PULSE_GOOGLE_DESKTOP_CLIENT_SECRET").unwrap_or_default();
    if from_env.is_empty() {
        if let (Ok(file), Ok(manifest)) = (env::var("PULSE_ENV_FILE"), env::var("CARGO_MANIFEST_DIR")) {
            let path = Path::new(&manifest).join("..").join(file);
            println!("cargo:rerun-if-changed={}", path.display());
            if let Ok(text) = fs::read_to_string(&path) {
                let secret = text
                    .lines()
                    .filter_map(|l| l.trim().strip_prefix("PULSE_GOOGLE_DESKTOP_CLIENT_SECRET="))
                    .map(|v| v.trim().trim_matches(|c| c == '"' || c == '\''))
                    .find(|v| !v.is_empty());
                if let Some(secret) = secret {
                    println!("cargo:rustc-env=PULSE_GOOGLE_DESKTOP_CLIENT_SECRET={secret}");
                }
            }
        }
    }

    tauri_build::build()
}
