//! Движение машин по звеньям с полосами. Машина существует всегда: стоит на конкретном месте
//! (у здания, на улице, на парковке) или едет. Следование: не ближе 7.5 м к передней в полосе.
//! Полосу выбирают при въезде на звено — по следующему манёвру, на коротком звене ещё на
//! перекрёсток вперёд. Перекрёсток: светофор с фазами (можно раздельные левые) или главная/
//! второстепенная. Спецмашины с сиреной переключают светофор, остальные им уступают. Раз в
//! ~90 с и при долгом стоянии водитель пересчитывает маршрут по пробкам. Без разворотов вне
//! тупиков и без нарушения запретов поворотов.
use crate::defs::*;
use crate::model::*;
use crate::roads::*;
use crate::util::*;
use crate::world::World;
use std::collections::HashMap;

const GAP: f32 = 7.5;
pub fn spawn(w: &mut World, cls: VCls, kind: VKind, from: Loc, to: Loc, cb: Cb, emergency: bool, color: [u8; 3]) -> Option<Id> {
    ensure_graph(w); let pc = if matches!(kind, VKind::Construction) { VCls::Service } else { cls };
    let (path, _) = find_path(w, from, to, pc, &PathOpt::default())?; if path.is_empty() { return None; }
    let id = w.id(); let l = &w.links[&path[0]]; let pos = if l.dir == 1 { (1. - from.t) * l.len } else { from.t * l.len };
    let len = match cls { VCls::Bus => 12., VCls::Tram => 30., VCls::Metro | VCls::Train => 80., VCls::Truck => 10., _ => 4.5 };
    w.vehicles.insert(id, Vehicle { id, cls, kind, path, pi: 0, pos, lane: 0, v: 0., dest: to, cb, emergency, color, owner: None, car: None, t0: w.time, waited: 0., last_route: w.time,
        passengers: vec![], line: None, len, dwell: 0., yielding: -1., step: 0, park_target: None, park_tries: 0, going_home: false, orphan: false, home: None, returning: false,
        patient: None, load: 0., leg: -1, pending_next: false, at_stop: None, driving: false, rerouted: 0 });
    w.pending.push(id); Some(id) }
pub fn remove_vehicle(w: &mut World, id: Id) { if let Some(v) = w.vehicles.remove(&id) { if let Some(l) = v.path.get(v.pi) { if let Some(st) = w.link_state.get_mut(l) { st.q.retain(|&x| x != id); } } } w.pending.retain(|&x| x != id); }
pub fn insert_q(w: &mut World, lid: u32, vid: Id) { let pos = w.vehicles[&vid].pos; let st = w.link_state.entry(lid).or_default();
    let i = st.q.iter().position(|o| w.vehicles.get(o).map_or(true, |v| v.pos < pos)).unwrap_or(st.q.len()); st.q.insert(i, vid); }
fn lane_tail(w: &World, lid: u32, lane: u8) -> Option<f32> { w.link_state.get(&lid)?.q.iter().rev().filter_map(|o| w.vehicles.get(o)).find(|o| o.lane == lane).map(|o| o.pos - o.len) }
/// полоса при въезде: по следующему манёвру; на коротком звене — с учётом ещё одного
fn choose_lane(w: &World, v: &Vehicle, li: usize) -> u8 { let lid = v.path[li]; let l = &w.links[&lid]; let n = l.lanes.max(1); if n <= 1 { return 0; }
    let s = &w.segs[&l.seg]; let closed = s.closed_lanes;
    let mut allowed: Vec<u8> = if li + 1 < v.path.len() && w.links.contains_key(&v.path[li + 1]) { lanes_for(w, lid, v.path[li + 1]) } else { (0..n).collect() };
    if li + 2 < v.path.len() && l.len < 90. && w.links.contains_key(&v.path[li + 1]) && w.links.contains_key(&v.path[li + 2]) {
        let nx = &w.links[&v.path[li + 1]]; let fut = lanes_for(w, v.path[li + 1], v.path[li + 2]);
        let side = fut.iter().map(|&x| x as f32).sum::<f32>() / fut.len() as f32 / ((nx.lanes.max(2) - 1) as f32);
        allowed.sort_by(|a, b| ((*a as f32 / (n - 1) as f32) - side).abs().partial_cmp(&((*b as f32 / (n - 1) as f32) - side).abs()).unwrap());
        let k = (allowed.len() + 1) / 2; allowed.truncate(k.max(1)); }
    allowed.retain(|&x| x < n.saturating_sub(closed).max(1)); if allowed.is_empty() { allowed.push(0); }
    if v.cls == VCls::Bus && s.up.contains(&Upgrade::BusLane) { return 0; }
    let q = w.link_state.get(&lid).map(|s| &s.q); let cnt = |a: u8| q.map(|q| q.iter().filter(|o| w.vehicles.get(o).is_some_and(|x| x.lane == a)).count()).unwrap_or(0);
    *allowed.iter().min_by_key(|&&a| cnt(a)).unwrap() }

// ---------- светофоры ----------
pub fn auto_signal(w: &World, nid: Id, separate_left: bool) -> Option<Signal> { let ins: Vec<u32> = w.node_in.get(&nid)?.iter().cloned().filter(|i| w.links[i].net == Some(Net::Road) && w.links[i].lanes > 0).collect(); if ins.len() < 3 { return None; }
    let ang = |id: u32| { let l = &w.links[&id]; let s = &w.segs[&l.seg]; let mut d = seg_dir(s, if l.dir == 1 { 0.03 } else { 0.97 }); if l.dir == 1 { d = [-d[0], -d[1]]; } d[1].atan2(d[0]) };
    let a0 = ang(ins[0]); let (mut a, mut b) = (vec![], vec![]); for &i in &ins { if (ang(i) - a0).sin().abs() < 0.6 { a.push(i) } else { b.push(i) } }
    let mut ph = vec![]; let mk = |g: &Vec<u32>, t: &str, d: f32| Phase { links: g.clone(), turns: t.into(), dur: d };
    if separate_left { ph.push(mk(&a, "SR", 25.)); ph.push(mk(&a, "LU", 10.)); if !b.is_empty() { ph.push(mk(&b, "SR", 25.)); ph.push(mk(&b, "LU", 10.)); } }
    else { ph.push(mk(&a, "SRLU", 30.)); if !b.is_empty() { ph.push(mk(&b, "SRLU", 30.)); } }
    Some(Signal { phases: ph, cur: 0, t: 0., all_red: 0., separate_left, preempt: None, preempt_t: 0. }) }
/// поставить светофоры на крупных перекрёстках автоматически
pub fn auto_signals(w: &mut World) { ensure_graph(w); let ids: Vec<Id> = w.nodes.keys().cloned().collect();
    for nid in ids { if w.nodes[&nid].signal.is_some() { continue; } let ins: Vec<u32> = w.node_in.get(&nid).cloned().unwrap_or_default().into_iter().filter(|i| w.links[i].net == Some(Net::Road) && w.links[i].lanes > 0).collect();
        let big = ins.iter().filter(|i| { let s = &w.segs[&w.links[i].seg]; s.d().lanes[0] + s.d().lanes[1] >= 4 && !s.d().highway }).count();
        if ins.len() >= 3 && big >= 2 { let sg = auto_signal(w, nid, false); w.nodes.get_mut(&nid).unwrap().signal = sg; } } }
fn green_for(w: &World, node: &Node, i: u32, o: u32, v: &Vehicle) -> bool { let Some(sg) = &node.signal else { return true };
    if v.emergency { return true; } if let Some(p) = sg.preempt { if p != i && w.time - sg.preempt_t < 1. { return false; } }
    if sg.all_red > 0. { return false; } let Some(ph) = sg.phases.get(sg.cur) else { return true }; if !ph.links.contains(&i) { return false; } ph.turns.contains(turn_type(w, i, o)) }
fn signals_step(w: &mut World, dt: f32) { let t = w.time; let busy: HashMap<u32, bool> = w.link_state.iter().map(|(k, s)| (*k, !s.q.is_empty())).collect();
    for n in w.nodes.values_mut() { let Some(sg) = n.signal.as_mut() else { continue }; if sg.phases.is_empty() { continue; }
        if sg.preempt.is_some() && t - sg.preempt_t >= 1. { sg.preempt = None; }
        if let Some(p) = sg.preempt { if let Some(i) = sg.phases.iter().position(|ph| ph.links.contains(&p)) { if i != sg.cur { sg.cur = i; sg.t = 0.; sg.all_red = 2.; } } continue; }
        if sg.all_red > 0. { sg.all_red -= dt; continue; } sg.t += dt; let ph = &sg.phases[sg.cur]; let b = ph.links.iter().any(|l| *busy.get(l).unwrap_or(&false));
        if sg.t >= ph.dur || (!b && sg.t > 6.) { sg.cur = (sg.cur + 1) % sg.phases.len(); sg.t = 0.; sg.all_red = 2.; } } }
fn rank(w: &World, id: u32) -> f32 { let d = w.segs[&w.links[&id].seg].d(); d.hard * 10. + (d.lanes[0] + d.lanes[1]) as f32 }
fn is_minor(w: &World, nid: Id, i: u32) -> bool { let Some(ins) = w.node_in.get(&nid) else { return false }; let ins: Vec<u32> = ins.iter().cloned().filter(|x| w.links[x].net == Some(Net::Road) && w.links[x].lanes > 0).collect(); if ins.len() < 3 { return false; }
    let node = &w.nodes[&nid]; if !node.prio.is_empty() { return !node.prio.contains(&i); }
    let mx = ins.iter().map(|&x| rank(w, x)).fold(0., f32::max); let mains = ins.iter().filter(|&&x| rank(w, x) == mx).count(); if mains == ins.len() { return false; } rank(w, i) < mx }
fn main_approaching(w: &World, nid: Id, i: u32) -> bool { let Some(ins) = w.node_in.get(&nid) else { return false };
    ins.iter().any(|&o| o != i && !is_minor(w, nid, o) && w.link_state.get(&o).is_some_and(|st| { let l = &w.links[&o]; st.q.iter().any(|v| w.vehicles.get(v).is_some_and(|v| v.pos > l.len - 30. && v.v > 2.)) })) }

/// шаг движения (dt — секунды)
pub fn traffic_step(w: &mut World, dt: f32) { ensure_graph(w); let step = w.step_n; signals_step(w, dt);
    // выезды с парковок
    let pend = w.pending.clone(); let mut still = vec![];
    for vid in pend { let Some(v) = w.vehicles.get(&vid).cloned() else { continue }; let Some(l) = w.links.get(&v.path[0]).cloned() else { arrive(w, vid); continue };
        let lane = choose_lane(w, &v, 0); let blocked = w.link_state.get(&l.id).is_some_and(|st| st.q.iter().any(|o| w.vehicles.get(o).is_some_and(|o| o.lane == lane && (o.pos - v.pos).abs() < GAP)));
        if !blocked || w.time - v.t0 > 3. { let vv = w.vehicles.get_mut(&vid).unwrap(); vv.lane = lane; vv.driving = true; insert_q(w, l.id, vid); } else { still.push(vid); } }
    w.pending = still;
    let mut pass: HashMap<(u32, u8), u32> = HashMap::new();
    let lids: Vec<u32> = w.link_state.iter().filter(|(_, s)| !s.q.is_empty()).map(|(k, _)| *k).collect();
    let mut arrivals = vec![]; let mut reroutes = vec![];
    for lid in lids { let Some(l) = w.links.get(&lid).cloned() else { continue }; let s = &w.segs[&l.seg]; let mut vlim = l.speed; if s.snow > 0.3 { vlim *= 0.6; } if s.cond < 0.4 { vlim *= 0.8; }
        let mut leader: [Option<f32>; 8] = [None; 8]; let mut qi = 0;
        loop { let q = &w.link_state[&lid].q; if qi >= q.len() { break; } let vid = q[qi]; let Some(v) = w.vehicles.get(&vid) else { w.link_state.get_mut(&lid).unwrap().q.remove(qi); continue };
            if v.step == step { qi += 1; continue; }
            let mut v = v.clone(); v.step = step; let ln = (v.lane as usize).min(7);
            if v.dwell > 0. { v.dwell -= dt; v.v = 0.; leader[ln] = Some(v.pos - v.len); let done = v.dwell <= 0.; w.vehicles.insert(vid, v); if done { crate::transit::dwell_done(w, vid); } qi += 1; continue; }
            let mut v0 = vlim.min(match v.cls { VCls::Truck => 22., VCls::Bus if l.bus => l.speed, VCls::Metro | VCls::Train => l.speed, _ => 40. });
            if w.time - v.yielding < 0.5 { v0 *= 0.3; }
            let lim = match leader[ln] { Some(p) if !v.emergency => p - GAP, _ => f32::MAX }; if v.emergency && leader[ln].is_some() { v0 *= 0.7; }
            let last = v.pi + 1 >= v.path.len(); let end = if last { if l.dir == 1 { (1. - v.dest.t) * l.len } else { v.dest.t * l.len } } else { l.len };
            let mut np = (v.pos + v0 * dt).min(lim);
            if last && np >= end - 0.5 { v.pos = end; w.vehicles.insert(vid, v); w.link_state.get_mut(&lid).unwrap().q.remove(qi); arrivals.push(vid); continue; }
            if !last && np >= l.len - 0.3 { let nid = v.path[v.pi + 1]; let nl = w.links.get(&nid).cloned(); let mut can = nl.is_some();
                if let Some(nl) = &nl { let ns = &w.segs[&nl.seg]; if ns.state == SegState::Works && ns.closed { can = false; } }
                if can && !matches!(v.cls, VCls::Metro | VCls::Train) && !move_allowed(w, lid, nid, false) { can = false; }
                if !can { reroutes.push((vid, true)); np = np.min(l.len - 0.5); }
                else { let node = &w.nodes[&l.to];
                    if !green_for(w, node, lid, nid, &v) { can = false; }
                    else if node.signal.is_none() && !v.emergency && is_minor(w, l.to, lid) && main_approaching(w, l.to, lid) { can = false; }
                    let key = (lid, v.lane); if can && !v.emergency && *pass.get(&key).unwrap_or(&0) >= ((dt / 2.).round() as u32).max(1) { can = false; }
                    if can { let mut vt = v.clone(); vt.pi += 1; let nlane = choose_lane(w, &vt, vt.pi); let tail = lane_tail(w, nid, nlane);
                        if tail.is_some_and(|t| t < GAP) && !v.emergency { can = false; }
                        if can { let nl = nl.unwrap(); w.link_state.get_mut(&lid).unwrap().q.remove(qi);
                            vt.lane = nlane; vt.pos = (np - l.len).max(0.).min(tail.map(|t| (t - GAP).max(0.)).unwrap_or(nl.len)).min(nl.len * 0.5); vt.v = v0; vt.waited = 0.;
                            if vt.emergency { preempt(w, &vt); } w.vehicles.insert(vid, vt); insert_q(w, nid, vid); w.link_state.get_mut(&nid).unwrap().flow += 1; *pass.entry(key).or_insert(0) += 1; continue; } }
                    if !can { np = np.min(l.len - 0.5); } } }
            v.v = ((np - v.pos) / dt).max(0.); v.pos = v.pos.max(np); if v.v < 0.5 { v.waited += dt; } else { v.waited = (v.waited - dt).max(0.); }
            leader[ln] = Some(v.pos - v.len);
            if v.emergency { preempt(w, &v); let q = w.link_state[&lid].q.clone(); for o in q.iter().take(qi) { if let Some(ov) = w.vehicles.get_mut(o) { if !ov.emergency && ov.pos > v.pos && ov.pos - v.pos < 60. { ov.yielding = w.time; } } } }
            if !matches!(v.cls, VCls::Metro | VCls::Train) && (w.time - v.last_route > 1.5 || v.waited > 40.) && v.pi + 1 < v.path.len() { reroutes.push((vid, false)); }
            w.vehicles.insert(vid, v); qi += 1; }
        let st = w.link_state.get_mut(&lid).unwrap(); st.avg = st.avg * 0.98 + st.q.len() as f32 * 0.02; }
    for (vid, f) in reroutes { if w.vehicles.contains_key(&vid) { reroute(w, vid, f); } }
    for vid in arrivals { arrive(w, vid); }
}
fn preempt(w: &mut World, v: &Vehicle) { let Some(l) = w.links.get(&v.path[v.pi]) else { return }; let (to, len, id) = (l.to, l.len, l.id); let t = w.time;
    if let Some(sg) = w.nodes.get_mut(&to).and_then(|n| n.signal.as_mut()) { if len - v.pos < 120. { sg.preempt = Some(id); sg.preempt_t = t; } } }
/// пересчёт маршрута по пробкам; полосу меняем, только если до перекрёстка ещё есть место
pub fn reroute(w: &mut World, vid: Id, force: bool) { let t = w.time; let v = w.vehicles.get_mut(&vid).unwrap(); v.last_route = t; let v = v.clone();
    let lid = v.path[v.pi]; let Some(l) = w.links.get(&lid).cloned() else { return }; let tt = clamp(if l.dir == 1 { 1. - v.pos / l.len } else { v.pos / l.len }, 0., 1.);
    let cls = if v.kind == VKind::Construction { VCls::Service } else { v.cls };
    let p = find_path(w, Loc { seg: l.seg, t: tt }, v.dest, cls, &PathOpt { start_dir: Some(l.dir), max_iter: 20000, truck_ban: true });
    let Some((np, ntime)) = p else { if force { let outs: Vec<u32> = w.node_out.get(&l.to).cloned().unwrap_or_default().into_iter().filter(|&o| move_allowed(w, lid, o, false) && w.links[&o].lanes > 0 && !w.segs[&w.links[&o].seg].closed).collect();
        if !outs.is_empty() { let o = outs[(vid as u64 + w.step_n) as usize % outs.len()]; let vv = w.vehicles.get_mut(&vid).unwrap(); vv.path = vec![lid, o]; vv.pi = 0; vv.dest = Loc { seg: w.links[&o].seg, t: if w.links[&o].dir == 1 { 0.05 } else { 0.95 } }; } } return; };
    let mut old = 0.; for x in &v.path[v.pi + 1..] { match w.links.get(x) { Some(xl) if !w.segs[&xl.seg].closed => old += link_time(w, xl, cls), _ => { old = f32::MAX; break; } } }
    if !force && ntime > old * 0.85 { return; }
    let mut lane = v.lane; if np.len() > 1 && l.lanes > 1 { let al = lanes_for(w, lid, np[1]); if !al.contains(&v.lane) { if v.pos > l.len - 40. && !force { return; } lane = al[0]; } }
    let vv = w.vehicles.get_mut(&vid).unwrap(); vv.path = np; vv.pi = 0; vv.lane = lane; vv.rerouted += 1; w.stats.reroutes += 1; }
/// приезд к цели: раздаём по назначению
pub fn arrive(w: &mut World, vid: Id) { let Some(v) = w.vehicles.get(&vid).cloned() else { return }; w.pending.retain(|&x| x != vid);
    match v.cb.clone() {
        Cb::Car { .. } => { crate::trips::car_arrived(w, vid); }
        Cb::Crew { crew } => { remove_vehicle(w, vid); crate::construction::crew_arrived(w, crew); }
        Cb::Mat { pid, n } => { remove_vehicle(w, vid); if let Some(p) = w.projects.get_mut(&pid) { p.mat_on_way -= n; p.mat_got += n; } }
        Cb::Debris { pid, .. } => { remove_vehicle(w, vid); if let Some(p) = w.projects.get_mut(&pid) { p.debris_on_way = p.debris_on_way.saturating_sub(1); } }
        Cb::Svc { .. } => { crate::services::service_arrived(w, vid); }
        Cb::Line { .. } => { crate::transit::line_arrived(w, vid); }
        Cb::Freight { to, good, n, export } => { remove_vehicle(w, vid); crate::economy::freight_arrived(w, to, good, n, export); }
        Cb::Taxi { .. } => { crate::trips::taxi_arrived(w, vid); }
        Cb::Intercity { station, back } => { remove_vehicle(w, vid); crate::economy::intercity_arrived(w, station, back); }
        Cb::Return | Cb::None => { remove_vehicle(w, vid); } } }

/// координаты машины (правостороннее движение; полоса 0 — правая)
pub fn vehicle_pos(w: &World, v: &Vehicle) -> Option<(f32, f32, f32, P2)> { let l = w.links.get(v.path.get(v.pi)?)?; let s = w.segs.get(&l.seg)?; let d = s.d();
    let t = clamp(if l.dir == 1 { 1. - v.pos / l.len } else { v.pos / l.len }, 0., 1.); let p = seg_point(s, t); let mut dr = seg_dir(s, t); if l.dir == 1 { dr = [-dr[0], -dr[1]]; }
    let n = l.lanes.max(1) as f32; let hw = d.width / 2. * 0.85; let from_left = n - 1. - (v.lane as f32).min(n - 1.);
    let off = if d.lanes[1] == 0 && d.lanes[0] > 0 { -hw + 2. * hw * (from_left + 0.5) / n } else if l.lanes == 0 { 0. } else { hw * (from_left + 0.5) / n };
    Some((p[0] - dr[1] * off, p[1] + dr[0] * off, p[2], dr)) }

// ---------- парковка ----------
pub fn update_street_parking(w: &mut World) { for s in w.segs.values_mut() { s.park_cap = if s.up.contains(&Upgrade::Parking) && s.state == SegState::Open { (s.len / 7.).floor() as u32 * 2 } else { 0 }; } }
pub fn unpark(w: &mut World, cid: Id) { let Some(c) = w.cars.get_mut(&cid) else { return }; let p = c.park.take();
    match p { Some(Park::B(b)) => if let Some(b) = w.buildings.get_mut(&b) { b.park_used = b.park_used.saturating_sub(1); }, Some(Park::S(s)) => if let Some(s) = w.segs.get_mut(&s) { s.park_used = s.park_used.saturating_sub(1); }, _ => {} } }
pub fn park_at(w: &mut World, cid: Id, p: Park, force: bool) -> bool { let xy = match p { Park::B(b) => { let Some(bb) = w.buildings.get_mut(&b) else { return false }; if bb.park_used >= bb.park_cap && !force { return false; } bb.park_used += 1; [bb.x, bb.y] }
        Park::S(s) => { let Some(sg) = w.segs.get_mut(&s) else { return false }; if sg.park_used >= sg.park_cap && !force { return false; } sg.park_used += 1; let m = seg_point(sg, 0.5); [m[0], m[1]] }
        Park::Out(o) => w.place_xy(Place::Out(o)).unwrap_or([0., 0.]) };
    let t = w.time; let c = w.cars.get_mut(&cid).unwrap(); c.park = Some(p); c.x = xy[0]; c.y = xy[1]; c.parked_at = t; c.veh = None; c.reserved = false; true }
/// поставить машину у дома; мест нет — ищем на улицах рядом; нигде — семья продаёт машину
pub fn park_near(w: &mut World, cid: Id, bid: Id) { if park_at(w, cid, Park::B(bid), false) { return; } let b = &w.buildings[&bid];
    if let Some(p) = find_parking(w, [b.x, b.y], None, cid, 400.) { park_at(w, cid, p, false); return; } sell_car(w, cid); }
pub fn sell_car(w: &mut World, cid: Id) { if let Some(c) = w.cars.get(&cid) { let hh = c.hh; if let Some(h) = w.households.get_mut(&hh) { h.cars.retain(|&x| x != cid); h.money += 50000.; } } crate::population::remove_car(w, cid); }
pub fn repark_or_sell(w: &mut World, cid: Id) { let hh = w.cars[&cid].hh; match w.households.get(&hh).and_then(|h| h.home) { Some(b) if w.buildings.contains_key(&b) => park_near(w, cid, b), _ => sell_car(w, cid) } }
/// где поставить машину у цели: у здания (жилые — только жильцам), на улицах вокруг, на парковках
pub fn find_parking(w: &World, p: P2, dest: Option<Id>, cid: Id, max_r: f32) -> Option<Park> { let hh = w.cars[&cid].hh; let home = w.households.get(&hh).and_then(|h| h.home);
    if let Some(b) = dest.and_then(|d| w.buildings.get(&d)) { if b.park_used < b.park_cap { let res_only = matches!(b.zkind(), Some(ZKind::Res)); if !res_only || home == Some(b.id) { return Some(Park::B(b.id)); } } }
    let mut cand: Vec<(f32, Park)> = vec![];
    for s in w.segs.values() { if s.park_cap > s.park_used { let m = seg_point(s, 0.5); let d = dist([m[0], m[1]], p); if d < max_r { cand.push((d, Park::S(s.id))); } } }
    for b in w.buildings.values() { if b.open() && (b.is("parking") || b.is("garage")) && b.park_used < b.park_cap { let d = dist([b.x, b.y], p); if d < max_r { cand.push((d * 0.9, Park::B(b.id))); } } }
    cand.sort_by(|a, b| a.0.partial_cmp(&b.0).unwrap()); cand.first().map(|x| x.1) }
pub fn park_loc(w: &World, p: Park) -> Option<Loc> { match p { Park::B(b) => w.buildings.get(&b).and_then(|b| b.seg.map(|s| Loc { seg: s, t: b.t })), Park::S(s) => w.segs.get(&s).map(|_| Loc { seg: s, t: 0.5 }), Park::Out(o) => w.place_loc(Place::Out(o)) } }
/// плата за парковку за время стоянки (₽)
pub fn parking_fee(w: &World, p: Option<Park>, hours: f64) -> f64 { match p { Some(Park::B(b)) => { let Some(b) = w.buildings.get(&b) else { return 0. }; if b.is("garage") { 60. * hours } else if b.is("parking") && w.policy(Policy::ParkingFee, b.district) { 80. * hours } else { 0. } }
    Some(Park::S(s)) => if w.segs.get(&s).is_some_and(|s| w.policy(Policy::ParkingFee, s.district)) { 100. * hours } else { 0. }, _ => 0. } }
