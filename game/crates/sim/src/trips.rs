//! Распорядок дня и поездки. План на сутки: работа по смене (офис 9–18, магазины в две смены,
//! промзона 7–16 и ночная смена, школа 8–14), покупки, вечерний досуг, выходные. Ночью деловые
//! районы пустеют. Способ поездки выбирается по обобщённой цене: время × ценность времени
//! (от зарплаты) + деньги (билет, топливо, парковка) + погода, пересадки и парковка у цели.
//! Своя машина — только если она стоит рядом с жителем. Каждая поездка имеет цель.
use crate::defs::*;
use crate::model::*;
use crate::roads::*;
use crate::traffic::*;
use crate::util::*;
use crate::world::World;

fn work_hours(w: &World, c: &Citizen, b: &Building) -> (f64, f64) { if c.shift == Shift::Night { return (23., 31.); }
    if let Some(d) = w.bdef(b) { return if d.cat == Cat::Edu { (8., 16.) } else { (8., 17.) }; }
    match b.zkind() { Some(ZKind::Off) => (9., 18.), Some(ZKind::Ind) => (7., 16.), Some(ZKind::Com) | Some(ZKind::Mix) => if c.shift == Shift::Late { (13., 21.) } else { (8., 16.) }, _ => (8., 17.) } }
fn works_today(w: &World, c: &Citizen, b: &Building, dow: i64) -> bool { let id = c.id as i64; if c.shift == Shift::Night { return dow < 5; }
    if let Some(d) = w.bdef(b) { return if matches!(d.cat, Cat::Health | Cat::Police | Cat::Fire | Cat::Power | Cat::Water | Cat::Transport | Cat::Garbage) { dow < 6 || id % 3 == 0 } else { dow < 5 }; }
    match b.zkind() { Some(ZKind::Com) | Some(ZKind::Mix) => if dow < 6 { id % 7 != dow } else { id % 2 == 0 }, Some(ZKind::Ind) => dow < 5 || (dow == 5 && id % 3 == 0), _ => dow < 5 } }
pub fn is_open(w: &World, b: &Building) -> bool { if !b.open() { return false; } let m = w.minute_of_day(); let dow = w.dow();
    if let Some(d) = w.bdef(b) { return if d.cat == Cat::Park { (360.0..1380.0).contains(&m) } else { true }; }
    match b.zkind() { Some(ZKind::Com) | Some(ZKind::Mix) => (480.0..1320.0).contains(&m), Some(ZKind::Off) => dow < 5 && (420.0..1200.0).contains(&m), _ => true } }

/// план на сутки (строится в 4:00)
pub fn plan_day(w: &mut World, cid: Id) { let c = w.citizens[&cid].clone(); let day = ((w.time - 240.) / DAY).floor(); let dow = (day as i64).rem_euclid(7); let base = day * DAY + 0.; let mut p: Vec<PlanItem> = vec![];
    if c.sick || matches!(c.state, Act::Hospital | Act::Ambulance) { w.citizens.get_mut(&cid).unwrap().plan = p; return; }
    if let Some(s) = c.school.and_then(|s| w.buildings.get(&s)) { if dow < 5 { let (a, b) = if c.school_level >= 3 { (9., 16.) } else { (8., 14.) }; let r1 = w.rng.int(-10, 0) as f64; let r2 = w.rng.int(0, 20) as f64; p.push(PlanItem { act: Act::School, place: Place::B(s.id), from: base + a * 60. + r1, until: base + b * 60. + r2, arrived: false }); } }
    else if let Some(j) = c.job.and_then(|j| w.buildings.get(&j)) { if works_today(w, &c, j, dow) { let (a, b) = work_hours(w, &c, j); let r1 = w.rng.int(-15, 10) as f64; let r2 = w.rng.int(-5, 25) as f64; p.push(PlanItem { act: Act::Work, place: Place::B(j.id), from: base + a * 60. + r1, until: base + b * 60. + r2, arrived: false }); } }
    if c.age < 6. { w.citizens.get_mut(&cid).unwrap().plan = p; return; }
    let weekend = dow >= 5; let last_end = p.last().map(|x| x.until).unwrap_or(base + if weekend { 600. } else { 540. } + w.rng.int(0, 120) as f64);
    if w.time >= c.shop_due && c.age >= 14. { if let Some(s) = pick_target(w, &c, false) { let r = w.rng.int(0, 240) as f64; let st = (last_end + 20.).max(base + if weekend { 660. } else { 540. } + r); let du = w.rng.int(25, 70) as f64;
        p.push(PlanItem { act: Act::Shop, place: Place::B(s), from: st, until: st + du, arrived: false }); let k = w.rng.int(2, 4) as f64; w.citizens.get_mut(&cid).unwrap().shop_due = w.time + k * DAY; } }
    if w.time >= c.leisure_due && c.age >= 8. && last_end < base + 1260. { if let Some(s) = pick_target(w, &c, true) { let r = w.rng.int(0, 120) as f64; let st = (p.last().map(|x| x.until).unwrap_or(last_end) + 30.).max(base + if weekend { 720. } else { 1080. } + r);
        if st < base + 1320. { let du = w.rng.int(60, 180) as f64; p.push(PlanItem { act: Act::Leisure, place: Place::B(s), from: st, until: st + du, arrived: false }); let k = if weekend { w.rng.int(0, 1) } else { w.rng.int(1, 4) } as f64; w.citizens.get_mut(&cid).unwrap().leisure_due = w.time + k * DAY; } } }
    p.sort_by(|a, b| a.from.partial_cmp(&b.from).unwrap());
    for i in 1..p.len() { if p[i].from < p[i - 1].until + 15. { p[i].from = p[i - 1].until + 15.; p[i].until = p[i].until.max(p[i].from + 20.); } }
    let cc = w.citizens.get_mut(&cid).unwrap(); cc.plan = p; }
fn pick_target(w: &mut World, c: &Citizen, leisure: bool) -> Option<Id> { let hp = c.home.and_then(|p| w.place_xy(p))?; let n = if leisure { w.targets_leisure.len() } else { w.targets_shop.len() }; if n == 0 { return None; }
    let mut best = None; let mut bs = f32::MIN;
    for _ in 0..12 { let k = w.rng.idx(n); let id = if leisure { w.targets_leisure[k] } else { w.targets_shop[k] }; let Some(b) = w.buildings.get(&id) else { continue }; if !b.open() { continue; }
        let d = dist([b.x, b.y], hp); let attr = if leisure { w.bdef(b).map(|d| d.leisure.max(1.)).unwrap_or(1.) } else if b.zone == Some(Zone::ComHigh) { 2. } else { 1. };
        let sc = (1. + attr).ln() * 1.2 - d / 1500. + w.rng.f32() * 0.6 - if b.visitors > b.jobs * 4 + 20 { 1. } else { 0. }; if sc > bs { bs = sc; best = Some(id); } }
    best }
pub fn refresh_targets(w: &mut World) { let mut s = vec![]; let mut l = vec![];
    for b in w.buildings.values() { if !b.open() { continue; } if matches!(b.zkind(), Some(ZKind::Com) | Some(ZKind::Mix)) && !b.closed { s.push(b.id); if b.zone == Some(Zone::ComLow) { l.push(b.id); } }
        if let Some(d) = w.bdef(b) { if d.leisure > 0. || d.cat == Cat::Park && !b.is("hotel") { l.push(b.id); } } }
    w.targets_shop = s; w.targets_leisure = l; }

/// шаг жителей (раз в игровую минуту)
pub fn citizens_tick(w: &mut World) { let now = w.time; let ids: Vec<Id> = w.citizens.keys().cloned().collect();
    for cid in ids { let Some(c) = w.citizens.get(&cid) else { continue };
        let pd = ((now - 240.) / DAY).floor() as i64; if c.plan_day != pd { w.citizens.get_mut(&cid).unwrap().plan_day = pd; if !w.citizens[&cid].tourist { plan_day(w, cid); } }
        let c = &w.citizens[&cid];
        if c.trip.is_some() { trip_tick(w, cid); continue; }
        if c.next_act > now { continue; } if matches!(c.state, Act::Hospital | Act::Ambulance) { continue; }
        if c.home.is_none() { continue; } if c.sick && c.at == c.home { continue; }
        let at = c.at; let home = c.home;
        let mut want: Option<usize> = None;
        for (k, it) in c.plan.iter().enumerate() { let lead = c.est.iter().find(|e| e.0 == it.place).map(|e| e.1 as f64).unwrap_or_else(|| { let a = at.and_then(|p| w.place_xy(p)); let b = w.place_xy(it.place); match (a, b) { (Some(a), Some(b)) => (dist(a, b) / 8. / 60.) as f64 + 5., _ => 15. } });
            if now >= it.from - lead && now < it.until { want = Some(k); break; } }
        w.citizens.get_mut(&cid).unwrap().next_act = now + 5.;
        let (target, act) = match want { Some(k) => (Some(w.citizens[&cid].plan[k].place), w.citizens[&cid].plan[k].act), None => (home, Act::Home) };
        let Some(target) = target else { continue };
        if Some(target) == at { if let Some(k) = want { if !w.citizens[&cid].plan[k].arrived { w.citizens.get_mut(&cid).unwrap().plan[k].arrived = true; on_arrival(w, cid, act); } } continue; }
        // туристу пора уезжать
        start_trip(w, cid, target, act); } }
fn on_arrival(w: &mut World, cid: Id, act: Act) { let c = &w.citizens[&cid]; let Some(Place::B(bid)) = c.at else { return }; let edu = c.edu; let hh = c.hh;
    match act { Act::Shop => { let spend = 350. + WAGE[edu as usize] * 0.12; if let Some(b) = w.buildings.get_mut(&bid) { b.visitors += 1; b.revenue += spend; } if let Some(h) = w.households.get_mut(&hh) { h.money -= spend; } w.stats.shop_visits += 1; }
        Act::Leisure => { if let Some(b) = w.buildings.get_mut(&bid) { b.visitors += 1; b.revenue += 200.; } let c = w.citizens.get_mut(&cid).unwrap(); c.happy = (c.happy + 0.03).min(1.); }
        Act::School => { w.citizens.get_mut(&cid).unwrap().edu_days += 1; } _ => {} } }

pub struct Opt { pub mode: TMode, pub time: f32, pub cost: f32, pub path: Vec<u32>, pub car: Option<Id>, pub plan: Option<crate::transit::TPlan> }
fn cached_path(w: &mut World, from: Loc, to: Loc, c: VCls, live: bool) -> Option<(Vec<u32>, f32)> { ensure_graph(w);
    let key = (c as u8, from.seg, (from.t * 8.) as i32, to.seg, (to.t * 8.) as i32);
    if let Some((ver, t, p)) = w.path_cache.get(&key) { if *ver == w.topo_ver && w.time - t < if live { 15. } else { 120. } { return p.clone(); } }
    let p = find_path(w, from, to, c, &PathOpt { max_iter: 30000, ..Default::default() }); let (v, t) = (w.topo_ver, w.time); w.path_cache.insert(key, (v, t, p.clone())); p }
/// варианты поездки и их обобщённая цена
pub fn mode_options(w: &mut World, cid: Id, from: Place, to: Place) -> Vec<Opt> { let c = w.citizens[&cid].clone(); let mut out = vec![];
    let (Some(fx), Some(tx)) = (w.place_xy(from), w.place_xy(to)) else { return out }; let (fl, tl) = (w.place_loc(from), w.place_loc(to)); let d = dist(fx, tx);
    let vot = ((if c.job.is_some() { WAGE[c.edu as usize] } else { 900. }) / 480.).max(4.) as f32;
    let bad = match w.env.weather { Weather::Rain | Weather::Storm => 1.6, Weather::Snow => 2.2, _ => 1. }; let cold = if w.env.temp < -5. || w.env.temp > 32. { 1.3 } else { 1. };
    let outside_trip = matches!(from, Place::Out(_)) || matches!(to, Place::Out(_));
    if let (Some(fl), Some(tl)) = (fl, tl) {
        if d < 2500. && !outside_trip { if let Some((p, t)) = cached_path(w, fl, tl, VCls::Walk, false) { if t < 2700. { out.push(Opt { mode: TMode::Walk, time: t / 60., cost: t / 60. * vot * 1.1 * bad * cold, path: p, car: None, plan: None }); } } }
        if c.bike && c.age >= 10. && c.age < 70. && d < 9000. && w.env.weather != Weather::Snow && !outside_trip { if let Some((p, t)) = cached_path(w, fl, tl, VCls::Bike, false) { let home_d = match c.home { Some(Place::B(b)) => w.buildings.get(&b).map(|b| b.district).unwrap_or(0), _ => 0 };
            let k = if w.policy(Policy::Bikes, home_d) { 0.65 } else { 1. }; out.push(Opt { mode: TMode::Bike, time: t / 60., cost: (t / 60. * vot * 1.05 * bad * cold + 5.) * k, path: p, car: None, plan: None }); } }
        // своя машина — только если стоит рядом с жителем
        if c.age >= 18. { let car = w.households.get(&c.hh).and_then(|h| h.cars.iter().cloned().find(|id| w.cars.get(id).is_some_and(|x| x.veh.is_none() && !x.reserved && x.park.is_some() && dist([x.x, x.y], fx) < 350.)));
            if let Some(car) = car { if let Some((p, t)) = cached_path(w, fl, tl, VCls::Car, true) { let mut pen = 0.;
                if c.memory_np.iter().any(|(pl, tm)| *pl == to && w.time - tm < 7. * DAY) { pen += 40. * vot; }
                let (free, fee) = match to { Place::B(b) => { let bb = &w.buildings[&b]; (bb.park_cap as i64 - bb.park_used as i64, if w.policy(Policy::ParkingFee, bb.district) { 100. } else { 0. }) }, _ => (5, 0.) };
                if free <= 0 { pen += 8. * vot; }
                out.push(Opt { mode: TMode::Car, time: t / 60. + 3., cost: (t / 60. + 3.) * vot * 0.85 + d / 1000. * 8. + fee * 2. + pen, path: p, car: Some(car), plan: None }); } } }
        if w.taxis_free > 0 && d > 800. { if let Some((p, t)) = cached_path(w, fl, tl, VCls::Car, true) { out.push(Opt { mode: TMode::Taxi, time: t / 60. + 8., cost: (t / 60. + 8.) * vot * 0.7 + 80. + d / 1000. * 35., path: p, car: None, plan: None }); } } }
    if let Some(tp) = crate::transit::plan_transit(w, fx, tx) { let cost = tp.time * vot * 0.95 + tp.transfers as f32 * 4. * vot + tp.fare as f32 + if bad > 1. { tp.walk * vot * 0.3 } else { 0. };
        out.push(Opt { mode: TMode::Transit, time: tp.time, cost, path: vec![], car: None, plan: Some(tp) }); }
    out }
pub fn start_trip(w: &mut World, cid: Id, target: Place, purpose: Act) { let c = &w.citizens[&cid]; let Some(from) = c.at.or(c.home) else { return };
    let opts = mode_options(w, cid, from, target);
    if opts.is_empty() { let c = w.citizens.get_mut(&cid).unwrap(); c.next_act = w.time + 60.; w.stats.no_trip += 1; return; }
    let mut best = 0; let mut bc = f32::MAX; for (i, o) in opts.iter().enumerate() { let u = o.cost * (1. + w.rng.f32() * 0.25); if u < bc { bc = u; best = i; } }
    let o = opts.into_iter().nth(best).unwrap(); *w.stats.modes.entry(o.mode.name().into()).or_insert(0) += 1;
    if let Place::B(b) = from { if purpose != Act::Work { if let Some(bb) = w.buildings.get_mut(&b) { bb.visitors = bb.visitors.saturating_sub(1); } } }
    let t = w.time; let fxy = w.place_xy(from).unwrap();
    let legs = match o.mode { TMode::Walk | TMode::Bike => { let tt = o.time as f64; vec![Leg::Walk { path: o.path, dur: tt, t0: t }] }
        TMode::Car => { let car = o.car.unwrap(); w.cars.get_mut(&car).unwrap().reserved = true; let cr = &w.cars[&car]; let wd = (dist([cr.x, cr.y], fxy) / 1.35 / 60.) as f64; vec![Leg::WalkCar { car, dur: wd, t0: t }, Leg::Drive { car, to: w.place_loc(target).unwrap(), veh: None }] }
        TMode::Taxi => vec![Leg::Taxi { to: w.place_loc(target).unwrap(), veh: None, t0: t }],
        TMode::Transit => o.plan.unwrap().legs };
    let c = w.citizens.get_mut(&cid).unwrap(); c.trip = Some(Trip { mode: o.mode, dest: target, purpose, t0: t, legs, li: 0, from }); c.state = Act::Travel; c.at = None;
    if o.mode == TMode::Taxi { call_taxi(w, cid, from); }
    begin_leg(w, cid); }
fn begin_leg(w: &mut World, cid: Id) { let t = w.time; let Some(tr) = w.citizens.get_mut(&cid).and_then(|c| c.trip.as_mut()) else { return };
    let li = tr.li; let Some(leg) = tr.legs.get_mut(li) else { finish_trip(w, cid); return };
    match leg { Leg::Walk { t0, .. } | Leg::WalkTo { t0, .. } | Leg::WalkCar { t0, .. } | Leg::Wait { t0, .. } => *t0 = t, _ => {} }
    let leg = leg.clone();
    match leg {
        Leg::Drive { car, to, .. } => { let Some(cr) = w.cars.get(&car).cloned() else { abort_trip(w, cid); return }; let Some(from) = cr.park.and_then(|p| park_loc(w, p)) else { abort_trip(w, cid); return };
            let fee = parking_fee(w, cr.park, (w.time - cr.parked_at) / 60.); if fee > 0. { w.earn(fee, "parking"); if let Some(h) = w.households.get_mut(&cr.hh) { h.money -= fee; } }
            let Some(vid) = spawn(w, VCls::Car, VKind::Car, from, to, Cb::Car { cid }, false, cr.color) else { w.cars.get_mut(&car).unwrap().reserved = false; abort_trip(w, cid); return };
            unpark(w, car); { let v = w.vehicles.get_mut(&vid).unwrap(); v.owner = Some(cid); v.car = Some(car); } w.cars.get_mut(&car).unwrap().veh = Some(vid);
            if let Some(Leg::Drive { veh, .. }) = w.citizens.get_mut(&cid).unwrap().trip.as_mut().unwrap().legs.get_mut(li) { *veh = Some(vid); } }
        Leg::Wait { stop, .. } => { match w.stops.get_mut(&stop) { Some(st) => st.waiting.push(cid), None => abort_trip(w, cid) } }
        _ => {} } }
fn trip_tick(w: &mut World, cid: Id) { let t = w.time; let tr = w.citizens[&cid].trip.clone().unwrap(); let Some(leg) = tr.legs.get(tr.li) else { finish_trip(w, cid); return };
    match leg { Leg::Walk { dur, t0, .. } | Leg::WalkTo { dur, t0 } | Leg::WalkCar { dur, t0, .. } => if t >= t0 + dur { next_leg(w, cid); },
        Leg::Wait { stop, t0, .. } => if t - t0 > 60. { // слишком долго ждём — идём пешком
            if let Some(st) = w.stops.get_mut(stop) { st.waiting.retain(|&x| x != cid); }
            let a = w.stops.get(stop).map(|s| [s.x, s.y]); let b = w.place_xy(tr.dest); let dur = match (a, b) { (Some(a), Some(b)) => (dist(a, b) * 1.3 / 1.35 / 60.) as f64, _ => 20. };
            let c = w.citizens.get_mut(&cid).unwrap(); let trm = c.trip.as_mut().unwrap(); trm.legs.truncate(trm.li); trm.legs.push(Leg::WalkTo { dur, t0: t }); w.stats.gave_up_wait += 1; },
        _ => {} }
    if t - tr.t0 > 6. * 60. { abort_trip(w, cid); } }
pub fn next_leg(w: &mut World, cid: Id) { let Some(tr) = w.citizens.get_mut(&cid).and_then(|c| c.trip.as_mut()) else { return }; tr.li += 1; if tr.li >= tr.legs.len() { finish_trip(w, cid); } else { begin_leg(w, cid); } }
pub fn finish_trip(w: &mut World, cid: Id) { let t = w.time; let Some(c) = w.citizens.get_mut(&cid) else { return }; let Some(tr) = c.trip.take() else { return };
    c.at = Some(tr.dest); c.state = tr.purpose; let tt = (t - tr.t0 + 5.) as f32; c.est.retain(|e| e.0 != tr.dest); c.est.push((tr.dest, tt)); if c.est.len() > 8 { c.est.remove(0); } c.next_act = t + 2.;
    w.stats.trip_time = w.stats.trip_time * 0.995 + (t - tr.t0) * 0.005;
    let k = c.plan.iter().position(|p| p.place == tr.dest && !p.arrived && t < p.until); if let Some(k) = k { c.plan[k].arrived = true; let act = c.plan[k].act; on_arrival(w, cid, act); }
    // туристы, вернувшиеся за город, уезжают
    let c = &w.citizens[&cid]; if (c.tourist || c.outside) && matches!(tr.dest, Place::Out(_)) && c.tourist { let hh = c.hh; crate::population::emigrate(w, hh, "турист уехал"); w.stats.emigrated -= 1; if let Some(x) = w.stats.emig_reason.get_mut("турист уехал") { *x -= 1; } } }
pub fn abort_trip(w: &mut World, cid: Id) { let Some(c) = w.citizens.get_mut(&cid) else { return }; let Some(tr) = c.trip.take() else { return };
    c.at = c.home; c.state = Act::Home; c.next_act = w.time + 30.;
    if let Some(Leg::Wait { stop, .. }) = tr.legs.get(tr.li) { if let Some(st) = w.stops.get_mut(stop) { st.waiting.retain(|&x| x != cid); } }
    for l in &tr.legs { match l { Leg::Drive { car, veh, .. } => { if let Some(cr) = w.cars.get_mut(car) { cr.reserved = false; } if let Some(v) = veh.and_then(|v| w.vehicles.get_mut(&v)) { v.orphan = true; } } Leg::WalkCar { car, .. } => if let Some(cr) = w.cars.get_mut(car) { if cr.veh.is_none() { cr.reserved = false; } }, _ => {} } }
    for v in w.vehicles.values_mut() { v.passengers.retain(|&x| x != cid); } for f in w.ferries.values_mut() { f.passengers.retain(|&x| x != cid); }
    w.stats.aborted += 1; }

/// машина у цели: ищем место; нет — едем дальше; совсем нет — домой и запоминаем
pub fn car_arrived(w: &mut World, vid: Id) { let v = w.vehicles[&vid].clone(); let Some(car) = v.car.filter(|c| w.cars.contains_key(c)) else { remove_vehicle(w, vid); return }; let cid = v.owner;
    let trip = cid.and_then(|c| w.citizens.get(&c)).and_then(|c| c.trip.clone()); remove_vehicle(w, vid); w.cars.get_mut(&car).unwrap().veh = None;
    let dest = trip.as_ref().map(|t| t.dest);
    // за городом — машина уезжает за край карты
    if let Some(Place::Out(o)) = dest { park_at(w, car, Park::Out(o), true); if let Some(c) = cid { if !v.orphan { next_leg(w, c); } } return; }
    if let Some(pt) = v.park_target { if park_at(w, car, pt, false) { if let (Some(c), Some(tr)) = (cid, trip.as_ref()) { if !v.orphan { let cr = &w.cars[&car]; let to = w.place_xy(tr.dest).unwrap_or([cr.x, cr.y]); let dur = (dist([cr.x, cr.y], to) / 1.35 / 60.) as f64;
        let trm = w.citizens.get_mut(&c).unwrap().trip.as_mut().unwrap(); let li = trm.li; trm.legs.insert(li + 1, Leg::WalkTo { dur, t0: 0. }); next_leg(w, c); } } return; } }
    let destb = match dest { Some(Place::B(b)) if !v.going_home => Some(b), _ => None };
    let p = w.segs.get(&v.dest.seg).map(|s| { let q = seg_point(s, v.dest.t); [q[0], q[1]] }).unwrap_or([0., 0.]);
    let tries = v.park_tries + 1;
    if let Some(spot) = find_parking(w, p, destb, car, if tries > 2 { 900. } else { 600. }) { if tries < 5 {
        if Some(spot) == destb.map(Park::B) { park_at(w, car, spot, false); if let Some(c) = cid { if !v.orphan { next_leg(w, c); } } return; }
        if let Some(to) = park_loc(w, spot) { if let Some(nv) = spawn(w, VCls::Car, VKind::Car, v.dest, to, Cb::Car { cid: cid.unwrap_or(0) }, false, v.color) {
            let x = w.vehicles.get_mut(&nv).unwrap(); x.park_target = Some(spot); x.park_tries = tries; x.orphan = v.orphan; x.owner = cid; x.car = Some(car); x.going_home = v.going_home;
            w.cars.get_mut(&car).unwrap().veh = Some(nv); w.stats.park_search += 1; set_drive_veh(w, cid, nv); return; } } } }
    // мест нет: поездка не состоялась — домой
    if let Some(c) = cid { if let Some(d) = dest { let cc = w.citizens.get_mut(&c).unwrap(); cc.memory_np.push((d, w.time)); if cc.memory_np.len() > 6 { cc.memory_np.remove(0); } } } w.stats.no_parking += 1;
    let hh = w.cars[&car].hh; let home = w.households.get(&hh).and_then(|h| h.home);
    if let Some(home) = home { if !v.going_home { if let Some(to) = w.buildings.get(&home).and_then(|b| b.seg.map(|s| Loc { seg: s, t: b.t })) { if let Some(nv) = spawn(w, VCls::Car, VKind::Car, v.dest, to, Cb::Car { cid: cid.unwrap_or(0) }, false, v.color) {
        let x = w.vehicles.get_mut(&nv).unwrap(); x.going_home = true; x.park_target = Some(Park::B(home)); x.owner = cid; x.car = Some(car); x.orphan = v.orphan; w.cars.get_mut(&car).unwrap().veh = Some(nv);
        if let Some(c) = cid { if let Some(tr) = w.citizens.get_mut(&c).and_then(|c| c.trip.as_mut()) { tr.dest = Place::B(home); tr.purpose = Act::Home; } set_drive_veh(w, cid, nv); } return; } } }
        park_at(w, car, Park::B(home), true); } else { sell_car(w, car); }
    if let Some(c) = cid { if w.citizens.get(&c).is_some_and(|c| c.trip.is_some()) { finish_trip(w, c); } } }
fn set_drive_veh(w: &mut World, cid: Option<Id>, nv: Id) { if let Some(c) = cid { if let Some(tr) = w.citizens.get_mut(&c).and_then(|c| c.trip.as_mut()) { let li = tr.li; if let Some(Leg::Drive { veh, .. }) = tr.legs.get_mut(li) { *veh = Some(nv); } } } }

// ---------- такси ----------
fn call_taxi(w: &mut World, cid: Id, from: Place) { let Some(fl) = w.place_loc(from) else { abort_trip(w, cid); return }; let fxy = w.place_xy(from).unwrap();
    let depot = w.buildings.values().filter(|b| b.is("taxidepot") && b.open()).min_by(|a, b| dist([a.x, a.y], fxy).partial_cmp(&dist([b.x, b.y], fxy)).unwrap()).map(|b| (b.id, Loc { seg: b.seg.unwrap(), t: b.t }));
    let Some((did, dl)) = depot else { abort_trip(w, cid); return };
    let to = if let Some(Leg::Taxi { to, .. }) = w.citizens[&cid].trip.as_ref().unwrap().legs.first() { *to } else { fl };
    match spawn(w, VCls::Car, VKind::Taxi, dl, fl, Cb::Taxi { cid, pickup: true, to }, false, [240, 200, 30]) { Some(v) => { w.vehicles.get_mut(&v).unwrap().home = Some(did); set_taxi_veh(w, cid, v); } None => abort_trip(w, cid) } }
fn set_taxi_veh(w: &mut World, cid: Id, v: Id) { if let Some(tr) = w.citizens.get_mut(&cid).and_then(|c| c.trip.as_mut()) { if let Some(Leg::Taxi { veh, .. }) = tr.legs.get_mut(tr.li) { *veh = Some(v); } } }
pub fn taxi_arrived(w: &mut World, vid: Id) { let v = w.vehicles[&vid].clone(); remove_vehicle(w, vid); let Cb::Taxi { cid, pickup, to } = v.cb else { return };
    let alive = w.citizens.get(&cid).is_some_and(|c| c.trip.as_ref().is_some_and(|t| matches!(t.legs.get(t.li), Some(Leg::Taxi { .. }))));
    let back = |w: &mut World, from: Loc| { if let Some(d) = v.home.and_then(|d| w.buildings.get(&d)).and_then(|b| b.seg.map(|s| Loc { seg: s, t: b.t })) { spawn(w, VCls::Car, VKind::Taxi, from, d, Cb::Return, false, [240, 200, 30]); } };
    if pickup && alive { match spawn(w, VCls::Car, VKind::Taxi, v.dest, to, Cb::Taxi { cid, pickup: false, to }, false, [240, 200, 30]) { Some(nv) => { w.vehicles.get_mut(&nv).unwrap().home = v.home; set_taxi_veh(w, cid, nv); } None => { abort_trip(w, cid); back(w, v.dest); } } }
    else { if alive { let fare = 80. + (w.time - v.t0) * 20.; w.earn(fare, "taxi"); let hh = w.citizens[&cid].hh; if let Some(h) = w.households.get_mut(&hh) { h.money -= fare; } next_leg(w, cid); } back(w, v.dest); } }

/// положение жителя для отрисовки и инспекции
pub fn citizen_pos(w: &World, c: &Citizen) -> Option<(P2, Option<Id>)> { let Some(tr) = &c.trip else { return c.at.and_then(|p| w.place_xy(p)).map(|p| (p, None)) };
    match tr.legs.get(tr.li)? { Leg::Drive { veh: Some(v), .. } | Leg::Ride { veh: Some(v), .. } | Leg::Taxi { veh: Some(v), .. } => { if let Some(vv) = w.vehicles.get(v) { return vehicle_pos(w, vv).map(|p| ([p.0, p.1], Some(*v))); } if let Some(f) = w.ferries.get(v) { return Some(([f.x, f.y], Some(*v))); } None }
        Leg::Walk { path, dur, t0 } => { let f = clamp(((w.time - t0) / dur.max(0.1)) as f32, 0., 1.); path_pos(w, path, f).map(|p| (p, None)) }
        Leg::Wait { stop, .. } => w.stops.get(stop).map(|s| ([s.x, s.y], None)),
        _ => w.place_xy(tr.from).map(|p| (p, None)) } }
pub fn path_pos(w: &World, links: &[u32], f: f32) -> Option<P2> { let tot: f32 = links.iter().filter_map(|l| w.links.get(l)).map(|l| l.len).sum(); let mut d = f * tot;
    for id in links { let Some(l) = w.links.get(id) else { continue }; if d <= l.len { let s = &w.segs[&l.seg]; let t = if l.dir == 1 { 1. - d / l.len } else { d / l.len }; let p = seg_point(s, t); return Some([p[0], p[1]]); } d -= l.len; }
    let l = w.links.get(links.last()?)?; let p = seg_point(&w.segs[&l.seg], if l.dir == 1 { 0. } else { 1. }); Some([p[0], p[1]]) }
