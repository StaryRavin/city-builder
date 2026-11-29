//! Зонирование и застройка. Вдоль улиц — клетки 8×8 м до 6 рядов с обеих сторон; клетка
//! принадлежит ближайшей улице. Недоступны клетки на воде, крутом склоне, под дорогами и
//! зданиями, на некупленных участках. Здания растут на участках из клеток одной зоны по спросу.
//! Вместимость — из площади: застройка × этажи × доля полезной площади / норма на человека.
//! На грунтовых и гравийных улицах сначала растёт временное жильё; когда улицу замостят —
//! его сносят и строят капитальное.
use crate::construction::*;
use crate::defs::*;
use crate::model::*;
use crate::roads::*;
use crate::util::*;
use crate::world::World;
use std::collections::HashMap;

const DEPTH: i16 = 6;
pub fn tile_of(x: f32, y: f32) -> usize { ((y / TILE) as usize).min(TILES - 1) * TILES + ((x / TILE) as usize).min(TILES - 1) }
pub fn owned(w: &World, x: f32, y: f32) -> bool { if x < 0. || y < 0. || x >= MAP || y >= MAP { return false; } w.settings.unlock_all || w.tiles[tile_of(x, y)] }
fn dist_to_seg(s: &Seg, p: P2) -> f32 { let mut bd = f32::MAX; for i in 0..s.pts.len() - 1 { bd = bd.min(seg_point_dist(p, s.pts[i], s.pts[i + 1]).0); } bd }

pub fn index_cells(w: &mut World) { w.cell_index = w.cells.iter().enumerate().map(|(i, c)| ((c.seg, c.side, c.i, c.j), i)).collect(); }
/// пересчёт клеток после изменения дорог; зоны переносятся по положению
pub fn rebuild_cells(w: &mut World) {
    let mut old: HashMap<(i32, i32), Zone> = HashMap::new(); for c in &w.cells { if let Some(z) = c.zone { old.insert(((c.c[0] / 4.).round() as i32, (c.c[1] / 4.).round() as i32), z); } }
    let mut grid: HashMap<(i32, i32), Vec<Id>> = HashMap::new();
    for s in w.segs.values() { if s.d().net == Net::Power { continue; } for gx in (s.bb[0] / 64.).floor() as i32..=(s.bb[2] / 64.).floor() as i32 { for gy in (s.bb[1] / 64.).floor() as i32..=(s.bb[3] / 64.).floor() as i32 { grid.entry((gx, gy)).or_default().push(s.id); } } }
    let blockers: Vec<(P2, Vec<P2>)> = w.buildings.values().filter(|b| b.def.is_some()).map(|b| ([b.x, b.y], b.poly.clone())).collect();
    let mut cells = vec![];
    for s in w.segs.values() { let d = s.d(); if !d.zone || s.f_elev > 0.2 || s.f_tunnel > 0.2 { continue; }
        let hw = d.width / 2.; let n_along = ((s.len - 8.) / CELL).floor() as i32; if n_along < 1 { continue; } let off = (s.len - n_along as f32 * CELL) / 2.;
        for side in [1i8, -1] { for i in 0..n_along { let t0 = (off + i as f32 * CELL) / s.len; let t1 = (off + (i + 1) as f32 * CELL) / s.len; let tm = (t0 + t1) / 2.;
            let p0 = seg_point(s, t0); let p1 = seg_point(s, t1); let dm = seg_dir(s, tm); let (nx, ny) = (-dm[1] * side as f32, dm[0] * side as f32);
            for j in 0..DEPTH { let d0 = hw + j as f32 * CELL; let d1 = hw + (j + 1) as f32 * CELL;
                let poly = [[p0[0] + nx * d0, p0[1] + ny * d0], [p1[0] + nx * d0, p1[1] + ny * d0], [p1[0] + nx * d1, p1[1] + ny * d1], [p0[0] + nx * d1, p0[1] + ny * d1]];
                let c = [(poly[0][0] + poly[1][0] + poly[2][0] + poly[3][0]) / 4., (poly[0][1] + poly[1][1] + poly[2][1] + poly[3][1]) / 4.];
                let mut ok = owned(w, c[0], c[1]) && w.ter.water(c[0], c[1]) < 0.2 && w.ter.slope(c[0], c[1]) < 0.45;
                if ok { let own = hw + (j as f32 + 0.5) * CELL;
                    if let Some(cand) = grid.get(&((c[0] / 64.).floor() as i32, (c[1] / 64.).floor() as i32)) { for o in cand { if *o == s.id { continue; } let os = &w.segs[o]; let od = os.d(); let dd = dist_to_seg(os, c);
                        if dd < od.width / 2. + CELL * 0.55 && os.f_tunnel < 0.5 { ok = false; break; } if od.zone && dd < own - 0.5 && os.f_elev < 0.2 { ok = false; break; } } } }
                if ok { for (bc, bp) in &blockers { if (bc[0] - c[0]).abs() < 90. && (bc[1] - c[1]).abs() < 90. && point_in_poly(c, bp) { ok = false; break; } } }
                if !ok { break; }
                cells.push(Cell { seg: s.id, side, i: i as i16, j, poly, c, zone: old.get(&((c[0] / 4.).round() as i32, (c[1] / 4.).round() as i32)).cloned(), b: None }); } } } }
    w.cells = cells; index_cells(w);
    // привязка клеток к стоящим зданиям по центру
    let bl: Vec<(Id, P2, Vec<P2>)> = w.buildings.values().filter(|b| b.zone.is_some()).map(|b| (b.id, [b.x, b.y], b.poly.clone())).collect();
    for (bid, bc, poly) in bl { let mut nc = vec![]; for (i, c) in w.cells.iter_mut().enumerate() { if (c.c[0] - bc[0]).abs() < 60. && (c.c[1] - bc[1]).abs() < 60. && point_in_poly(c.c, &poly) { c.b = Some(bid); nc.push(i); } } w.buildings.get_mut(&bid).unwrap().cells = nc; }
    w.cells_dirty = false; w.b_ver += 1;
}
pub fn paint_zone(w: &mut World, x: f32, y: f32, r: f32, z: Option<Zone>) -> usize { if w.cells_dirty { rebuild_cells(w); } let mut n = 0;
    for c in w.cells.iter_mut() { if dist(c.c, [x, y]) > r || c.b.is_some() { continue; } c.zone = z; n += 1; } n }
pub fn paint_zone_poly(w: &mut World, poly: &[P2], z: Option<Zone>) -> usize { if w.cells_dirty { rebuild_cells(w); } let mut n = 0; for c in w.cells.iter_mut() { if c.b.is_none() && point_in_poly(c.c, poly) { c.zone = z; n += 1; } } n }
/// зонировать все свободные клетки вдоль сегмента (обе стороны, depth рядов)
pub fn zone_along(w: &mut World, sid: Id, z: Zone, depth: i16) -> usize { if w.cells_dirty { rebuild_cells(w); } let mut n = 0; for c in w.cells.iter_mut() { if c.seg == sid && c.j < depth && c.b.is_none() { c.zone = Some(z); n += 1; } } n }

pub fn district_style(w: &World, d: u16) -> Style { w.districts.get(&d).and_then(|x| x.style).unwrap_or(w.settings.style) }
pub fn new_building(w: &mut World, mut b: Building) -> Id { let id = w.id(); b.id = id; b.level = b.level.max(1); b.district = w.ter.district[crate::terrain::idx(b.x, b.y)];
    let st = district_style(w, b.district); let sd = st.d(); b.style = Some(st); b.wall = sd.walls[id as usize % sd.walls.len()]; b.roof = sd.roofs[(id as usize >> 2) % sd.roofs.len()];
    b.power_ok = 1.; b.water_ok = 1.; b.water_q = 1.; b.hv_ratio = 1.; if b.state.is_none() { b.state = Some(BState::Plan); }
    w.buildings.insert(id, b); w.b_ver += 1; id }
/// вместимость из площади: 1–2 семьи в частном доме, сотни в многоэтажке, тысячи в небоскрёбе
pub fn footprint(b: &Building) -> f32 { match b.zone { Some(z) if b.temp.is_none() => b.area * z.d().cover, _ => b.area * 0.5 } }
pub fn capacity_of(b: &mut Building) { let z = b.zone.unwrap(); let zd = z.d(); let fp = footprint(b); let gross = fp * b.floors as f32 * zd.eff;
    if let Some(tk) = b.temp { if zd.kind == ZKind::Res { b.homes = if tk == TempKind::Barrack { ((b.area / 40.).round() as u32).max(2) } else { ((b.area / 80.).round() as u32).max(1) }; b.cap = b.homes * if tk == TempKind::Barrack { 2 } else { 3 }; b.jobs = 0; }
        else { b.jobs = ((b.area / 40.).round() as u32).max(2); b.homes = 0; } b.park_cap = 1 + b.homes; return; }
    match zd.kind { ZKind::Res => { if z == Zone::ResLow { b.homes = if fp * b.floors as f32 > 260. { 2 } else { 1 }; } else { b.homes = ((gross / 70.).floor() as u32).max(1); } b.cap = ((gross / zd.m2).floor() as u32).max(b.homes); b.jobs = 0; }
        ZKind::Mix => { let ground = fp * zd.eff; let up = fp * (b.floors.max(2) - 1) as f32 * zd.eff; b.jobs = ((ground / 30.).floor() as u32).max(2); b.homes = ((up / 70.).floor() as u32).max(1); b.cap = (up / zd.m2) as u32; }
        _ => { b.jobs = ((gross / zd.m2).floor() as u32).max(2); b.homes = 0; b.cap = 0; } }
    b.park_cap = match zd.kind { ZKind::Res => if z == Zone::ResLow { 2 } else { (b.homes as f32 * 0.6).round() as u32 }, ZKind::Mix => (b.homes as f32 * 0.4 + b.jobs as f32 * 0.1).round() as u32, _ => (b.jobs as f32 * 0.3).round() as u32 }; }
pub fn job_edu(w: &World, b: &Building) -> u8 { if let Some(d) = w.bdef(b) { if let Some(e) = d.job_edu { return e; } return match d.cat { Cat::Edu | Cat::Health => 3, Cat::Extract => 0, Cat::Process => 1, _ => 2 }; }
    job_edu_zone(b.zkind().unwrap_or(ZKind::Com), b.level) }

fn lot_poly(cells: &[&Cell]) -> [P2; 4] { let f0 = cells.iter().filter(|c| c.j == 0).min_by_key(|c| c.i).unwrap(); let f1 = cells.iter().filter(|c| c.j == 0).max_by_key(|c| c.i).unwrap();
    let dm = cells.iter().map(|c| c.j).max().unwrap(); let b0 = cells.iter().find(|c| c.i == f0.i && c.j == dm).unwrap(); let b1 = cells.iter().find(|c| c.i == f1.i && c.j == dm).unwrap();
    [f0.poly[0], f1.poly[1], b1.poly[2], b0.poly[3]] }
/// вырастить здание зоны z (у клетки at, если указана)
pub fn grow_building(w: &mut World, z: Zone, at: Option<usize>, force_temp: bool) -> Option<Id> {
    if w.cells_dirty { rebuild_cells(w); }
    let front: Vec<usize> = match at { Some(i) => vec![i], None => w.cells.iter().enumerate().filter(|(_, c)| c.zone == Some(z) && c.b.is_none() && c.j == 0 && w.segs.get(&c.seg).is_some_and(|s| s.state == SegState::Open)).map(|(i, _)| i).collect() };
    if front.is_empty() { return None; } let zd = z.d();
    for _ in 0..12 { let ci = front[w.rng.idx(front.len())]; let c0 = w.cells[ci].clone();
        let wide = w.rng.int(zd.wide[0] as i64, zd.wide[1] as i64) as i16; let dep = w.rng.int(zd.depth[0] as i64, zd.depth[1] as i64) as i16;
        let mut lot: Option<(Vec<usize>, i16, i16)> = None;
        'f: for wd in (zd.wide[0] as i16..=wide).rev() { for dp in (2.max(zd.depth[0] as i16 - 1)..=dep).rev() { let mut l = vec![]; let mut ok = true;
            'c: for i in c0.i..c0.i + wd { for j in 0..dp { match w.cell_index.get(&(c0.seg, c0.side, i, j)) { Some(&k) if w.cells[k].zone == Some(z) && w.cells[k].b.is_none() => l.push(k), _ => { ok = false; break 'c; } } } }
            if ok { lot = Some((l, wd, dp)); break 'f; } } }
        let Some((cells, wd, dp)) = lot else { continue };
        let s = w.segs[&c0.seg].clone(); let refs: Vec<&Cell> = cells.iter().map(|&k| &w.cells[k]).collect(); let poly = lot_poly(&refs);
        let cx = poly.iter().map(|p| p[0]).sum::<f32>() / 4.; let cy = poly.iter().map(|p| p[1]).sum::<f32>() / 4.;
        let temp = !s.d().paved || force_temp; let lv = w.ter.lv[crate::terrain::idx(cx, cy)];
        let mut floors = if temp { 1 } else { (zd.floors[0] as f32 + (zd.floors[1] - zd.floors[0]) as f32 * clamp(lv * w.rng.f32() * 1.3, 0., 1.)).round() as u8 };
        let dstr = w.ter.district[crate::terrain::idx(cx, cy)]; if w.policy(Policy::HeightLimit, dstr) { floors = floors.min(5); }
        floors = floors.max(zd.floors[0]); if temp { floors = 1; }
        let n_along = ((s.len - 8.) / CELL).floor().max(1.); let tm = cells.iter().map(|&k| w.cells[k].i as f32).sum::<f32>() / cells.len() as f32 + 0.5;
        let t = clamp(((s.len - n_along * CELL) / 2. + tm * CELL) / s.len, 0., 1.);
        let tk = if temp { Some(if zd.kind == ZKind::Res { let r = w.rng.f(); if r < 0.4 { TempKind::Barrack } else if r < 0.7 { TempKind::Trailer } else { TempKind::Modular } } else { TempKind::Shed }) } else { None };
        let name = match tk { Some(t) => t.name().to_string(), None => zone_name(w, z, floors) };
        let mut b = Building { zone: Some(z), x: cx, y: cy, poly: poly.to_vec(), area: wd as f32 * dp as f32 * CELL * CELL, floors, seg: Some(s.id), t, temp: tk, name, cells: cells.clone(), ..Default::default() };
        capacity_of(&mut b); let id = new_building(w, b); for &k in &cells { w.cells[k].b = Some(id); }
        project_for_building(w, id); return Some(id); }
    None }
fn zone_name(w: &mut World, z: Zone, f: u8) -> String { match z.kind() { ZKind::Res => if f <= 2 { "Частный дом" } else if f <= 6 { "Жилой дом" } else { "Жилая башня" }.into(),
    ZKind::Com => if f <= 2 { w.rng.pick(&["Магазин", "Кафе", "Лавка", "Пекарня", "Аптека"]).to_string() } else { "Торговый центр".into() },
    ZKind::Off => if f > 20 { "Небоскрёб" } else { "Офисное здание" }.into(), ZKind::Ind => w.rng.pick(&["Склад", "Цех", "Мастерская", "Фабрика"]).to_string(), ZKind::Mix => "Дом с магазином".into() } }
pub fn grow_on_cells(w: &mut World, z: Zone, cells: &[usize]) -> Option<Id> { if w.cells_dirty { rebuild_cells(w); }
    let c0 = cells.iter().filter(|&&k| k < w.cells.len() && w.cells[k].b.is_none()).min_by_key(|&&k| (w.cells[k].j, w.cells[k].i)).cloned()?;
    for &k in cells { if k < w.cells.len() { w.cells[k].zone = Some(z); } } if w.cells[c0].j != 0 { return None; } grow_building(w, z, Some(c0), false) }

/// поставить служебное/особое здание; вход — с ближайшей дороги
pub fn place_building(w: &mut World, def: &str, x: f32, y: f32, rot: f32, instant: bool) -> Result<Id, String> {
    let d = w.defs.get(def).ok_or("нет такого здания")?.clone();
    if !w.unlocked(&d) { return Err(format!("Откроется на вехе «{}»", MILESTONES[d.unlock.min(6)].name)); }
    if d.unique && w.buildings.values().any(|b| b.is(def)) { return Err("Уже построено".into()); }
    if !instant && !w.can_afford(d.cost) { return Err("Не хватает денег".into()); }
    let (hw, hd) = (d.size[0] / 2., d.size[1] / 2.); let (c, s) = (rot.cos(), rot.sin());
    let poly: Vec<P2> = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].iter().map(|[u, v]| [x + u * c - v * s, y + u * s + v * c]).collect();
    if poly.iter().any(|p| !owned(w, p[0], p[1])) { return Err("Участок карты не куплен".into()); }
    let wet = w.ter.water(x, y) > 0.3 || poly.iter().any(|p| w.ter.water(p[0], p[1]) > 0.3);
    if d.needs_water && !wet { return Err("Нужно ставить у воды (край — на реке)".into()); }
    if !d.needs_water && w.ter.water(x, y) > 0.3 { return Err("Нельзя строить на воде".into()); }
    if let Some(r) = d.res { let k = crate::terrain::idx(x, y); let v = match r { NatRes::Oil => w.ter.oil[k], NatRes::Ore => w.ter.ore[k], NatRes::Fertile => w.ter.fertile[k], NatRes::Forest => w.ter.forest[k] }; if v < 0.05 { return Err(format!("Здесь нет ресурса: {:?}", r)); } }
    for b in w.buildings.values() { if (b.x - x).abs() > 200. || (b.y - y).abs() > 200. { continue; } if b.def.is_some() && poly_overlap(&poly, &b.poly) { return Err("Мешает другое здание".into()); } }
    for sg in w.segs.values() { if sg.d().net == Net::Power || sg.f_elev > 0.5 || sg.f_tunnel > 0.5 { continue; } if sg.bb[0] > x + hw + hd || sg.bb[2] < x - hw - hd || sg.bb[1] > y + hw + hd || sg.bb[3] < y - hw - hd { continue; }
        if sg.pts.iter().any(|p| point_in_poly(*p, &poly)) { return Err("Мешает дорога".into()); } }
    let acc = nearest_road_point(w, x, y, hw.max(hd) + 40., &|s: &Seg| s.d().net == Net::Road && s.d().lanes[0] + s.d().lanes[1] > 0 && !s.d().highway);
    if acc.is_none() { return Err("Нужна дорога рядом (до 30 м от края)".into()); }
    // зональные здания под новым — снос с расселением
    let hit: Vec<Id> = w.buildings.values().filter(|b| b.zone.is_some() && (b.x - x).abs() < 120. && (b.y - y).abs() < 120. && poly_overlap(&poly, &b.poly)).map(|b| b.id).collect();
    if !hit.is_empty() { return Err("Мешают дома — сначала снесите их".into()); }
    let acc = acc.unwrap();
    let b = Building { def: Some(def.into()), x, y, rot, poly: poly.clone(), area: d.size[0] * d.size[1], floors: d.floors, seg: Some(acc.seg), t: acc.t, name: d.name.clone(), jobs: d.jobs, homes: d.homes, cap: d.homes * 2,
        park_cap: if d.spots > 0 { d.spots } else { (d.jobs as f32 * 0.3 + d.homes as f32 * 0.5 + d.tourism * 5.) as u32 }, ..Default::default() };
    let id = new_building(w, b);
    for c in w.cells.iter_mut() { if c.b.is_none() && point_in_poly(c.c, &poly) { c.zone = None; } }
    w.cells_dirty = true;
    if instant { let b = w.buildings.get_mut(&id).unwrap(); b.state = Some(BState::Open); b.built = w.time; building_opened(w, id); } else { project_for_building(w, id); }
    Ok(id) }
pub fn building_opened(w: &mut World, id: Id) { let Some(b) = w.buildings.get(&id) else { return }; let d = b.def.clone(); w.b_ver += 1;
    if let Some(d) = d { let bd = w.def(&d).clone(); if bd.mode.is_some() || !bd.hub.is_empty() { crate::transit::station_opened(w, id); } if d == "airport" || d == "cargoair" { crate::progression::add_air(w, id); } if d == "harbor" || d == "cruise" { crate::progression::add_sea(w, id); } }
}
pub fn remove_building(w: &mut World, id: Id) { if w.buildings.get(&id).is_some_and(|b| b.open() || !b.households.is_empty()) { crate::population::evict_building(w, id); }
    let Some(b) = w.buildings.remove(&id) else { return };
    for &k in &b.cells { if k < w.cells.len() && w.cells[k].b == Some(id) { w.cells[k].b = None; } }
    for c in w.cells.iter_mut() { if c.b == Some(id) { c.b = None; } }
    let stops: Vec<Id> = w.stops.values().filter(|s| s.b == Some(id)).map(|s| s.id).collect(); for s in stops { crate::transit::remove_stop(w, s); }
    for car in w.cars.values_mut() { if car.park == Some(Park::B(id)) { car.park = None; } }
    // машины, стоявшие у здания, переставляем к дому семьи / на улицу
    let lost: Vec<Id> = w.cars.values().filter(|c| c.park.is_none() && c.veh.is_none()).map(|c| c.id).collect();
    for cid in lost { crate::traffic::repark_or_sell(w, cid); }
    w.cells_dirty = b.def.is_some(); w.b_ver += 1; }

/// рост, уровни зданий, замена временных (раз в час)
pub fn zoning_tick(w: &mut World) {
    if w.cells_dirty { rebuild_cells(w); }
    let pending = w.projects.values().filter(|p| p.kind == PKind::Bld && p.private && matches!(p.status, PStatus::Queued | PStatus::Active)).count();
    let max_pending = 16 + w.stats.pop / 40;
    let dm = w.demand.clone();
    let groups: [(f32, &[Zone]); 5] = [(dm.res, &[Zone::ResLow, Zone::ResMed, Zone::ResHigh]), (dm.com, &[Zone::ComLow, Zone::ComHigh]), (dm.off, &[Zone::Office]), (dm.ind, &[Zone::Ind]), (dm.res.max(dm.com), &[Zone::Mixed])];
    let mut started = 0;
    for (d, zs) in groups { if d <= 0.05 { continue; } for &z in zs { if pending + started > max_pending { break; } if w.rng.f32() < d * 0.9 { if grow_building(w, z, None, false).is_some() { started += 1; } } } }
    // временное → капитальное; уровни
    let ids: Vec<Id> = w.buildings.values().filter(|b| b.zone.is_some() && b.open()).map(|b| b.id).collect();
    // замена идёт постепенно: свободные квартиры — общий бюджет на этот тик (за вычетом семей, которых ещё
    // расселяют из уже заменяемых домов), а рабочие места сносятся не больше чем в 1/5 временных
    // строений с работой одновременно. Раньше все дома сверялись с одним и тем же числом свободных
    // квартир, и после мощения улиц разом сносились десятки бараков: бездомные, безработица 88%
    let mut vac_budget = w.stats.vac_homes as i64 - w.buildings.values().filter(|b| b.replacing && b.st() == BState::Evict).map(|b| b.households.len() as i64).sum::<i64>();
    let temp_jobs = w.buildings.values().filter(|b| b.temp.is_some() && b.jobs > 0).count();
    let mut jobs_slots = (temp_jobs / 5).max(1) as i64 - w.buildings.values().filter(|b| b.replacing && b.jobs > 0).count() as i64;
    for id in ids { let b = &w.buildings[&id];
        if b.temp.is_some() { let paved = b.seg.and_then(|s| w.segs.get(&s)).is_some_and(|s| s.d().paved);
            let homes_ok = b.homes == 0 || vac_budget > b.homes as i64; let jobs_ok = b.jobs == 0 || jobs_slots > 0;
            if paved && !b.replacing && w.time - b.built > 20. * DAY && homes_ok && jobs_ok && w.rng.chance(0.03) { let z = b.zone.unwrap(); let (hm, jb) = (b.homes as i64, b.jobs);
                if let Some(_) = project_for_demolish(w, id) { let bb = w.buildings.get_mut(&id).unwrap(); bb.replacing = true; bb.regrow = Some(z); vac_budget -= hm; if jb > 0 { jobs_slots -= 1; }
                    w.log("Временное жильё заменяется капитальным"); } }
            continue; }
        if b.historic || b.renovating { continue; }
        let want = target_level(w, b); if want > b.level && b.level < 5 && w.rng.chance(0.02) { let l = b.level + 1; w.buildings.get_mut(&id).unwrap().renovating = true; project_for_renovate(w, id, l); } }
}
pub fn target_level(w: &World, b: &Building) -> u8 { let lv = w.ter.lv[crate::terrain::idx(b.x, b.y)]; let cv = &b.cov;
    let svc = [Cov::Health, Cov::Police, Cov::Fire, Cov::Edu, Cov::Garbage, Cov::Post, Cov::Telecom].iter().filter(|c| cv[**c as usize] > 0.2).count();
    let ppl = if b.residents.is_empty() { &b.workers } else { &b.residents }; let edu = if ppl.is_empty() { 0. } else { ppl.iter().filter_map(|i| w.citizens.get(i)).map(|c| c.edu as f32).sum::<f32>() / ppl.len() as f32 };
    let mut l = 1; if lv > 0.35 && svc >= 3 { l = 2; } if lv > 0.5 && svc >= 4 && edu >= 1.5 { l = 3; } if lv > 0.65 && svc >= 5 && edu >= 2.2 { l = 4; } if lv > 0.8 && svc >= 6 && edu >= 3. { l = 5; }
    if !b.power || !b.water { l = 1; } l }
