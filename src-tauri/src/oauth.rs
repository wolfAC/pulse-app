//! Loopback OAuth support for desktop sign-in (Google, Drive connect).
//!
//! Mirrors the Electron design: the frontend opens the system browser at
//! Google's consent page with `redirect_uri=http://127.0.0.1:<port>`; this module
//! listens on that port once, answers the browser with a small "you can close
//! this tab" page and emits the request path (`/?code=...`) to the frontend as
//! the `oauth-callback` event. PKCE protects the code if another local process
//! reaches the port first.
//!
//! The token exchange also lives here so the desktop client secret is compiled
//! in (`PULSE_GOOGLE_DESKTOP_CLIENT_SECRET`) instead of shipping in the JS bundle.

use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant};

use serde::Serialize;
use tauri::{AppHandle, Emitter, Runtime, State};
use tauri_plugin_http::reqwest;

const CALLBACK_EVENT: &str = "oauth-callback";
const LISTEN_TIMEOUT: Duration = Duration::from_secs(5 * 60);
const GOOGLE_TOKEN_ENDPOINT: &str = "https://oauth2.googleapis.com/token";

const DONE_PAGE: &str = "<!doctype html><html><head><meta charset=\"utf-8\"><title>Pulse</title>\
<style>body{font-family:system-ui,sans-serif;background:#080e1b;color:#f1f4fa;display:flex;\
align-items:center;justify-content:center;height:100vh;margin:0}main{text-align:center}</style>\
</head><body><main><h1>You're all set</h1><p>You can close this tab and return to Pulse.</p>\
</main></body></html>";

/// On Android the browser tab stays open after consent; this page jumps back into
/// the app through the `pulse://` deep link registered for mobile.
#[cfg(target_os = "android")]
const RETURN_SNIPPET: &str = "<meta http-equiv=\"refresh\" content=\"0;url=pulse://oauth-done\">\
<p><a href=\"pulse://oauth-done\">Return to Pulse</a></p>";
#[cfg(not(target_os = "android"))]
const RETURN_SNIPPET: &str = "";

#[derive(Default)]
pub struct OAuthServer {
    stop: Mutex<Option<Arc<AtomicBool>>>,
}

impl OAuthServer {
    fn stop_current(&self) {
        if let Some(flag) = self.stop.lock().unwrap().take() {
            flag.store(true, Ordering::SeqCst);
        }
    }
}

/// Returns the request path of an authorization redirect (`code` or `error`),
/// or `None` for anything else (favicon probes, port scanners).
fn callback_path(request: &str) -> Option<String> {
    let line = request.lines().next()?;
    let mut parts = line.split_whitespace();
    if parts.next()? != "GET" {
        return None;
    }
    let path = parts.next()?;
    let query = path.split_once('?')?.1;
    let has_result = query
        .split('&')
        .any(|kv| kv.starts_with("code=") || kv.starts_with("error="));
    has_result.then(|| path.to_string())
}

fn respond(stream: &mut TcpStream, status: &str, body: &str) {
    let _ = write!(
        stream,
        "HTTP/1.1 {status}\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
        body.len()
    );
    let _ = stream.flush();
}

#[tauri::command]
pub fn start_oauth_server<R: Runtime>(
    app: AppHandle<R>,
    state: State<'_, OAuthServer>,
) -> Result<u16, String> {
    state.stop_current();

    let listener = TcpListener::bind("127.0.0.1:0").map_err(|e| e.to_string())?;
    let port = listener.local_addr().map_err(|e| e.to_string())?.port();
    listener.set_nonblocking(true).map_err(|e| e.to_string())?;

    let stop = Arc::new(AtomicBool::new(false));
    *state.stop.lock().unwrap() = Some(stop.clone());

    thread::spawn(move || {
        let started = Instant::now();
        while !stop.load(Ordering::SeqCst) && started.elapsed() < LISTEN_TIMEOUT {
            match listener.accept() {
                Ok((mut stream, _)) => {
                    let _ = stream.set_nonblocking(false);
                    let _ = stream.set_read_timeout(Some(Duration::from_secs(5)));
                    let mut buf = [0u8; 8192];
                    let n = stream.read(&mut buf).unwrap_or(0);
                    let request = String::from_utf8_lossy(&buf[..n]);
                    match callback_path(&request) {
                        Some(path) => {
                            respond(&mut stream, "200 OK", &DONE_PAGE.replace("</head>", &format!("{RETURN_SNIPPET}</head>")));
                            let _ = app.emit(CALLBACK_EVENT, path);
                            break;
                        }
                        None => respond(&mut stream, "404 Not Found", ""),
                    }
                }
                Err(e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                    thread::sleep(Duration::from_millis(100));
                }
                Err(_) => break,
            }
        }
    });

    Ok(port)
}

#[tauri::command]
pub fn stop_oauth_server(state: State<'_, OAuthServer>) {
    state.stop_current();
}

#[derive(Serialize)]
pub struct TokenResponse {
    ok: bool,
    status: u16,
    body: String,
}

fn percent_encode(value: &str) -> String {
    value
        .bytes()
        .map(|b| match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                (b as char).to_string()
            }
            _ => format!("%{b:02X}"),
        })
        .collect()
}

/// Validates the form the frontend wants to send. Only the fields of the two
/// grant types Pulse uses are accepted, the client secret can never be supplied
/// by the caller, and authorization codes may only be redeemed for loopback
/// redirects.
fn validate_form(body: &str) -> Result<(), String> {
    const ALLOWED: [&str; 6] = [
        "client_id",
        "code",
        "code_verifier",
        "redirect_uri",
        "grant_type",
        "refresh_token",
    ];
    let mut grant_type = None;
    let mut redirect_uri = None;
    for pair in body.split('&').filter(|p| !p.is_empty()) {
        let (key, value) = pair.split_once('=').unwrap_or((pair, ""));
        if !ALLOWED.contains(&key) {
            return Err(format!("field not allowed: {key}"));
        }
        match key {
            "grant_type" => grant_type = Some(value.to_string()),
            "redirect_uri" => redirect_uri = Some(value.to_string()),
            _ => {}
        }
    }
    match grant_type.as_deref() {
        Some("refresh_token") => Ok(()),
        Some("authorization_code") => {
            // Encoded form of http://127.0.0.1:<port>
            let ok = redirect_uri
                .as_deref()
                .is_some_and(|u| u.starts_with("http%3A%2F%2F127.0.0.1%3A"));
            ok.then_some(())
                .ok_or_else(|| "redirect_uri must be a loopback address".to_string())
        }
        _ => Err("unsupported grant_type".to_string()),
    }
}

#[tauri::command]
pub async fn google_token_request(body: String) -> Result<TokenResponse, String> {
    let secret = option_env!("PULSE_GOOGLE_DESKTOP_CLIENT_SECRET")
        .filter(|s| !s.is_empty())
        .ok_or("This build has no Google desktop client secret (set PULSE_GOOGLE_DESKTOP_CLIENT_SECRET at build time).")?;
    validate_form(&body)?;

    let form = format!("{body}&client_secret={}", percent_encode(secret));
    let res = reqwest::Client::new()
        .post(GOOGLE_TOKEN_ENDPOINT)
        .header("Content-Type", "application/x-www-form-urlencoded")
        .body(form)
        .send()
        .await
        .map_err(|e| e.to_string())?;

    let status = res.status();
    let body = res.text().await.map_err(|e| e.to_string())?;
    Ok(TokenResponse {
        ok: status.is_success(),
        status: status.as_u16(),
        body,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn callback_path_accepts_code_and_error_only() {
        assert_eq!(
            callback_path("GET /?code=abc&scope=x HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n").as_deref(),
            Some("/?code=abc&scope=x")
        );
        assert!(callback_path("GET /?error=access_denied HTTP/1.1\r\n").is_some());
        assert!(callback_path("GET /favicon.ico HTTP/1.1\r\n").is_none());
        assert!(callback_path("POST /?code=abc HTTP/1.1\r\n").is_none());
        assert!(callback_path("").is_none());
    }

    #[test]
    fn form_validation() {
        assert!(validate_form("client_id=a&refresh_token=r&grant_type=refresh_token").is_ok());
        assert!(validate_form(
            "code=c&client_id=a&redirect_uri=http%3A%2F%2F127.0.0.1%3A5555&grant_type=authorization_code&code_verifier=v"
        )
        .is_ok());
        assert!(validate_form("grant_type=refresh_token&client_secret=x").is_err());
        assert!(validate_form("grant_type=password").is_err());
        assert!(validate_form(
            "grant_type=authorization_code&redirect_uri=https%3A%2F%2Fevil.example"
        )
        .is_err());
    }

    #[test]
    fn percent_encoding() {
        assert_eq!(percent_encode("GOCSPX-a_b.c~"), "GOCSPX-a_b.c~");
        assert_eq!(percent_encode("a b/c"), "a%20b%2Fc");
    }

    #[test]
    fn loopback_server_emits_callback_and_ignores_noise() {
        use std::sync::mpsc;
        use tauri::{Listener, Manager};

        let app = tauri::test::mock_app();
        app.manage(OAuthServer::default());
        let (tx, rx) = mpsc::channel::<String>();
        app.listen(CALLBACK_EVENT, move |event| {
            let _ = tx.send(event.payload().to_string());
        });

        let port = start_oauth_server(app.handle().clone(), app.state()).unwrap();
        let get = |path: &str| -> String {
            let mut s = TcpStream::connect(("127.0.0.1", port)).unwrap();
            write!(s, "GET {path} HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n").unwrap();
            let mut out = String::new();
            s.read_to_string(&mut out).unwrap();
            out
        };

        // A favicon probe must not consume the one-shot listener.
        assert!(get("/favicon.ico").starts_with("HTTP/1.1 404"));
        assert!(rx.try_recv().is_err());

        let page = get("/?code=abc123&scope=openid");
        assert!(page.starts_with("HTTP/1.1 200"));
        assert!(page.contains("close this tab"));
        let payload = rx.recv_timeout(Duration::from_secs(5)).unwrap();
        assert_eq!(payload, "\"/?code=abc123&scope=openid\"");

        // The listener shut down after the callback.
        thread::sleep(Duration::from_millis(300));
        assert!(TcpStream::connect(("127.0.0.1", port)).is_err());
    }
}
