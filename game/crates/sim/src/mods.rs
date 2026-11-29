//! Моды: JSON-файлы из папки mods/ рядом с игрой. Мод может добавлять и менять здания
//! (полный набор полей BDef), менять налоги, стартовые деньги и цены дорог не трогая код.
//! Пример — mods/example_mod.json.
use crate::defs::BDef;
use crate::world::World;
use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, Default)]
#[serde(default)]
pub struct Mod { pub name: String, pub author: String, pub buildings: Vec<BDef>, pub start_money: Option<f64>, pub tax_res: Option<f32> }
pub fn apply_mod(w: &mut World, json: &str) -> Result<String, String> { let m: Mod = serde_json::from_str(json).map_err(|e| format!("Ошибка в моде: {e}"))?;
    let n = m.buildings.len(); for b in m.buildings { w.defs.insert(b.id.clone(), b); } if let Some(v) = m.start_money { w.budget.money = v; } if let Some(t) = m.tax_res { w.budget.tax.res = [t; 5]; }
    w.mods.push(m.name.clone()); Ok(format!("Мод «{}» загружен: зданий {}", m.name, n)) }
pub fn export_defs(w: &World) -> String { serde_json::to_string_pretty(&Mod { name: "Экспорт каталога".into(), author: String::new(), buildings: w.defs.values().cloned().collect(), start_money: None, tax_res: None }).unwrap() }
pub fn save(w: &World) -> String { serde_json::to_string(w).unwrap() }
pub fn load(s: &str) -> Result<World, String> { let mut w: World = serde_json::from_str(s).map_err(|e| e.to_string())?; w.after_load(); Ok(w) }
