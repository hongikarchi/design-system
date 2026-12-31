//! Puts the icon and the manifest into the executable on Windows.
fn main() {
    println!("cargo::rerun-if-changed=assets/app.rc");
    if std::env::var_os("CARGO_CFG_WINDOWS").is_some() {
        embed_resource::compile("assets/app.rc", embed_resource::NONE)
            .manifest_required()
            .expect("the resource compiler of the Windows SDK");
    }
}
