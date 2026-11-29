//! Прогрессия: вехи по населению открывают здания и право покупки участков карты; игрок сам
//! выбирает, какие соседние участки купить. Внешние связи: дорога или ж/д, доведённая до края
//! карты, становится выездом; аэропорт и порт открывают воздушный и морской пути.
use crate::defs::*;
use crate::model::*;
use crate::world::World;
use crate::util::Id;

pub fn check_milestones(w: &mut World) { while w.milestone + 1 < MILESTONES.len() && w.stats.pop >= MILESTONES[w.milestone + 1].pop { w.milestone += 1; let m = &MILESTONES[w.milestone];
    let (name, money) = (m.name, m.money); w.earn(money, "milestone"); w.log(format!("🏆 Новая веха: {} — открыты новые здания и участки", name)); } }
pub fn tiles_allowed(w: &World) -> usize { MILESTONES[..=w.milestone].iter().map(|m| m.tiles).sum() }
pub fn tile_cost(w: &World) -> f64 { 80000. * (1 + w.tiles_bought) as f64 }
pub fn can_buy_tile(w: &World, t: usize) -> Result<(), String> { if t >= w.tiles.len() || w.tiles[t] { return Err("Уже куплен".into()); }
    let (x, y) = ((t % TILES) as i64, (t / TILES) as i64); let adj = [(-1, 0), (1, 0), (0, -1), (0, 1)].iter().any(|(dx, dy)| { let (a, b) = (x + dx, y + dy); a >= 0 && b >= 0 && a < TILES as i64 && b < TILES as i64 && w.tiles[b as usize * TILES + a as usize] });
    if !adj { return Err("Можно купить только соседний участок".into()); }
    if !w.settings.unlock_all && w.tiles.iter().filter(|x| **x).count() >= tiles_allowed(w) { return Err("Нужна следующая веха".into()); }
    if !w.can_afford(tile_cost(w)) { return Err("Не хватает денег".into()); } Ok(()) }
pub fn buy_tile(w: &mut World, t: usize) -> Result<(), String> { can_buy_tile(w, t)?; let c = tile_cost(w); w.spend(c, "tiles"); w.tiles[t] = true; w.tiles_bought += 1; w.cells_dirty = true; Ok(()) }
/// выезды: тупики дорог/ж/д у края карты
pub fn detect_outside(w: &mut World) { let mut found = vec![];
    for n in w.nodes.values() { if n.segs.len() != 1 { continue; } let s = &w.segs[&n.segs[0]]; if s.state != SegState::Open { continue; } let net = s.d().net;
        let edge = n.x < 20. || n.y < 20. || n.x > MAP - 20. || n.y > MAP - 20.; if !edge { continue; }
        let mode = match net { Net::Road => OutMode::Road, Net::Rail => OutMode::Rail, _ => continue };
        if w.outside.iter().any(|o| o.node == Some(n.id)) { continue; } found.push((n.id, n.x, n.y, mode)); }
    for (nid, x, y, mode) in found { let id = w.id(); let name = match mode { OutMode::Road => format!("Шоссе {}", w.outside.len() + 1), _ => format!("Железная дорога {}", w.outside.len() + 1) };
        w.outside.push(Outside { id, mode, node: Some(nid), x, y, name: name.clone() }); w.log(format!("Новая внешняя связь: {}", name)); }
    w.outside.retain(|o| o.node.map_or(true, |n| w.nodes.contains_key(&n))); }
pub fn add_air(w: &mut World, bid: Id) { if w.outside.iter().any(|o| o.mode == OutMode::Air) { return; } let b = &w.buildings[&bid]; let (x, y) = (b.x, b.y); let id = w.id(); w.outside.push(Outside { id, mode: OutMode::Air, node: None, x, y, name: "Воздушный путь".into() }); }
pub fn add_sea(w: &mut World, bid: Id) { if w.outside.iter().any(|o| o.mode == OutMode::Water) { return; } let b = &w.buildings[&bid]; let (x, y) = (b.x, b.y); let id = w.id(); w.outside.push(Outside { id, mode: OutMode::Water, node: None, x, y, name: "Морской путь".into() }); }
// ---------- районы ----------
pub fn new_district(w: &mut World, name: &str) -> u16 { let id = w.districts.keys().max().cloned().unwrap_or(0) + 1; let pal = [[220, 80, 80], [80, 160, 220], [220, 180, 60], [140, 90, 200], [60, 180, 120], [230, 120, 40]];
    w.districts.insert(id, District { id, name: name.into(), style: None, tax: DTax::default(), policies: Default::default(), color: pal[id as usize % pal.len()] }); id }
pub fn paint_district(w: &mut World, x: f32, y: f32, r: f32, d: u16) { let cs = crate::terrain::CS; let n = crate::terrain::N; let (ci, cj, rr) = (x / cs, y / cs, r / cs);
    for j in (cj - rr).floor() as i64..=(cj + rr).ceil() as i64 { for i in (ci - rr).floor() as i64..=(ci + rr).ceil() as i64 { if i < 0 || j < 0 || i >= n as i64 || j >= n as i64 { continue; } if ((i as f32 + 0.5 - ci).powi(2) + (j as f32 + 0.5 - cj).powi(2)).sqrt() > rr { continue; } w.ter.district[j as usize * n + i as usize] = d; } }
    let dd = &w.ter.district; for s in w.segs.values_mut() { let m = crate::roads::seg_point(s, 0.5); s.district = dd[crate::terrain::idx(m[0], m[1])]; }
    for b in w.buildings.values_mut() { b.district = dd[crate::terrain::idx(b.x, b.y)]; } }
