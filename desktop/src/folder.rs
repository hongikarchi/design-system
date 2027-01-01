//! The system's folder dialog over the window, for 프로젝트 연결. It is answered with the folder's whole path, or None when
//! none was chosen.
use tao::window::Window;

const TITLE: &str = "연결할 프로젝트 폴더";
const BUTTON: &str = "이 폴더 고르기";

/// On a thread of its own, so that the program goes on beside it.
#[cfg(windows)]
pub fn pick(window: &Window, chosen: impl FnOnce(Option<String>) + Send + 'static) {
    use tao::platform::windows::WindowExtWindows;
    let over = window.hwnd();
    std::thread::spawn(move || chosen(dialog(over).ok()));
}

#[cfg(windows)]
fn dialog(over: isize) -> windows::core::Result<String> {
    use windows::{
        Win32::{
            Foundation::HWND,
            System::Com::{
                CLSCTX_INPROC_SERVER, COINIT_APARTMENTTHREADED, CoCreateInstance, CoInitializeEx,
                CoTaskMemFree,
            },
            UI::Shell::{
                FOS_FORCEFILESYSTEM, FOS_NOCHANGEDIR, FOS_PATHMUSTEXIST, FOS_PICKFOLDERS,
                FileOpenDialog, IFileOpenDialog, SIGDN_FILESYSPATH,
            },
        },
        core::HSTRING,
    };
    unsafe {
        CoInitializeEx(None, COINIT_APARTMENTTHREADED).ok()?;
        let dialog: IFileOpenDialog =
            CoCreateInstance(&FileOpenDialog, None, CLSCTX_INPROC_SERVER)?;
        // NOCHANGEDIR: choosing a folder must not move this program's current folder
        dialog.SetOptions(
            dialog.GetOptions()?
                | FOS_PICKFOLDERS
                | FOS_FORCEFILESYSTEM
                | FOS_PATHMUSTEXIST
                | FOS_NOCHANGEDIR,
        )?;
        dialog.SetTitle(&HSTRING::from(TITLE))?;
        dialog.SetOkButtonLabel(&HSTRING::from(BUTTON))?;
        dialog.Show(Some(HWND(over as *mut _)))?;
        let path = dialog.GetResult()?.GetDisplayName(SIGDN_FILESYSPATH)?;
        let folder = path.to_string();
        CoTaskMemFree(Some(path.0.cast()));
        Ok(folder?)
    }
}

/// A sheet: nothing waits for it.
#[cfg(target_os = "macos")]
pub fn pick(window: &Window, chosen: impl Fn(Option<String>) + 'static) {
    use objc2::MainThreadMarker;
    use objc2_app_kit::{NSModalResponseOK, NSOpenPanel, NSWindow};
    use objc2_foundation::NSString;
    use tao::platform::macos::WindowExtMacOS;
    let Some(here) = MainThreadMarker::new() else {
        return;
    };
    let window = unsafe { &*window.ns_window().cast::<NSWindow>() };
    let panel = NSOpenPanel::openPanel(here);
    panel.setCanChooseDirectories(true);
    panel.setCanChooseFiles(false);
    panel.setMessage(Some(&NSString::from_str(TITLE)));
    panel.setPrompt(Some(&NSString::from_str(BUTTON)));
    // 끝내기 ends the program with the dialog open too
    panel.setPreventsApplicationTerminationWhenModal(false);
    let shown = panel.clone();
    let done = block2::RcBlock::new(move |answer| {
        let folder = (answer == NSModalResponseOK)
            .then(|| shown.URL()?.path())
            .flatten();
        chosen(folder.map(|path| path.to_string()));
    });
    panel.beginSheetModalForWindow_completionHandler(window, &done);
}
