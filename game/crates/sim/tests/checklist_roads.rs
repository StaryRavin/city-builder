//! 1. Дороги и инструменты строительства
mod common; use common::*;

#[test] fn roads_straight_curve_snap_and_grid() { let mut w = flat();
    // привязка к углу 15° и длине 8 м
    let s = roads::snap_point(&w, 1107., 1043., Net::Road, Some([1000., 1000.]), 15., 8., 0., 0.); let ang = (s.y - 1000.).atan2(s.x - 1000.).to_degrees(); let len = ((s.x - 1000.).powi(2) + (s.y - 1000.).powi(2)).sqrt();
    assert!((ang / 15.).fract().abs() < 1e-3 || (ang / 15.).fract().abs() > 0.999, "угол {ang}"); assert!((len / 8.).fract() < 1e-3 || (len / 8.).fract() > 0.999, "длина {len}");
    // кривая: контрольная точка выгибает дорогу
    let segs = roads::place_road(&mut w, roads::Snap::free(900., 900.), roads::Snap::free(1100., 900.), RoadType::Street2, Some([1000., 800.]), 0., None, SegState::Open);
    let s0 = &w.segs[&segs[0]]; assert!(s0.len > 215., "кривая длиннее хорды: {}", s0.len); assert!(s0.pts.iter().any(|p| p[1] < 860.));
    // привязка к существующей дороге: новая дорога упирается в середину кривой → перекрёсток
    let mid = roads::seg_point(&w.segs[&segs[0]], 0.5); let sn = roads::snap_point(&w, mid[0] + 3., mid[1] + 3., Net::Road, None, 0., 0., 0., 0.); assert!(sn.seg.is_some());
    roads::place_road(&mut w, sn, roads::Snap::free(mid[0], 700.), RoadType::Street2, None, 0., None, SegState::Open);
    assert!(w.nodes.values().any(|n| n.segs.len() == 3), "Т-перекрёсток на кривой");
    // сетка кварталов 3×2: 12 узлов, внутренние — перекрёстки
    let mut g = flat(); roads::place_grid(&mut g, 1000., 1000., 1300., 1200., 100., RoadType::Street2, SegState::Open);
    let cross = g.nodes.values().filter(|n| n.segs.len() == 4).count(); let tees = g.nodes.values().filter(|n| n.segs.len() == 3).count();
    assert_eq!(cross, 2, "крестовых"); assert_eq!(tees, 6, "Т-образных"); }

#[test] fn parallel_highway_roundabout_interchange() { let mut w = flat();
    let segs = roads::place_parallel(&mut w, [500., 500.], [1500., 500.], RoadType::Highway, 24., None, 0., SegState::Open); roads::ensure_graph(&mut w);
    assert_eq!(segs.len(), 2); let (a, b) = (&w.segs[&segs[0]], &w.segs[&segs[1]]);
    let da = [w.nodes[&a.b].x - w.nodes[&a.a].x, 0.]; let db = [w.nodes[&b.b].x - w.nodes[&b.a].x, 0.]; assert!(da[0] * db[0] < 0., "встречные направления");
    assert!(w.links.contains_key(&(a.id * 2)) && !w.links.contains_key(&(a.id * 2 + 1)), "одностороннее");
    // кольцо
    let r = roads::place_roundabout(&mut w, 1000., 1500., 40., RoadType::Oneway2, SegState::Open); assert_eq!(r.len(), 8);
    // развязка: шоссе проходит эстакадой над улицей без общего узла
    let mut w2 = flat(); let segs = roads::place_diamond(&mut w2, 1200., 1200., 0., SegState::Open); roads::ensure_graph(&mut w2);
    let hw: Vec<&Seg> = segs.iter().map(|s| &w2.segs[s]).filter(|s| s.rtype == RoadType::Highway).collect(); assert!(hw.iter().any(|s| s.f_elev > 0.3), "эстакада");
    let street_nodes: std::collections::HashSet<Id> = segs.iter().map(|s| &w2.segs[s]).filter(|s| s.rtype == RoadType::Street4).flat_map(|s| [s.a, s.b]).collect();
    let hw_nodes: std::collections::HashSet<Id> = hw.iter().flat_map(|s| [s.a, s.b]).collect(); assert!(street_nodes.is_disjoint(&hw_nodes), "многоуровневая — без перекрёстка");
    // съезды соединяют шоссе и улицу: путь по сети существует
    // продолжить шоссе в обе стороны и проверить съезд и въезд
    let west = roads::road_xy(&mut w2, [700., 1207.], [1000., 1207.], RoadType::Highway, SegState::Open); let east = roads::road_xy(&mut w2, [1400., 1207.], [1700., 1207.], RoadType::Highway, SegState::Open); roads::ensure_graph(&mut w2);
    let street = *segs.iter().find(|s| w2.segs[s].rtype == RoadType::Street4).unwrap();
    assert!(roads::find_path(&w2, Loc { seg: west[0], t: 0.1 }, Loc { seg: street, t: 0.5 }, VCls::Car, &roads::PathOpt::default()).is_some(), "съезд с шоссе на улицу");
    assert!(roads::find_path(&w2, Loc { seg: street, t: 0.5 }, Loc { seg: east[0], t: 0.9 }, VCls::Car, &roads::PathOpt::default()).is_some(), "въезд с улицы на шоссе"); }

#[test] fn bridges_tunnels_elevation() { let mut w = scenario::new_game(3); w.settings.unlock_all = true;
    let x = 1200.; let ry = sim::terrain::river_y(x);
    let s = roads::road_xy(&mut w, [x, ry - 150.], [x, ry + 150.], RoadType::Street2, SegState::Plan);
    let br = s.iter().map(|id| &w.segs[id]).find(|s| s.f_water > 0.).expect("над рекой автоматически мост"); assert!(br.kind.contains(&PtKind::BridgeWater));
    let p = construction::project_for_segments(&mut w, &s).unwrap(); assert!(w.projects[&p].name.contains("мост"));
    // эстакада: высота +10 м — опоры
    let e = roads::place_road(&mut w, roads::Snap::free(600., 800.), roads::Snap::free(900., 800.), RoadType::Street2, None, 10., None, SegState::Open); assert!(w.segs[&e[0]].f_elev > 0.5);
    // метро — тоннель по умолчанию; пересекает улицу без перекрёстка
    let m = roads::road_xy(&mut w, [750., 700.], [750., 900.], RoadType::Metro, SegState::Open); assert!(w.segs[&m[0]].f_tunnel > 0.5); assert_eq!(m.len(), 1, "метро не режет дорогу");
    // тоннель автодороги: −12 м
    let t = roads::place_road(&mut w, roads::Snap::free(600., 1000.), roads::Snap::free(900., 1000.), RoadType::Street2, None, -12., None, SegState::Open); assert!(w.segs[&t[0]].f_tunnel > 0.5);
    // мост дороже и дольше той же дороги по земле
    let g1 = roads::road_xy(&mut w, [300., 400.], [600., 400.], RoadType::Street2, SegState::Plan); let pg = construction::project_for_segments(&mut w, &g1).unwrap();
    let e2 = roads::place_road(&mut w, roads::Snap::free(300., 450.), roads::Snap::free(600., 450.), RoadType::Street2, None, 10., None, SegState::Plan); let pe = construction::project_for_segments(&mut w, &e2).unwrap();
    assert!(w.projects[&pe].cost > w.projects[&pg].cost * 2.); assert!(construction::eta_days(&w.projects[&pe]) > construction::eta_days(&w.projects[&pg]) * 2.); }

#[test] fn upgrade_without_demolish() { let mut w = town(); let sid = seg_at(&w, 1050., 1000.); let b = grow_now(&mut w, Zone::ResLow, 0); let _ = b;
    zoning::zone_along(&mut w, sid, Zone::ResLow, 3); let houses = grow_now(&mut w, Zone::ResLow, 2); assert!(!houses.is_empty());
    let p = construction::project_for_reconstruct(&mut w, &[sid], Change { rtype: Some(RoadType::Street4), add: vec![Upgrade::Trees, Upgrade::BusLane, Upgrade::Parking], remove: vec![] }).unwrap();
    assert_eq!(w.projects[&p].stages[0].name, StageName::Fence, "действующая улица — сначала ограждение");
    finish_all(&mut w); let s = &w.segs[&sid]; assert_eq!(s.rtype, RoadType::Street4); assert!(s.up.contains(&Upgrade::Trees) && s.up.contains(&Upgrade::BusLane) && s.up.contains(&Upgrade::Parking));
    for h in houses { assert!(w.buildings.contains_key(&h), "дома не снесены"); }
    for u in UPGRADES { let _ = u.name(); } }

#[test] fn pedestrian_and_bike_networks() { let mut w = flat(); road(&mut w, [1000., 1000.], [1400., 1000.], RoadType::Street2); road(&mut w, [1000., 1300.], [1400., 1300.], RoadType::Street2);
    road(&mut w, [1200., 1000.], [1200., 1300.], RoadType::PedPath); let bp = road(&mut w, [1300., 1000.], [1300., 1300.], RoadType::BikePath); let _ = bp;
    let a = seg_at(&w, 1100., 1000.); let b = seg_at(&w, 1100., 1300.);
    let walk = roads::find_path(&w, Loc { seg: a, t: 0.5 }, Loc { seg: b, t: 0.5 }, VCls::Walk, &roads::PathOpt::default()); assert!(walk.is_some(), "пешком по дорожке");
    let car = roads::find_path(&w, Loc { seg: a, t: 0.5 }, Loc { seg: b, t: 0.5 }, VCls::Car, &roads::PathOpt::default()); assert!(car.is_none(), "машина по дорожке не проедет");
    let bike = roads::find_path(&w, Loc { seg: a, t: 0.5 }, Loc { seg: b, t: 0.5 }, VCls::Bike, &roads::PathOpt::default()); assert!(bike.is_some(), "велосипед");
    // пешеходная улица: только для доступа и служб
    let mut w2 = flat(); road(&mut w2, [1000., 1000.], [1200., 1000.], RoadType::Street2); road(&mut w2, [1200., 1000.], [1400., 1000.], RoadType::PedStreet); road(&mut w2, [1400., 1000.], [1600., 1000.], RoadType::Street2);
    let (x, y) = (seg_at(&w2, 1100., 1000.), seg_at(&w2, 1500., 1000.));
    assert!(roads::find_path(&w2, Loc { seg: x, t: 0.5 }, Loc { seg: y, t: 0.5 }, VCls::Car, &roads::PathOpt::default()).is_none(), "транзит через пешеходную зону запрещён");
    assert!(roads::find_path(&w2, Loc { seg: x, t: 0.5 }, Loc { seg: y, t: 0.5 }, VCls::Service, &roads::PathOpt::default()).is_some(), "службам можно"); }

#[test] fn free_outside_connections() { let mut w = scenario::new_game(1); w.settings.unlock_all = true; w.tiles = vec![true; 25];
    let before = w.outside.iter().filter(|o| o.mode == OutMode::Road).count();
    let s = roads::road_xy(&mut w, [1000., 1000.], [1000., 1.], RoadType::Highway, SegState::Plan); construction::project_for_segments(&mut w, &s); finish_all(&mut w);
    assert_eq!(w.outside.iter().filter(|o| o.mode == OutMode::Road).count(), before + 1, "новое шоссе к краю — новая связь");
    let r = roads::road_xy(&mut w, [1.0, 2000.], [600., 2000.], RoadType::Rail, SegState::Plan); construction::project_for_segments(&mut w, &r); finish_all(&mut w);
    assert!(w.outside.iter().filter(|o| o.mode == OutMode::Rail).count() >= 3);
    let x = 2300.; let ry = sim::terrain::river_y(x); road(&mut w, [x - 150., ry - 90.], [x + 150., ry - 90.], RoadType::Street2); zoning::place_building(&mut w, "harbor", x, ry - 40., 0., true).unwrap(); assert!(w.outside.iter().any(|o| o.mode == OutMode::Water), "морской путь");
    road(&mut w, [500., 2300.], [900., 2300.], RoadType::Street2); put(&mut w, "airport", 700., 2360.); assert!(w.outside.iter().any(|o| o.mode == OutMode::Air), "воздушный путь"); }
