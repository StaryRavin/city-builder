//! Стартовая карта: центральный участок куплен, к нему от восточного края идёт шоссе (две
//! встречные половины), по северу — железная дорога за границу; река с запада на восток.
use crate::defs::*;
use crate::model::*;
use crate::roads::*;
use crate::util::Id;
use crate::world::World;

pub fn new_game(seed: u64) -> World { let mut w = World::new(seed, false);
    let y = 1200.; // шоссе с востока в центр
    place_parallel(&mut w, [MAP - 2., y], [1290., y], RoadType::Highway, 22., None, 0., SegState::Open);
    // съезд: к будущему городу
    let a = snap_point(&w, 1290., y - 11., Net::Road, None, 0., 0., 0., 0.); let b = snap_point(&w, 1290., y + 11., Net::Road, None, 0., 0., 0., 0.);
    if let (Some(an), Some(bn)) = (a.node, b.node) { let m = add_node(&mut w, 1240., y, None); add_segment(&mut w, an, m, RoadType::Ramp, None, SegState::Open); add_segment(&mut w, m, bn, RoadType::Ramp, None, SegState::Open);
        let c = add_node(&mut w, 1180., y, None); add_segment(&mut w, m, c, RoadType::Street2, None, SegState::Open); w.nodes.get_mut(&c).unwrap().keep = true; }
    // ж/д на севере, через карту
    let r1 = snap_point(&w, 2., 300., Net::Rail, None, 0., 0., 0., 0.); let r2 = snap_point(&w, MAP - 2., 360., Net::Rail, None, 0., 0., 0., 0.);
    place_road(&mut w, r1, r2, RoadType::Rail, Some([1280., 250.]), 0., None, SegState::Open);
    for s in w.segs.values_mut() { if s.rtype != RoadType::Street2 { s.federal = true; } } // трасса и ж/д — федеральные, город их не содержит
    crate::progression::detect_outside(&mut w); crate::zoning::rebuild_cells(&mut w); ensure_graph(&mut w); crate::construction::crew_pool(&mut w);
    w.log("Добро пожаловать! Проложите улицы от съезда с шоссе, разметьте зоны и поставьте подстанцию, водозабор и сброс."); w }
/// город для тестов и демо: улицы, зоны, сети и службы сразу открыты
pub fn demo_city(seed: u64) -> World { let mut w = new_game(seed); w.settings.unlock_all = true; w.budget.money = 5_000_000.;
    let st = SegState::Open;
    let segs = place_grid(&mut w, 880., 1020., 1180., 1200., 90., RoadType::Street2, st);
    let main = snap_point(&w, 1180., 1200., Net::Road, None, 0., 0., 0., 0.); let _ = main;
    let mut zs = vec![]; for (i, s) in segs.iter().enumerate() { zs.push((*s, match i % 5 { 0 | 1 | 2 => Zone::ResLow, 3 => Zone::ComLow, _ => Zone::ResMed })); }
    crate::zoning::rebuild_cells(&mut w); for (s, z) in zs { if w.segs.contains_key(&s) { crate::zoning::zone_along(&mut w, s, z, 4); } }
    let ind = road_xy(&mut w, [1180., 1110.], [1180., 960.], RoadType::Street2, st);
    crate::zoning::rebuild_cells(&mut w); for s in ind { crate::zoning::zone_along(&mut w, s, Zone::Ind, 5); }
    for (d, x, y) in [("substation", 1000., 1000.), ("cityhall", 1030., 1062.), ("clinic", 940., 1155.), ("school1", 1120., 1155.), ("fire", 1120., 1062.), ("police", 940., 1062.), ("landfill", 1237., 1070.), ("cemetery", 832., 1060.), ("park", 1030., 1155.), ("depot", 835., 1150.), ("coal", 1235., 990.), ("busdepot", 1090., 1000.)] {
        if let Err(e) = crate::zoning::place_building(&mut w, d, x, y, 0., true) { w.log(format!("demo: {} — {}", d, e)); } }
    // ЛЭП от ТЭС к подстанции
    let p1 = snap_point(&w, 1235., 960., Net::Power, None, 0., 0., 0., 0.); let p2 = snap_point(&w, 1000., 990., Net::Power, None, 0., 0., 0., 0.); place_road(&mut w, p1, p2, RoadType::Power, None, 0., None, st);
    // вода: водозабор выше по течению, сброс — ниже (река на юге)
    let ry = crate::terrain::river_y(900.); let wr = road_xy(&mut w, [900., 1200.], [900., ry - 60.], RoadType::Street2, st);
    let _ = wr; let _ = crate::zoning::place_building(&mut w, "pump", 900. - 20., ry - 30., 0., true);
    let ry2 = crate::terrain::river_y(1300.); road_xy(&mut w, [1180., 1200.], [1300., ry2 - 60.], RoadType::Street2, st);
    let _ = crate::zoning::place_building(&mut w, "outlet", 1300. + 20., ry2 - 30., 0., true);
    crate::traffic::auto_signals(&mut w); crate::zoning::rebuild_cells(&mut w); ensure_graph(&mut w); w.topo_ver += 1;
    // первая очередь домов уже построена и заселена — чтобы демо было живым с первой минуты
    w.demand = Demand { res: 1., com: 0.6, ind: 0.6, off: 0.3, move_in: 1. }; for _ in 0..3 { crate::zoning::zoning_tick(&mut w); }
    let ids: Vec<Id> = w.projects.keys().cloned().collect(); for p in ids { crate::construction::complete_now(&mut w, p); } ensure_graph(&mut w);
    for _ in 0..2 { crate::population::population_daily(&mut w); } crate::construction::crew_pool(&mut w);
    // статистика (жители, работа, жильё) сразу, а не через игровой час — иначе в верхней строке «Жителей: 0»;
    // спрос оставляем заданным выше
    let d = w.demand.clone(); crate::economy::demand_tick(&mut w); w.demand = d; w }
