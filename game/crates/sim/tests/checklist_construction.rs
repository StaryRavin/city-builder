//! Симуляция строительства, реконструкции и сноса
mod common; use common::*;

fn run_until(w: &mut World, pred: &dyn Fn(&World) -> bool, max_days: f64) -> f64 { let t0 = w.time; while w.time - t0 < max_days * DAY { w.run_minutes(60., 6.); if pred(w) { break; } } (w.time - t0) / DAY }

#[test] fn staged_projects_and_realistic_durations() { let mut w = town();
    // проект проходит стадии: подготовка → земля → конструкции → ввод
    let s = roads::road_xy(&mut w, [1300., 1100.], [1500., 1100.], RoadType::Street2, SegState::Plan); let p = construction::project_for_segments(&mut w, &s).unwrap();
    let names: Vec<StageName> = w.projects[&p].stages.iter().map(|s| s.name).collect(); assert_eq!(names, vec![StageName::Prep, StageName::Earth, StageName::Struct, StageName::Commission]);
    assert!(roads::find_path(&w, Loc { seg: s[0], t: 0.1 }, Loc { seg: s[0], t: 0.9 }, VCls::Car, &roads::PathOpt::default()).is_none(), "план — не дорога");
    let days = run_until(&mut w, &|w| w.projects[&p].status == PStatus::Done, 200.); assert!(w.projects[&p].status == PStatus::Done, "достроили");
    assert!(days > 7. && days < 120., "улица 200 м — недели ({days:.0} дн.)");
    // сроки по типам (оценка для одной бригады): грунтовка — дни, улица — недели, проспект — месяцы, мост — месяцы/годы
    let eta = |w: &mut World, rt: RoadType, elev: f32, y: f32| { let s = roads::place_road(w, roads::Snap::free(400., y), roads::Snap::free(500., y), rt, None, elev, None, SegState::Plan); let p = construction::project_for_segments(w, &s).unwrap(); let mut p = w.projects[&p].clone(); p.crews = vec![]; p.max_crews = 1; construction::eta_days(&p) };
    let (dirt, street, ave, bridge) = (eta(&mut w, RoadType::Dirt, 0., 300.), eta(&mut w, RoadType::Street2, 0., 350.), eta(&mut w, RoadType::Avenue6, 0., 400.), eta(&mut w, RoadType::Avenue6, 12., 450.));
    assert!(dirt < 5., "грунтовка {dirt}"); assert!(street > 7. && street < 60., "улица {street}"); assert!(ave > 45., "проспект {ave}"); assert!(bridge > ave * 2., "эстакада {bridge}");
    // здания: трейлер — дни, частный дом — недели, высотка — месяцы, небоскрёб/больница — годы
    let mk = |z: Zone, fl: u8, area: f32, temp: bool| { let mut b = Building { zone: Some(z), area, floors: fl, temp: if temp { Some(TempKind::Trailer) } else { None }, ..Default::default() }; zoning::capacity_of(&mut b); construction::building_work(&World::new(1, true), &b) };
    let tr = mk(Zone::ResLow, 1, 400., true); let house = mk(Zone::ResLow, 2, 768., false); let tower = mk(Zone::ResHigh, 20, 1600., false); let sky = mk(Zone::Office, 40, 1600., false);
    assert!(tr < 5.); assert!(house > 10. && house < 60., "дом {house}"); assert!(tower > 300., "высотка {tower}"); assert!(sky > 1000., "небоскрёб {sky}");
    assert!(w.def("hospital").days >= 365. && w.def("airport").days >= 365. && w.def("metrostation").days >= 365.); }

#[test] fn crews_limit_throughput_and_contractors_help() { let mut w = town(); w.settings.sandbox_money = true;
    let mut ps = vec![]; for i in 0..6 { let y = 1400. + i as f32 * 40.; let s = roads::road_xy(&mut w, [1000., y], [1300., y], RoadType::Street2, SegState::Plan); ps.push(construction::project_for_segments(&mut w, &s).unwrap()); }
    w.run_minutes(DAY * 2., 6.); let active = ps.iter().filter(|p| !w.projects[p].crews.is_empty()).count(); let crews = w.crews.values().filter(|c| c.src != CrewSrc::Private).count();
    assert!(active < 6, "не всё сразу: бригад {crews}, идут работы на {active}"); assert!(ps.iter().any(|p| w.projects[p].note.contains("ждёт свободную бригаду")));
    w.settings.contractors = 10; w.run_minutes(DAY * 2., 6.); let active2 = ps.iter().filter(|p| !w.projects[p].crews.is_empty()).count(); assert!(active2 > active, "наёмные бригады берут проекты");
    assert!(w.budget.today.exp.contains_key("contractors") || w.budget.last.exp.contains_key("contractors"), "подрядчики стоят денег"); }

#[test] fn weather_and_terrain_slow_works() { let mut w = town(); let s = roads::road_xy(&mut w, [1300., 1150.], [1450., 1150.], RoadType::Street2, SegState::Plan); let p = construction::project_for_segments(&mut w, &s).unwrap();
    { let pp = w.projects.get_mut(&p).unwrap(); pp.stage = 2; pp.mat_got = pp.mat_need; } // асфальт, материалы на месте
    let mut w2 = w.clone(); w.env.temp = 15.; w.env.weather = Weather::Clear; w2.env.temp = -10.; w2.env.weather = Weather::Snow;
    for ww in [&mut w, &mut w2] { ww.settings.contractors = 5; for _ in 0..30 { ww.time = (ww.time / (7. * DAY)).ceil() * 7. * DAY + 10. * 60.; ww.env.temp = if ww.env.weather == Weather::Snow { -10. } else { 15. }; construction::crew_pool(ww); construction::construction_tick(ww, 10.); for c in ww.crews.values_mut() { if c.state == CrewState::Travel { c.state = CrewState::Work; } } } }
    let (a, b) = (w.projects[&p].stages[2].done, w2.projects[&p].stages[2].done); assert!(b < a * 0.5, "мороз и снег замедляют асфальт: {a} vs {b}");
    // крутой склон и скала увеличивают трудоёмкость
    let mut h = town(); sim::terrain::brush(&mut h.ter, sim::terrain::Brush::Raise, 1600., 1600., 120., 60., None, None);
    let s1 = roads::place_road(&mut h, roads::Snap::free(1500., 1600.), roads::Snap::free(1700., 1600.), RoadType::Street2, None, 0., None, SegState::Plan); let s2 = roads::place_road(&mut h, roads::Snap::free(1500., 2200.), roads::Snap::free(1700., 2200.), RoadType::Street2, None, 0., None, SegState::Plan);
    let (p1, p2) = (construction::project_for_segments(&mut h, &s1).unwrap(), construction::project_for_segments(&mut h, &s2).unwrap());
    let tot = |p: &Project| p.stages.iter().map(|s| s.work).sum::<f64>(); assert!(tot(&h.projects[&p1]) > tot(&h.projects[&p2]) * 1.3, "склон"); }

#[test] fn live_road_reconstruction_closes_and_reroutes() { let mut w = town(); roads::ensure_graph(&mut w);
    let s = seg_at(&w, 1150., 1100.); let from = seg_at(&w, 1050., 1100.); let to = seg_at(&w, 1250., 1100.);
    let v = traffic::spawn(&mut w, VCls::Car, VKind::Car, Loc { seg: from, t: 0.1 }, Loc { seg: to, t: 0.9 }, Cb::None, false, [1, 2, 3]).unwrap();
    assert!(w.vehicles[&v].path.iter().any(|l| l >> 1 == s), "сначала едет напрямую");
    let p = construction::project_for_reconstruct(&mut w, &[s], Change { rtype: Some(RoadType::Street4), add: vec![], remove: vec![] }).unwrap();
    let names: Vec<StageName> = w.projects[&p].stages.iter().map(|s| s.name).collect(); assert_eq!(&names[..4], &[StageName::Fence, StageName::Drain, StageName::Equip, StageName::Dismantle]); assert!(names.contains(&StageName::Utility));
    w.settings.contractors = 4; let mut closed = false; for _ in 0..(3 * 24 * 6) { w.run_minutes(10., 2.); if w.segs[&s].closed { closed = true; break; } } assert!(closed, "участок перекрыт");
    // новые машины едут в объезд, никто не телепортируется
    let v2 = traffic::spawn(&mut w, VCls::Car, VKind::Car, Loc { seg: from, t: 0.1 }, Loc { seg: to, t: 0.9 }, Cb::None, false, [1, 2, 3]).unwrap(); assert!(!w.vehicles[&v2].path.iter().any(|l| l >> 1 == s), "объезд");
    // автобусная линия через участок временно объезжает
    put(&mut w, "busdepot", 1150., 1150.); let a = transit::add_stop(&mut w, Mode::Bus, from, 0.5, None, None).unwrap(); let b = transit::add_stop(&mut w, Mode::Bus, to, 0.5, None, None).unwrap(); let l = transit::create_line(&mut w, Mode::Bus, vec![a, b], None);
    transit::legs_of(&mut w, l); assert!(!w.lines[&l].legs.is_empty() && !w.lines[&l].legs[0].path.iter().any(|x| x >> 1 == s), "маршрут автобуса в объезд");
    // утилиты на время перекладки отключены
    let has_util_stage = w.projects[&p].stages.iter().any(|s| s.name == StageName::Utility); assert!(has_util_stage);
    w.settings.contractors = 10; let mut done = false; for _ in 0..400 { w.run_minutes(60., 6.); if w.projects[&p].status == PStatus::Done { done = true; break; } } assert!(done, "работы завершены: {}", w.projects[&p].note);
    assert_eq!(w.segs[&s].rtype, RoadType::Street4); assert!(!w.segs[&s].closed); }

#[test] fn construction_side_effects_noise_dust_trucks() { let mut w = town(); let s = roads::road_xy(&mut w, [1300., 1150.], [1500., 1150.], RoadType::Avenue6, SegState::Plan); construction::project_for_segments(&mut w, &s);
    let mut trucks = 0; for _ in 0..(48 * 6) { w.run_minutes(10., 4.); trucks = trucks.max(w.vehicles.values().filter(|v| matches!(v.kind, VKind::Truck | VKind::Construction)).count()); }
    assert!(trucks > 0, "самосвалы и техника на дорогах"); let k = sim::terrain::idx(1400., 1150.); assert!(w.ter.build[k] > 0. , "стройплощадка шумит и пылит"); }

#[test] fn realistic_demolition_with_eviction_and_debris() { let mut w = town(); let s = seg_at(&w, 1050., 1100.); zoning::zone_along(&mut w, s, Zone::ResMed, 5); let b = grow_now(&mut w, Zone::ResMed, 1)[0];
    let h = population::immigrant_family(&mut w); population::move_in(&mut w, h, b); assert!(!w.buildings[&b].residents.is_empty());
    let p = construction::project_for_demolish(&mut w, b).unwrap(); let st: Vec<StageName> = w.projects[&p].stages.iter().map(|s| s.name).collect();
    assert_eq!(st, vec![StageName::Evict, StageName::Disconnect, StageName::Fence, StageName::Demolish, StageName::Debris]); assert!(w.projects[&p].debris > 0.);
    w.settings.contractors = 5; let mut saw_debris_truck = false; for _ in 0..(120 * 24) { w.run_minutes(60., 6.); if w.stats.debris_trips > 0 { saw_debris_truck = true; } if w.projects[&p].status == PStatus::Done { break; } }
    assert!(w.households[&h].home.is_none() || w.households[&h].home != Some(b), "жильцов расселили"); assert!(saw_debris_truck, "мусор вывозят грузовики"); assert_eq!(w.projects[&p].status, PStatus::Done); assert!(!w.buildings.contains_key(&b));
    // время разборки зависит от материала: барак быстрее железобетонной многоэтажки
    let mk = |fl: u8, temp: bool| Building { zone: Some(Zone::ResMed), area: 800., floors: fl, temp: if temp { Some(TempKind::Barrack) } else { None }, ..Default::default() };
    let ww = World::new(1, true); let (wood, conc) = (construction::demolish_material(&ww, &mk(1, true)), construction::demolish_material(&ww, &mk(9, false))); assert!(wood.k() < conc.k()); }
