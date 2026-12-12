use tauri::AppHandle;
use tauri_plugin_opener::OpenerExt;
use url::Url;

/// Google app, OAuth, and embedded internal widget/iframe domains that must stay
/// inside the embedded WebView (important on Linux WebKitGTK where `on_navigation`
/// also fires for subframe/iframe loads such as `ogs.google.com`).
const ALLOWED_HOSTS: &[&str] = &[
    // Core Gemini & Google account/auth
    "gemini.google.com",
    "accounts.google.com",
    "myaccount.google.com",
    "gds.google.com",
    "consent.google.com",
    "lh3.googleusercontent.com",
    "googleusercontent.com",
    "usercontent.google.com",
    // Google internal widget, RPC, static, and auth iframes embedded by Gemini
    "ogs.google.com",
    "apis.google.com",
    "gstatic.com",
    "googleapis.com",
    "clients.google.com",
    "clients1.google.com",
    "clients2.google.com",
    "clients3.google.com",
    "clients4.google.com",
    "clients5.google.com",
    "clients6.google.com",
    "notifications.google.com",
    "recaptcha.net",
];

fn host_matches(host: &str, allowed: &str) -> bool {
    if host.eq_ignore_ascii_case(allowed) {
        return true;
    }
    if host.len() > allowed.len() {
        let prefix_len = host.len() - allowed.len();
        host.as_bytes()[prefix_len - 1] == b'.'
            && host[prefix_len..].eq_ignore_ascii_case(allowed)
    } else {
        false
    }
}

fn is_two_letter_cc(s: &str) -> bool {
    s.len() == 2 && s.bytes().all(|b| b.is_ascii_alphabetic())
}

/// Validates official Google ccTLD suffixes (`com`, `<cc>`, `com.<cc>`, `co.<cc>`)
/// while rejecting arbitrary domains like `evil.com` or `com.attacker.com`.
fn is_google_tld(tld: &str) -> bool {
    if tld.eq_ignore_ascii_case("com") || is_two_letter_cc(tld) {
        return true;
    }
    if let Some((first, second)) = tld.split_once('.') {
        (first.eq_ignore_ascii_case("com") || first.eq_ignore_ascii_case("co"))
            && is_two_letter_cc(second)
    } else {
        false
    }
}

/// Matches `<prefix>google.<google-tld>` (e.g. `accounts.google.com.vn`, `www.google.co.uk`).
fn matches_regional_google_host(host: &str, prefix: &str) -> bool {
    let lower = host.to_ascii_lowercase();
    let Some(rest) = lower.strip_prefix(prefix) else {
        return false;
    };
    let Some(tld) = rest.strip_prefix("google.") else {
        return false;
    };
    is_google_tld(tld)
}

fn is_google_auth_or_internal_path(path: &str) -> bool {
    path.starts_with("/accounts/")
        || path.starts_with("/recaptcha/")
        || path.starts_with("/_/")
        || path.starts_with("/sorry/")
}

/// Returns `true` if `url` should be loaded inside the embedded WebView.
pub fn is_allowed_internal_url(url: &Url) -> bool {
    match url.scheme() {
        "about" | "blob" | "data" => true,
        "http" | "https" => {
            let Some(host) = url.host_str() else {
                return false;
            };

            if ALLOWED_HOSTS
                .iter()
                .any(|allowed| host_matches(host, allowed))
            {
                return true;
            }

            // Regional Google OAuth & consent domains (e.g. accounts.google.com.vn, consent.google.co.uk).
            if matches_regional_google_host(host, "accounts.")
                || matches_regional_google_host(host, "consent.")
            {
                return true;
            }

            // Regional google.<tld> / www.google.<tld> strictly for OAuth cookie handoff
            // (SetOSID / CheckCookie) and reCAPTCHA, while keeping google.com/search external.
            if (matches_regional_google_host(host, "")
                || matches_regional_google_host(host, "www."))
                && is_google_auth_or_internal_path(url.path())
            {
                return true;
            }

            // Google passive OAuth cookie sync on accounts.youtube.com.
            if host.eq_ignore_ascii_case("accounts.youtube.com")
                && url.path().starts_with("/accounts/")
            {
                return true;
            }

            // Google Drive attachment picker & Contacts hovercard widgets embedded in Gemini.
            if host.eq_ignore_ascii_case("docs.google.com") && url.path().starts_with("/picker") {
                return true;
            }
            if host.eq_ignore_ascii_case("contacts.google.com")
                && url.path().starts_with("/widget/")
            {
                return true;
            }

            false
        }
        _ => false,
    }
}

/// Opens external links in the system default browser via `tauri-plugin-opener`.
pub fn open_external(app: &AppHandle, url: &Url) {
    match url.scheme() {
        "http" | "https" | "mailto" | "tel" => {
            #[cfg(debug_assertions)]
            eprintln!("[gemini-desktop] Opening external URL in browser: {url}");

            if let Err(err) = app.opener().open_url(url.as_str(), None::<&str>) {
                eprintln!(
                    "[gemini-desktop] Failed to open external URL {}: {err}",
                    url
                );
            }
        }
        _ => {}
    }
}

#[cfg(test)]
mod tests {
    use super::is_allowed_internal_url;
    use url::Url;

    #[test]
    fn allows_gemini_google_auth_and_internal_iframes() {
        let allowed = [
            "https://gemini.google.com/",
            "https://gemini.google.com/app/12345",
            "https://accounts.google.com/v3/signin/identifier",
            "https://accounts.google.com.vn/accounts/SetSID?ssdc=1",
            "https://accounts.google.co.uk/ServiceLogin",
            "https://www.google.com/accounts/SetOSID?continue=https%3A%2F%2Fgemini.google.com",
            "https://www.google.com.vn/accounts/SetOSID?continue=https%3A%2F%2Fgemini.google.com",
            "https://myaccount.google.com/security",
            "https://gds.google.com/web/chip",
            "https://consent.google.com/ml",
            "https://consent.google.com.vn/ml",
            "https://ogs.google.com/u/0/widget/app?eom=1&awwd=1&origin=https%3A%2F%2Fgemini.google.com",
            "https://apis.google.com/u/0/_/scs/abc-static/iframe",
            "https://waa-pa.clients6.google.com/test",
            "https://www.gstatic.com/og/_/js/k=og.qtm",
            "https://lh3.googleusercontent.com/a/avatar",
            "https://lh5.googleusercontent.com/proxy/abc",
            "https://googleusercontent.com/test",
            "https://contribution.usercontent.google.com/sandbox",
            "https://accounts.youtube.com/accounts/SetSID",
            "https://docs.google.com/picker?protocol=gadgets",
            "https://contacts.google.com/widget/hovercard/v/2",
            "about:blank",
            "blob:https://gemini.google.com/uuid",
        ];

        for raw in allowed {
            let url = Url::parse(raw).unwrap();
            assert!(is_allowed_internal_url(&url), "expected internal: {raw}");
        }
    }

    #[test]
    fn rejects_external_and_spoofed_domains() {
        let external = [
            "https://example.com/",
            "https://github.com/tauri-apps/tauri",
            "https://www.google.com/search?q=rust+tauri",
            "https://www.google.com.vn/search?q=gemini",
            "https://www.google.com/url?q=https://example.com",
            "https://docs.google.com/document/d/12345/edit",
            "https://evil-gemini.google.com.attacker.com/",
            "https://accounts.google.evil.com/signin",
            "https://accounts.google.com.evil.com/signin",
            "https://notgemini.google.com/",
            "https://evilgoogleusercontent.com/",
            "https://www.youtube.com/watch?v=123",
            "https://accounts.youtube.com/other",
            "mailto:test@example.com",
        ];

        for raw in external {
            let url = Url::parse(raw).unwrap();
            assert!(!is_allowed_internal_url(&url), "expected external: {raw}");
        }
    }
}
