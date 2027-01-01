//! The icon in the tray, on macOS in the menu bar, its menu, and what is said beside it.
#[cfg(target_os = "macos")]
#[path = "tray/mac.rs"]
mod system;
#[cfg(windows)]
#[path = "tray/windows.rs"]
mod system;

use serde_json::Value;
use std::sync::Arc;
use tao::event_loop::EventLoopProxy;
use tray_icon::{
    TrayIcon, TrayIconBuilder,
    menu::{CheckMenuItem, IsMenuItem, Menu, MenuEvent, MenuItem, PredefinedMenuItem},
};

use crate::{Told, paths::TITLE, updates::State};

pub struct Tray {
    icon: Option<TrayIcon>,
    autostart: CheckMenuItem,
    update: MenuItem,
    ai: MenuItem,
    /// What only this system's icon needs.
    #[cfg_attr(target_os = "macos", allow(dead_code))]
    own: system::Own,
}

impl Tray {
    pub fn new(tell: &EventLoopProxy<Told>) -> Tray {
        let end = if cfg!(windows) { "종료" } else { "끝내기" };
        let start = if cfg!(windows) {
            "Windows 시작 시 실행"
        } else {
            "Mac 시작 시 실행"
        };
        let key = |key: &str| {
            cfg!(target_os = "macos")
                .then(|| key.parse().ok())
                .flatten()
        };
        let menu = Menu::new();
        let open = MenuItem::with_id("show", format!("{TITLE} 열기"), true, None);
        let settings = MenuItem::with_id("settings", "설정", true, key("Cmd+,"));
        let autostart = CheckMenuItem::with_id("autostart", start, true, false, None);
        let update = MenuItem::with_id("update", "업데이트 확인", true, None);
        let ai = MenuItem::with_id("ai", "AI 연결 준비 중", false, None);
        let quit = MenuItem::with_id("quit", end, true, key("Cmd+Q"));
        let line = PredefinedMenuItem::separator;
        let items: [&dyn IsMenuItem; 9] = [
            &open,
            &settings,
            &line(),
            &autostart,
            &line(),
            &update,
            &ai,
            &line(),
            &quit,
        ];
        let _ = menu.append_items(&items);
        let told = tell.clone();
        // of the menu bar on macOS too
        MenuEvent::set_event_handler(Some(Arc::new(move |pressed: MenuEvent| {
            let _ = told.send_event(match pressed.id.0.as_str() {
                "show" => Told::Show,
                "settings" => Told::Settings,
                "autostart" => Told::Autostart,
                "update" => Told::Update,
                "quit" => Told::Quit,
                "larger" => Told::Zoom(1),
                "smaller" => Told::Zoom(-1),
                "usual" => Told::Zoom(0),
                _ => return,
            });
        })));
        // without an icon the program still runs, and a second start opens its window
        let icon = system::dress(TrayIconBuilder::new().with_tooltip(TITLE), &menu, tell)
            .build()
            .ok();
        let own = system::Own::new(icon.as_ref(), &menu, tell);
        Tray {
            icon,
            autostart,
            update,
            ai,
            own,
        }
    }

    pub fn set_shown(&self, shown: bool) {
        if let Some(icon) = &self.icon {
            let _ = icon.set_visible(shown);
        }
    }

    /// Whether the person has its menu open.
    pub fn is_open(&self) -> bool {
        system::is_open()
    }

    /// The icon at the size the screen's scale asks for.
    #[cfg(windows)]
    pub fn fit(&mut self) {
        self.own.fit(self.icon.as_ref());
    }

    pub fn tick_autostart(&self, on: bool) {
        self.autostart.set_checked(on);
    }

    pub fn say_update(&self, state: &State, version: &str) {
        let (text, pressable) = update_line(state, version);
        self.update.set_text(text);
        self.update.set_enabled(pressable);
    }

    /// What the server answered about the AI connection; None: nothing.
    pub fn say_ai(&self, answer: Option<&Value>) {
        self.ai.set_text(ai_line(answer));
    }

    /// A notice of the system's beside the icon; whether the system took it.
    #[cfg(windows)]
    pub fn notify(&self, title: &str, text: &str, warns: bool) -> bool {
        self.icon
            .as_ref()
            .is_some_and(|icon| system::notify(icon, title, text, warns))
    }
}

/// Pressable but while it looks or fetches.
fn update_line(state: &State, version: &str) -> (String, bool) {
    let newer = state.available.as_deref().unwrap_or_default();
    match state.name {
        "ready" => (format!("재시작하여 업데이트 ({newer})"), true),
        "checking" => ("업데이트 확인 중…".into(), false),
        "downloading" => (format!("업데이트 내려받는 중 ({newer})…"), false),
        "current" => (format!("업데이트 확인 (지금 {version})"), true),
        "unavailable" => ("업데이트 없음 (설치본 아님)".into(), false),
        "error" => ("업데이트 확인 실패 · 다시 시도".into(), true),
        "ask" => (format!("업데이트 확인… ({version})"), true),
        _ => ("업데이트 확인".into(), true),
    }
}

fn ai_line(answer: Option<&Value>) -> String {
    let Some(answer) = answer else {
        return "AI 연결 꺼짐".into();
    };
    let port = &answer["port"];
    if answer["on"] == true {
        format!("AI 연결 켜짐 · {port}")
    } else {
        format!("AI 연결 꺼짐: 다른 프로그램이 {port} 포트를 씁니다")
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    /// The system's notice shows for a moment on the screen of whoever runs this.
    #[cfg(windows)]
    #[test]
    fn windows_takes_a_notice_of_the_icon() {
        use tao::{event_loop::EventLoopBuilder, platform::windows::EventLoopBuilderExtWindows};
        let events = EventLoopBuilder::with_user_event()
            .with_any_thread(true)
            .build();
        let tray = super::Tray::new(&events.create_proxy());
        assert!(tray.notify("Design System", "cargo test", false));
    }

    #[test]
    fn says_what_the_ai_connection_is() {
        assert_eq!(
            ai_line(Some(&json!({ "on": true, "port": 47180 }))),
            "AI 연결 켜짐 · 47180"
        );
        assert_eq!(
            ai_line(Some(&json!({ "on": false, "port": 47180 }))),
            "AI 연결 꺼짐: 다른 프로그램이 47180 포트를 씁니다"
        );
        assert_eq!(ai_line(None), "AI 연결 꺼짐");
    }

    #[test]
    fn says_how_far_the_update_is() {
        let line = |name, available: Option<&str>| {
            let state = State {
                name,
                available: available.map(str::to_owned),
                checked_at: None,
            };
            update_line(&state, "1.0.0")
        };
        assert_eq!(
            line("ready", Some("1.1.0")),
            ("재시작하여 업데이트 (1.1.0)".into(), true)
        );
        assert_eq!(
            line("downloading", Some("1.1.0")),
            ("업데이트 내려받는 중 (1.1.0)…".into(), false)
        );
        assert_eq!(
            line("current", None),
            ("업데이트 확인 (지금 1.0.0)".into(), true)
        );
        assert_eq!(
            line("unavailable", None),
            ("업데이트 없음 (설치본 아님)".into(), false)
        );
    }
}
