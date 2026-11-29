//! 2. Зонирование и застройка
mod common; use common::*;

#[test] fn rci_zones_and_density_capacity() { let mut w = town(); for sid in w.segs.keys().cloned().collect::<Vec<_>>() { if w.segs[&sid].rtype == RoadType::Street2 { zoning::zone_along(&mut w, sid, Zone::ResLow, 6); } }
    w.demand = Demand { res: 1., com: 1., ind: 1., off: 1., move_in: 1. };
    let low = grow_now(&mut w, Zone::ResLow, 3); for b in &low { let b = &w.buildings[b]; assert!(b.homes >= 1 && b.homes <= 2, "частный дом — 1–2 семьи, а не {}", b.homes); assert!(b.floors <= 2); }
    // высотки и офисы: перезонируем и вырастим на высокой стоимости земли
    let mut w2 = town(); for k in w2.ter.lv.iter_mut() { *k = 0.95; } let segs: Vec<Id> = w2.segs.keys().cloned().collect();
    for (i, s) in segs.iter().enumerate() { if w2.segs[s].rtype == RoadType::Street2 { zoning::zone_along(&mut w2, *s, if i % 2 == 0 { Zone::ResHigh } else { Zone::Office }, 6); } }
    let hi = grow_now(&mut w2, Zone::ResHigh, 2); let off = grow_now(&mut w2, Zone::Office, 2);
    let mx_res = hi.iter().map(|b| w2.buildings[b].cap).max().unwrap(); let mx_off = off.iter().map(|b| w2.buildings[b].jobs).max().unwrap();
    assert!(mx_res >= 150, "многоэтажка — сотни жителей ({mx_res})"); assert!(mx_off >= 500, "офисная башня — тысячи/сотни рабочих мест ({mx_off})");
    // всё четыре типа зон имеют спрос
    economy::demand_tick(&mut w); let d = &w.demand; for v in [d.res, d.com, d.ind, d.off] { assert!(v.is_finite()); } }

#[test] fn mixed_use_has_shops_and_homes() { let mut w = town(); let s = seg_at(&w, 1050., 1100.); zoning::zone_along(&mut w, s, Zone::Mixed, 5); let b = grow_now(&mut w, Zone::Mixed, 1);
    let b = &w.buildings[&b[0]]; assert!(b.jobs > 0 && b.homes > 0, "магазины внизу и квартиры выше: jobs {} homes {}", b.jobs, b.homes); }

#[test] fn levels_and_historic_status() { let mut w = town(); let s = seg_at(&w, 1050., 1100.); zoning::zone_along(&mut w, s, Zone::ResMed, 5); let bs = grow_now(&mut w, Zone::ResMed, 2);
    for k in w.ter.lv.iter_mut() { *k = 0.9; } for b in &bs { let bb = w.buildings.get_mut(b).unwrap(); bb.cov = [1.; N_COV]; bb.power = true; bb.water = true; }
    assert!(zoning::target_level(&w, &w.buildings[&bs[0]]) >= 2);
    w.buildings.get_mut(&bs[1]).unwrap().historic = true;
    for _ in 0..400 { zoning::zoning_tick(&mut w); let ids: Vec<Id> = w.projects.values().filter(|p| p.kind == PKind::Renovate && p.status != PStatus::Done).map(|p| p.id).collect(); for p in ids { construction::complete_now(&mut w, p); }
        for b in &bs { let bb = w.buildings.get_mut(b).unwrap(); bb.cov = [1.; N_COV]; bb.power = true; bb.water = true; } }
    assert!(w.buildings[&bs[0]].level >= 2, "здание выросло в уровне"); assert_eq!(w.buildings[&bs[1]].level, 1, "исторический статус фиксирует облик"); }

#[test] fn architectural_styles_city_and_district() { let mut w = town(); w.settings.style = Style::East; let d = progression::new_district(&mut w, "Старый город");
    w.districts.get_mut(&d).unwrap().style = Some(Style::Amer); progression::paint_district(&mut w, 1250., 1150., 80., d);
    let s1 = seg_at(&w, 1050., 1100.); let s2 = seg_at(&w, 1250., 1200.); zoning::zone_along(&mut w, s1, Zone::ResLow, 4); zoning::zone_along(&mut w, s2, Zone::ResLow, 4);
    let bs = grow_now(&mut w, Zone::ResLow, 8); let styles: std::collections::HashSet<_> = bs.iter().map(|b| w.buildings[b].style.unwrap()).collect();
    assert!(styles.contains(&Style::East)); assert!(styles.contains(&Style::Amer), "стиль района"); }

#[test] fn landmarks_give_jobs_homes_tourists() { let mut w = town(); road(&mut w, [1000., 1400.], [1300., 1400.], RoadType::Street2); road(&mut w, [1000., 1600.], [1300., 1600.], RoadType::Street2);
    let t = put(&mut w, "citytower", 1080., 1440.); let p = put(&mut w, "panorama", 1200., 1440.); let c = put(&mut w, "cathedral", 1100., 1550.);
    assert!(w.buildings[&t].jobs >= 3000); assert!(w.buildings[&p].homes >= 600); assert!(economy::attractiveness(&w) > 30., "туристы");
    assert!(zoning::place_building(&mut w, "citytower", 1250., 1550., 0., true).is_err(), "уникальное"); let _ = c; }

#[test] fn temporary_housing_then_capitalisation() { let mut w = town(); road(&mut w, [1300., 1200.], [1300., 1500.], RoadType::Dirt);
    let s = seg_at(&w, 1300., 1350.); zoning::zone_along(&mut w, s, Zone::ResLow, 4); let bs = grow_now(&mut w, Zone::ResLow, 3);
    let b0 = bs[0]; let b = &w.buildings[&b0]; assert!(b.temp.is_some(), "на грунтовке — временное жильё"); let pw = construction::building_work(&w, b); assert!(pw < 6., "трейлеры/бараки — дни ({pw})");
    // замостили улицу — через время временное заменяют капитальным
    let p = construction::project_for_reconstruct(&mut w, &[s], Change { rtype: Some(RoadType::Street2), add: vec![], remove: vec![] }).unwrap(); construction::complete_now(&mut w, p);
    w.stats.vac_homes = 100; for b in &bs { w.buildings.get_mut(b).unwrap().built = -100. * DAY; }
    let mut replaced = false; for _ in 0..600 { zoning::zoning_tick(&mut w); w.stats.vac_homes = 100; if w.buildings.values().any(|b| b.replacing) { replaced = true; break; } } assert!(replaced, "запланирована замена");
    finish_all(&mut w); finish_all(&mut w); assert!(w.buildings.values().any(|b| b.zone == Some(Zone::ResLow) && b.temp.is_none() && b.seg == Some(s)), "капитальный дом на месте временного"); }
