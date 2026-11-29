//! Общественный транспорт: остановки, линии с ручной настройкой (остановки, число машин,
//! цена билета, название). Автобусы стоят в общих пробках (если нет выделенной полосы),
//! трамваи ходят по путям на улице, метро и поезда — по своим путям, паромы — по воде.
//! Пассажиры ждут на остановке, садятся при наличии мест, пересаживаются. Узлы (вокзал +
//! метро + автобус) — пересадка за минуту. Если участок закрыт на ремонт, линия временно
//! объезжает его и пропускает недоступные остановки.
use crate::defs::*;
use crate::model::*;
use crate::roads::*;
use crate::traffic::*;
use crate::util::*;
use crate::world::World;
use std::collections::HashMap;

pub fn add_stop(w: &mut World, mode: Mode, seg: Id, t: f32, b: Option<Id>, name: Option<String>) -> Option<Id> { let s = w.segs.get(&seg)?; let p = seg_point(s, t); let id = w.id();
    let name = name.unwrap_or_else(|| format!("Остановка {}", w.stops.len() + 1)); w.stops.insert(id, Stop { id, mode, seg: Some(seg), t, x: p[0], y: p[1], b, name, waiting: vec![] }); w.transit_ver += 1; Some(id) }
pub fn add_free_stop(w: &mut World, mode: Mode, x: f32, y: f32, b: Option<Id>, name: String) -> Id { let id = w.id(); w.stops.insert(id, Stop { id, mode, seg: None, t: 0., x, y, b, name, waiting: vec![] }); w.transit_ver += 1; id }
pub fn remove_stop(w: &mut World, id: Id) { let Some(st) = w.stops.remove(&id) else { return }; for l in w.lines.values_mut() { l.stops.retain(|&x| x != id); } for c in st.waiting { crate::trips::abort_trip(w, c); } w.transit_ver += 1; }
pub fn create_line(w: &mut World, mode: Mode, stops: Vec<Id>, name: Option<String>) -> Id { let m = transit(mode); let id = w.id(); let n = w.lines.len() + 1;
    w.lines.insert(id, Line { id, mode, name: name.unwrap_or_else(|| format!("{} №{}", m.name, n)), color: m.color, stops, nveh: 2, fare: m.fare, veh: vec![], stats: LineStats::default(), active: true, warn: String::new(), legs: vec![], skipped: vec![], ver: String::new(), cycle: 0. });
    w.transit_ver += 1; id }
pub fn delete_line(w: &mut World, id: Id) { let Some(l) = w.lines.remove(&id) else { return }; for v in l.veh { drop_passengers(w, v); remove_vehicle(w, v); w.ferries.remove(&v); } w.transit_ver += 1; }
fn vcls(m: Mode) -> VCls { match m { Mode::Tram => VCls::Tram, Mode::Metro => VCls::Metro, Mode::Train => VCls::Train, _ => VCls::Bus } }
/// участки линии между остановками (с объездом закрытых участков)
pub fn legs_of(w: &mut World, lid: Id) { let ver = format!("{}/{}", w.topo_ver, w.transit_ver); if w.lines[&lid].ver == ver { return; } ensure_graph(w);
    let l = w.lines[&lid].clone(); let stops: Vec<Stop> = l.stops.iter().filter_map(|s| w.stops.get(s).cloned()).collect(); let mut legs = vec![]; let mut skipped = vec![];
    if stops.len() >= 2 { for i in 0..stops.len() { let a = &stops[i]; let mut j = (i + 1) % stops.len(); let mut sk = 0;
        while sk < stops.len() - 1 { let b = &stops[j];
            if l.mode == Mode::Ferry { if let Some(cells) = water_route(w, [a.x, a.y], [b.x, b.y]) { let len = cells.windows(2).map(|c| dist(cell_xy(c[0]), cell_xy(c[1]))).sum::<f32>() + 1.; legs.push(LegPath { from: a.id, to: b.id, path: cells, time: len / (30. / 3.6) }); break; } }
            if let (Some(sa), Some(sb)) = (a.seg, b.seg) { if let Some((p, t)) = find_path(w, Loc { seg: sa, t: a.t }, Loc { seg: sb, t: b.t }, vcls(l.mode), &PathOpt { max_iter: 40000, ..Default::default() }) { legs.push(LegPath { from: a.id, to: b.id, path: p, time: t }); break; } }
            skipped.push(b.id); sk += 1; j = (j + 1) % stops.len(); } } }
    let cycle = legs.iter().map(|x| x.time + 25.).sum(); let ln = w.lines.get_mut(&lid).unwrap(); ln.legs = legs; ln.skipped = skipped; ln.cycle = cycle; ln.ver = ver; }
pub fn headway(w: &World, l: &Line) -> f32 { (if l.cycle > 0. { l.cycle } else { 600. }) / l.veh.len().max(l.nveh).max(1) as f32 / 60. }

pub fn transit_tick(w: &mut World) { let ids: Vec<Id> = w.lines.keys().cloned().collect();
    for lid in ids { legs_of(w, lid); let l = w.lines[&lid].clone(); if l.legs.is_empty() || !l.active { continue; } let m = transit(l.mode);
        let depot = m.depot.and_then(|d| w.buildings.values().find(|b| b.is(d) && b.open()).map(|b| (b.seg, b.t)));
        if m.depot.is_some() && depot.is_none() { w.lines.get_mut(&lid).unwrap().warn = format!("Нет депо: {}", w.def(m.depot.unwrap()).name); continue; }
        let warn = if l.skipped.is_empty() { String::new() } else { format!("Объезд: пропущено остановок — {}", l.skipped.len()) };
        let alive: Vec<Id> = l.veh.iter().cloned().filter(|v| w.vehicles.contains_key(v) || w.ferries.contains_key(v)).collect();
        { let ln = w.lines.get_mut(&lid).unwrap(); ln.warn = warn; ln.veh = alive.clone(); }
        let mut veh = alive;
        while veh.len() < l.nveh { let a = &w.stops[&l.legs[0].from]; let (ax, ay, aseg, at) = (a.x, a.y, a.seg, a.t);
            if l.mode == Mode::Ferry { let id = w.id(); w.ferries.insert(id, Ferry { id, line: lid, leg: 0, x: ax, y: ay, prog: 0., dwell: 20., passengers: vec![] }); veh.push(id); continue; }
            let Some(aseg) = aseg else { break }; let from = match depot { Some((Some(s), t)) => Loc { seg: s, t }, _ => Loc { seg: aseg, t: (at - 0.05).max(0.) } };
            let Some(v) = spawn(w, vcls(l.mode), match l.mode { Mode::Tram => VKind::Tram, Mode::Metro => VKind::Metro, Mode::Train => VKind::Train, _ => VKind::Bus }, from, Loc { seg: aseg, t: at }, Cb::Line { line: lid }, false, l.color)
                else { w.lines.get_mut(&lid).unwrap().warn = "Машины не могут доехать до первой остановки".into(); break };
            let vv = w.vehicles.get_mut(&v).unwrap(); vv.line = Some(lid); vv.leg = -1; veh.push(v); }
        while veh.len() > l.nveh { let v = veh.pop().unwrap(); drop_passengers(w, v); remove_vehicle(w, v); w.ferries.remove(&v); }
        w.lines.get_mut(&lid).unwrap().veh = veh; } }
pub fn ferry_step(w: &mut World, dt: f32) { let ids: Vec<Id> = w.ferries.keys().cloned().collect();
    for fid in ids { let f = w.ferries[&fid].clone(); let Some(l) = w.lines.get(&f.line) else { w.ferries.remove(&fid); continue }; if l.legs.is_empty() { continue; }
        let mut f = f; if f.dwell > 0. { f.dwell -= dt; if f.dwell <= 0. { f.leg = (f.leg + 1) % l.legs.len(); f.prog = 0.; } w.ferries.insert(fid, f); continue; }
        let leg = l.legs[f.leg % l.legs.len()].clone(); let (Some(_), Some(b)) = (w.stops.get(&leg.from), w.stops.get(&leg.to)) else { continue };
        // паром идёт по воде: по клеткам реки
        f.prog += dt / leg.time.max(1.); let k = f.prog.min(1.); let pts: Vec<P2> = leg.path.iter().map(|c| cell_xy(*c)).collect();
        if pts.len() >= 2 { let tot: f32 = pts.windows(2).map(|p| dist(p[0], p[1])).sum(); let mut d = k * tot; for p in pts.windows(2) { let l2 = dist(p[0], p[1]); if d <= l2 { let u = d / l2.max(0.01); f.x = p[0][0] + (p[1][0] - p[0][0]) * u; f.y = p[0][1] + (p[1][1] - p[0][1]) * u; break; } d -= l2; } }
        let arrived = f.prog >= 1.; let to = b.id; w.ferries.insert(fid, f);
        if arrived { at_stop(w, fid, to, true); } } }
pub fn line_arrived(w: &mut World, vid: Id) { let v = &w.vehicles[&vid]; let Some(lid) = v.line else { remove_vehicle(w, vid); return }; let Some(l) = w.lines.get(&lid) else { remove_vehicle(w, vid); return };
    if l.legs.is_empty() { return; } let st = if v.leg >= 0 { l.legs[v.leg as usize % l.legs.len()].to } else { l.legs[0].from };
    // машина остаётся на звене и стоит на остановке
    let lid2 = v.path[v.pi]; let vv = w.vehicles.get_mut(&vid).unwrap(); vv.pos = vv.pos.min(w.links.get(&lid2).map(|l| l.len - 0.1).unwrap_or(0.)); vv.dest = Loc { seg: vv.dest.seg, t: vv.dest.t };
    if !w.link_state.entry(lid2).or_default().q.contains(&vid) { crate::traffic::insert_q(w, lid2, vid); }
    at_stop(w, vid, st, false); }
fn at_stop(w: &mut World, vid: Id, stop: Id, ferry: bool) { let lid = if ferry { w.ferries[&vid].line } else { w.vehicles[&vid].line.unwrap() }; let mut moved = 0;
    let pax = if ferry { w.ferries[&vid].passengers.clone() } else { w.vehicles[&vid].passengers.clone() };
    for cid in pax { let alight = w.citizens.get(&cid).and_then(|c| c.trip.as_ref()).map(|t| matches!(t.legs.get(t.li), Some(Leg::Ride { to, .. }) if *to == stop)).unwrap_or(true);
        if alight { if ferry { w.ferries.get_mut(&vid).unwrap().passengers.retain(|&x| x != cid); } else { w.vehicles.get_mut(&vid).unwrap().passengers.retain(|&x| x != cid); } moved += 1; if w.citizens.contains_key(&cid) { crate::trips::next_leg(w, cid); } } }
    let l = w.lines[&lid].clone(); let cap = transit(l.mode).cap; let sd = w.stops.get(&stop).and_then(|s| s.seg).and_then(|s| w.segs.get(&s)).map(|s| s.district).unwrap_or(0);
    let free = w.policy(Policy::FreeTransit, sd) || l.fare == 0.;
    let waiting = w.stops.get(&stop).map(|s| s.waiting.clone()).unwrap_or_default();
    for cid in waiting { let n = if ferry { w.ferries[&vid].passengers.len() } else { w.vehicles[&vid].passengers.len() }; if n >= cap { break; }
        let ok = w.citizens.get(&cid).and_then(|c| c.trip.as_ref()).map(|t| matches!(t.legs.get(t.li), Some(Leg::Wait { line, .. }) if *line == lid)).unwrap_or(false); if !ok { continue; }
        w.stops.get_mut(&stop).unwrap().waiting.retain(|&x| x != cid); if ferry { w.ferries.get_mut(&vid).unwrap().passengers.push(cid); } else { w.vehicles.get_mut(&vid).unwrap().passengers.push(cid); }
        moved += 1; let tr = w.citizens.get_mut(&cid).unwrap().trip.as_mut().unwrap(); tr.li += 1; if let Some(Leg::Ride { veh, .. }) = tr.legs.get_mut(tr.li) { *veh = Some(vid); }
        let ln = w.lines.get_mut(&lid).unwrap(); ln.stats.riders += 1; ln.stats.today += 1;
        if !free { w.earn(l.fare, "transit"); w.lines.get_mut(&lid).unwrap().stats.income += l.fare; let hh = w.citizens[&cid].hh; if let Some(h) = w.households.get_mut(&hh) { h.money -= l.fare; } } else { w.stats.free_rides += 1; } }
    let dw = 15. + moved as f32 * 1.5;
    if ferry { w.ferries.get_mut(&vid).unwrap().dwell = dw.max(30.); } else { let v = w.vehicles.get_mut(&vid).unwrap(); v.dwell = dw; v.at_stop = Some(stop); v.pending_next = true; } }
/// после стоянки — следующий участок маршрута
pub fn dwell_done(w: &mut World, vid: Id) { let v = w.vehicles[&vid].clone(); if !v.pending_next { return; } let Some(lid) = v.line else { return }; legs_of(w, lid);
    let Some(l) = w.lines.get(&lid) else { return }; if l.legs.is_empty() { return; } let nleg = ((v.leg + 1) as usize) % l.legs.len(); let leg = l.legs[nleg].clone();
    let Some(st) = w.stops.get(&leg.to).cloned() else { return }; let Some(sseg) = st.seg else { return }; let cur = v.path[v.pi];
    let (np, npos) = if leg.path.first() == Some(&cur) { (leg.path.clone(), v.pos) } else { let Some(cl) = w.links.get(&cur) else { return }; let t = clamp(if cl.dir == 1 { 1. - v.pos / cl.len } else { v.pos / cl.len }, 0., 1.);
        match find_path(w, Loc { seg: cl.seg, t }, Loc { seg: sseg, t: st.t }, v.cls, &PathOpt { start_dir: Some(cl.dir), ..Default::default() }) { Some((p, _)) => (p, v.pos), None => return } };
    let vv = w.vehicles.get_mut(&vid).unwrap(); vv.pending_next = false; vv.leg = nleg as i32; vv.path = np; vv.pi = 0; vv.pos = npos; vv.dest = Loc { seg: sseg, t: st.t }; }
pub fn drop_passengers(w: &mut World, vid: Id) { let p = w.vehicles.get(&vid).map(|v| v.passengers.clone()).or_else(|| w.ferries.get(&vid).map(|f| f.passengers.clone())).unwrap_or_default(); for c in p { crate::trips::abort_trip(w, c); } }

// ---------- планирование поездок ----------
#[derive(Clone)]
pub struct TGraph { key: String, adj: HashMap<(Id, Id), Vec<((Id, Id), f32, u8, Id)>>, stops: Vec<(Id, P2)> }
#[derive(Clone, Debug)]
pub struct TPlan { pub legs: Vec<Leg>, pub time: f32, pub transfers: u32, pub fare: f64, pub walk: f32 }
fn build_graph(w: &mut World) { let key = format!("{}/{}", w.topo_ver, w.transit_ver); if w.tgraph.as_ref().is_some_and(|g| g.key == key) { return; }
    let ids: Vec<Id> = w.lines.keys().cloned().collect(); for l in &ids { legs_of(w, *l); }
    let mut adj: HashMap<(Id, Id), Vec<((Id, Id), f32, u8, Id)>> = HashMap::new(); // узел (остановка, линия|0); тип: 1 посадка, 2 поездка, 3 выход, 4 пешком
    for l in w.lines.values() { if !l.active { continue; } let hw = headway(w, l);
        for lg in &l.legs { adj.entry((lg.from, 0)).or_default().push(((lg.from, l.id), hw / 2. + 0.5, 1, l.id)); adj.entry((lg.from, l.id)).or_default().push(((lg.to, l.id), lg.time / 60. + 0.4, 2, l.id)); adj.entry((lg.to, l.id)).or_default().push(((lg.to, 0), 0., 3, l.id)); } }
    let stops: Vec<(Id, P2, Option<Id>)> = w.stops.values().map(|s| (s.id, [s.x, s.y], s.b)).collect();
    for a in &stops { for b in &stops { if a.0 == b.0 { continue; } let d = dist(a.1, b.1); let hub = a.2.is_some() && a.2 == b.2; if d < 250. || hub { adj.entry((a.0, 0)).or_default().push(((b.0, 0), if hub { 1. } else { d / 1.35 / 60. + 1.5 }, 4, 0)); } } }
    w.tgraph = Some(TGraph { key, adj, stops: stops.iter().map(|s| (s.0, s.1)).collect() }); }
pub fn plan_transit(w: &mut World, from: P2, to: P2) -> Option<TPlan> { if w.lines.is_empty() { return None; } build_graph(w); let g = w.tgraph.as_ref().unwrap();
    let o: Vec<&(Id, P2)> = g.stops.iter().filter(|s| dist(s.1, from) < 700.).collect(); let d: HashMap<Id, f32> = g.stops.iter().filter(|s| dist(s.1, to) < 700.).map(|s| (s.0, dist(s.1, to) * 1.3 / 1.35 / 60.)).collect();
    if o.is_empty() || d.is_empty() { return None; }
    let mut dd: HashMap<(Id, Id), f32> = HashMap::new(); let mut prev: HashMap<(Id, Id), ((Id, Id), u8, Id)> = HashMap::new(); let mut h: MinHeap<(Id, Id)> = MinHeap::new();
    for s in &o { let c = dist(s.1, from) * 1.3 / 1.35 / 60.; dd.insert((s.0, 0), c); h.push(HItem { k: c as f64, v: (s.0, 0) }); }
    let mut best = None; let mut bc = f32::MAX; let mut it = 0;
    while let Some(HItem { k, v }) = h.pop() { it += 1; if it > 20000 { break; } let c = k as f32; if c > dd[&v] + 1e-4 { continue; } if c >= bc { break; }
        if v.1 == 0 { if let Some(x) = d.get(&v.0) { if c + x < bc { bc = c + x; best = Some(v); } } }
        if let Some(es) = g.adj.get(&v) { for (nb, ec, ty, line) in es { let pen = if *ty == 1 && prev.get(&v).is_some_and(|p| p.1 == 3) { 3. } else { 0. }; let nc = c + ec + pen;
            if dd.get(nb).map_or(true, |&x| nc < x - 1e-4) { dd.insert(*nb, nc); prev.insert(*nb, (v, *ty, *line)); h.push(HItem { k: nc as f64, v: *nb }); } } } }
    let best = best?; let mut chain = vec![]; let mut cur = best; while let Some(p) = prev.get(&cur) { chain.push((p.0, cur, p.1, p.2)); cur = p.0; } chain.reverse();
    let first = cur.0; let fs = w.stops.get(&first)?; let mut walk = dist([fs.x, fs.y], from) * 1.3 / 1.35 / 60.; let mut legs = vec![Leg::WalkTo { dur: walk as f64, t0: 0. }];
    let (mut rides, mut fare) = (0, 0.);
    for (a, b, ty, line) in chain { match ty { 1 => { legs.push(Leg::Wait { stop: a.0, line, t0: 0. }); legs.push(Leg::Ride { line, to: a.0, veh: None }); rides += 1; fare += if w.policies.contains(&Policy::FreeTransit) { 0. } else { w.lines[&line].fare }; }
        2 => { if let Some(Leg::Ride { to, .. }) = legs.last_mut() { *to = b.0; } }
        4 => { let (sa, sb) = (&w.stops[&a.0], &w.stops[&b.0]); let dm = dist([sa.x, sa.y], [sb.x, sb.y]) / 1.35 / 60.; walk += dm; legs.push(Leg::WalkTo { dur: dm as f64 + 0.5, t0: 0. }); } _ => {} } }
    if rides == 0 { return None; } let ls = &w.stops[&best.0]; let w2 = dist([ls.x, ls.y], to) * 1.3 / 1.35 / 60.; walk += w2; legs.push(Leg::WalkTo { dur: w2 as f64, t0: 0. });
    Some(TPlan { legs, time: bc, transfers: rides - 1, fare, walk }) }
/// станции: при открытии метро/вокзала/узла/причала — остановки на путях рядом
pub fn station_opened(w: &mut World, bid: Id) { let b = w.buildings[&bid].clone(); let d = w.bdef(&b).unwrap().clone(); let modes: Vec<Mode> = if d.hub.is_empty() { d.mode.into_iter().collect() } else { d.hub.clone() };
    for m in modes { if w.stops.values().any(|s| s.b == Some(bid) && s.mode == m) { continue; }
        match m { Mode::Ferry | Mode::Cruise => { add_free_stop(w, Mode::Ferry, b.x, b.y, Some(bid), d.name.clone()); }
            Mode::Metro | Mode::Train | Mode::Bus => { let net = match m { Mode::Metro => Net::Metro, Mode::Train => Net::Rail, _ => Net::Road };
                match nearest_road_point(w, b.x, b.y, 90., &|s: &Seg| s.d().net == net && s.usable()) { Some(r) => { add_stop(w, m, r.seg, r.t, Some(bid), Some(format!("{} ({})", d.name, transit(m).name))); }
                    None => w.buildings.get_mut(&bid).unwrap().warn = format!("Нет путей рядом для: {}", transit(m).name) } }
            _ => {} } } }

pub fn cell_xy(k: u32) -> P2 { let n = crate::terrain::N as u32; [((k % n) as f32 + 0.5) * crate::terrain::CS, ((k / n) as f32 + 0.5) * crate::terrain::CS] }
/// путь по воде между точками (по клеткам с глубиной), для паромов и судов
pub fn water_route(w: &World, a: P2, b: P2) -> Option<Vec<u32>> { let n = crate::terrain::N; let t = &w.ter;
    let near_water = |p: P2| { let mut best = None; let mut bd = f32::MAX; for dj in -4i32..=4 { for di in -4i32..=4 { let x = p[0] + di as f32 * 16.; let y = p[1] + dj as f32 * 16.; let k = crate::terrain::idx(x, y); if t.d[k] > 0.3 { let d = (di * di + dj * dj) as f32; if d < bd { bd = d; best = Some(k); } } } } best };
    let (s, e) = (near_water(a)?, near_water(b)?); let mut g: HashMap<usize, f32> = HashMap::new(); let mut prev: HashMap<usize, usize> = HashMap::new(); let mut h: MinHeap<usize> = MinHeap::new(); g.insert(s, 0.); h.push(HItem { k: 0., v: s });
    while let Some(HItem { k, v }) = h.pop() { if v == e { break; } if k as f32 > g[&v] + 1e-3 { continue; } let (i, j) = ((v % n) as i32, (v / n) as i32);
        for (di, dj) in [(1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)] { let (ii, jj) = (i + di, j + dj); if ii < 0 || jj < 0 || ii >= n as i32 || jj >= n as i32 { continue; } let o = jj as usize * n + ii as usize; if t.d[o] < 0.3 { continue; }
            let c = g[&v] + if di != 0 && dj != 0 { 1.414 } else { 1. } + if t.d[o] < 1. { 2. } else { 0. }; if g.get(&o).map_or(true, |&x| c < x) { g.insert(o, c); prev.insert(o, v); h.push(HItem { k: c as f64, v: o }); } } }
    if !g.contains_key(&e) { return None; } let mut path = vec![e as u32]; let mut c = e; while let Some(&p) = prev.get(&c) { path.push(p as u32); c = p; } path.reverse(); Some(path) }
