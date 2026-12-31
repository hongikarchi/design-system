//! Times as others read them: the log, the page, and desktop.json.
use std::time::SystemTime;

/// Milliseconds since 1970.
pub fn now() -> u64 {
    let since = SystemTime::now().duration_since(SystemTime::UNIX_EPOCH);
    since.unwrap_or_default().as_millis() as u64
}

/// `2026-12-31T20:35:55Z`, for the page.
pub fn iso(millis: u64) -> String {
    let seconds = millis / 1000;
    // the days since 1 March of the year 0, in eras of 400 years of 146,097 days
    let days = seconds / 86_400 + 719_468;
    let (era, day) = (days / 146_097, days % 146_097);
    let year = (day - day / 1_460 + day / 36_524 - day / 146_096) / 365;
    let day = day - (365 * year + year / 4 - year / 100);
    let month = (5 * day + 2) / 153;
    let date = day - (153 * month + 2) / 5 + 1;
    let (month, next) = if month < 10 {
        (month + 3, 0)
    } else {
        (month - 9, 1)
    };
    let time = seconds % 86_400;
    format!(
        "{:04}-{month:02}-{date:02}T{:02}:{:02}:{:02}Z",
        era * 400 + year + next,
        time / 3_600,
        time / 60 % 60,
        time % 60
    )
}

/// The date and the time where the person is: `2026-12-31` and `20:35:55`.
#[cfg(windows)]
pub fn local() -> (String, String) {
    let now = unsafe { windows::Win32::System::SystemInformation::GetLocalTime() };
    (
        format!("{:04}-{:02}-{:02}", now.wYear, now.wMonth, now.wDay),
        format!("{:02}:{:02}:{:02}", now.wHour, now.wMinute, now.wSecond),
    )
}
#[cfg(target_os = "macos")]
pub fn local() -> (String, String) {
    use objc2_foundation::{NSDate, NSDateFormatter, NSLocale, NSString};
    let form = NSDateFormatter::new();
    form.setLocale(Some(&NSLocale::localeWithLocaleIdentifier(
        &NSString::from_str("en_US_POSIX"),
    )));
    form.setDateFormat(Some(&NSString::from_str("yyyy-MM-dd HH:mm:ss")));
    let now = form.stringFromDate(&NSDate::now()).to_string();
    let (date, time) = now.split_once(' ').unwrap_or_default();
    (date.into(), time.into())
}

#[cfg(test)]
mod tests {
    #[test]
    fn writes_a_time_as_the_page_reads_it() {
        assert_eq!(super::iso(0), "1970-01-01T00:00:00Z");
        assert_eq!(super::iso(951_782_400_000), "2000-02-29T00:00:00Z");
        assert_eq!(super::iso(1_798_749_355_123), "2026-12-31T20:35:55Z");
    }
}
