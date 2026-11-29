mod common; use common::*;
fn build(w: &mut World, a: [f32; 2], b: [f32; 2], rt: RoadType) -> Vec<Id> { let s = roads::road_xy(w, a, b, rt, SegState::Plan); construction::project_for_segments(w, &s); s }
#[test] #[ignore]
fn new_game_year() { let mut w = scenario::new_game(7); let t0 = std::time::Instant::now();
    // как игрок: от съезда (1180,1200) гравийка на юг и сетка грунтовок в стартовом участке (1024–1536).
    // Раньше сетка шла на восток по y = 1100–1300 — прямо по шоссе (две проезжие части y = 1189 и 1211)
    build(&mut w, [1180., 1200.], [1180., 1300.], RoadType::Gravel); for (a, b) in [([1180., 1300.], [1480., 1300.]), ([1180., 1400.], [1480., 1400.]), ([1180., 1500.], [1480., 1500.]), ([1280., 1300.], [1280., 1500.]), ([1380., 1300.], [1380., 1500.]), ([1180., 1300.], [1180., 1500.])] { build(&mut w, a, b, RoadType::Dirt); }
    w.run_minutes(DAY * 10., 6.); zoning::rebuild_cells(&mut w);
    let segs: Vec<Id> = w.segs.values().filter(|s| matches!(s.rtype, RoadType::Dirt | RoadType::Gravel)).map(|s| s.id).collect();
    for (i, s) in segs.iter().enumerate() { zoning::zone_along(&mut w, *s, match i % 5 { 0 | 1 | 2 => Zone::ResLow, 3 => Zone::ComLow, _ => Zone::Ind }, 4); }
    println!("after roads: money {:.0} projects {}", w.budget.money, w.projects.values().filter(|p| p.status != PStatus::Done).count());
    let mut log = |w: &World, m: usize| { let s = &w.stats; println!("m{} vacj {} labor {} fires {} burned {} pop {} homes {} unemp {:.2} money {:.0} inc {:.0} exp {:.0} D {:.2}/{:.2}/{:.2}/{:.2} happy {:.2} veh {} temp {} perm {} t {:?}", m, s.vac_jobs, s.labor, s.fires, s.burned_down, s.pop, s.homes, s.unemp, w.budget.money,
        w.budget.last.inc.values().sum::<f64>(), w.budget.last.exp.values().sum::<f64>(), w.demand.res, w.demand.com, w.demand.ind, w.demand.off, s.happy, w.vehicles.len(), w.buildings.values().filter(|b| b.temp.is_some()).count(), w.buildings.values().filter(|b| b.zone.is_some() && b.temp.is_none()).count(), t0.elapsed()); };
    for m in 0..2 { w.run_minutes(DAY * 30., 6.); log(&w, m); }
    // мощение главной улицы, электричество и вода, службы
    // вся главная улица (y = 1400): поперечные улицы делят её на несколько звеньев, раньше мостилось только одно
    let main: Vec<Id> = w.segs.values().filter(|s| s.rtype == RoadType::Dirt && (w.nodes[&s.a].y - 1400.).abs() < 3. && (w.nodes[&s.b].y - 1400.).abs() < 3.).map(|s| s.id).collect();
    let r = construction::project_for_reconstruct(&mut w, &main, Change { rtype: Some(RoadType::Street2), add: vec![], remove: vec![] }); println!("pave {:?} ({} звеньев)", r.is_some(), main.len());
    for (d, x, y) in [("cityhall", 1230., 1350.), ("clinic", 1330., 1350.), ("school1", 1230., 1450.), ("fire", 1430., 1350.), ("police", 1330., 1450.), ("landfill", 1440., 1250.)] { let r = zoning::place_building(&mut w, d, x, y, 0., false); println!("{d}: {:?}", r.err()); }
    for m in 2..12 { w.run_minutes(DAY * 30., 6.); log(&w, m); }
    let mut up: std::collections::BTreeMap<String, f64> = Default::default(); for s in w.segs.values() { if s.state == SegState::Open && !s.federal { *up.entry(s.d().name.to_string()).or_default() += s.d().upkeep * s.len as f64 / 100.; } } println!("upkeep {:?}", up);
    println!("modes {:?}\nemig {:?}\nlast inc {:?}\nlast exp {:?}", w.stats.modes, w.stats.emig_reason, w.budget.last.inc, w.budget.last.exp);
}
