//! What opens beside the window: the person's browser, and AccountSwitch.
const ACCOUNT_SWITCH: &str = "https://github.com/hongikarchi/AccountSwitch/releases/latest";

/// Whether an address may be opened in the person's browser. The browser view gives it already written out, so that
/// nothing else than an address has a quote or a space in it.
fn may_open(address: &str) -> bool {
    (address.starts_with("http://") || address.starts_with("https://"))
        && !address
            .chars()
            .any(|one| one.is_whitespace() || one.is_control() || one == '"')
}

pub fn open(address: &str) {
    if may_open(address) {
        system::open(address);
    }
}

/// AccountSwitch, or its releases page when it is not installed.
pub fn open_account_switch() {
    if !system::open_account_switch() {
        open(ACCOUNT_SWITCH);
    }
}

#[cfg(windows)]
mod system {
    use std::{env, path::PathBuf};
    use windows::{
        Win32::UI::{Shell::ShellExecuteW, WindowsAndMessaging::SW_SHOWNORMAL},
        core::{HSTRING, PCWSTR, w},
    };

    pub fn open(what: &str) {
        unsafe {
            ShellExecuteW(
                None,
                w!("open"),
                &HSTRING::from(what),
                PCWSTR::null(),
                PCWSTR::null(),
                SW_SHOWNORMAL,
            )
        };
    }

    pub fn open_account_switch() -> bool {
        let installed = PathBuf::from(env::var_os("LOCALAPPDATA").unwrap_or_default())
            .join("AccountSwitch.App")
            .join("AccountSwitch.exe");
        let there = installed.is_file();
        if there {
            open(&installed.to_string_lossy());
        }
        there
    }
}

#[cfg(target_os = "macos")]
mod system {
    use objc2_app_kit::{NSWorkspace, NSWorkspaceOpenConfiguration};
    use objc2_foundation::{NSString, NSURL};
    use std::path::Path;

    pub fn open(address: &str) {
        if let Some(address) = NSURL::URLWithString(&NSString::from_str(address)) {
            NSWorkspace::sharedWorkspace().openURL(&address);
        }
    }

    pub fn open_account_switch() -> bool {
        const INSTALLED: &str = "/Applications/AccountSwitch.app";
        let there = Path::new(INSTALLED).exists();
        if there {
            NSWorkspace::sharedWorkspace().openApplicationAtURL_configuration_completionHandler(
                &NSURL::fileURLWithPath(&NSString::from_str(INSTALLED)),
                &NSWorkspaceOpenConfiguration::configuration(),
                None,
            );
        }
        there
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn opens_addresses_of_the_web_only() {
        assert!(super::may_open("https://example.com/a?b=%22c%22"));
        for one in [
            "file:///C:/Windows/System32/calc.exe",
            "ms-settings:",
            "javascript:alert(1)",
            r"C:\Windows\System32\calc.exe",
            "https://example.com/\" --other",
            "http://example.com/\n",
        ] {
            assert!(!super::may_open(one), "{one}");
        }
    }
}
