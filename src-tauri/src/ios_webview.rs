//! iOS only. WKWebView insets its content by the safe areas on its own, so the page laid out 96 pt
//! short (top 62 + bottom 34 on an iPhone 17 Pro) and left a white strip under it. The page already
//! handles the notch and the home indicator with `viewport-fit=cover` and `env(safe-area-inset-*)`,
//! so the native side must not inset the content as well.

use objc2::msg_send;
use objc2::runtime::AnyObject;
use tauri::{AppHandle, Manager};

/// `UIScrollViewContentInsetAdjustmentBehavior.never`.
const INSET_ADJUSTMENT_NEVER: isize = 2;

/// Lets the web view fill the whole screen. Call once, after the main window exists.
pub fn fit_to_screen(app: &AppHandle) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    let _ = window.with_webview(|webview| {
        // SAFETY: `with_webview` runs on the main thread, and on iOS `inner()` is the live WKWebView.
        // `scrollView` is a plain property getter and `setContentInsetAdjustmentBehavior:` takes an NSInteger.
        unsafe {
            let web_view = &*webview.inner().cast::<AnyObject>();
            let scroll_view: *mut AnyObject = msg_send![web_view, scrollView];
            if let Some(scroll_view) = scroll_view.as_ref() {
                let _: () =
                    msg_send![scroll_view, setContentInsetAdjustmentBehavior: INSET_ADJUSTMENT_NEVER];
            }
        }
    });
}
