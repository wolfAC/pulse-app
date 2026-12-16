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

    link_clang_runtime();

    tauri_build::build()
}

/// llama.cpp's Metal code calls `__isPlatformVersionAtLeast`, which lives in clang's runtime library.
/// Rust does not link that library on macOS, and newer Xcode on the CI runners no longer pulls it in
/// by itself, so the link fails with an undefined symbol. Link it explicitly.
fn link_clang_runtime() {
    if env::var("CARGO_CFG_TARGET_OS").as_deref() != Ok("macos") {
        return;
    }
    let Ok(out) = std::process::Command::new("clang").arg("--print-resource-dir").output() else {
        return;
    };
    let dir = Path::new(String::from_utf8_lossy(&out.stdout).trim()).join("lib").join("darwin");
    if dir.join("libclang_rt.osx.a").exists() {
        println!("cargo:rustc-link-search=native={}", dir.display());
        println!("cargo:rustc-link-lib=static=clang_rt.osx");
    }
}
