use crate::errors::Refusal;
use crate::js::json::{self, Object};
use crate::preset::presets::{
    OpenPreset, PresetFolder, find_preset, items_of, open_preset, version_of,
};
use crate::program::Program;
use crate::project::files::each;
use crate::project::values::{read_value_files, read_values};
use serde::Serialize;

/// `Preset` of contracts/operations.ts.
#[derive(Serialize)]
struct Preset {
    id: &'static str,
    name: &'static str,
    version: String,
    values: usize,
    parts: usize,
}

/// What `get_preset` says besides.
#[derive(Serialize)]
struct Whole {
    #[serde(flatten)]
    preset: Preset,
    offers: Vec<Offer>,
    items: Object<String>,
}

#[derive(Serialize)]
struct Offer {
    id: String,
    path: String,
    whole: bool,
}

fn described(open: &OpenPreset) -> Result<Preset, Refusal> {
    let files = read_value_files(&open.layout)?;
    Ok(Preset {
        id: open.folder.id,
        name: open.folder.name,
        version: version_of(open.folder)?,
        values: read_values(&files).len(),
        parts: open.parts.iter().filter(|part| part.offered).count(),
    })
}

pub fn list(program: &Program) -> Result<String, Refusal> {
    let describe = |folder: &PresetFolder| described(&open_preset(folder)?);
    let all = each(&program.presets, describe).into_iter();
    Ok(json::text(&all.collect::<Result<Vec<_>, _>>()?))
}

pub fn get(program: &Program, id: &str) -> Result<String, Refusal> {
    let open = open_preset(find_preset(&program.presets, id)?)?;
    let preset = described(&open)?;
    let items = items_of(&open)?;
    let offered = open.parts.into_iter().filter(|part| part.offered);
    let offers = offered.map(|part| Offer {
        whole: part.id.starts_with("lib/"),
        id: part.id,
        path: part.path,
    });
    Ok(json::text(&Whole {
        preset,
        offers: offers.collect(),
        items,
    }))
}
