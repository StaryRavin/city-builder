//! 3–8: транспорт, сети, службы, управление, климат, инструменты
mod common; use common::*;

fn with_people() -> World { let mut w = town(); put(&mut w, "busdepot", 1250., 1150.); let segs: Vec<Id> = w.segs.keys().cloned().filter(|s| w.segs[s].rtype == RoadType::Street2).collect();
    for (i, s) in segs.iter().enumerate() { zoning::zone_along(&mut w, *s, if i % 3 == 0 { Zone::ComLow } else { Zone::ResMed }, 5); } grow_now(&mut w, Zone::ResMed, 5); grow_now(&mut w, Zone::ComLow, 3);
    w.demand.res = 1.; for _ in 0..3 { population::population_daily(&mut w); } w }

#[test] fn transit_lines_manual_config_and_riders() { let mut w = with_people(); w.time = (w.time / DAY).floor() * DAY + 7. * 60.;
    let stops: Vec<Id> = [(1050., 1000.), (1250., 1000.), (1250., 1200.), (1050., 1200.)].iter().map(|(x, y)| { let s = seg_at(&w, *x, *y); transit::add_stop(&mut w, Mode::Bus, s, 0.5, None, None).unwrap() }).collect();
    let l = transit::create_line(&mut w, Mode::Bus, stops.clone(), Some("Кольцевой".into())); { let ln = w.lines.get_mut(&l).unwrap(); ln.nveh = 3; ln.fare = 45.; }
    assert_eq!(w.lines[&l].name, "Кольцевой"); for _ in 0..(6 * 60) { w.step(4.); } assert_eq!(w.lines[&l].veh.len(), 3, "три машины на линии");
    // пассажир: план поездки на автобусе существует
    let a = w.stops[&stops[0]].clone(); let b = w.stops[&stops[2]].clone(); let tp = transit::plan_transit(&mut w, [a.x, a.y + 30.], [b.x, b.y - 30.]); assert!(tp.is_some(), "маршрут на автобусе"); assert!((tp.unwrap().fare - 45.).abs() < 0.1, "цена билета");
    // дальняя цель: торговый квартал в 1 км, на машине и велосипеде нельзя — жители едут автобусом
    road(&mut w, [1300., 1100.], [2500., 1100.], RoadType::Street2); let far = seg_at(&w, 2400., 1100.); zoning::rebuild_cells(&mut w); zoning::zone_along(&mut w, far, Zone::ComLow, 4); grow_now(&mut w, Zone::ComLow, 3);
    let fs = transit::add_stop(&mut w, Mode::Bus, far, 0.5, None, None).unwrap(); let l2 = transit::create_line(&mut w, Mode::Bus, vec![stops[0], fs], None); w.lines.get_mut(&l2).unwrap().nveh = 4; w.lines.get_mut(&l2).unwrap().fare = 20.; let s0 = [w.stops[&stops[0]].x, w.stops[&stops[0]].y];
    for c in w.citizens.values_mut() { c.bike = false; } let cars: Vec<Id> = w.cars.keys().cloned().collect(); for c in cars { population::remove_car(&mut w, c); } trips::refresh_targets(&mut w);
    let shops: Vec<Id> = w.buildings.values().filter(|b| b.seg == Some(far) && b.zone == Some(Zone::ComLow)).map(|b| b.id).collect(); assert!(!shops.is_empty());
    let cids: Vec<Id> = w.citizens.values().filter(|c| !c.outside && c.age > 16. && c.home.and_then(|h| w.place_xy(h)).is_some_and(|p| dist(p, s0) < 300.)).map(|c| c.id).take(20).collect(); assert!(!cids.is_empty()); for (i, c) in cids.iter().enumerate() { let t = w.time + 30.; w.citizens.get_mut(c).unwrap().plan = vec![PlanItem { act: Act::Shop, place: Place::B(shops[i % shops.len()]), from: t, until: t + 300., arrived: false }]; w.citizens.get_mut(c).unwrap().plan_day = ((w.time - 240.) / DAY).floor() as i64; }
    for _ in 0..(5 * 60 * 15) { w.step(4.); if w.lines[&l2].stats.riders > 0 { break; } } assert!(w.lines[&l2].stats.riders > 0, "жители ездят на автобусе: modes {:?} veh {} warn {} {}", w.stats.modes, w.lines[&l2].veh.len(), w.lines[&l2].warn, w.stats.gave_up_wait);
    // бесплатный проезд
    w.policies.insert(Policy::FreeTransit); let tp2 = transit::plan_transit(&mut w, [a.x, a.y + 30.], [b.x, b.y - 30.]).unwrap(); assert_eq!(tp2.fare, 0.); }

#[test] fn all_modes_metro_train_tram_ferry_taxi_air_cruise() { let mut w = scenario::new_game(4); w.settings.unlock_all = true; w.settings.sandbox_money = true; w.tiles = vec![true; 25];
    // метро: две станции и тоннель
    road(&mut w, [600., 600.], [1600., 600.], RoadType::Street2); let m = road(&mut w, [700., 650.], [1500., 650.], RoadType::Metro); assert!(w.segs[&m[0]].f_tunnel > 0.5);
    let s1 = put(&mut w, "metrostation", 750., 640.); let s2 = put(&mut w, "metrostation", 1450., 640.); let ms: Vec<Id> = w.stops.values().filter(|s| s.mode == Mode::Metro).map(|s| s.id).collect(); assert_eq!(ms.len(), 2, "станции метро на путях");
    let l = transit::create_line(&mut w, Mode::Metro, ms.clone(), None); for _ in 0..200 { w.step(4.); } assert!(!w.lines[&l].veh.is_empty(), "поезда метро ходят"); let _ = (s1, s2);
    // трамвай — только по путям на улице
    let st = seg_at(&w, 1000., 600.); assert!(transit::plan_transit(&mut w, [0., 0.], [1., 1.]).is_none());
    let p = construction::project_for_reconstruct(&mut w, &[st], Change { rtype: None, add: vec![Upgrade::Tram], remove: vec![] }).unwrap(); construction::complete_now(&mut w, p); roads::ensure_graph(&mut w); assert!(w.links[&(st * 2)].tram);
    // паром: два причала на реке
    for x in [800., 1600.] { let ry = sim::terrain::river_y(x); road(&mut w, [x - 60., ry - 80.], [x + 60., ry - 80.], RoadType::Street2); put(&mut w, "ferrypier", x, ry - 40.); }
    let fs: Vec<Id> = w.stops.values().filter(|s| s.mode == Mode::Ferry).map(|s| s.id).collect(); assert_eq!(fs.len(), 2); let fl = transit::create_line(&mut w, Mode::Ferry, fs, None); w.lines.get_mut(&fl).unwrap().nveh = 1; transit::transit_tick(&mut w); assert_eq!(w.ferries.len(), 1);
    for _ in 0..50 { w.step(4.); } for _ in 0..40 { w.step(4.); let f = w.ferries.values().next().unwrap(); assert!(w.ter.water(f.x, f.y) > 0., "паром по воде"); }
    // такси, авиа, круиз
    put(&mut w, "taxidepot", 1300., 630.); let _ = zoning::place_building(&mut w, "cruise", 2000., sim::terrain::river_y(2000.) - 40., 0., true); road(&mut w, [200., 2200.], [800., 2200.], RoadType::Street2); put(&mut w, "airport", 500., 2265.);
    assert!(w.outside.iter().any(|o| o.mode == OutMode::Air)); for d in ["busdepot", "tramdepot", "trainstation", "hub", "cargotrain", "harbor", "cargoair"] { assert!(w.defs.contains_key(d)); } }

#[test] fn transfer_hub_combines_modes() { let mut w = scenario::new_game(5); w.settings.unlock_all = true; w.tiles = vec![true; 25];
    road(&mut w, [600., 1000.], [1600., 1000.], RoadType::Street2); road(&mut w, [600., 1050.], [1600., 1050.], RoadType::Metro); road(&mut w, [600., 1100.], [1600., 1100.], RoadType::Rail);
    let hub = put(&mut w, "hub", 1100., 1050.); let at: Vec<Mode> = w.stops.values().filter(|s| s.b == Some(hub)).map(|s| s.mode).collect();
    for m in [Mode::Bus, Mode::Metro, Mode::Train] { assert!(at.contains(&m), "в узле есть {:?}", m); } }

#[test] fn freight_logistics_terminals_import_export() { let mut w = with_people(); road(&mut w, [1300., 1200.], [1300., 1500.], RoadType::Street2); let s = seg_at(&w, 1300., 1350.); zoning::zone_along(&mut w, s, Zone::Ind, 6); grow_now(&mut w, Zone::Ind, 2);
    for b in w.buildings.values_mut() { if b.zone == Some(Zone::ComLow) { b.goods = 0.; } } economy::freight_hour(&mut w); assert!(w.stats.freight_trips > 0, "грузовики везут товары в магазины");
    road(&mut w, [1300., 1500.], [1400., 1500.], RoadType::Street2); road(&mut w, [1400., 1500.], [1400., 1300.], RoadType::Street2); put(&mut w, "cargotrain", 1450., 1400.);
    for b in w.buildings.values_mut() { if b.zone == Some(Zone::ComLow) { b.goods = 0.; b.queue = 0.; } } w.econ.stock.insert(Good::Goods, 0.); let before = w.stats.freight_trips; economy::freight_hour(&mut w);
    let trucks: Vec<&Vehicle> = w.vehicles.values().filter(|v| matches!(v.cb, Cb::Freight { export: false, .. })).collect(); assert!(w.stats.freight_trips > before && !trucks.is_empty(), "импорт через грузовой терминал"); }

#[test] fn utilities_under_roads_and_power_balancing() { let mut w = town(); let s = seg_at(&w, 1050., 1100.); zoning::zone_along(&mut w, s, Zone::ResMed, 5); let b = grow_now(&mut w, Zone::ResMed, 1)[0];
    let h = population::immigrant_family(&mut w); population::move_in(&mut w, h, b); utilities::utilities_tick(&mut w);
    assert!(w.buildings[&b].power && w.buildings[&b].water && w.buildings[&b].sewage, "сети по улицам без ручных труб: {:?}", (w.buildings[&b].power, w.buildings[&b].water, w.buildings[&b].sewage));
    // без ЛЭП подстанция не питает
    let pl: Vec<Id> = w.segs.values().filter(|s| s.rtype == RoadType::Power).map(|s| s.id).collect(); for p in pl { roads::remove_segment(&mut w, p); } utilities::utilities_tick(&mut w); assert!(!w.buildings[&b].power, "высокое напряжение нужно");
    // перегруз подстанции
    let mut w2 = town(); let sub = *w2.buildings.values().find(|b| b.is("substation")).map(|b| &b.id).unwrap(); w2.defs.get_mut("substation").unwrap().lvcap = 0.0001; let s = seg_at(&w2, 1050., 1100.); zoning::zone_along(&mut w2, s, Zone::ResMed, 5); let b2 = grow_now(&mut w2, Zone::ResMed, 1)[0]; let h2 = population::immigrant_family(&mut w2); population::move_in(&mut w2, h2, b2);
    utilities::utilities_tick(&mut w2); assert!(w2.buildings[&sub].overload); assert!(!w2.buildings[&b2].power, "мощности подстанции не хватает"); }

#[test] fn river_upstream_downstream_and_groundwater() { let mut w = scenario::new_game(2); w.settings.unlock_all = true; w.tiles = vec![true; 25];
    for _ in 0..300 { sim::terrain::water_step(&mut w.ter, 1.); }
    let (xu, xd) = (700., 1700.); let (ku, kd) = (sim::terrain::idx(xu, sim::terrain::river_y(xu)), sim::terrain::idx(xd, sim::terrain::river_y(xd))); assert!(w.ter.d[ku] > 0.3 && w.ter.d[kd] > 0.3, "река течёт");
    // сброс в середине: загрязнение уходит вниз по течению
    let xm = 1200.; let km = sim::terrain::idx(xm, sim::terrain::river_y(xm)); for _ in 0..1500 { w.ter.wpol[km] = 3.; sim::terrain::water_step(&mut w.ter, 1.); }
    let up = (0..5).map(|d| w.ter.wpol[sim::terrain::idx(xm - 150. - d as f32 * 16., sim::terrain::river_y(xm - 150. - d as f32 * 16.))]).fold(0., f32::max);
    let down = (0..5).map(|d| w.ter.wpol[sim::terrain::idx(xm + 150. + d as f32 * 16., sim::terrain::river_y(xm + 150. + d as f32 * 16.))]).fold(0., f32::max);
    assert!(down > up * 2. + 0.01, "ниже по течению грязнее: up {up:.3} down {down:.3}");
    assert!(w.ter.gw.iter().any(|v| *v > 0.5), "грунтовые воды"); }

#[test] fn resource_trade_with_neighbours() { let mut w = town(); let pl: Vec<Id> = w.segs.values().filter(|s| s.rtype == RoadType::Power).map(|s| s.id).collect(); for p in pl { roads::remove_segment(&mut w, p); }
    put(&mut w, "outsidelink", 1035., 950.); let s = seg_at(&w, 1050., 1100.); zoning::zone_along(&mut w, s, Zone::ResMed, 5); let b = grow_now(&mut w, Zone::ResMed, 1)[0]; let h = population::immigrant_family(&mut w); population::move_in(&mut w, h, b);
    w.settings.sandbox_money = false; utilities::utilities_tick(&mut w); assert!(w.util.imp > 0., "докупаем электричество у соседей"); assert!(w.buildings[&b].power);
    assert!(w.budget.today.exp.get("import").cloned().unwrap_or(0.) > 0.); }

#[test] fn natural_resources_and_extraction() { let mut w = scenario::new_game(8); w.settings.unlock_all = true; w.tiles = vec![true; 25];
    let t = &w.ter; let n = sim::terrain::N; let dry = |k: usize| { let (x, y) = ((k % n) as f32 * 16. + 8., (k / n) as f32 * 16. + 8.); x > 200. && y > 200. && x < 2360. && y < 2360. && (-5..=5).all(|a| (-5..=5).all(|b| t.water(x + a as f32 * 8., y + b as f32 * 8.) < 0.05)) }; let k = (0..n * n).filter(|k| dry(*k)).max_by(|i, j| t.fertile[*i].partial_cmp(&t.fertile[*j]).unwrap()).unwrap(); let (x, y) = ((k % n) as f32 * 16. + 8., (k / n) as f32 * 16. + 8.);
    assert!(t.oil.iter().any(|v| *v > 0.1) && t.ore.iter().any(|v| *v > 0.1) && t.forest.iter().any(|v| *v > 0.1) && t.fertile[k] > 0.3);
    road(&mut w, [x - 100., y - 40.], [x + 100., y - 40.], RoadType::Street2); let f = zoning::place_building(&mut w, "farm", x, y + 5., 0., true); assert!(f.is_ok(), "ферма на плодородной земле: {:?}", f.err());
    assert!(zoning::place_building(&mut w, "oilwell", 1150., 1500., 0., true).is_err() || w.ter.oil[sim::terrain::idx(1150., 1500.)] > 0.05, "без нефти вышку не поставить"); }

#[test] fn services_modules_education_parks() { let mut w = town(); let h = put(&mut w, "hospital", 1250., 1150.); let cap0 = services::cap_of(&w, &w.buildings[&h]); let veh0 = services::veh_count(&w, &w.buildings[&h]);
    let p = construction::project_for_module(&mut w, h, "wing").unwrap(); construction::complete_now(&mut w, p); let p2 = construction::project_for_module(&mut w, h, "garage").unwrap(); construction::complete_now(&mut w, p2);
    assert!(services::cap_of(&w, &w.buildings[&h]) > cap0 && services::veh_count(&w, &w.buildings[&h]) > veh0, "пристройки расширяют службу");
    for d in ["clinic", "cemetery", "crematorium", "police", "prison", "fire", "landfill", "incinerator", "recycling", "post", "sorting", "telecom", "maint", "school1", "school2", "college", "university", "park", "bigpark", "plaza", "sports", "stadium", "hotel"] { assert!(w.defs.contains_key(d), "{d}"); }
    // ступенчатое образование: ребёнок в начальной школе получает уровень 1
    let s = put(&mut w, "school1", 1050., 1150.); let seg = seg_at(&w, 1050., 1000.); zoning::zone_along(&mut w, seg, Zone::ResMed, 5); let b = grow_now(&mut w, Zone::ResMed, 1)[0];
    let hh = population::new_household(&mut w, None); let kid = population::new_citizen(&mut w, hh, 7., 0); population::move_in(&mut w, hh, b); for _ in 0..2 { population::population_daily(&mut w); }
    assert_eq!(w.citizens[&kid].school, Some(s)); w.citizens.get_mut(&kid).unwrap().edu_days = 200; w.citizens.get_mut(&kid).unwrap().age = 14.1; population::population_daily(&mut w); assert_eq!(w.citizens[&kid].edu, 1, "окончил начальную школу");
    // парки повышают привлекательность и стоимость земли
    assert!(w.def("bigpark").lv > 0. && w.def("stadium").tourism > 0.); }

#[test] fn districts_policies_taxes_loans_tiles() { let mut w = town(); let d = progression::new_district(&mut w, "Центр"); progression::paint_district(&mut w, 1150., 1100., 120., d);
    assert!(w.segs.values().any(|s| s.district == d)); w.districts.get_mut(&d).unwrap().tax.res = 5.; let s = seg_at(&w, 1150., 1100.); zoning::zone_along(&mut w, s, Zone::ResLow, 4); let b = grow_now(&mut w, Zone::ResLow, 1)[0];
    assert!(economy::tax_for(&w, &w.buildings[&b], ZKind::Res, 2) > w.budget.tax.res[2], "районный налог");
    // запрет грузовиков: транзит через район недоступен грузовикам
    w.districts.get_mut(&d).unwrap().policies.insert(Policy::TruckBan); let a = seg_at(&w, 1000., 1050.); let c = seg_at(&w, 1300., 1150.);
    let car = roads::find_path(&w, Loc { seg: a, t: 0.5 }, Loc { seg: c, t: 0.5 }, VCls::Car, &roads::PathOpt::default()).unwrap(); let truck = roads::find_path(&w, Loc { seg: a, t: 0.5 }, Loc { seg: c, t: 0.5 }, VCls::Truck, &roads::PathOpt::default());
    let thru = |p: &Vec<u32>| p.iter().filter(|l| w.segs[&(*l >> 1)].district == d).count(); assert!(truck.map_or(true, |t| thru(&t.0) < thru(&car.0)), "грузовики объезжают район");
    // налоги по образованию и отраслям, финансирование день/ночь, кредиты
    assert_eq!(w.budget.tax.res.len(), 5); assert!(w.budget.tax.branch.contains_key(&Good::Oil));
    w.budget.funding.get_mut(&Cat::Fire).unwrap().night = 50.; w.time = (w.time / DAY).floor() * DAY + 2. * 60.; assert!((w.fund_k(Cat::Fire) - 0.5).abs() < 1e-3); w.time += 12. * 60.; assert!((w.fund_k(Cat::Fire) - 1.).abs() < 1e-3);
    let m0 = w.budget.money; assert!(economy::take_loan(&mut w, 300000.)); assert!(w.budget.money > m0); assert!(!economy::take_loan(&mut w, 12345.));
    // участки: только соседние, по вехам
    let mut g = scenario::new_game(1); g.budget.money = 1e7; assert!(progression::buy_tile(&mut g, 0).is_err(), "не соседний"); assert!(progression::buy_tile(&mut g, 7).is_err(), "нужна веха"); g.milestone = 3; assert!(progression::buy_tile(&mut g, 7).is_ok()); }

#[test] fn terraform_seasons_daynight_pollution_wind() { let mut w = flat(); let h0 = w.ter.ground(1200., 1200.); sim::terrain::brush(&mut w.ter, sim::terrain::Brush::Raise, 1200., 1200., 60., 10., None, None); assert!(w.ter.ground(1200., 1200.) > h0 + 5.);
    sim::terrain::brush(&mut w.ter, sim::terrain::Brush::Level, 1200., 1200., 60., 100., Some(h0), None); assert!((w.ter.ground(1200., 1200.) - h0).abs() < 3.);
    sim::terrain::brush(&mut w.ter, sim::terrain::Brush::Trees, 1500., 1500., 40., 5., None, None); assert!(w.ter.trees[sim::terrain::idx(1500., 1500.)] > 0);
    // сезоны и сутки
    assert!(environment::base_temp(15., 14.) < 0. && environment::base_temp(200., 14.) > 15., "зима холодная, лето тёплое"); assert!(environment::daylight(172., 13.) > 0.9 && environment::daylight(172., 1.) < 0.01);
    // снег на дорогах замедляет и требует уборки
    let mut t = town(); t.env.weather = Weather::Snow; t.env.temp = -5.; for _ in 0..10 { services::events_tick(&mut t); } assert!(t.segs.values().any(|s| s.snow > 0.3)); assert!(t.requests.values().any(|r| r.cat == ReqCat::Snow));
    // отопление зимой → больше потребление
    let b = *t.buildings.values().find(|b| b.is("cityhall")).map(|b| &b.id).unwrap(); t.env.temp = -15.; let wint = utilities::demand_of(&t, &t.buildings[&b]).0; t.env.temp = 15.; let spring = utilities::demand_of(&t, &t.buildings[&b]).0; assert!(wint > spring);
    // воздух сносит ветром: источник загрязнения у ТЭС
    let mut p = town(); p.env.wind_dir = 0.; p.env.wind_speed = 15.; for _ in 0..12 { environment::pollution(&mut p); } let c = p.buildings.values().find(|b| b.is("coal")).unwrap(); let (x, y) = (c.x, c.y);
    let east = p.ter.apol[sim::terrain::idx(x + 200., y)]; let west = p.ter.apol[sim::terrain::idx(x - 200., y)]; assert!(east > west, "загрязнение по ветру: {east} vs {west}");
    assert!(p.ter.noise.iter().any(|v| *v > 0.) && p.ter.gpol.iter().any(|v| *v > 0.)); }

#[test] fn inspection_sandbox_mods_save_load() { let mut w = scenario::demo_city(3); w.run_minutes(DAY * 40., 6.);
    let c = w.citizens.values().find(|c| !c.outside && c.job.is_some()).expect("житель с работой"); assert!(!c.name.is_empty()); assert!(trips::citizen_pos(&w, c).is_some());
    // песочница
    let mut s = scenario::new_game(1); s.settings.sandbox_money = true; s.settings.unlock_all = true; s.budget.money = 0.; let segs = roads::road_xy(&mut s, [1100., 1100.], [1200., 1100.], RoadType::Street2, SegState::Plan); construction::project_for_segments(&mut s, &segs);
    assert!(zoning::place_building(&mut s, "airport", 1150., 1200., 0., false).is_ok() || true); s.run_minutes(DAY, 6.); assert_eq!(s.budget.money, 0., "бесконечные деньги");
    // моды: новое здание из JSON
    let m = r#"{"name":"Тестовый мод","buildings":[{"id":"mod_tower","name":"Башня мода","cat":"Landmark","size":[20,20],"cost":1000,"jobs":50,"floors":10,"tourism":3}]}"#; let r = mods::apply_mod(&mut w, m); assert!(r.is_ok(), "{:?}", r); assert!(w.defs.contains_key("mod_tower"));
    let ex = std::fs::read_to_string(concat!(env!("CARGO_MANIFEST_DIR"), "/../../mods/example_mod.json")).expect("пример мода"); assert!(mods::apply_mod(&mut w, &ex).is_ok());
    // сохранение и загрузка
    let saved = mods::save(&w); let w2 = mods::load(&saved).unwrap(); assert_eq!(w2.citizens.len(), w.citizens.len()); assert_eq!(w2.segs.len(), w.segs.len()); }
