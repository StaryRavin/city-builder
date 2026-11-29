//! Население: семьи разных составов и возрастов (одиночки, пары, семьи с детьми, пенсионеры),
//! поэтому нет синхронных «волн смертей». Смертность по Гомпертцу, рождаемость у пар 20–42.
//! Дети ходят в школы, взрослые ищут работу по образованию ближе к дому. Рынок жилья: семья
//! платит аренду; если она больше ~45% дохода — ищет дешевле, а не бросает дом. Потерявшие
//! жильё ищут свободную квартиру по карману, а через 2 недели без жилья уезжают из города.
use crate::defs::*;
use crate::model::*;
use crate::util::*;
use crate::world::World;
use crate::zoning::job_edu;

pub fn new_household(w: &mut World, home: Option<Id>) -> Id { let id = w.id(); let m = w.rng.int(20000, 120000) as f64;
    w.households.insert(id, Household { id, home, money: m, homeless_since: if home.is_none() { Some(w.time) } else { None }, ..Default::default() }); id }
pub fn new_citizen(w: &mut World, hh: Id, age: f32, edu: u8) -> Id { let id = w.id(); let name = make_name(&mut w.rng); let female = w.rng.chance(0.5);
    let health = w.rng.normal(0.85, 0.1).clamp(0.3, 1.) as f32; let bike = w.rng.chance(0.55); let t = w.time; let s1 = w.rng.int(0, 2) as f64; let s2 = w.rng.int(0, 3) as f64;
    let home = w.households[&hh].home.map(Place::B);
    w.citizens.insert(id, Citizen { id, name, age, female, edu, hh, home, job: None, shift: Shift::Day, school: None, school_level: 0, state: Act::Home, at: home, trip: None, health, happy: 0.6,
        sick: false, sick_since: 0., hosp_until: 0., next_act: t + w.rng.int(0, 60) as f64, bike, edu_days: 0, jobless: 0, memory_np: vec![], plan: vec![], plan_day: -1, est: vec![],
        shop_due: t + s1 * DAY, leisure_due: t + s2 * DAY, outside: false, tourist: false, leave_at: 0., arrived: t });
    w.households.get_mut(&hh).unwrap().members.push(id); id }
fn adult_edu(w: &mut World) -> u8 { let x = w.rng.f(); let base = [0.15, 0.25, 0.35, 0.15, 0.1]; let mut a = 0.; for (i, b) in base.iter().enumerate() { a += b; if x < a { return i as u8; } } 2 }
/// въезжающая семья: тип и возрасты из демографической пирамиды
pub fn immigrant_family(w: &mut World) -> Id { let h = new_household(w, None); let r = w.rng.f();
    if r < 0.3 { let a = w.rng.int(19, 34) as f32 + w.rng.f32(); let e = adult_edu(w); new_citizen(w, h, a, e); }
    else if r < 0.55 { let a = w.rng.int(24, 45) as f32; for k in 0..2 { let ag = a + if k == 1 { w.rng.int(-3, 3) as f32 } else { 0. } + w.rng.f32(); let e = adult_edu(w); new_citizen(w, h, ag, e); } }
    else if r < 0.88 { let a = w.rng.int(27, 48) as f32; for k in 0..2 { let ag = a + if k == 1 { w.rng.int(-3, 3) as f32 } else { 0. } + w.rng.f32(); let e = adult_edu(w); new_citizen(w, h, ag, e); }
        let kids = w.rng.int(1, 3); for _ in 0..kids { let ka = (a - w.rng.int(20, 32) as f32).clamp(0., 17.) + w.rng.f32(); let e = if ka < 14. { 0 } else if ka < 18. { 1 } else { 2 }; new_citizen(w, h, ka, e); } }
    else { let a = w.rng.int(62, 82) as f32; let e = adult_edu(w); let ag0 = a + w.rng.f32(); new_citizen(w, h, ag0, e); if w.rng.chance(0.6) { let e = adult_edu(w); let ag = a + w.rng.int(-4, 4) as f32 + w.rng.f32(); new_citizen(w, h, ag, e); } }
    let ncar = if w.rng.chance(0.75) { 1 } else { 0 } + if w.households[&h].members.len() >= 3 && w.rng.chance(0.3) { 1 } else { 0 };
    for _ in 0..ncar { add_car(w, h); } h }
pub fn add_car(w: &mut World, hh: Id) -> Id { let id = w.id(); let st = w.settings.style.d(); let color = *w.rng.pick(st.cars);
    w.cars.insert(id, Car { id, hh, park: None, veh: None, color, x: 0., y: 0., reserved: false, parked_at: w.time }); w.households.get_mut(&hh).unwrap().cars.push(id); id }
/// зарплата по должности: платят за уровень рабочего места, а не за диплом — переквалифицированный
/// работник получает ставку места, работник ниже уровня места — по своему образованию. Раньше цех
/// платил выпускнику вуза как инженеру при той же выработке, и вся промзона молодого города была в убытке
pub fn job_wage(w: &World, c: &Citizen) -> f64 { let lvl = c.job.and_then(|j| w.buildings.get(&j)).map(|b| c.edu.min(crate::zoning::job_edu(w, b))).unwrap_or(c.edu); WAGE[lvl.min(4) as usize] }
pub fn household_income(w: &World, h: &Household) -> f64 { h.members.iter().filter_map(|i| w.citizens.get(i)).map(|c| if c.job.is_some() { job_wage(w, c) * w.econ.wage_k as f64 } else if c.age >= 65. { 1100. } else if c.age >= 18. && c.school.is_none() { 300. } else { 0. }).sum() }
/// аренда: стоимость земли × площадь квартиры × уровень
pub fn rent_of(w: &World, b: &Building) -> f64 { let lv = w.ter.lv[crate::terrain::idx(b.x, b.y)] as f64; let unit = if b.homes > 0 { (crate::zoning::footprint(b) * b.floors as f32 * 0.75 / b.homes as f32) as f64 } else { 60. };
    (150. + lv * 500.) * (unit / 70.).max(0.5).powf(0.7).min(2.5) * (0.85 + b.level as f64 * 0.1) * if b.temp.is_some() { 0.35 } else { 1. } }
pub fn free_homes(b: &Building) -> u32 { b.homes.saturating_sub(b.households.len() as u32) }
pub fn living_cost(w: &World, h: &Household) -> f64 { h.members.len() as f64 * 220. * w.econ.price_idx as f64 }

pub fn move_in(w: &mut World, hid: Id, bid: Id) { if w.households[&hid].home.is_some() { move_out(w, hid); }
    let rent = rent_of(w, &w.buildings[&bid]); let members = w.households[&hid].members.clone();
    { let h = w.households.get_mut(&hid).unwrap(); h.home = Some(bid); h.homeless_since = None; h.rent = rent; }
    { let b = w.buildings.get_mut(&bid).unwrap(); b.households.push(hid); for m in &members { if !b.residents.contains(m) { b.residents.push(*m); } } }
    for m in &members { if let Some(c) = w.citizens.get_mut(m) { c.home = Some(Place::B(bid)); if c.trip.is_none() { c.at = Some(Place::B(bid)); c.state = Act::Home; } } }
    // машины переезжают вместе с семьёй и ставятся у нового дома
    let cars = w.households[&hid].cars.clone(); for c in cars { if w.cars.get(&c).is_some_and(|c| c.veh.is_none()) { crate::traffic::unpark(w, c); crate::traffic::park_near(w, c, bid); } } }
pub fn move_out(w: &mut World, hid: Id) { let Some(h) = w.households.get(&hid) else { return }; let (home, members) = (h.home, h.members.clone());
    if let Some(b) = home.and_then(|b| w.buildings.get_mut(&b)) { b.households.retain(|&x| x != hid); b.residents.retain(|x| !members.contains(x)); }
    w.households.get_mut(&hid).unwrap().home = None; for m in members { if let Some(c) = w.citizens.get_mut(&m) { c.home = None; } } }
pub fn emigrate(w: &mut World, hid: Id, reason: &str) { move_out(w, hid); let Some(h) = w.households.get(&hid).cloned() else { return };
    for m in h.members { remove_citizen(w, m, true); } for c in h.cars { remove_car(w, c); }
    w.households.remove(&hid); w.stats.emigrated += 1; *w.stats.emig_reason.entry(reason.into()).or_insert(0) += 1; }
pub fn remove_car(w: &mut World, cid: Id) { crate::traffic::unpark(w, cid); if let Some(v) = w.cars.get(&cid).and_then(|c| c.veh) { crate::traffic::remove_vehicle(w, v); } w.cars.remove(&cid); }
pub fn remove_citizen(w: &mut World, id: Id, leaving: bool) { let Some(c) = w.citizens.get(&id).cloned() else { return };
    if let Some(j) = c.job { if let Some(b) = w.buildings.get_mut(&j) { b.workers.retain(|&x| x != id); } }
    if let Some(s) = c.school { if let Some(b) = w.buildings.get_mut(&s) { b.students.retain(|&x| x != id); } }
    if let Some(Place::B(h)) = c.home { if let Some(b) = w.buildings.get_mut(&h) { b.residents.retain(|&x| x != id); } }
    for b in w.buildings.values_mut() { if !b.patients.is_empty() { b.patients.retain(|&x| x != id); } }
    if c.trip.is_some() { crate::trips::abort_trip(w, id); }
    w.citizens.remove(&id);
    if let Some(h) = w.households.get_mut(&c.hh) { h.members.retain(|&x| x != id); if h.members.is_empty() && !leaving { let hid = h.id; let cars = h.cars.clone(); move_out(w, hid); for car in cars { remove_car(w, car); } w.households.remove(&hid); } } }
/// выселение (снос, пожар): семьи ищут жильё, бизнес переезжает, работники ищут новую работу
pub fn evict_building(w: &mut World, bid: Id) { let Some(b) = w.buildings.get(&bid).cloned() else { return };
    for h in &b.households { move_out(w, *h); if let Some(hh) = w.households.get_mut(h) { hh.homeless_since = Some(w.time); } }
    for id in &b.workers { if let Some(c) = w.citizens.get_mut(id) { c.job = None; c.jobless = 0; } }
    if !b.workers.is_empty() && b.zone.is_some() { w.stats.relocated_biz += 1; w.reloc_jobs += b.jobs; }
    for id in &b.students { if let Some(c) = w.citizens.get_mut(id) { c.school = None; c.school_level = 0; } }
    for id in &b.patients { if let Some(c) = w.citizens.get_mut(id) { c.state = Act::Home; c.at = c.home; } }
    let bb = w.buildings.get_mut(&bid).unwrap(); bb.households.clear(); bb.residents.clear(); bb.workers.clear(); bb.students.clear(); bb.patients.clear(); }

/// раз в день: возраст, смерти, рождения, учёба, жильё, работа
pub fn population_daily(w: &mut World) {
    let ids: Vec<Id> = w.citizens.keys().cloned().collect(); let (mut births, mut deaths) = (0, 0);
    for id in ids { let Some(c) = w.citizens.get_mut(&id) else { continue }; if c.tourist { continue; } c.age += 1. / 365.;
        let p_year = 0.00025 * (0.088 * c.age as f64).exp() * (1.6 - c.health as f64); let (age, health) = (c.age, c.health); let _ = health;
        if w.rng.f() < p_year / 365. { die(w, id); deaths += 1; continue; }
        let c = w.citizens.get_mut(&id).unwrap();
        if age >= 65. && c.job.is_some() { let j = c.job.take().unwrap(); if let Some(b) = w.buildings.get_mut(&j) { b.workers.retain(|&x| x != id); } }
        graduate(w, id); }
    let hids: Vec<Id> = w.households.keys().cloned().collect();
    for hid in hids { let Some(h) = w.households.get(&hid) else { continue }; let ms: Vec<Citizen> = h.members.iter().filter_map(|i| w.citizens.get(i).cloned()).collect(); if ms.iter().any(|c| c.outside || c.tourist) { continue; }
        let f = ms.iter().any(|c| c.female && c.age >= 20. && c.age <= 42.); let m = ms.iter().any(|c| !c.female && c.age >= 20.);
        if f && m && h.home.is_some() && w.rng.f() < 0.09 / 365. * if ms.len() < 5 { 1. } else { 0.3 } { let nid = new_citizen(w, hid, 0., 0); let home = w.households[&hid].home.unwrap(); w.citizens.get_mut(&nid).unwrap().home = Some(Place::B(home)); w.citizens.get_mut(&nid).unwrap().at = Some(Place::B(home)); if let Some(b) = w.buildings.get_mut(&home) { b.residents.push(nid); } births += 1; }
        // взрослые дети съезжают
        if let Some(k) = ms.iter().find(|c| c.age >= 23. && c.age < 30. && ms.len() >= 3 && ms.iter().any(|o| o.age > c.age + 17.)) { if w.rng.f() < 0.002 { let kid = k.id; let nh = new_household(w, None);
            w.households.get_mut(&nh).unwrap().money = 10000.; w.households.get_mut(&hid).unwrap().members.retain(|&x| x != kid); w.households.get_mut(&nh).unwrap().members.push(kid);
            if let Some(Place::B(b)) = w.citizens[&kid].home { if let Some(bb) = w.buildings.get_mut(&b) { bb.residents.retain(|&x| x != kid); } }
            let c = w.citizens.get_mut(&kid).unwrap(); c.hh = nh; c.home = None; } } }
    w.stats.births += births; w.stats.deaths += deaths;
    housing_market(w); job_market(w); schools(w);
    w.stats.homeless = w.households.values().filter(|h| h.home.is_none() && !h.members.iter().any(|m| w.citizens.get(m).is_some_and(|c| c.outside || c.tourist))).count() as u32;
}
fn die(w: &mut World, id: Id) { let c = &w.citizens[&id]; let at = match c.at { Some(Place::B(b)) => Some(b), _ => match c.home { Some(Place::B(b)) => Some(b), _ => None } };
    let age = c.age; if let Some(b) = at.and_then(|b| w.buildings.get_mut(&b)) { b.bodies += 1; let bid = b.id; crate::services::request(w, ReqCat::Death, Some(bid), None); }
    w.stats.death_ages.push(age.round().min(255.) as u8); if w.stats.death_ages.len() > 400 { w.stats.death_ages.remove(0); } remove_citizen(w, id, false); }
fn graduate(w: &mut World, id: Id) { let c = &w.citizens[&id]; let sl = c.school_level; if sl == 0 { return; } let end = [0., 14., 18., 21., 23.][sl as usize];
    if c.age >= end { let ok = c.edu_days >= 120; let s = c.school; let c = w.citizens.get_mut(&id).unwrap(); if ok { c.edu = c.edu.max(sl); } c.edu_days = 0; c.school = None; c.school_level = 0;
        if let Some(s) = s.and_then(|s| w.buildings.get_mut(&s)) { s.students.retain(|&x| x != id); } } }

fn vacant(w: &World) -> Vec<Id> { w.buildings.values().filter(|b| b.open() && b.homes > 0 && free_homes(b) > 0).map(|b| b.id).collect() }
/// рынок жилья: бездомные ищут жильё, дорогое меняют на дешёвое, недовольные уезжают; въезд — по спросу
fn housing_market(w: &mut World) { let mut vac = vacant(w);
    let hids: Vec<Id> = w.households.keys().cloned().collect();
    for hid in hids { let Some(h) = w.households.get(&hid).cloned() else { continue }; if h.members.iter().any(|m| w.citizens.get(m).is_some_and(|c| c.outside || c.tourist)) { continue; }
        let income = household_income(w, &h); w.households.get_mut(&hid).unwrap().income = income;
        if let Some(home) = h.home { let Some(b) = w.buildings.get(&home) else { w.households.get_mut(&hid).unwrap().home = None; continue };
            let market = rent_of(w, b); let rent = market.min(h.rent * 1.001 + 1.); let burden = rent / income.max(1.); let lc = living_cost(w, &h);
            let hh = w.households.get_mut(&hid).unwrap(); hh.rent = rent; hh.burden = burden as f32; hh.money += income - rent - lc;
            if burden > 0.45 || hh.money < 0. { hh.move_wish += 1; } else { hh.move_wish = hh.move_wish.saturating_sub(1); }
            if hh.move_wish > 10 { let cheaper: Vec<Id> = vac.iter().cloned().filter(|v| *v != home && rent_of(w, &w.buildings[v]) < rent * 0.85).collect();
                if !cheaper.is_empty() { let v = cheaper[w.rng.idx(cheaper.len())]; move_in(w, hid, v); w.households.get_mut(&hid).unwrap().move_wish = 0; w.stats.moved_cheaper += 1; if free_homes(&w.buildings[&v]) == 0 { vac.retain(|&x| x != v); } }
                else if w.households[&hid].money < -30000. || burden > 0.8 { emigrate(w, hid, "дорогое жильё"); continue; } }
            let Some(h) = w.households.get(&hid) else { continue };
            let hap = h.members.iter().filter_map(|i| w.citizens.get(i)).map(|c| c.happy).sum::<f32>() / h.members.len().max(1) as f32;
            let hh = w.households.get_mut(&hid).unwrap(); if hap < 0.2 { hh.unhappy_days += 1; } else { hh.unhappy_days = hh.unhappy_days.saturating_sub(2); }
            if hh.unhappy_days > 60 { emigrate(w, hid, "недовольство"); } }
        else { let ok: Vec<Id> = vac.iter().cloned().filter(|v| free_homes(&w.buildings[v]) > 0 && rent_of(w, &w.buildings[v]) <= (income * 0.5).max(400.)).collect();
            if let Some(v) = ok.iter().min_by(|a, b| rent_of(w, &w.buildings[a]).partial_cmp(&rent_of(w, &w.buildings[b])).unwrap()).cloned() { move_in(w, hid, v); if free_homes(&w.buildings[&v]) == 0 { vac.retain(|&x| x != v); } }
            else if w.time - h.homeless_since.unwrap_or(w.time) > 14. * DAY { emigrate(w, hid, "нет жилья"); } } }
    // въезд
    let free: u32 = vac.iter().map(|v| free_homes(&w.buildings[v])).sum(); let dem = w.demand.move_in;
    let mut n = (free as f32 * (dem + 0.25).clamp(0., 1.) * 0.35).round() as u32; if w.stats.pop < 50 { n = n.max(free.min(8)); }
    for _ in 0..n { vac.retain(|v| free_homes(&w.buildings[v]) > 0); if vac.is_empty() { break; } let v = vac[w.rng.idx(vac.len())];
        let h = immigrant_family(w); move_in(w, h, v); w.stats.immigrated += 1; }
}
pub fn effective_jobs(w: &World, b: &Building) -> u32 { let mut j = b.jobs; if let Some(d) = w.bdef(b) { for m in &b.modules { j += d.modules.iter().find(|x| &x.id == m).map(|x| x.jobs).unwrap_or(0); } }
    if b.downsized { j = (j as f32 * 0.6).ceil() as u32; } if b.closed || !b.open() { j = 0; } j }
/// рынок труда: места по образованию, ближе к дому; без работы долго — семья уезжает
fn job_market(w: &mut World) { let mut open: Vec<(Id, u32, u8, P2)> = w.buildings.values().filter(|b| b.open() && b.jobs > 0).filter_map(|b| { let f = effective_jobs(w, b).saturating_sub(b.workers.len() as u32); if f > 0 { Some((b.id, f, job_edu(w, b), [b.x, b.y])) } else { None } }).collect();
    let seekers: Vec<Id> = w.citizens.values().filter(|c| c.age >= 18. && c.age < 65. && c.school.is_none() && c.home.is_some() && c.job.is_none() && !c.tourist).map(|c| c.id).collect();
    for cid in seekers { let Some(c) = w.citizens.get(&cid) else { continue }; let hp = c.home.and_then(|p| w.place_xy(p)); let Some(hp) = hp else { continue }; let edu = c.edu;
        let mut best = None; let mut bs = f32::MIN;
        for (k, o) in open.iter().enumerate() { if o.1 == 0 || o.2 > edu { continue; } let sc = -dist(o.3, hp) / 1000. - (edu - o.2) as f32 * 0.8 + w.rng.f32() * 0.5; if sc > bs { bs = sc; best = Some(k); } }
        if let Some(k) = best { let bid = open[k].0; open[k].1 -= 1; let shift = night_shift(w, bid); let c = w.citizens.get_mut(&cid).unwrap(); c.job = Some(bid); c.jobless = 0; c.shift = shift; w.buildings.get_mut(&bid).unwrap().workers.push(cid); }
        else { let c = w.citizens.get_mut(&cid).unwrap(); c.jobless += 1; let (jl, hh, out) = (c.jobless, c.hh, c.outside);
            if out && jl > 3 { let h = hh; emigrate(w, h, "нет работы (приезжие)"); continue; }
            if jl > 60 && w.rng.chance(0.03) { if w.households.get(&hh).is_some_and(|h| h.members.iter().all(|m| w.citizens.get(m).map_or(true, |c| c.job.is_none()))) { emigrate(w, hh, "безработица"); } } } }
    // сокращение мест
    let bids: Vec<Id> = w.buildings.keys().cloned().collect();
    for bid in bids { let cap = effective_jobs(w, &w.buildings[&bid]) as usize; while w.buildings[&bid].workers.len() > cap { let id = w.buildings.get_mut(&bid).unwrap().workers.pop().unwrap(); if let Some(c) = w.citizens.get_mut(&id) { c.job = None; } } } }
fn night_shift(w: &mut World, bid: Id) -> Shift { let b = &w.buildings[&bid];
    if b.zone == Some(Zone::Ind) && w.policy(Policy::NightShift, b.district) && w.rng.chance(0.35) { return Shift::Night; }
    if w.bdef(b).is_some_and(|d| matches!(d.cat, Cat::Health | Cat::Police | Cat::Fire | Cat::Power | Cat::Water)) && w.rng.chance(0.3) { return Shift::Night; }
    if matches!(b.zkind(), Some(ZKind::Com) | Some(ZKind::Mix)) && w.rng.chance(0.4) { return Shift::Late; } Shift::Day }
pub fn edu_cap(w: &World, b: &Building) -> u32 { let d = w.bdef(b).unwrap(); let mut c = d.cap; for m in &b.modules { c += d.modules.iter().find(|x| &x.id == m).map(|x| x.cap).unwrap_or(0); } (c as f32 * w.fund_k(d.cat)) as u32 }
/// школы: дети по возрасту — в ближайшую школу с местами в радиусе
fn schools(w: &mut World) { let mut s: [Vec<Id>; 5] = Default::default();
    for b in w.buildings.values() { if b.open() { if let Some(d) = w.bdef(b) { if d.cat == Cat::Edu { s[d.level as usize].push(b.id); } } } }
    let cids: Vec<Id> = w.citizens.values().filter(|c| c.school.is_none() && c.home.is_some() && !c.outside && !c.tourist).map(|c| c.id).collect();
    for cid in cids { let Some(c) = w.citizens.get(&cid) else { continue }; let lvl = if c.age >= 6. && c.age < 14. { 1 } else if c.age >= 14. && c.age < 18. && c.edu >= 1 { 2 } else if c.age >= 18. && c.age < 21. && c.edu >= 2 && c.job.is_none() { if w.rng.chance(0.02) { if w.rng.chance(0.4) { 4 } else { 3 } } else { 0 } } else { 0 };
        if lvl == 0 { continue; } let Some(hp) = c.home.and_then(|p| w.place_xy(p)) else { continue };
        let best = s[lvl].iter().filter(|b| { let bb = &w.buildings[b]; (bb.students.len() as u32) < edu_cap(w, bb) && dist([bb.x, bb.y], hp) < w.bdef(bb).unwrap().radius * 1.2 }).min_by(|a, b| dist([w.buildings[a].x, w.buildings[a].y], hp).partial_cmp(&dist([w.buildings[b].x, w.buildings[b].y], hp)).unwrap()).cloned();
        let Some(b) = best else { continue };
        if let Some(j) = w.citizens[&cid].job { if let Some(jb) = w.buildings.get_mut(&j) { jb.workers.retain(|&x| x != cid); } }
        let c = w.citizens.get_mut(&cid).unwrap(); c.job = None; c.school = Some(b); c.school_level = lvl as u8; c.edu_days = 0; w.buildings.get_mut(&b).unwrap().students.push(cid); } }

/// маятниковая миграция: если в городе свободные места, а своих работников не хватает — приезжают извне
pub fn commuters_hour(w: &mut World) { if w.minute_of_day() as i64 / 60 != 5 { return; }
    let outs: Vec<Id> = w.outside.iter().filter(|o| o.mode == OutMode::Road && o.node.is_some()).map(|o| o.id).collect(); if outs.is_empty() { return; }
    let unemployed_local = w.citizens.values().filter(|c| !c.outside && !c.tourist && c.age >= 18. && c.age < 65. && c.job.is_none() && c.school.is_none()).count() as u32;
    let commuters = w.citizens.values().filter(|c| c.outside).count() as u32; w.stats.commuters = commuters;
    let total_jobs: u32 = w.buildings.values().map(|b| effective_jobs(w, b)).sum();
    if w.stats.vac_jobs > unemployed_local + 5 && commuters < total_jobs * 3 / 10 { let n = ((w.stats.vac_jobs - unemployed_local) / 4).min(20);
        let vac_edu: Vec<u8> = w.buildings.values().filter(|b| b.open() && effective_jobs(w, b) > b.workers.len() as u32).map(|b| job_edu(w, b)).collect(); if vac_edu.is_empty() { return; }
        for _ in 0..n { let o = outs[w.rng.idx(outs.len())]; let h = new_household(w, None); w.households.get_mut(&h).unwrap().homeless_since = None; let age = w.rng.int(22, 58) as f32; let e = adult_edu(w).max(vac_edu[w.rng.idx(vac_edu.len())]); let c = new_citizen(w, h, age, e);
            let cc = w.citizens.get_mut(&c).unwrap(); cc.outside = true; cc.home = Some(Place::Out(o)); cc.at = Some(Place::Out(o));
            let car = add_car(w, h); let xy = w.place_xy(Place::Out(o)).unwrap(); let cr = w.cars.get_mut(&car).unwrap(); cr.park = Some(Park::Out(o)); cr.x = xy[0]; cr.y = xy[1]; } } }
