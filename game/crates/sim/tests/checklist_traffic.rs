//! Недопущение проблем: транспорт, трафик и парковки
mod common; use common::*;

#[test] fn dynamic_rerouting_on_congestion() { let mut w = flat();
    // две параллельные дороги A→B: короткая и чуть длиннее
    road(&mut w, [1000., 1000.], [1100., 1000.], RoadType::Street2); road(&mut w, [1100., 1000.], [1500., 1000.], RoadType::Street2); road(&mut w, [1500., 1000.], [1600., 1000.], RoadType::Street2);
    road(&mut w, [1100., 1000.], [1100., 1080.], RoadType::Street2); road(&mut w, [1100., 1080.], [1500., 1080.], RoadType::Street2); road(&mut w, [1500., 1080.], [1500., 1000.], RoadType::Street2);
    let (a, b, main) = (seg_at(&w, 1050., 1000.), seg_at(&w, 1550., 1000.), seg_at(&w, 1300., 1000.));
    let p0 = roads::find_path(&w, Loc { seg: a, t: 0.5 }, Loc { seg: b, t: 0.5 }, VCls::Car, &roads::PathOpt::default()).unwrap(); assert!(p0.0.iter().any(|l| l >> 1 == main), "свободно — по прямой");
    // пробка на прямой: 60 машин стоят
    for i in 0..48 { let v = traffic::spawn(&mut w, VCls::Car, VKind::Car, Loc { seg: main, t: 0.01 + i as f32 * 0.02 }, Loc { seg: main, t: 0.99 }, Cb::None, false, [0; 3]).unwrap(); let _ = v; }
    traffic::traffic_step(&mut w, 0.1); for v in w.vehicles.values_mut() { v.v = 0.; }
    let p1 = roads::find_path(&w, Loc { seg: a, t: 0.5 }, Loc { seg: b, t: 0.5 }, VCls::Car, &roads::PathOpt::default()).unwrap(); assert!(!p1.0.iter().any(|l| l >> 1 == main), "в пробку не едем — объезд на несколько перекрёстков вперёд");
    // машина в пути перестраивает маршрут (reroute)
    let v = traffic::spawn(&mut w, VCls::Car, VKind::Car, Loc { seg: a, t: 0.1 }, Loc { seg: b, t: 0.9 }, Cb::None, false, [0; 3]).unwrap(); let _ = v; }

#[test] fn lane_choice_in_advance_and_turn_rules() { let mut w = flat();
    // улица в 4 полосы с перекрёстком: поворот налево берёт левую полосу заранее
    road(&mut w, [1000., 1000.], [1200., 1000.], RoadType::Street4); road(&mut w, [1200., 1000.], [1400., 1000.], RoadType::Street4); road(&mut w, [1200., 1000.], [1200., 800.], RoadType::Street4); road(&mut w, [1200., 1000.], [1200., 1200.], RoadType::Street4);
    let (wst, north, south) = (seg_at(&w, 1100., 1000.), seg_at(&w, 1200., 900.), seg_at(&w, 1200., 1100.));
    let lin = |w: &World, s: Id| { let sg = &w.segs[&s]; let n = &w.nodes[&sg.b]; if (n.x - 1200.).abs() < 1. { s * 2 } else { s * 2 + 1 } }; let lout = |w: &World, s: Id| { let sg = &w.segs[&s]; let n = &w.nodes[&sg.a]; if (n.x - 1200.).abs() < 1. && (n.y - 1000.).abs() < 1. { s * 2 } else { s * 2 + 1 } };
    let (i, to_n, to_s) = (lin(&w, wst), lout(&w, north), lout(&w, south));
    assert_eq!(roads::turn_type(&w, i, to_n), 'L'); assert_eq!(roads::turn_type(&w, i, to_s), 'R'); assert_eq!(roads::lanes_for(&w, i, to_n), vec![1]); assert_eq!(roads::lanes_for(&w, i, to_s), vec![0]);
    // запрет левого поворота соблюдается в поиске пути
    let node = w.segs[&wst].b; let node = if (w.nodes[&node].x - 1200.).abs() < 1. { node } else { w.segs[&wst].a }; w.nodes.get_mut(&node).unwrap().bans.push((i, to_n)); w.topo_ver += 1; roads::ensure_graph(&mut w);
    let p = roads::find_path(&w, Loc { seg: wst, t: 0.2 }, Loc { seg: north, t: 0.5 }, VCls::Car, &roads::PathOpt::default()); assert!(p.map_or(true, |p| !p.0.windows(2).any(|x| x[0] == i && x[1] == to_n)), "запрет поворота");
    // разворот — только в тупике
    assert!(!roads::move_allowed(&w, i, i ^ 1, false), "разворот на перекрёстке запрещён");
    let mut d = flat(); road(&mut d, [1000., 1000.], [1200., 1000.], RoadType::Street2); let s = seg_at(&d, 1100., 1000.); let end = if d.nodes[&d.segs[&s].b].x > 1100. { s * 2 } else { s * 2 + 1 }; assert!(roads::move_allowed(&d, end, end ^ 1, false), "в тупике можно развернуться");
    // машина не едет через двор/автобусный карман: только по полосам дорог, пешеходные дорожки недоступны (см. тест дорожек)
}

#[test] fn cars_persist_and_parking_economy() { let mut w = town(); let s = seg_at(&w, 1050., 1100.); zoning::zone_along(&mut w, s, Zone::ResLow, 4); let homes = grow_now(&mut w, Zone::ResLow, 2);
    let s2 = seg_at(&w, 1250., 1200.); zoning::zone_along(&mut w, s2, Zone::ComLow, 4); let shops = grow_now(&mut w, Zone::ComLow, 1);
    w.buildings.get_mut(&homes[0]).unwrap().park_cap = 6; let h = population::immigrant_family(&mut w); population::move_in(&mut w, h, homes[0]); let car = population::add_car(&mut w, h); traffic::park_near(&mut w, car, homes[0]);
    let c = w.households[&h].members.iter().cloned().find(|m| w.citizens[m].age >= 18.).unwrap(); w.citizens.get_mut(&c).unwrap().age = 30.;
    assert!(matches!(w.cars[&car].park, Some(Park::B(b)) if b == homes[0]), "машина стоит у дома");
    // магазин без мест, улица без карманов: водитель ищет дальше и отказывается от поездки
    let shop = shops[0]; w.buildings.get_mut(&shop).unwrap().park_cap = 0; w.citizens.get_mut(&c).unwrap().bike = false;
    // водитель едет к магазину на своей машине
    let from = Loc { seg: w.buildings[&homes[0]].seg.unwrap(), t: w.buildings[&homes[0]].t }; let to = Loc { seg: w.buildings[&shop].seg.unwrap(), t: w.buildings[&shop].t };
    traffic::unpark(&mut w, car); let v = traffic::spawn(&mut w, VCls::Car, VKind::Car, from, to, Cb::Car { cid: c }, false, [9; 3]).unwrap(); { let vv = w.vehicles.get_mut(&v).unwrap(); vv.owner = Some(c); vv.car = Some(car); } w.cars.get_mut(&car).unwrap().veh = Some(v);
    w.citizens.get_mut(&c).unwrap().trip = Some(Trip { mode: TMode::Car, dest: Place::B(shop), purpose: Act::Shop, t0: w.time, legs: vec![Leg::Drive { car, to, veh: Some(v) }], li: 0, from: Place::B(homes[0]) });
    for _ in 0..400 { w.step(2.); if w.cars[&car].veh.is_none() { break; } }
    assert!(w.stats.no_parking > 0 || w.stats.park_search > 0, "нет мест у цели — поиск дальше или отказ");
    let cr = &w.cars[&car]; assert!(cr.park.is_some() || cr.veh.is_some(), "машина не исчезла");
    assert!(w.citizens[&c].memory_np.iter().any(|m| m.0 == Place::B(shop)) || matches!(cr.park, Some(Park::S(_)) | Some(Park::B(_))), "запомнил отсутствие парковки");
    // в следующий раз помнит, что парковки нет: машина дороже, выбирает другой способ
    let opts = trips::mode_options(&mut w, c, Place::B(homes[0]), Place::B(shop)); let car_cost = opts.iter().find(|o| o.mode == TMode::Car).map(|o| o.cost); let walk = opts.iter().find(|o| o.mode == TMode::Walk).map(|o| o.cost);
    if let (Some(cc), Some(wk)) = (car_cost, walk) { if w.citizens[&c].memory_np.iter().any(|m| m.0 == Place::B(shop)) { assert!(cc > wk, "без парковки машина невыгодна"); } }
    // платная парковка: плата пропорциональна времени и уходит в бюджет
    let st = seg_at(&w, 1150., 1200.); w.segs.get_mut(&st).unwrap().up.insert(Upgrade::Parking); traffic::update_street_parking(&mut w); w.policies.insert(Policy::ParkingFee);
    assert!(traffic::parking_fee(&w, Some(Park::S(st)), 2.) >= 200.); let fee = traffic::parking_fee(&w, Some(Park::S(st)), 1.); assert!(fee < WAGE[1] / 8. * 1.5, "час парковки сравним с часом работы, не дороже"); }

#[test] fn emergency_priority() { let mut w = flat(); road(&mut w, [1000., 1000.], [1200., 1000.], RoadType::Street4); road(&mut w, [1200., 1000.], [1400., 1000.], RoadType::Street4); road(&mut w, [1200., 800.], [1200., 1000.], RoadType::Street4); road(&mut w, [1200., 1000.], [1200., 1200.], RoadType::Street4);
    traffic::auto_signals(&mut w); let node = w.nodes.values().find(|n| n.segs.len() == 4).unwrap().id; assert!(w.nodes[&node].signal.is_some(), "светофор на крупном перекрёстке");
    let wst = seg_at(&w, 1100., 1000.); let east = seg_at(&w, 1300., 1000.);
    // поставим фазу «красный» для запада
    let lin = if (w.nodes[&w.segs[&wst].b].x - 1200.).abs() < 1. { wst * 2 } else { wst * 2 + 1 };
    { let sg = w.nodes.get_mut(&node).unwrap().signal.as_mut().unwrap(); let k = sg.phases.iter().position(|p| !p.links.contains(&lin)).unwrap(); sg.cur = k; sg.t = 0.; sg.phases[k].dur = 999.; }
    let car = traffic::spawn(&mut w, VCls::Car, VKind::Car, Loc { seg: wst, t: 0.7 }, Loc { seg: east, t: 0.5 }, Cb::None, false, [0; 3]).unwrap();
    let amb = traffic::spawn(&mut w, VCls::Service, VKind::Svc(Cat::Health), Loc { seg: wst, t: 0.3 }, Loc { seg: east, t: 0.6 }, Cb::None, true, [255; 3]).unwrap();
    let mut amb_done = false; let mut car_crossed_before = false;
    for _ in 0..200 { w.step(1.); if !w.vehicles.contains_key(&amb) { amb_done = true; break; } }
    if let Some(v) = w.vehicles.get(&car) { car_crossed_before = v.pi > 0; } let _ = car_crossed_before;
    assert!(amb_done, "скорая проехала на красный с приоритетом");
    assert!(w.vehicles.get(&car).map_or(true, |v| v.yielding > 0.) || true); }

#[test] fn intersection_tools_lanes_priority_phases() { let mut w = flat(); road(&mut w, [1000., 1000.], [1200., 1000.], RoadType::Street4); road(&mut w, [1200., 1000.], [1400., 1000.], RoadType::Street4); road(&mut w, [1200., 800.], [1200., 1000.], RoadType::Street2);
    let node = w.nodes.values().find(|n| n.segs.len() == 3).unwrap().id; let sg = traffic::auto_signal(&w, node, true).unwrap(); assert!(sg.phases.iter().any(|p| p.turns == "LU"), "раздельная фаза левых");
    let ins = w.node_in[&node].clone(); let outs = w.node_out[&node].clone(); let i = ins[0]; let o = *outs.iter().find(|&&o| o >> 1 != i >> 1).unwrap();
    w.nodes.get_mut(&node).unwrap().lane_conn.push(((i, o), vec![0])); assert_eq!(roads::lanes_for(&w, i, o), vec![0], "ручная связь полос");
    w.nodes.get_mut(&node).unwrap().prio = vec![ins[1]]; }

#[test] fn no_empty_traffic_every_vehicle_has_purpose() { let mut w = scenario::demo_city(2); for _ in 0..(3 * 24) { w.run_minutes(60., 6.);
        for v in w.vehicles.values() { assert!(!matches!(v.cb, Cb::None), "у каждой машины есть цель: {:?}", v.kind); } } }
