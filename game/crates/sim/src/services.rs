//! Городские службы. Покрытие — по реальным дорогам от здания службы. Вызов (больной, умерший,
//! преступление, пожар, мусор, почта, ремонт и уборка снега) получает ближайшая по дороге служба
//! со свободной машиной, закреплённая за районом вызова. Машина едет по дорогам (скорая, пожарные,
//! полиция — с сиреной), делает работу и возвращается. Нагрузка прозрачна: потребность в школах,
//! больницах, кладбищах и вывозе мусора считается от числа и возраста жителей района.
use crate::defs::*;
use crate::model::*;
use crate::roads::*;
use crate::traffic::*;
use crate::util::*;
use crate::world::World;
use std::collections::HashMap;

pub fn cov_of(cat: Cat, id: &str) -> Option<Cov> { Some(match cat { Cat::Health => Cov::Health, Cat::Death => Cov::Death, Cat::Police => Cov::Police, Cat::Fire => Cov::Fire, Cat::Garbage => Cov::Garbage, Cat::Post => Cov::Post,
    Cat::Telecom => Cov::Telecom, Cat::Maint => Cov::Maint, Cat::Edu => Cov::Edu, Cat::Park => Cov::Park, Cat::Landmark => if id == "tvtower" { Cov::Telecom } else { Cov::Park }, _ => return None }) }
pub fn veh_count(w: &World, b: &Building) -> u32 { let Some(d) = w.bdef(b) else { return 0 }; let mut n = d.veh; for m in &b.modules { n += d.modules.iter().find(|x| &x.id == m).map(|x| x.veh).unwrap_or(0); }
    if n == 0 { return 0; } ((n as f32 * w.fund_k(d.cat)).round() as u32).max(1) }
pub fn cap_of(w: &World, b: &Building) -> u32 { let Some(d) = w.bdef(b) else { return 0 }; let mut n = d.cap; for m in &b.modules { n += d.modules.iter().find(|x| &x.id == m).map(|x| x.cap).unwrap_or(0); }
    if d.cat == Cat::Death || d.cat == Cat::Garbage { n } else { (n as f32 * w.fund_k(d.cat)) as u32 } }
/// расстояния по дорогам от здания до сегментов (м), до радиуса R
pub fn road_dist(w: &World, b: &Building, r: f32) -> HashMap<Id, f32> { let mut d: HashMap<Id, f32> = HashMap::new(); let Some(s0) = b.seg.and_then(|s| w.segs.get(&s)) else { return d };
    let mut nd: HashMap<Id, f32> = HashMap::new(); let mut h: MinHeap<Id> = MinHeap::new(); d.insert(s0.id, 0.);
    nd.insert(s0.a, s0.len * b.t); nd.insert(s0.b, s0.len * (1. - b.t)); h.push(HItem { k: (s0.len * b.t) as f64, v: s0.a }); h.push(HItem { k: (s0.len * (1. - b.t)) as f64, v: s0.b });
    while let Some(HItem { k, v: n }) = h.pop() { let c = k as f32; if c > nd[&n] + 1e-3 || c > r { continue; } let Some(node) = w.nodes.get(&n) else { continue };
        for sid in &node.segs { let s = &w.segs[sid]; if !s.usable() || s.d().net != Net::Road || s.closed { continue; } if d.get(sid).map_or(true, |&x| c < x) { d.insert(*sid, c); }
            let o = if s.a == n { s.b } else { s.a }; let nc = c + s.len; if nd.get(&o).map_or(true, |&x| nc < x) { nd.insert(o, nc); h.push(HItem { k: nc as f64, v: o }); } } }
    d }
pub fn coverage_tick(w: &mut World) { let key = format!("{}/{}", w.topo_ver, w.b_ver); if w.cov_key == key { return; } w.cov_key = key;
    let mut cov: Vec<HashMap<Id, f32>> = vec![HashMap::new(); N_COV]; let ids: Vec<Id> = w.buildings.keys().cloned().collect();
    for id in &ids { let b = &w.buildings[id]; if !b.open() { continue; } let Some(d) = w.bdef(b) else { continue }; if d.radius <= 0. { continue; } let Some(cv) = cov_of(d.cat, &d.id) else { continue };
        let r = d.radius * w.fund_k(d.cat).sqrt(); if cv == Cov::Telecom { continue; } let dd = road_dist(w, b, r);
        for (sid, x) in &dd { let s = &w.segs[sid]; if !b.serve.is_empty() && !b.serve.contains(&s.district) { continue; } let v = clamp(1. - x / r, 0., 1.); let e = cov[cv as usize].entry(*sid).or_insert(0.); if *e < v { *e = v; } }
        w.buildings.get_mut(id).unwrap().dist_cache = dd; }
    let towers: Vec<(P2, f32)> = w.buildings.values().filter(|b| b.open() && (b.is("telecom") || b.is("tvtower"))).map(|b| ([b.x, b.y], w.bdef(b).unwrap().radius)).collect();
    for id in &ids { let b = w.buildings.get_mut(id).unwrap(); let mut c = [0f32; N_COV]; if let Some(s) = b.seg { for k in 0..N_COV { c[k] = *cov[k].get(&s).unwrap_or(&0.); } }
        c[Cov::Telecom as usize] = towers.iter().map(|(p, r)| clamp(1. - dist(*p, [b.x, b.y]) / r, 0., 1.)).fold(0., f32::max); b.cov = c; }
    w.cov = cov; }

// ---------- вызовы ----------
pub fn request(w: &mut World, cat: ReqCat, b: Option<Id>, seg: Option<Id>) { let key = (cat, b.or(seg).unwrap_or(0)); if w.req_index.contains_key(&key) { return; } let id = w.id();
    w.requests.insert(id, Request { id, cat, b, seg, t: w.time, veh: None, unserved: 0, by: None }); w.req_index.insert(key, id); }
fn req_done(w: &mut World, rid: Id) { if let Some(r) = w.requests.remove(&rid) { w.req_index.remove(&(r.cat, r.b.or(r.seg).unwrap_or(0))); } }
fn req_loc(w: &World, r: &Request) -> Option<(Loc, u16, P2)> { if let Some(b) = r.b { let b = w.buildings.get(&b)?; return Some((Loc { seg: b.seg?, t: b.t }, b.district, [b.x, b.y])); }
    let s = w.segs.get(&r.seg?)?; let p = seg_point(s, 0.5); Some((Loc { seg: s.id, t: 0.5 }, s.district, [p[0], p[1]])) }
fn svc_color(c: Cat) -> [u8; 3] { match c { Cat::Health => [255, 255, 255], Cat::Death => [30, 30, 30], Cat::Police => [32, 80, 192], Cat::Fire => [208, 32, 32], Cat::Garbage => [106, 138, 58], Cat::Post => [224, 176, 32], _ => [224, 112, 32] } }
/// назначение вызовов: ближайшая по дороге служба района со свободной машиной
pub fn dispatch_tick(w: &mut World) { let rids: Vec<Id> = w.requests.values().filter(|r| r.veh.is_none()).map(|r| r.id).collect(); if rids.is_empty() { return; }
    let mut by_cat: HashMap<Cat, Vec<Id>> = HashMap::new(); for b in w.buildings.values() { if !b.open() { continue; } if let Some(d) = w.bdef(b) { if d.veh > 0 { by_cat.entry(d.cat).or_default().push(b.id); } } }
    for rid in rids { let r = w.requests[&rid].clone(); let Some((loc, district, xy)) = req_loc(w, &r) else { req_done(w, rid); continue }; let cat = r.cat.cat();
        let mut best = None; let mut bd = f32::MAX;
        for &sid in by_cat.get(&cat).map(|v| v.as_slice()).unwrap_or(&[]) { let b = &w.buildings[&sid]; if !b.serve.is_empty() && !b.serve.contains(&district) { continue; }
            if b.in_use >= veh_count(w, b) { continue; }
            if (b.is("cemetery") || b.is("landfill")) && b.stored >= cap_of(w, b) as f32 { continue; } if cat == Cat::Health && b.patients.len() as u32 >= cap_of(w, b) { continue; }
            if cat == Cat::Police && b.is("prison") { continue; }
            let d = b.dist_cache.get(&loc.seg).cloned().unwrap_or_else(|| dist([b.x, b.y], xy) * 1.4 + 2000.); if d < bd { bd = d; best = Some(sid); } }
        let Some(sid) = best else { w.requests.get_mut(&rid).unwrap().unserved += 1; continue };
        let b = &w.buildings[&sid]; let from = Loc { seg: b.seg.unwrap(), t: b.t }; let em = matches!(cat, Cat::Health | Cat::Fire | Cat::Police);
        let kind = if r.cat == ReqCat::Snow { VKind::Snow } else { VKind::Svc(cat) };
        let Some(v) = spawn(w, VCls::Service, kind, from, loc, Cb::Svc { req: Some(rid) }, em, svc_color(cat)) else { w.requests.get_mut(&rid).unwrap().unserved += 1; continue };
        w.vehicles.get_mut(&v).unwrap().home = Some(sid); w.buildings.get_mut(&sid).unwrap().in_use += 1; let rr = w.requests.get_mut(&rid).unwrap(); rr.veh = Some(v); rr.by = Some(sid); w.stats.dispatched += 1; } }
/// машина службы приехала (на вызов или обратно на базу)
pub fn service_arrived(w: &mut World, vid: Id) { let v = w.vehicles[&vid].clone(); remove_vehicle(w, vid); let home = v.home;
    if v.returning { if let Some(b) = home.and_then(|h| w.buildings.get_mut(&h)) { b.in_use = b.in_use.saturating_sub(1); } if let Some(h) = home { deliver(w, &v, h); } return; }
    let Cb::Svc { req } = v.cb else { return }; let mut v = v;
    if let Some(r) = req.and_then(|r| w.requests.get(&r)).cloned() { let bid = r.b;
        match r.cat { ReqCat::Health => if let Some(b) = bid { let bb = &w.buildings[&b]; let sick = bb.residents.iter().chain(bb.workers.iter()).cloned().find(|c| w.citizens.get(c).is_some_and(|c| c.sick && c.at == Some(Place::B(b)) && c.state != Act::Hospital));
                if let Some(s) = sick { v.patient = Some(s); let c = w.citizens.get_mut(&s).unwrap(); c.state = Act::Ambulance; c.at = None; } }
            ReqCat::Death => if let Some(b) = bid.and_then(|b| w.buildings.get_mut(&b)) { if b.bodies > 0 { b.bodies -= 1; v.load = 1.; } },
            ReqCat::Police => if let Some(b) = bid.and_then(|b| w.buildings.get_mut(&b)) { b.crime = 0; if w.rng.chance(0.3) { v.load = 1.; } },
            ReqCat::Fire => if let Some(b) = bid.and_then(|b| w.buildings.get_mut(&b)) { b.fire = 0.; b.burning = false; },
            ReqCat::Garbage => if let Some(b) = bid.and_then(|b| w.buildings.get_mut(&b)) { v.load += b.garbage; b.garbage = 0.; },
            ReqCat::Post => if let Some(b) = bid.and_then(|b| w.buildings.get_mut(&b)) { v.load += b.mail; b.mail = 0.; },
            ReqCat::Maint => if let Some(s) = r.seg.and_then(|s| w.segs.get_mut(&s)) { s.cond = 1.; },
            ReqCat::Snow => if let Some(s) = r.seg.and_then(|s| w.segs.get_mut(&s)) { s.snow = 0.; } }
        let rt = w.time - r.t; w.stats.resp_time = w.stats.resp_time * 0.97 + rt * 0.03; w.stats.served += 1; req_done(w, r.id); }
    // мусоровоз берёт ещё вызов рядом, пока есть место
    if matches!(v.kind, VKind::Svc(Cat::Garbage)) && v.load < 8000. { let here = w.segs.get(&v.dest.seg).map(|s| { let p = seg_point(s, v.dest.t); [p[0], p[1]] }).unwrap_or([0., 0.]);
        let next = w.requests.values().find(|q| q.cat == ReqCat::Garbage && q.veh.is_none() && q.b.and_then(|b| w.buildings.get(&b)).is_some_and(|b| dist([b.x, b.y], here) < 500.)).map(|q| (q.id, q.b.unwrap()));
        if let Some((qid, qb)) = next { let b = &w.buildings[&qb]; let to = Loc { seg: b.seg.unwrap(), t: b.t };
            if let Some(nv) = spawn(w, VCls::Service, v.kind, v.dest, to, Cb::Svc { req: Some(qid) }, false, v.color) { let x = w.vehicles.get_mut(&nv).unwrap(); x.home = home; x.load = v.load; w.requests.get_mut(&qid).unwrap().veh = Some(nv); return; } } }
    let Some(h) = home.and_then(|h| w.buildings.get(&h)).filter(|b| b.seg.is_some()) else { return }; let to = Loc { seg: h.seg.unwrap(), t: h.t }; let hid = h.id;
    match spawn(w, VCls::Service, v.kind, v.dest, to, Cb::Svc { req: None }, v.patient.is_some(), v.color) {
        Some(nv) => { let x = w.vehicles.get_mut(&nv).unwrap(); x.returning = true; x.home = home; x.patient = v.patient; x.load = v.load; }
        None => { if let Some(b) = w.buildings.get_mut(&hid) { b.in_use = b.in_use.saturating_sub(1); } deliver(w, &v, hid); } } }
fn deliver(w: &mut World, v: &Vehicle, bid: Id) { let Some(b) = w.buildings.get(&bid) else { return }; let isc = b.is("cemetery"); let isl = b.is("landfill"); let health = w.bdef(b).is_some_and(|d| d.cat == Cat::Health);
    if let Some(p) = v.patient { if let Some(c) = w.citizens.get_mut(&p) { c.state = Act::Hospital; c.at = Some(Place::B(bid)); c.hosp_until = w.time + if health { DAY * (2. + w.rng.f() * 4.) } else { 0. }; w.buildings.get_mut(&bid).unwrap().patients.push(p); } }
    let b = w.buildings.get_mut(&bid).unwrap();
    match v.kind { VKind::Svc(Cat::Death) if v.load > 0. => if isc { b.stored += v.load } else { b.queue += v.load },
        VKind::Svc(Cat::Garbage) if v.load > 0. => if isl { b.stored += v.load / 1000. } else { b.queue += v.load / 1000. },
        VKind::Svc(Cat::Police) if v.load > 0. => b.jailed += 1, _ => {} } }

/// события раз в час: мусор, почта, преступления, пожары, болезни, износ дорог, снег
pub fn events_tick(w: &mut World) { let unemp = w.stats.unemp; let ids: Vec<Id> = w.buildings.keys().cloned().collect();
    for id in ids { let b = &w.buildings[&id]; if !b.open() { continue; } let k = crate::terrain::idx(b.x, b.y); let cov = b.cov; let ppl = (b.residents.len() + b.workers.len()) as f32; let d = b.district;
        let gk = if w.policy(Policy::Recycling, d) { 0.8 } else { 1. }; let smoke = w.policy(Policy::SmokeDet, d); let (floors, temp, burning) = (b.floors, b.temp.is_some(), b.burning);
        let r1 = w.rng.f32(); let r2 = w.rng.f32(); let bb = w.buildings.get_mut(&id).unwrap();
        bb.garbage += ppl.max(if bb.def.is_some() { 2. } else { 0. }) * 0.05 * gk; bb.mail += ppl * 0.004;
        let (g, m) = (bb.garbage, bb.mail);
        if g > 25. { request(w, ReqCat::Garbage, Some(id), None); } if m > 8. && !temp { request(w, ReqCat::Post, Some(id), None); }
        let cr = 0.0006 * ppl * (0.4 + unemp * 3.) * (1. - cov[Cov::Police as usize] * 0.8); if r1 < cr { w.buildings.get_mut(&id).unwrap().crime += 1; request(w, ReqCat::Police, Some(id), None); w.stats.crimes += 1; }
        if !burning { let fr = 0.000003 * (1. + floors.max(1) as f32 * 0.1) * if smoke { 0.5 } else { 1. } * (1. - cov[Cov::Fire as usize] * 0.6) * if temp { 3. } else { 1. };
            if r2 < fr { let bb = w.buildings.get_mut(&id).unwrap(); bb.burning = true; bb.fire = 0.; request(w, ReqCat::Fire, Some(id), None); w.stats.fires += 1; } }
        else { let bb = w.buildings.get_mut(&id).unwrap(); bb.fire += 1.; if bb.fire >= 6. { burn_down(w, id); continue; } }
        let b = &w.buildings[&id]; let t = &w.ter;
        let risk = 0.00003 * (1. + t.apol[k] * 2. + t.noise[k] * 0.5 + (1. - b.water_q) * 4. + if b.water { 0. } else { 1.5 }) * (1. - cov[Cov::Health as usize] * 0.4);
        let res = b.residents.clone();
        for c in res { let Some(cc) = w.citizens.get(&c) else { continue }; if cc.sick || cc.at != Some(Place::B(id)) { continue; } let age = cc.age; if w.rng.f32() < risk * (1. + (age - 55.).max(0.) / 20.) { let cc = w.citizens.get_mut(&c).unwrap(); cc.sick = true; cc.sick_since = w.time; request(w, ReqCat::Health, Some(id), None); } } }
    let t = w.time; let cids: Vec<Id> = w.citizens.keys().cloned().collect();
    for cid in cids { let c = &w.citizens[&cid]; if c.state == Act::Hospital { if t >= c.hosp_until { let at = c.at; let c = w.citizens.get_mut(&cid).unwrap(); c.sick = false; c.health = (c.health + 0.15).min(1.); c.state = Act::Home; c.at = c.home; c.next_act = t + 5.;
                if let Some(Place::B(b)) = at { if let Some(bb) = w.buildings.get_mut(&b) { bb.patients.retain(|&x| x != cid); } } } }
        else if c.sick { let since = c.sick_since; let r = w.rng.f(); let c = w.citizens.get_mut(&cid).unwrap(); c.health -= 0.01; if t - since > 3. * DAY && r < 0.02 { c.sick = false; } } }
    // дороги
    let snow = w.env.weather == Weather::Snow; let warm = w.env.temp > 2.; let sids: Vec<Id> = w.segs.keys().cloned().collect();
    for sid in sids { let s = &w.segs[&sid]; if s.state != SegState::Open || s.d().net != Net::Road { continue; }
        let fl = w.link_state.get(&(sid * 2)).map(|x| x.flow).unwrap_or(0) + w.link_state.get(&(sid * 2 + 1)).map(|x| x.flow).unwrap_or(0);
        for l in [sid * 2, sid * 2 + 1] { if let Some(x) = w.link_state.get_mut(&l) { x.flow = 0; } }
        let paved = s.d().paved; let s = w.segs.get_mut(&sid).unwrap(); s.traffic = s.traffic * 0.8 + fl as f32 * 0.2;
        s.cond = (s.cond - (0.00002 + fl as f32 * 0.000015) * if paved { 1. } else { 2. }).max(0.); let cond = s.cond;
        if snow { s.snow = (s.snow + 0.05).min(1.); } else if warm { s.snow = (s.snow - 0.03).max(0.); } let sn = s.snow;
        if cond < 0.5 { request(w, ReqCat::Maint, None, Some(sid)); } if sn > 0.3 && paved { request(w, ReqCat::Snow, None, Some(sid)); } } }
/// дом сгорел: жильцы ищут новое жильё, остаются руины — их надо разобрать и вывезти
pub fn burn_down(w: &mut World, id: Id) { crate::population::evict_building(w, id); w.stats.burned_down += 1;
    if let Some(b) = w.buildings.get_mut(&id) { b.burning = false; b.name = format!("Пепелище ({})", b.name); b.state = Some(BState::Debris); } w.log("Пожар уничтожил здание — нужен вывоз руин");
    if let Some(pid) = crate::construction::project_for_demolish(w, id) { let p = w.projects.get_mut(&pid).unwrap(); p.stages.retain(|s| matches!(s.name, StageName::Fence | StageName::Debris | StageName::Demolish)); p.name = "Разбор пепелища".into(); } }
/// раз в день: крематорий, мусоросжигание, переработка, перевод в тюрьму, вывоз мусора за город
pub fn services_daily(w: &mut World) { let ids: Vec<Id> = w.buildings.keys().cloned().collect();
    for id in ids { let b = w.buildings[&id].clone(); if !b.open() { continue; } let Some(d) = w.bdef(&b).cloned() else { continue };
        if b.is("crematorium") || b.is("incinerator") || b.is("recycling") { let r = b.queue.min(d.rate * w.fund_k(d.cat)); let bb = w.buildings.get_mut(&id).unwrap(); bb.queue -= r; bb.burned = r; if b.is("recycling") { *w.econ.stock.entry(Good::Goods).or_insert(0.) += r * 0.05; } }
        let cap = cap_of(w, &b) as f32; let bb = w.buildings.get_mut(&id).unwrap(); bb.warn.clear();
        if b.is("landfill") && b.stored > cap * 0.9 { bb.warn = "Полигон почти заполнен".into(); } if b.is("cemetery") && b.stored > cap * 0.9 { bb.warn = "Кладбище почти заполнено".into(); }
        if b.is("police") && b.jailed > 0 { let pr = w.buildings.values().find(|p| p.is("prison") && p.open() && (p.stored as u32) < cap_of(w, p)).map(|p| p.id);
            match pr { Some(p) => { let n = b.jailed as f32; w.buildings.get_mut(&p).unwrap().stored += n; w.buildings.get_mut(&id).unwrap().jailed = 0; } None => { let bb = w.buildings.get_mut(&id).unwrap(); bb.jailed -= 1; } } } }
    if w.settings.trade_garbage && !w.buildings.values().any(|b| b.is("landfill") && b.open()) && crate::utilities::has_link(w) { let mut t = 0.; for b in w.buildings.values_mut() { if b.garbage > 25. { t += b.garbage / 1000.; b.garbage = 0.; } } if t > 0. { w.spend(t as f64 * 300., "import"); } } }

/// прозрачная нагрузка района: что нужно по числу и возрасту жителей и что есть
#[derive(Default, Debug, Clone)]
pub struct Needs { pub pop: u32, pub kids: u32, pub teens: u32, pub young: u32, pub elderly: u32, pub exp_deaths: f32, pub garbage_t: f32, pub hospital_need: u32,
    pub cap_school1: u32, pub used_school1: u32, pub cap_school2: u32, pub used_school2: u32, pub cap_college: u32, pub used_college: u32, pub cap_health: u32, pub used_health: u32, pub cap_cem: u32, pub used_cem: f32, pub cap_land: u32, pub used_land: f32 }
pub fn needs(w: &World, district: Option<u16>) -> Needs { let mut r = Needs::default();
    for c in w.citizens.values() { let Some(Place::B(h)) = c.home else { continue }; let Some(b) = w.buildings.get(&h) else { continue }; if district.is_some_and(|d| b.district != d) { continue; }
        r.pop += 1; if c.age >= 6. && c.age < 14. { r.kids += 1; } else if c.age >= 14. && c.age < 18. { r.teens += 1; } else if c.age >= 18. && c.age < 23. { r.young += 1; } if c.age >= 65. { r.elderly += 1; }
        r.exp_deaths += 0.00025 * (0.088 * c.age).exp(); r.garbage_t += 0.0012; }
    for b in w.buildings.values() { if !b.open() { continue; } let Some(d) = w.bdef(b) else { continue }; if district.is_some_and(|x| b.district != x && !b.serve.contains(&x)) { continue; } let cap = cap_of(w, b);
        match d.id.as_str() { "school1" => { r.cap_school1 += cap; r.used_school1 += b.students.len() as u32; } "school2" => { r.cap_school2 += cap; r.used_school2 += b.students.len() as u32; }
            "college" | "university" => { r.cap_college += cap; r.used_college += b.students.len() as u32; } "cemetery" => { r.cap_cem += cap; r.used_cem += b.stored; } "landfill" => { r.cap_land += cap; r.used_land += b.stored; } _ => {} }
        if d.cat == Cat::Health { r.cap_health += cap; r.used_health += b.patients.len() as u32; } }
    r.hospital_need = (r.pop as f32 * 0.004 + r.elderly as f32 * 0.01).ceil() as u32; r }
