//! A list of packages that is taken only as far as it is signed. Velopack trusts the list it is given: it checks a
//! package against the checksum there, and takes its own updater out of the package as it fetches it. So what the key of
//! this program has not signed is out of the list before Velopack sees it.
use base64::{Engine, prelude::BASE64_STANDARD};
use ring::signature::{ED25519, UnparsedPublicKey};
use std::{path::Path, sync::mpsc::Sender};
use velopack::{Error, VelopackAsset, VelopackAssetFeed, bundle::Manifest, sources::UpdateSource};

/// The public half of the key the macOS updates are signed with too. A build for a trial has one of its own.
const KEY: &str = match option_env!("DESIGN_SYSTEM_TRIAL_KEY") {
    Some(trial) => trial,
    None => include_str!("../../mac/assets/sparkle-public-key.txt"),
};

pub struct Signed {
    inner: Box<dyn UpdateSource>,
    key: Vec<u8>,
}

impl Signed {
    pub fn new(inner: Box<dyn UpdateSource>) -> Signed {
        let key = BASE64_STANDARD.decode(KEY.trim()).unwrap_or_default();
        Signed { inner, key }
    }
}

impl UpdateSource for Signed {
    fn get_release_feed(
        &self,
        channel: &str,
        app: &Manifest,
        user: &str,
    ) -> Result<VelopackAssetFeed, Error> {
        let mut feed = self.inner.get_release_feed(channel, app, user)?;
        feed.Assets
            .retain(|one| one.PackageId == app.id && is_signed(one, &self.key));
        Ok(feed)
    }

    fn download_release_entry(
        &self,
        asset: &VelopackAsset,
        to: &Path,
        progress: Option<Sender<i16>>,
    ) -> Result<(), Error> {
        self.inner.download_release_entry(asset, to, progress)
    }
}

/// What is signed of an entry (scripts/program/windows-feed.ts): all that decides what is fetched and put in place.
fn signed_text(one: &VelopackAsset) -> String {
    format!(
        "design-system windows update v1\n{}\n{}\n{}\n{}\n{}\n{}",
        one.PackageId, one.Version, one.Type, one.FileName, one.SHA256, one.Size
    )
}

/// The signature stands in the entry's own notes, which are shown nowhere.
fn is_signed(one: &VelopackAsset, key: &[u8]) -> bool {
    let parts = [&one.PackageId, &one.Version, &one.Type, &one.SHA256];
    let one_line = parts.iter().all(|part| !part.contains(char::is_control));
    one_line
        && is_checksum(&one.SHA256)
        && is_plain(&one.FileName)
        && BASE64_STANDARD
            .decode(one.NotesMarkdown.trim())
            .is_ok_and(|signature| {
                UnparsedPublicKey::new(&ED25519, key)
                    .verify(signed_text(one).as_bytes(), &signature)
                    .is_ok()
            })
}

fn is_checksum(text: &str) -> bool {
    text.len() == 64 && text.bytes().all(|one| one.is_ascii_hexdigit())
}

/// A file's name, and no way to another folder.
fn is_plain(name: &str) -> bool {
    name.ends_with(".nupkg")
        && !name.starts_with('.')
        && name
            .bytes()
            .all(|one| one.is_ascii_alphanumeric() || b"._-".contains(&one))
}

#[cfg(test)]
mod tests {
    use super::*;
    use ring::signature::{Ed25519KeyPair, KeyPair};
    use velopack::sources::NoneSource;

    fn pair(seed: u8) -> Ed25519KeyPair {
        Ed25519KeyPair::from_seed_unchecked(&[seed; 32]).unwrap()
    }

    fn sign(one: &mut VelopackAsset, by: &Ed25519KeyPair) {
        one.NotesMarkdown = BASE64_STANDARD.encode(by.sign(signed_text(one).as_bytes()));
    }

    fn entry(kind: &str) -> VelopackAsset {
        let mut one = VelopackAsset {
            PackageId: "DesignSystem.App".into(),
            Version: "1.2.3".into(),
            Type: kind.into(),
            FileName: format!("DesignSystem.App-1.2.3-{}.nupkg", kind.to_lowercase()),
            SHA256: "A1".repeat(32),
            Size: 1000,
            ..Default::default()
        };
        sign(&mut one, &pair(7));
        one
    }

    fn is_kept(one: &VelopackAsset) -> bool {
        is_signed(one, pair(7).public_key().as_ref())
    }

    struct Given(Vec<VelopackAsset>);
    impl UpdateSource for Given {
        fn get_release_feed(
            &self,
            _: &str,
            _: &Manifest,
            _: &str,
        ) -> Result<VelopackAssetFeed, Error> {
            Ok(VelopackAssetFeed {
                Assets: self.0.clone(),
            })
        }
        fn download_release_entry(
            &self,
            asset: &VelopackAsset,
            to: &Path,
            progress: Option<Sender<i16>>,
        ) -> Result<(), Error> {
            NoneSource {}.download_release_entry(asset, to, progress)
        }
    }

    fn list(given: Vec<VelopackAsset>) -> Vec<String> {
        let source = Signed {
            inner: Box::new(Given(given)),
            key: pair(7).public_key().as_ref().to_vec(),
        };
        let app = Manifest {
            id: "DesignSystem.App".into(),
            ..Default::default()
        };
        let feed = source.get_release_feed("win", &app, "").unwrap();
        feed.Assets.into_iter().map(|one| one.FileName).collect()
    }

    #[test]
    fn keeps_a_signed_entry() {
        assert!(is_kept(&entry("Full")));
        assert!(is_kept(&entry("Delta")));
    }

    #[test]
    fn drops_one_with_no_signature_or_another_keys() {
        let mut one = entry("Full");
        one.NotesMarkdown.clear();
        assert!(!is_kept(&one));
        one.NotesMarkdown = "# 바뀐 점".into();
        assert!(!is_kept(&one));
        sign(&mut one, &pair(8));
        assert!(!is_kept(&one));
    }

    #[test]
    fn drops_one_changed_in_any_signed_field() {
        let changes: [fn(&mut VelopackAsset); 6] = [
            |one| one.PackageId = "DesignSystem.Apq".into(),
            |one| one.Version = "1.2.4".into(),
            |one| one.Type = "Fulm".into(),
            |one| one.FileName = "DesignSystem.App-1.2.4-full.nupkg".into(),
            |one| one.SHA256.replace_range(0..1, "B"),
            |one| one.Size = 1001,
        ];
        for (at, change) in changes.iter().enumerate() {
            let mut one = entry("Full");
            change(&mut one);
            assert!(!is_kept(&one), "field {at}");
        }
    }

    #[test]
    fn drops_one_with_the_signature_of_another() {
        let mut one = entry("Full");
        one.NotesMarkdown = entry("Delta").NotesMarkdown;
        assert!(!is_kept(&one));
    }

    /// Also when it is signed: then the signing went wrong.
    #[test]
    fn drops_one_without_a_checksum_or_a_plain_name() {
        let mut one = entry("Full");
        one.SHA256.clear();
        sign(&mut one, &pair(7));
        assert!(!is_kept(&one));
        for name in [
            "../a.nupkg",
            r"..\a.nupkg",
            "C:a.nupkg",
            ".a.nupkg",
            "a.exe",
            "a\n.nupkg",
            "",
        ] {
            let mut one = entry("Full");
            one.FileName = name.into();
            sign(&mut one, &pair(7));
            assert!(!is_kept(&one), "{name}");
        }
    }

    #[test]
    fn the_list_loses_what_is_not_signed_and_keeps_the_rest() {
        let mut delta = entry("Delta");
        delta.NotesMarkdown.clear();
        let mut other = entry("Full");
        other.PackageId = "Another".into();
        sign(&mut other, &pair(7));
        assert_eq!(
            list(vec![delta, entry("Full"), other]),
            ["DesignSystem.App-1.2.3-full.nupkg"]
        );
    }

    #[test]
    fn the_key_built_in_is_a_key() {
        let source = Signed::new(Box::new(NoneSource {}));
        assert_eq!(source.key.len(), 32);
    }
}
