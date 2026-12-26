//! What was worked out of each file alone (its imports, its values), kept as long as the file on disk is the same: its
//! time and its size are looked at each time it is asked for, so that nothing stale is ever answered. The files
//! themselves are not kept.

use super::files::{if_there, read_bytes, text_of};
use crate::js::path;
use std::collections::BTreeMap;
use std::ffi::OsString;
use std::io;
use std::path::Path;
use std::sync::{Arc, Mutex, PoisonError};
use std::time::SystemTime;

/// What tells one state of a file or folder from another.
#[derive(Clone, Copy, PartialEq)]
pub struct Stamp {
    written: Option<SystemTime>,
    /// When anything of it changed, also its time itself: some programs write a file and put its old time back.
    changed: i64,
    size: u64,
}

/// Nothing when it is not there.
pub fn stamp_of(at: &Path) -> io::Result<Option<Stamp>> {
    let Some((there, changed)) = if_there(system::look(at))? else {
        return Ok(None);
    };
    Ok(Some(Stamp {
        written: there.modified().ok(),
        changed,
        size: there.len(),
    }))
}

/// Past this many files it begins anew.
const LARGEST: usize = 20_000;

/// One thing that is worked out of files. By their paths as texts: a `Path` is taken apart each time it is compared.
pub struct Facts<T>(Mutex<BTreeMap<OsString, (Stamp, Arc<T>)>>);

impl<T> Facts<T> {
    pub const fn new() -> Self {
        Facts(Mutex::new(BTreeMap::new()))
    }

    /// What `work` makes of a file's text, worked out once for as long as the file stays the same. Nothing when there is
    /// no file, or it is not text.
    pub fn of(
        &self,
        root: &str,
        file: &str,
        work: impl FnOnce(String) -> T,
    ) -> io::Result<Option<Arc<T>>> {
        self.read(root, file, || {
            Ok(read_bytes(root, file)?.and_then(text_of).map(work))
        })
    }

    /// As `of`, for what reads the file in a way of its own.
    pub fn read(
        &self,
        root: &str,
        file: &str,
        work: impl FnOnce() -> io::Result<Option<T>>,
    ) -> io::Result<Option<Arc<T>>> {
        let at = path::at(root, file);
        let Some(stamp) = stamp_of(&at)? else {
            return Ok(None);
        };
        let kept = || self.0.lock().unwrap_or_else(PoisonError::into_inner);
        if let Some((as_it_was, fact)) = kept().get(at.as_os_str())
            && *as_it_was == stamp
        {
            return Ok(Some(fact.clone()));
        }
        let Some(fact) = work()?.map(Arc::new) else {
            return Ok(None);
        };
        let mut all = kept();
        if all.len() >= LARGEST {
            all.clear();
        }
        all.insert(at.into(), (stamp, fact.clone()));
        Ok(Some(fact))
    }
}

#[cfg(windows)]
mod system {
    use std::ffi::c_void;
    use std::fs::{Metadata, OpenOptions};
    use std::io;
    use std::os::windows::fs::OpenOptionsExt;
    use std::os::windows::io::AsRawHandle;
    use std::path::Path;

    #[repr(C)]
    #[derive(Default)]
    struct BasicInfo {
        /// Made, last read, last written, last changed.
        times: [i64; 4],
        attributes: u32,
    }
    #[link(name = "kernel32")]
    unsafe extern "system" {
        fn GetFileInformationByHandleEx(
            file: *mut c_void,
            class: i32,
            info: *mut c_void,
            size: u32,
        ) -> i32;
    }

    /// What is told of a file or folder, and when anything of it changed, which the standard library does not say on
    /// Windows; 0 when it cannot be told. The file is opened once for both: opening is what takes the time.
    pub fn look(at: &Path) -> io::Result<(Metadata, i64)> {
        const ALSO_FOLDERS: u32 = 0x0200_0000;
        let mut options = OpenOptions::new();
        let file = options.access_mode(0).custom_flags(ALSO_FOLDERS).open(at)?;
        let mut info = BasicInfo::default();
        // SAFETY: the handle is open until the end of the function, and class 0 fills exactly this struct
        unsafe {
            let size = size_of::<BasicInfo>() as u32;
            let to = (&raw mut info).cast();
            GetFileInformationByHandleEx(file.as_raw_handle(), 0, to, size);
        }
        Ok((file.metadata()?, info.times[3]))
    }
}

#[cfg(not(windows))]
mod system {
    use std::fs::{self, Metadata};
    use std::io;
    use std::os::unix::fs::MetadataExt;
    use std::path::Path;

    pub fn look(at: &Path) -> io::Result<(Metadata, i64)> {
        let there = fs::metadata(at)?;
        let changed = there.ctime() * 1_000_000_000 + there.ctime_nsec();
        Ok((there, changed))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs::{self, File};
    use std::time::Duration;

    #[test]
    fn a_file_whose_old_time_was_put_back_is_read_again() {
        let folder =
            std::env::temp_dir().join(format!("design-system-facts-{}", std::process::id()));
        fs::create_dir_all(&folder).unwrap();
        let root = folder.to_string_lossy().into_owned();
        let facts = Facts::new();
        let mut reads = 0;
        let mut ask = || {
            let read = facts.of(&root, "a", |text| {
                reads += 1;
                text
            });
            (read.unwrap().map(|text| text.to_string()), reads)
        };
        assert_eq!(ask(), (None, 0));
        fs::write(folder.join("a"), "one").unwrap();
        assert_eq!(ask(), (Some("one".into()), 1));
        assert_eq!(ask(), (Some("one".into()), 1));
        let time = fs::metadata(folder.join("a")).unwrap().modified().unwrap();
        std::thread::sleep(Duration::from_millis(20));
        fs::write(folder.join("a"), "two").unwrap();
        let file = File::options().write(true).open(folder.join("a")).unwrap();
        file.set_modified(time).unwrap();
        drop(file);
        assert_eq!(ask(), (Some("two".into()), 2));
        fs::write(folder.join("a"), [0xff]).unwrap();
        assert_eq!(ask(), (None, 2));
        fs::remove_dir_all(folder).unwrap();
    }
}
