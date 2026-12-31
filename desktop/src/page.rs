//! The server's page in the system's own browser view. Any other address opens in the person's browser.
use std::{
    io::{Read, Write},
    net::TcpStream,
    time::Duration,
};
use tao::{event_loop::EventLoopProxy, window::Window};
use wry::{NewWindowResponse, WebContext, WebView, WebViewBuilder};

use crate::{Told, paths};

pub struct Page {
    context: WebContext,
    view: Option<WebView>,
    origin: Option<String>,
    /// The page of the program that shows, or shows next.
    page: String,
    /// It holds something unsaved that ends with it.
    pub holds: bool,
    tell: EventLoopProxy<Told>,
}

impl Page {
    pub fn new(page: String, tell: EventLoopProxy<Told>) -> Page {
        Page {
            // the folder of the window before this one: what the page keeps in the browser stays
            context: WebContext::new(Some(paths::data().join("webview"))),
            view: None,
            origin: None,
            page,
            holds: false,
            tell,
        }
    }

    /// The server is here, at this address.
    pub fn go(&mut self, origin: String, window: &Window) {
        self.page = self.at();
        if let Some(view) = &self.view {
            let _ = view.load_url(&format!("{origin}{}", self.page));
        }
        self.origin = Some(origin);
        if window.is_visible() {
            self.open(window);
        }
    }

    /// Shows the page, once there is a server.
    pub fn open(&mut self, window: &Window) {
        let (None, Some(origin)) = (&self.view, self.origin.clone()) else {
            return;
        };
        let address = format!("{origin}{}", self.page);
        let tell = self.tell.clone();
        let made = WebViewBuilder::new_with_web_context(&mut self.context)
            .with_url(address)
            .with_ipc_handler(move |said| {
                let _ = tell.send_event(Told::Page(said.into_body()));
            })
            .with_navigation_handler(move |to| {
                let own = to == origin || to.starts_with(&format!("{origin}/"));
                if !own {
                    open_outside(&to);
                }
                own
            })
            .with_new_window_req_handler(|to, _| {
                open_outside(&to);
                NewWindowResponse::Deny
            })
            .build(window);
        match made {
            Ok(view) => self.view = Some(view),
            Err(error) => self.say(&format!("화면을 열지 못했습니다: {error}")),
        }
    }

    pub fn close(&mut self) {
        self.page = self.at();
        self.view = None;
    }

    /// Where the page stands, without the server's address.
    pub fn at(&self) -> String {
        let shows = self.view.as_ref().and_then(|view| view.url().ok());
        shows
            .zip(self.origin.as_deref())
            .and_then(|(at, origin)| at.strip_prefix(origin).map(str::to_owned))
            .unwrap_or_else(|| self.page.clone())
    }

    /// Seconds since the last call of an agent or the page, when no write waits to be undone; None when it cannot say.
    pub fn quiet_for(&self) -> Option<u64> {
        let host = self.origin.as_deref()?.strip_prefix("http://")?;
        let mut asked = TcpStream::connect(host).ok()?;
        asked.set_read_timeout(Some(Duration::from_secs(3))).ok()?;
        write!(
            asked,
            "GET /api/v1/quiet HTTP/1.1\r\nHost: {host}\r\nConnection: close\r\n\r\n"
        )
        .ok()?;
        let mut answer = String::new();
        asked.read_to_string(&mut answer).ok()?;
        let body = answer.split_once("\r\n\r\n")?.1;
        let said: serde_json::Value = serde_json::from_str(body).ok()?;
        (said["undo"] == 0)
            .then(|| said["seconds"].as_u64())
            .flatten()
    }

    /// Where no page can say it.
    pub fn say(&self, why: &str) {
        eprintln!("{why}");
    }
}

fn open_outside(address: &str) {
    if !address.starts_with("http://") && !address.starts_with("https://") {
        return;
    }
    let program = if cfg!(windows) {
        "explorer.exe"
    } else {
        "open"
    };
    let _ = std::process::Command::new(program).arg(address).spawn();
}
