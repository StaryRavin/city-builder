//! Население, экономика, ритм суток, службы
mod common; use common::*;

fn populated() -> World { let mut w = town(); put(&mut w, "school1", 1050., 1150.); put(&mut w, "clinic", 1250., 1050.); put(&mut w, "fire", 1050., 1060.); put(&mut w, "fire", 1250., 1160.); let segs: Vec<Id> = w.segs.keys().cloned().filter(|s| w.segs[s].rtype == RoadType::Street2).collect();
    for (i, s) in segs.iter().enumerate() { zoning::zone_along(&mut w, *s, match i % 4 { 0 => Zone::ResMed, 1 => Zone::ComLow, 2 => Zone::ResLow, _ => Zone::Office }, 5); }
    grow_now(&mut w, Zone::ResMed, 4); grow_now(&mut w, Zone::ResLow, 4); grow_now(&mut w, Zone::ComLow, 3); grow_now(&mut w, Zone::Office, 2);
    road(&mut w, [1300., 1200.], [1300., 1400.], RoadType::Street2); zoning::rebuild_cells(&mut w); let s = seg_at(&w, 1300., 1300.); zoning::zone_along(&mut w, s, Zone::Ind, 6); grow_now(&mut w, Zone::Ind, 2);
    w.demand.res = 1.; for _ in 0..3 { population::population_daily(&mut w); } w }

#[test] fn capacity_matches_visual_density() { let w = populated(); for b in w.buildings.values().filter(|b| b.zone.is_some()) { let fl = zoning::footprint(b) * b.floors as f32;
    if b.homes > 0 { let per = fl / b.cap.max(1) as f32; assert!(per > 15. && per < 120., "площадь на жителя {per:.0} м²"); }
    if b.jobs > 0 && b.zone == Some(Zone::Office) { let per = fl / b.jobs as f32; assert!(per > 8. && per < 40., "офис: {per:.0} м² на место"); } } }

#[test] fn natural_age_distribution_no_death_waves() { let mut w = populated(); for _ in 0..30 { population::population_daily(&mut w); }
    let ages: Vec<f32> = w.citizens.values().filter(|c| !c.outside && !c.tourist).map(|c| c.age).collect(); assert!(ages.len() > 30, "заселились: {}", ages.len());
    let mut bins = [0usize; 9]; for a in &ages { bins[(*a as usize / 10).min(8)] += 1; } let nonempty = bins.iter().filter(|b| **b > 0).count(); assert!(nonempty >= 5, "разные поколения {bins:?}");
    let mx = *bins.iter().max().unwrap() as f32 / ages.len() as f32; assert!(mx < 0.45, "нет одного доминирующего поколения {bins:?}"); }

#[test] fn homelessness_resolves_by_moving_or_leaving() { let mut w = populated(); let n0 = w.households.len();
    // снесли дом — семьи ищут жильё дешевле; если нет — уезжают через 2 недели, а не застревают
    let b = *w.buildings.values().filter(|b| b.homes > 0 && !b.households.is_empty()).map(|b| &b.id).next().unwrap(); let hs = w.buildings[&b].households.clone(); population::evict_building(&mut w, b);
    for h in &hs { assert!(w.households[h].home.is_none()); }
    for b in w.buildings.values_mut() { if b.homes > 0 && b.id != b.id + 1 { b.homes = b.households.len() as u32; } } // свободных квартир нет
    w.time += 1.; for _ in 0..16 { w.time += DAY; population::population_daily(&mut w); }
    for h in &hs { assert!(!w.households.contains_key(h) || w.households[h].home.is_some(), "без жилья не висят"); } assert!(w.stats.emig_reason.contains_key("нет жилья")); let _ = n0; }

#[test] fn bankruptcy_and_demand_reacts_to_taxes() { let mut w = populated(); economy::demand_tick(&mut w); let base = w.demand.res;
    w.budget.tax.res = [29.; 5]; for _ in 0..20 { economy::demand_tick(&mut w); } assert!(w.demand.res < base - 0.1, "высокие налоги снижают спрос на жильё");
    let mut b = populated(); b.settings.sandbox_money = false; b.budget.money = -500000.; b.budget.tax = Taxes { res: [0.; 5], com: 0., off: 0., ind: 0., branch: Default::default() };
    for _ in 0..130 { economy::economy_daily(&mut b); } assert!(b.game_over.is_some(), "банкротство возможно"); }

#[test] fn land_value_bounded_and_rent_protection() { let mut w = populated(); let k = sim::terrain::idx(1150., 1150.); let v0 = w.ter.lv[k];
    put(&mut w, "park", 1335., 1150.); economy::land_value_daily(&mut w); assert!((w.ter.lv[k] - v0).abs() <= 0.0201, "не быстрее 2% в день");
    // стоимость не «растекается» по дороге далеко
    let far = sim::terrain::idx(2300., 1150.); for _ in 0..30 { economy::land_value_daily(&mut w); } assert!(w.ter.lv[far] < 0.2, "далеко по дороге не дорожает: {}", w.ter.lv[far]);
    // старым жильцам аренда растёт медленно
    let h = *w.households.values().filter(|h| h.home.is_some()).map(|h| &h.id).next().unwrap(); let r0 = w.households[&h].rent; for v in w.ter.lv.iter_mut() { *v = 1.; } population::population_daily(&mut w);
    let r1 = w.households.get(&h).map(|h| h.rent).unwrap_or(r0); assert!(r1 <= r0 * 1.002 + 1.5, "рост аренды ограничен: {r0} → {r1}"); }

#[test] fn business_adapts_instead_of_instant_abandonment() { let mut w = populated(); let shop = *w.buildings.values().find(|b| b.zone == Some(Zone::ComLow) && b.open()).map(|b| &b.id).unwrap();
    for _ in 0..35 { w.buildings.get_mut(&shop).unwrap().profit = -10000.; w.buildings.get_mut(&shop).unwrap().revenue = 0.; economy::economy_daily(&mut w); }
    assert!(w.buildings[&shop].downsized && !w.buildings[&shop].closed, "сначала сокращение");
    for _ in 0..35 { w.buildings.get_mut(&shop).unwrap().profit = -10000.; economy::economy_daily(&mut w); } assert!(w.buildings[&shop].closed, "потом закрытие и поиск арендатора");
    assert!(w.buildings.contains_key(&shop), "здание не брошено и не исчезло");
    w.demand.com = 0.8; w.time += 12. * DAY; economy::economy_daily(&mut w); assert!(!w.buildings[&shop].closed, "новый арендатор"); }

#[test] fn supply_chain_affects_prices() { let mut w = populated(); w.budget.money = 1e7;
    for b in w.buildings.values_mut() { if b.zone == Some(Zone::ComLow) { b.goods = 0.; b.revenue = 50000.; } } for _ in 0..10 { for b in w.buildings.values_mut() { if b.zone == Some(Zone::ComLow) { b.revenue = 50000.; b.goods = 0.; } } economy::economy_daily(&mut w); }
    let short = w.econ.price_idx; let mut w2 = populated(); for _ in 0..10 { for b in w2.buildings.values_mut() { if b.zone == Some(Zone::ComLow) { b.revenue = 5000.; b.goods = 500.; } } w2.econ.goods_local += 200.; economy::economy_daily(&mut w2); }
    assert!(short > w2.econ.price_idx + 0.05, "дефицит товаров поднимает цены: {short:.2} vs {:.2}", w2.econ.price_idx);
    // цены влияют на уровень жизни: расходы семьи
    let h = w.households.values().next().unwrap(); assert!(population::living_cost(&w, h) > population::living_cost(&w2, h)); }

#[test] fn daily_and_weekly_rhythm() { let mut w = populated(); w.time = (w.time / (7. * DAY)).ceil() * 7. * DAY + 4. * 60.; // понедельник 04:00
    // «деловые» места: офисы, магазины, промзона, конторы служб; в выходные закрыты офисы и конторы
    let at_office = |w: &World| w.citizens.values().filter(|c| matches!(c.at, Some(Place::B(b)) if w.buildings.get(&b).is_some_and(|b| matches!(b.zkind(), Some(ZKind::Off) | Some(ZKind::Com) | Some(ZKind::Ind)) || b.is("cityhall")))).count();
    let at_weekday_only = |w: &World| w.citizens.values().filter(|c| matches!(c.at, Some(Place::B(b)) if w.buildings.get(&b).is_some_and(|b| b.zkind() == Some(ZKind::Off) || b.is("cityhall") || b.is("school1")))).count();
    let at_home = |w: &World| w.citizens.values().filter(|c| c.at.is_some() && c.at == c.home).count();
    w.run_minutes(7. * 60., 4.); let noon_off = at_office(&w); let noon_home = at_home(&w); let noon_wd = at_weekday_only(&w);
    w.run_minutes(12. * 60., 4.); let night_off = at_office(&w); let night_home = at_home(&w);
    assert!(noon_off > night_off, "днём офисы полны, ночью пусты: {noon_off} / {night_off}"); assert!(night_home > noon_home, "ночью жилые районы заполнены");
    // выходные: офисы пустые днём
    w.time = (w.time / (7. * DAY)).ceil() * 7. * DAY - 1. * DAY + 4. * 60.; w.run_minutes(7. * 60., 4.); assert!(noon_wd > 0 && at_weekday_only(&w) < noon_wd, "в выходной офисы и школы пустеют: {} vs {noon_wd}", at_weekday_only(&w)); }

#[test] fn mode_choice_depends_on_time_cost_weather_parking() { let mut w = populated(); w.time = (w.time / DAY).floor() * DAY + 12. * 60.;
    let c = *w.citizens.values().find(|c| c.age > 20. && c.age < 60. && c.home.is_some() && !c.outside).map(|c| &c.id).unwrap(); let home = w.citizens[&c].home.unwrap();
    let far = *w.buildings.values().filter(|b| b.open() && b.zone.is_some()).max_by(|a, b| dist([a.x, a.y], w.place_xy(home).unwrap()).partial_cmp(&dist([b.x, b.y], w.place_xy(home).unwrap())).unwrap()).map(|b| &b.id).unwrap();
    w.citizens.get_mut(&c).unwrap().bike = true; w.env.weather = Weather::Clear; let o1 = trips::mode_options(&mut w, c, home, Place::B(far)); let bike1 = o1.iter().find(|o| o.mode == TMode::Bike).map(|o| o.cost);
    w.env.weather = Weather::Storm; let o2 = trips::mode_options(&mut w, c, home, Place::B(far)); let bike2 = o2.iter().find(|o| o.mode == TMode::Bike).map(|o| o.cost);
    assert!(bike2.unwrap() > bike1.unwrap(), "в ливень велосипед хуже"); w.env.weather = Weather::Snow; let o3 = trips::mode_options(&mut w, c, home, Place::B(far)); assert!(!o3.iter().any(|o| o.mode == TMode::Bike), "в снег — без велосипеда");
    let walk = o1.iter().find(|o| o.mode == TMode::Walk); if let Some(wk) = walk { assert!(wk.time > bike1.map(|_| 0.).unwrap(), "время в пути учитывается"); } }

#[test] fn territorial_services_nearest_and_district_bound() { let mut w = populated();
    services::coverage_tick(&mut w); let target = *w.buildings.values().filter(|b| b.zone.is_some() && b.open()).min_by(|a, b| dist([a.x, a.y], [1060., 1060.]).partial_cmp(&dist([b.x, b.y], [1060., 1060.])).unwrap()).map(|b| &b.id).unwrap();
    services::request(&mut w, ReqCat::Fire, Some(target), None); services::dispatch_tick(&mut w); let r = w.requests.values().find(|r| r.b == Some(target)).unwrap(); let by = r.by.unwrap();
    assert!(dist([w.buildings[&by].x, w.buildings[&by].y], [1050., 1060.]) < 5., "едет ближайшая часть");
    // закрепим ближнюю часть за другим районом — поедет дальняя
    let d = progression::new_district(&mut w, "Север"); w.buildings.get_mut(&by).unwrap().serve = vec![d]; w.b_ver += 1; services::coverage_tick(&mut w);
    let t2 = *w.buildings.values().filter(|b| b.zone.is_some() && b.open() && b.id != target).min_by(|a, b| dist([a.x, a.y], [1060., 1060.]).partial_cmp(&dist([b.x, b.y], [1060., 1060.])).unwrap()).map(|b| &b.id).unwrap();
    services::request(&mut w, ReqCat::Fire, Some(t2), None); services::dispatch_tick(&mut w); let r2 = w.requests.values().find(|r| r.b == Some(t2)).unwrap(); assert_ne!(r2.by, Some(by), "закреплённая за другим районом не едет"); }

#[test] fn transparent_service_load_scales_with_residents() { let w = populated(); let n = services::needs(&w, None); assert!(n.pop > 0);
    let kids = w.citizens.values().filter(|c| c.age >= 6. && c.age < 14. && matches!(c.home, Some(Place::B(_)))).count() as u32; assert_eq!(n.kids, kids);
    assert!(n.exp_deaths >= 0. && n.garbage_t > 0. && n.hospital_need >= 1); }
