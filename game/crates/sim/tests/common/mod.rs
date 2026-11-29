#![allow(dead_code)]
pub use sim::defs::*; pub use sim::model::*; pub use sim::util::*; pub use sim::*;
/// плоская карта без реки: всё куплено, деньги бесконечные
pub fn flat() -> World { let mut w = World::new(1, true); w.settings.unlock_all = true; w.settings.sandbox_money = true; w.tiles = vec![true; 25]; w }
pub fn road(w: &mut World, a: [f32; 2], b: [f32; 2], rt: RoadType) -> Vec<Id> { let r = roads::road_xy(w, a, b, rt, SegState::Open); roads::ensure_graph(w); r }
pub fn put(w: &mut World, def: &str, x: f32, y: f32) -> Id { match zoning::place_building(w, def, x, y, 0., true) { Ok(id) => id, Err(e) => panic!("{def}: {e}") } }
pub fn finish_all(w: &mut World) { for _ in 0..3 { let ids: Vec<Id> = w.projects.values().filter(|p| matches!(p.status, PStatus::Queued | PStatus::Active)).map(|p| p.id).collect(); for p in ids { construction::complete_now(w, p); } } roads::ensure_graph(w); }
pub fn seg_at(w: &World, x: f32, y: f32) -> Id { roads::nearest_seg(w, x, y, 30., &|_| true).unwrap().0 }
/// пруд для водозабора и сброса
pub fn pond(w: &mut World, x: f32, y: f32, r: f32) { let n = sim::terrain::N; for j in 0..n { for i in 0..n { let (cx, cy) = ((i as f32 + 0.5) * 16., (j as f32 + 0.5) * 16.); let d = ((cx - x).powi(2) + (cy - y).powi(2)).sqrt(); if d < r { let k = j * n + i; w.ter.h[k] = 8.; w.ter.d[k] = 12.; } } } }
/// маленький готовый город: улицы, электричество, вода, службы, зоны
pub fn town() -> World { let mut w = flat();
    let st = SegState::Open; roads::place_grid(&mut w, 1000., 1000., 1300., 1200., 100., RoadType::Street2, st); roads::ensure_graph(&mut w); zoning::rebuild_cells(&mut w);
    pond(&mut w, 1150., 1330., 60.); road(&mut w, [1150., 1200.], [1150., 1262.], RoadType::Street2);
    put(&mut w, "pump", 1120., 1275.); put(&mut w, "outlet", 1180., 1275.);
    put(&mut w, "substation", 1050., 975.); put(&mut w, "coal", 1180., 965.); 
    roads::road_xy(&mut w, [1180., 990.], [1050., 985.], RoadType::Power, st);
    road(&mut w, [1300., 1000.], [2559., 1000.], RoadType::Street2); progression::detect_outside(&mut w);
    put(&mut w, "cityhall", 1150., 1050.); road(&mut w, [1300., 1100.], [1300., 900.], RoadType::Street2); put(&mut w, "landfill", 1345., 960.);
    w }
pub fn grow_now(w: &mut World, z: Zone, n: usize) -> Vec<Id> { let mut out = vec![]; for _ in 0..n * 4 { if out.len() >= n { break; } if let Some(b) = zoning::grow_building(w, z, None, false) { out.push(b); } } finish_all(w); out }
