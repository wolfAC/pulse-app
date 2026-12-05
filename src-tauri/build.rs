fn main() {
    // The Google desktop client secret is compiled in via option_env!.
    println!("cargo:rerun-if-env-changed=PULSE_GOOGLE_DESKTOP_CLIENT_SECRET");
    tauri_build::build()
}
