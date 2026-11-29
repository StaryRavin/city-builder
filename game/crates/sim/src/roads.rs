//! Дорожная сеть: узлы, сегменты (квадратичные кривые), высота (мосты/эстакады/тоннели),
//! направленные звенья, связи полос, запреты поворотов, поиск пути с учётом пробок.
use crate::defs::*;
use crate::model::*;
use crate::util::*;
use crate::world::World;
use std::collections::HashMap;

pub const SNAP_NODE: f32 = 14.0;
pub fn compatible(a: Net, b: Net) -> bool { a == b || matches!((a, b), (Net::Road, Net::Ped) | (Net::Ped, Net::Road) | (Net::Road, Net::Rail) | (Net::Rail, Net::Road)) }

pub fn add_node(w: &mut World, x: f32, y: f32, z: Option<f32>) -> Id { let id = w.id(); let g = w.ter.ground(x, y);
    w.nodes.insert(id, Node { id, x, y, z: z.unwrap_or(g), ..Default::default() }); w.topo_ver += 1; id }

pub fn tessellate(w: &mut World, sid: Id) {
    let (a, b, c, rt) = { let s = &w.segs[&sid]; (w.nodes[&s.a].clone(), w.nodes[&s.b].clone(), s.c, s.rtype) };
    let approx = dist([a.x, a.y], c) + dist(c, [b.x, b.y]); let n = ((approx / 8.).ceil() as usize).max(2);
    let mut pts = Vec::with_capacity(n + 1); let mut l = 0.;
    for i in 0..=n { let t = i as f32 / n as f32; let p = bez([a.x, a.y], c, [b.x, b.y], t); if i > 0 { l += dist(p, pts[i - 1]); } pts.push(p); }
    let mut z = vec![]; let mut ground = vec![];
    for i in 0..=n { let t = i as f32 / n as f32; let g = w.ter.ground(pts[i][0], pts[i][1]); let wd = w.ter.water(pts[i][0], pts[i][1]);
        // по земле дорога повторяет рельеф; эстакада и тоннель идут по прямой между узлами
        let (oa, ob) = (a.z - w.ter.ground(a.x, a.y), b.z - w.ter.ground(b.x, b.y)); let on_ground = oa.abs() < 2.5 && ob.abs() < 2.5;
        let mut zz = if on_ground { g + oa + (ob - oa) * t } else { a.z + (b.z - a.z) * t }; ground.push(g); if wd > 0.3 && zz > g - 4. { zz = zz.max(g + wd + 8.); } z.push(zz); } // мост над водой автоматически
    for _ in 0..3 { for i in 1..n { let m = (z[i - 1] + z[i + 1]) / 2.; if m > z[i] && w.ter.water(pts[i][0], pts[i][1]) <= 0.3 { z[i] = z[i].max(m - 1.); } } }
    let mut kind = vec![]; let (mut el, mut wt, mut tn) = (0, 0, 0);
    for i in 0..=n { let d = z[i] - ground[i]; let wd = w.ter.water(pts[i][0], pts[i][1]);
        let k = if d > 4. { el += 1; if wd > 0.3 { wt += 1; PtKind::BridgeWater } else { PtKind::Bridge } } else if d < -4. { tn += 1; PtKind::Tunnel } else { PtKind::Ground }; kind.push(k); }
    let wd = rt.d().width; let nn = (n + 1) as f32;
    let s = w.segs.get_mut(&sid).unwrap();
    s.bb = [pts.iter().map(|p| p[0]).fold(f32::MAX, f32::min) - wd, pts.iter().map(|p| p[1]).fold(f32::MAX, f32::min) - wd, pts.iter().map(|p| p[0]).fold(f32::MIN, f32::max) + wd, pts.iter().map(|p| p[1]).fold(f32::MIN, f32::max) + wd];
    s.pts = pts; s.len = l.max(1.); s.z = z; s.kind = kind; s.f_elev = el as f32 / nn; s.f_water = wt as f32 / nn; s.f_tunnel = tn as f32 / nn; s.grade = (b.z - a.z).abs() / s.len;
}
pub fn seg_point(s: &Seg, t: f32) -> [f32; 3] { let n = s.pts.len() - 1; let f = clamp(t, 0., 1.) * n as f32; let i = (f as usize).min(n - 1); let u = f - i as f32;
    [s.pts[i][0] + (s.pts[i + 1][0] - s.pts[i][0]) * u, s.pts[i][1] + (s.pts[i + 1][1] - s.pts[i][1]) * u, s.z[i] + (s.z[i + 1] - s.z[i]) * u] }
pub fn seg_dir(s: &Seg, t: f32) -> P2 { let n = s.pts.len() - 1; let i = ((clamp(t, 0., 1.) * n as f32) as usize).min(n - 1);
    let dx = s.pts[i + 1][0] - s.pts[i][0]; let dy = s.pts[i + 1][1] - s.pts[i][1]; let l = (dx * dx + dy * dy).sqrt().max(1e-6); [dx / l, dy / l] }
pub fn seg_cost(s: &Seg) -> f64 { let d = s.d(); d.cost * s.len as f64 / 100. * (1. + s.f_elev as f64 * (BRIDGE_COST - 1.) + s.f_water as f64 * (WATER_COST - BRIDGE_COST) + s.f_tunnel as f64 * (TUNNEL_COST - 1.)) }

pub fn add_segment(w: &mut World, a: Id, b: Id, rt: RoadType, ctrl: Option<P2>, state: SegState) -> Id {
    let id = w.id(); let (pa, pb) = (w.nodes[&a].p(), w.nodes[&b].p()); let c = ctrl.unwrap_or([(pa[0] + pb[0]) / 2., (pa[1] + pb[1]) / 2.]);
    let mut up = std::collections::BTreeSet::new(); if rt.d().util { up.insert(Upgrade::Utility); } if rt.d().sidewalk { up.insert(Upgrade::Sidewalk); }
    let district = w.ter.district[crate::terrain::idx(c[0], c[1])];
    w.segs.insert(id, Seg { id, a, b, c, rtype: rt, up, state, name: String::new(), closed: false, closed_lanes: 0, cond: 1., snow: 0., traffic: 0., district, project: None, util_off: false, park_cap: 0, park_used: 0, federal: false,
        pts: vec![], z: vec![], kind: vec![], len: 1., bb: [0.; 4], f_elev: 0., f_water: 0., f_tunnel: 0., grade: 0. });
    w.nodes.get_mut(&a).unwrap().segs.push(id); w.nodes.get_mut(&b).unwrap().segs.push(id); tessellate(w, id); w.topo_ver += 1; w.cells_dirty = true; id }
pub fn remove_segment(w: &mut World, id: Id) { let Some(s) = w.segs.remove(&id) else { return };
    for nid in [s.a, s.b] { let mut del = false; if let Some(n) = w.nodes.get_mut(&nid) { n.segs.retain(|&x| x != id); del = n.segs.is_empty() && !n.keep; } if del { w.nodes.remove(&nid); } }
    w.topo_ver += 1; w.cells_dirty = true; }

/// разрезать сегмент в доле t (де Кастельжо); машины, остановки, здания переносятся
pub fn split_segment(w: &mut World, sid: Id, t: f32) -> Id {
    let s = w.segs[&sid].clone(); let (a, b) = (w.nodes[&s.a].clone(), w.nodes[&s.b].clone());
    let p0 = a.p(); let p1 = s.c; let p2 = b.p();
    let q0 = [p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t]; let q1 = [p1[0] + (p2[0] - p1[0]) * t, p1[1] + (p2[1] - p1[1]) * t];
    let m = [q0[0] + (q1[0] - q0[0]) * t, q0[1] + (q1[1] - q0[1]) * t];
    let zt = { let n = s.z.len() - 1; let f = t * n as f32; let i = (f as usize).min(n - 1); s.z[i] + (s.z[i + 1] - s.z[i]) * (f - i as f32) }; let nid = add_node(w, m[0], m[1], Some(zt));
    let s1 = add_segment(w, s.a, nid, s.rtype, Some(q0), s.state); let s2 = add_segment(w, nid, s.b, s.rtype, Some(q1), s.state);
    for x in [s1, s2] { let g = w.segs.get_mut(&x).unwrap(); g.up = s.up.clone(); g.federal = s.federal; g.cond = s.cond; g.district = s.district; g.project = s.project; g.name = s.name.clone(); g.closed = s.closed; g.closed_lanes = s.closed_lanes; }
    if let Some(pid) = s.project { if let Some(p) = w.projects.get_mut(&pid) { p.targets.retain(|&x| x != sid); p.targets.push(s1); p.targets.push(s2); } }
    for st in w.stops.values_mut() { if st.seg == Some(sid) { if st.t < t { st.seg = Some(s1); st.t /= t; } else { st.seg = Some(s2); st.t = (st.t - t) / (1. - t); } } }
    for bd in w.buildings.values_mut() { if bd.seg == Some(sid) { if bd.t < t { bd.seg = Some(s1); bd.t /= t; } else { bd.seg = Some(s2); bd.t = (bd.t - t) / (1. - t); } } }
    // машины на этом сегменте: переписываем маршруты на две половины
    let (o0, o1) = (sid * 2, sid * 2 + 1); let (l1len, l2len) = (w.segs[&s1].len, w.segs[&s2].len);
    let vids: Vec<Id> = w.vehicles.keys().cloned().collect();
    for vid in vids { let v = w.vehicles.get_mut(&vid).unwrap(); if !v.path.iter().any(|&l| l == o0 || l == o1) && v.dest.seg != sid { continue; }
        let cur = v.path.get(v.pi).cloned(); let mut np = vec![]; let mut npi = 0; let mut npos = v.pos;
        for (i, &l) in v.path.iter().enumerate() { let rep: Vec<u32> = if l == o0 { vec![s1 * 2, s2 * 2] } else if l == o1 { vec![s2 * 2 + 1, s1 * 2 + 1] } else { vec![l] };
            if i == v.pi { if rep.len() == 2 { let first_len = if l == o0 { l1len } else { l2len }; if v.pos < first_len { npi = np.len(); } else { npi = np.len() + 1; npos = v.pos - first_len; } } else { npi = np.len(); } }
            np.extend(rep); }
        if v.dest.seg == sid { if v.dest.t < t { v.dest = Loc { seg: s1, t: v.dest.t / t }; } else { v.dest = Loc { seg: s2, t: (v.dest.t - t) / (1. - t) }; } }
        // путь должен заканчиваться на сегменте цели
        while np.len() > npi + 1 && (np[np.len() - 1] >> 1) != v.dest.seg { np.pop(); }
        v.path = np; v.pi = npi; v.pos = npos;
        let _ = cur; }
    for l in [o0, o1] { if let Some(st) = w.link_state.remove(&l) { for vid in st.q { if let Some(v) = w.vehicles.get(&vid) { let nl = v.path[v.pi]; w.link_state.entry(nl).or_default().q.push(vid); } } } }
    for st in w.link_state.values_mut() { let vs = &w.vehicles; st.q.sort_by(|a, b| { let pa = vs.get(a).map(|v| v.pos).unwrap_or(0.); let pb = vs.get(b).map(|v| v.pos).unwrap_or(0.); pb.partial_cmp(&pa).unwrap() }); }
    for c in w.cars.values_mut() { if c.park == Some(Park::S(sid)) { c.park = Some(Park::S(s1)); } }
    let pu = s.park_used; if let Some(g) = w.segs.get_mut(&s1) { g.park_used = pu; }
    remove_segment(w, sid); w.cells_dirty = true; nid }

pub fn nearest_node(w: &World, x: f32, y: f32, r: f32, net: Option<Net>) -> Option<Id> { let mut best = None; let mut bd = r;
    for n in w.nodes.values() { let d = dist([n.x, n.y], [x, y]); if d < bd && (net.is_none() || n.segs.is_empty() || n.segs.iter().any(|id| compatible(w.segs[id].d().net, net.unwrap()))) { bd = d; best = Some(n.id); } } best }
pub fn nearest_seg(w: &World, x: f32, y: f32, r: f32, filter: &dyn Fn(&Seg) -> bool) -> Option<(Id, f32, f32)> { let mut best = None; let mut bd = r;
    for s in w.segs.values() { if !filter(s) { continue; } if x < s.bb[0] - r || x > s.bb[2] + r || y < s.bb[1] - r || y > s.bb[3] + r { continue; }
        for i in 0..s.pts.len() - 1 { let (d, t) = seg_point_dist([x, y], s.pts[i], s.pts[i + 1]); if d < bd { bd = d; best = Some((s.id, (i as f32 + t) / (s.pts.len() - 1) as f32, d)); } } } best }
pub fn nearest_road_point(w: &World, x: f32, y: f32, r: f32, filter: &dyn Fn(&Seg) -> bool) -> Option<Loc> { nearest_seg(w, x, y, r, filter).map(|(s, t, _)| Loc { seg: s, t }) }

#[derive(Clone, Copy, Debug)]
pub struct Snap { pub x: f32, pub y: f32, pub node: Option<Id>, pub seg: Option<(Id, f32)>, pub guide: bool }
impl Snap { pub fn free(x: f32, y: f32) -> Snap { Snap { x, y, node: None, seg: None, guide: false } } }
/// привязка к узлам, сегментам, углу (шаг в градусах) и длине (шаг в метрах) от опорной точки, к сетке
pub fn snap_point(w: &World, x: f32, y: f32, net: Net, from: Option<P2>, angle: f32, length: f32, base_angle: f32, grid: f32) -> Snap {
    if let Some(n) = nearest_node(w, x, y, SNAP_NODE, Some(net)) { let nd = &w.nodes[&n]; return Snap { x: nd.x, y: nd.y, node: Some(n), seg: None, guide: false }; }
    if let Some((s, t, _)) = nearest_seg(w, x, y, SNAP_NODE, &|s| compatible(s.d().net, net)) { if t > 0.04 && t < 0.96 { let p = seg_point(&w.segs[&s], t); return Snap { x: p[0], y: p[1], node: None, seg: Some((s, t)), guide: false }; } }
    if let Some(f) = from { if angle > 0. || length > 0. { let dx = x - f[0]; let dy = y - f[1]; let mut l = (dx * dx + dy * dy).sqrt(); let mut a = dy.atan2(dx);
        if angle > 0. { let st = angle.to_radians(); a = base_angle + ((a - base_angle) / st).round() * st; }
        if length > 0. { l = length.max((l / length).round() * length); }
        return Snap { x: f[0] + a.cos() * l, y: f[1] + a.sin() * l, node: None, seg: None, guide: true }; } }
    if grid > 0. { return Snap::free((x / grid).round() * grid, (y / grid).round() * grid); }
    Snap::free(x, y) }
fn resolve_end(w: &mut World, p: &Snap, z: f32, net: Net) -> Id {
    if let Some(n) = p.node { if w.nodes.contains_key(&n) { return n; } }
    if let Some((s, t)) = p.seg { if w.segs.contains_key(&s) { return split_segment(w, s, t); } }
    if let Some(n) = nearest_node(w, p.x, p.y, 1., Some(net)) { return n; }
    add_node(w, p.x, p.y, Some(z)) }

/// Проложить дорогу p1→p2 (ctrl — контрольная точка кривой). Пересечения на одном уровне
/// становятся перекрёстками; при разнице высот > 5 м — путепровод без перекрёстка.
pub fn place_road(w: &mut World, p1: Snap, p2: Snap, rt: RoadType, ctrl: Option<P2>, elev: f32, elev2: Option<f32>, state: SegState) -> Vec<Id> {
    let net = rt.d().net; let elev = if elev == 0. { rt.d().default_elev } else { elev };
    if dist([p1.x, p1.y], [p2.x, p2.y]) < 6. { return vec![]; }
    let z1 = p1.node.and_then(|n| w.nodes.get(&n)).map(|n| n.z).unwrap_or(w.ter.ground(p1.x, p1.y) + elev);
    let z2 = p2.node.and_then(|n| w.nodes.get(&n)).map(|n| n.z).unwrap_or(w.ter.ground(p2.x, p2.y) + elev2.unwrap_or(elev));
    let a = resolve_end(w, &p1, z1, net); let b = resolve_end(w, &p2, z2, net); if a == b { return vec![]; }
    let (pa, pb) = (w.nodes[&a].p(), w.nodes[&b].p()); let (za, zb) = (w.nodes[&a].z, w.nodes[&b].z);
    let c = ctrl.unwrap_or([(pa[0] + pb[0]) / 2., (pa[1] + pb[1]) / 2.]);
    // временная геометрия для поиска пересечений
    let nn = ((dist(pa, c) + dist(c, pb)) / 8.).ceil().max(2.) as usize;
    let tp: Vec<P2> = (0..=nn).map(|i| bez(pa, c, pb, i as f32 / nn as f32)).collect(); let tz: Vec<f32> = (0..=nn).map(|i| za + (zb - za) * i as f32 / nn as f32).collect();
    let mut cuts: Vec<(f32, Id, f32, P2)> = vec![];
    let bb = [tp.iter().map(|p| p[0]).fold(f32::MAX, f32::min), tp.iter().map(|p| p[1]).fold(f32::MAX, f32::min), tp.iter().map(|p| p[0]).fold(f32::MIN, f32::max), tp.iter().map(|p| p[1]).fold(f32::MIN, f32::max)];
    for s in w.segs.values() { if !compatible(s.d().net, net) { continue; } if s.bb[0] > bb[2] || s.bb[2] < bb[0] || s.bb[1] > bb[3] || s.bb[3] < bb[1] { continue; }
        if s.a == a || s.a == b || s.b == a || s.b == b { continue; }
        'o: for i in 0..tp.len() - 1 { for j in 0..s.pts.len() - 1 { if let Some((t, u, p)) = seg_intersect(tp[i], tp[i + 1], s.pts[j], s.pts[j + 1]) {
            let ti = (i as f32 + t) / (tp.len() - 1) as f32; let tj = (j as f32 + u) / (s.pts.len() - 1) as f32;
            let zi = tz[i] + (tz[i + 1] - tz[i]) * t; let zj = s.z[j] + (s.z[j + 1] - s.z[j]) * u;
            if (zi - zj).abs() < 5. { cuts.push((ti, s.id, tj, p)); break 'o; } } } } }
    // узлы существующих дорог, лежащие прямо на новой дороге (например, конец улицы) — тоже перекрёстки
    let mut node_cuts: Vec<(f32, Id)> = vec![];
    for n in w.nodes.values() { if n.id == a || n.id == b || n.segs.is_empty() { continue; } if !n.segs.iter().any(|s| compatible(w.segs[s].d().net, net)) { continue; }
        if n.x < bb[0] - 2. || n.x > bb[2] + 2. || n.y < bb[1] - 2. || n.y > bb[3] + 2. { continue; }
        for i in 0..tp.len() - 1 { let (d, t) = seg_point_dist([n.x, n.y], tp[i], tp[i + 1]); if d < 1.5 { let ti = (i as f32 + t) / (tp.len() - 1) as f32; let zi = tz[i] + (tz[i + 1] - tz[i]) * t; if (zi - n.z).abs() < 5. && ti > 0.01 && ti < 0.99 { node_cuts.push((ti, n.id)); } break; } } }
    cuts.sort_by(|x, y| x.0.partial_cmp(&y.0).unwrap());
    let mut all: Vec<(f32, Option<(Id, f32, P2)>, Option<Id>)> = cuts.into_iter().map(|(t, s, tj, p)| (t, Some((s, tj, p)), None)).collect();
    for (t, n) in node_cuts { all.push((t, None, Some(n))); } all.sort_by(|x, y| x.0.partial_cmp(&y.0).unwrap());
    let mut chain = vec![a];
    for (_, cut, node) in all { if let Some(n) = node { if *chain.last().unwrap() != n { chain.push(n); } continue; } let (sid, tj, p) = cut.unwrap(); if !w.segs.contains_key(&sid) { continue; }
        let nid = match nearest_node(w, p[0], p[1], 6., Some(net)) { Some(n) => n, None => split_segment(w, sid, tj) };
        if *chain.last().unwrap() != nid { chain.push(nid); } }
    chain.push(b);
    let mut out = vec![]; let k = chain.len() - 1;
    for i in 0..k { let (p, q) = (w.nodes[&chain[i]].p(), w.nodes[&chain[i + 1]].p()); if dist(p, q) < 3. { continue; }
        let cc = if ctrl.is_some() { if k == 1 { ctrl } else { let m = bez(pa, c, pb, (i as f32 + 0.5) / k as f32); Some([2. * m[0] - (p[0] + q[0]) / 2., 2. * m[1] - (p[1] + q[1]) / 2.]) } } else { None };
        let dup = w.nodes[&chain[i]].segs.iter().any(|id| { let s = &w.segs[id]; (s.a == chain[i + 1] || s.b == chain[i + 1]) && s.rtype == rt && ctrl.is_none() });
        if dup { continue; }
        out.push(add_segment(w, chain[i], chain[i + 1], rt, cc, state)); }
    out }

/// быстрая прокладка кварталов сеткой
pub fn place_grid(w: &mut World, x0: f32, y0: f32, x1: f32, y1: f32, block: f32, rt: RoadType, state: SegState) -> Vec<Id> {
    let nx = (((x1 - x0).abs() / block).round() as usize).max(1); let ny = (((y1 - y0).abs() / block).round() as usize).max(1); let net = rt.d().net;
    let xs: Vec<f32> = (0..=nx).map(|i| x0 + (x1 - x0) * i as f32 / nx as f32).collect(); let ys: Vec<f32> = (0..=ny).map(|j| y0 + (y1 - y0) * j as f32 / ny as f32).collect();
    let mut out = vec![];
    for &y in &ys { let a = snap_point(w, xs[0], y, net, None, 0., 0., 0., 0.); let b = snap_point(w, xs[nx], y, net, None, 0., 0., 0., 0.); out.extend(place_road(w, a, b, rt, None, 0., None, state)); }
    for &x in &xs { let a = snap_point(w, x, ys[0], net, None, 0., 0., 0., 0.); let b = snap_point(w, x, ys[ny], net, None, 0., 0., 0., 0.); out.extend(place_road(w, a, b, rt, None, 0., None, state)); }
    out }
/// две параллельные дороги (встречные половины шоссе) на расстоянии gap
pub fn place_parallel(w: &mut World, p1: P2, p2: P2, rt: RoadType, gap: f32, ctrl: Option<P2>, elev: f32, state: SegState) -> Vec<Id> {
    let dx = p2[0] - p1[0]; let dy = p2[1] - p1[1]; let l = (dx * dx + dy * dy).sqrt().max(1.); let nx = -dy / l * gap / 2.; let ny = dx / l * gap / 2.; let net = rt.d().net;
    let sp = |w: &World, x: f32, y: f32| snap_point(w, x, y, net, None, 0., 0., 0., 0.);
    let a1 = sp(w, p1[0] + nx, p1[1] + ny); let b1 = sp(w, p2[0] + nx, p2[1] + ny);
    let mut r = place_road(w, a1, b1, rt, ctrl.map(|c| [c[0] + nx, c[1] + ny]), elev, None, state);
    let a2 = sp(w, p2[0] - nx, p2[1] - ny); let b2 = sp(w, p1[0] - nx, p1[1] - ny);
    r.extend(place_road(w, a2, b2, rt, ctrl.map(|c| [c[0] - nx, c[1] - ny]), elev, None, state)); r }
/// кольцо: 8 дуг одностороннего движения; пересекаемые дороги врезаются в кольцо
pub fn place_roundabout(w: &mut World, cx: f32, cy: f32, r: f32, rt: RoadType, state: SegState) -> Vec<Id> {
    let n = 8; let mut ids = vec![]; let mut out = vec![];
    for i in 0..n { let a = i as f32 / n as f32 * std::f32::consts::TAU; let (x, y) = (cx + a.cos() * r, cy + a.sin() * r);
        let s = snap_point(w, x, y, Net::Road, None, 0., 0., 0., 0.); let id = if s.node.is_some() || s.seg.is_some() { resolve_end(w, &s, w.ter.ground(x, y), Net::Road) } else { add_node(w, x, y, None) }; ids.push(id); }
    for i in 0..n { let a0 = i as f32 / n as f32 * std::f32::consts::TAU; let a1 = (i + 1) as f32 / n as f32 * std::f32::consts::TAU; let am = (a0 + a1) / 2.; let k = r / (std::f32::consts::PI / n as f32).cos();
        out.push(add_segment(w, ids[i], ids[(i + 1) % n], rt, Some([cx + am.cos() * k, cy + am.sin() * k]), state)); }
    // убрать сегменты, проходящие через центр кольца
    let inner: Vec<Id> = w.segs.values().filter(|s| !out.contains(&s.id) && s.pts.iter().any(|p| dist(*p, [cx, cy]) < r * 0.8)).map(|s| s.id).collect();
    for s in inner { if w.segs[&s].state == SegState::Plan { remove_segment(w, s); } }
    out }
/// развязка «ромб»: шоссе эстакадой над улицей, 4 съезда с плавными кривыми
pub fn place_diamond(w: &mut World, cx: f32, cy: f32, dir: f32, state: SegState) -> Vec<Id> {
    let (ux, uy) = (dir.cos(), dir.sin()); let (vx, vy) = (-uy, ux); let (g, r, h, s) = (14., 200., 9., 70.);
    let p = |a: f32, b: f32| [cx + ux * a + vx * b, cy + uy * a + vy * b]; let gz = w.ter.ground(cx, cy);
    let mut nd = |w: &mut World, q: P2, z: f32| add_node(w, q[0], q[1], Some(z));
    let a1 = nd(w, p(-r, g / 2.), gz); let a2 = nd(w, p(-s, g / 2.), gz + h * 0.7); let m1 = nd(w, p(0., g / 2.), gz + h); let a3 = nd(w, p(s, g / 2.), gz + h * 0.7); let a4 = nd(w, p(r, g / 2.), gz);
    let b1 = nd(w, p(r, -g / 2.), gz); let b2 = nd(w, p(s, -g / 2.), gz + h * 0.7); let m2 = nd(w, p(0., -g / 2.), gz + h); let b3 = nd(w, p(-s, -g / 2.), gz + h * 0.7); let b4 = nd(w, p(-r, -g / 2.), gz);
    let mut out = vec![];
    for (x, y) in [(a1, a2), (a2, m1), (m1, a3), (a3, a4), (b1, b2), (b2, m2), (m2, b3), (b3, b4)] { out.push(add_segment(w, x, y, RoadType::Highway, None, state)); }
    let c1 = p(0., r * 0.8); let c2 = p(0., -r * 0.8);
    let j1 = nd(w, p(0., g / 2. + 34.), gz); let j2 = nd(w, p(0., -g / 2. - 34.), gz); let e1 = nd(w, c1, gz); let e2 = nd(w, c2, gz);
    out.push(add_segment(w, e1, j1, RoadType::Street4, None, state)); out.push(add_segment(w, j1, j2, RoadType::Street4, None, state)); out.push(add_segment(w, j2, e2, RoadType::Street4, None, state));
    let r1 = nd(w, p(-r * 0.55, g / 2. + 24.), gz); let r2 = nd(w, p(r * 0.55, g / 2. + 24.), gz); let r3 = nd(w, p(r * 0.55, -g / 2. - 24.), gz); let r4 = nd(w, p(-r * 0.55, -g / 2. - 24.), gz);
    for (x, y, c) in [(a1, r1, None), (r1, j1, Some(p(-28., g / 2. + 34.))), (j1, r2, Some(p(28., g / 2. + 34.))), (r2, a4, None), (b1, r3, None), (r3, j2, Some(p(28., -g / 2. - 34.))), (j2, r4, Some(p(-28., -g / 2. - 34.))), (r4, b4, None)] {
        out.push(add_segment(w, x, y, RoadType::Ramp, c, state)); }
    out }

// ---------- граф движения ----------
pub fn rebuild_graph(w: &mut World) {
    let mut links = HashMap::new();
    for s in w.segs.values() { if !s.usable() { continue; } let d = s.d(); if d.net == Net::Power { continue; }
        let walk = d.walk || s.up.contains(&Upgrade::Sidewalk);
        for dir in 0..2u8 { let lanes = d.lanes[dir as usize]; if lanes == 0 && d.net != Net::Ped && !walk { continue; }
            let id = s.id * 2 + dir as u32;
            links.insert(id, Link { id, seg: s.id, dir, from: if dir == 1 { s.b } else { s.a }, to: if dir == 1 { s.a } else { s.b }, lanes, len: s.len, speed: d.speed / 3.6, net: Some(d.net), walk,
                bike: d.bike || s.up.contains(&Upgrade::BikeLane) || (d.net == Net::Road && !d.highway), car: d.net == Net::Road && lanes > 0 && !d.ped_zone, service: d.net == Net::Road && lanes > 0,
                bus: s.up.contains(&Upgrade::BusLane), tram: s.up.contains(&Upgrade::Tram), highway: d.highway }); } }
    let mut ni: HashMap<Id, Vec<u32>> = HashMap::new(); let mut no: HashMap<Id, Vec<u32>> = HashMap::new();
    let mut ks: Vec<u32> = links.keys().cloned().collect(); ks.sort();
    for k in ks { let l = &links[&k]; no.entry(l.from).or_default().push(k); ni.entry(l.to).or_default().push(k); }
    for k in links.keys() { w.link_state.entry(*k).or_default(); }
    w.link_state.retain(|k, v| links.contains_key(k) || !v.q.is_empty());
    w.links = links; w.node_in = ni; w.node_out = no; w.graph_ver = w.topo_ver; w.turn_cache.clear();
}
pub fn ensure_graph(w: &mut World) { if w.graph_ver != w.topo_ver { rebuild_graph(w); } }
fn link_end_dir(w: &World, l: &Link, at_end: bool) -> P2 { let s = &w.segs[&l.seg]; let t = if at_end { if l.dir == 1 { 0.03 } else { 0.97 } } else if l.dir == 1 { 0.97 } else { 0.03 };
    let d = seg_dir(s, t); if l.dir == 1 { [-d[0], -d[1]] } else { d } }
/// тип манёвра: S прямо, R направо, L налево, U разворот (экран: y вниз)
pub fn turn_type(w: &World, i: u32, o: u32) -> char { if let Some(c) = w.turn_cache.get(&(i, o)) { return *c; }
    let (li, lo) = (&w.links[&i], &w.links[&o]); if li.seg == lo.seg { return 'U'; }
    let a = link_end_dir(w, li, true); let b = link_end_dir(w, lo, false); let cr = a[0] * b[1] - a[1] * b[0]; let dt = a[0] * b[0] + a[1] * b[1];
    if dt > 0.7 { 'S' } else if dt < -0.85 { 'U' } else if cr > 0. { 'R' } else { 'L' } }
pub fn turn_type_c(w: &mut World, i: u32, o: u32) -> char { let t = turn_type(w, i, o); w.turn_cache.insert((i, o), t); t }
/// разрешён ли манёвр: запреты, разворот только в тупике
pub fn move_allowed(w: &World, i: u32, o: u32, foot: bool) -> bool {
    let (Some(li), Some(lo)) = (w.links.get(&i), w.links.get(&o)) else { return false };
    let node = &w.nodes[&li.to]; if node.bans.contains(&(i, o)) { return false; }
    if !foot && lo.seg == li.seg { let outs = w.node_out.get(&li.to).map(|v| v.iter().filter(|&&x| x != o && w.links[&x].net == li.net && w.links[&x].lanes > 0).count()).unwrap_or(0); if outs > 0 { return false; } }
    let _ = lo; true }
/// полосы входа, ведущие на выход (0 — правая)
pub fn lanes_for(w: &World, i: u32, o: u32) -> Vec<u8> { let li = &w.links[&i]; let n = li.lanes.max(1);
    let node = &w.nodes[&li.to]; if let Some((_, v)) = node.lane_conn.iter().find(|(k, _)| *k == (i, o)) { return v.clone(); }
    if n == 1 { return vec![0]; }
    let tt = turn_type(w, i, o);
    if tt == 'R' { return vec![0]; } if tt == 'L' || tt == 'U' { return vec![n - 1]; }
    let outs: Vec<char> = w.node_out.get(&li.to).map(|v| v.iter().filter(|&&x| move_allowed(w, i, x, false)).map(|&x| turn_type(w, i, x)).collect()).unwrap_or_default();
    let has_r = outs.contains(&'R'); let has_l = outs.contains(&'L');
    let r: Vec<u8> = (0..n).filter(|&k| !(k == 0 && has_r && n > 2) && !(k == n - 1 && has_l && n > 2)).collect(); if r.is_empty() { vec![0] } else { r } }

/// время проезда звена (с) с учётом загрузки (BPR), снега и состояния дороги
pub fn link_time(w: &World, l: &Link, c: VCls) -> f32 { let s = &w.segs[&l.seg];
    let mut v = l.speed;
    match c { VCls::Walk => v = 1.35, VCls::Bike => v = if s.d().bike || s.up.contains(&Upgrade::BikeLane) { 5.5 } else { 4.2 },
        VCls::Car | VCls::Truck | VCls::Bus | VCls::Service => { let lanes = (l.lanes as f32 - s.closed_lanes as f32).max(1.); let capn = l.len * lanes / 7.5;
            let k = w.link_state.get(&l.id).map(|st| st.q.len() as f32 / capn).unwrap_or(0.); v *= (1. - 0.85 * k.min(1.2).powi(2)).max(0.08);
            if c == VCls::Bus && l.bus { v = l.speed; } if s.snow > 0.3 { v *= 0.6; } if s.cond < 0.4 { v *= 0.8; } if c == VCls::Truck { v = v.min(22.); } }
        _ => {} }
    l.len / v.max(0.5) }
pub struct PathOpt { pub start_dir: Option<u8>, pub max_iter: usize, pub truck_ban: bool }
impl Default for PathOpt { fn default() -> Self { PathOpt { start_dir: None, max_iter: 80000, truck_ban: true } } }
pub fn link_usable(w: &World, l: &Link, c: VCls, from_seg: Id, to_seg: Id, opt: &PathOpt) -> bool { let s = &w.segs[&l.seg];
    if s.state == SegState::Works && s.closed { return false; }
    let access = l.seg == from_seg || l.seg == to_seg;
    match c { VCls::Walk => l.walk, VCls::Bike => l.bike, VCls::Tram => l.tram, VCls::Train => l.net == Some(Net::Rail), VCls::Metro => l.net == Some(Net::Metro),
        _ => { if l.net != Some(Net::Road) || !l.service { return false; } if !l.car && c != VCls::Service && !access { return false; }
            if c == VCls::Truck && opt.truck_ban && w.policy(Policy::TruckBan, s.district) && !access && s.district != 0 { return false; } true } } }
/// A* по звеньям с учётом пробок, запретов и разворотов только в тупиках
pub fn find_path(w: &World, from: Loc, to: Loc, c: VCls, opt: &PathOpt) -> Option<(Vec<u32>, f32)> {
    let (Some(_), Some(ts)) = (w.segs.get(&from.seg), w.segs.get(&to.seg)) else { return None };
    if w.links.is_empty() { return None; }
    let foot = matches!(c, VCls::Walk | VCls::Bike); let tx = seg_point(ts, to.t); let vmax = match c { VCls::Walk => 1.35, VCls::Bike => 5.5, VCls::Train => 34., _ => 28. };
    let h = |l: &Link| { let n = &w.nodes[&l.to]; dist([n.x, n.y], [tx[0], tx[1]]) / vmax };
    let ok = |l: &Link| link_usable(w, l, c, from.seg, to.seg, opt) && (foot || l.net != Some(Net::Road) || l.lanes > 0);
    let mut g: HashMap<u32, f32> = HashMap::new(); let mut prev: HashMap<u32, u32> = HashMap::new(); let mut heap: MinHeap<u32> = MinHeap::new();
    let mut best: Option<(u32, Option<u32>)> = None; let mut bc = f32::MAX;
    for d in 0..2u8 { if opt.start_dir.is_some_and(|sd| sd != d) { continue; } let Some(l) = w.links.get(&(from.seg * 2 + d as u32)) else { continue }; if !ok(l) { continue; }
        let frac = if d == 1 { from.t } else { 1. - from.t }; let lt = link_time(w, l, c); g.insert(l.id, lt * frac); heap.push(HItem { k: (lt * frac + h(l)) as f64, v: l.id });
        if from.seg == to.seg && (if d == 1 { to.t <= from.t } else { to.t >= from.t }) { let cc = lt * (to.t - from.t).abs(); if cc < bc { bc = cc; best = Some((l.id, None)); } } }
    let mut it = 0;
    while let Some(HItem { k, v: id }) = heap.pop() { it += 1; if it > opt.max_iter { break; } let l = &w.links[&id]; let cst = g[&id]; if (k as f32) - h(l) > cst + 1e-3 { continue; } if cst >= bc { break; }
        let Some(outs) = w.node_out.get(&l.to) else { continue };
        for &o in outs { let lo = &w.links[&o]; if !ok(lo) { continue; }
            let mut tc = 0.;
            if !foot { if !move_allowed(w, id, o, false) { continue; } let tt = turn_type(w, id, o); tc = match tt { 'S' => 2., 'R' => 4., 'L' => 8., _ => 25. }; if w.nodes[&l.to].signal.is_some() { tc += 12.; } }
            else if lo.seg == l.seg && outs.len() > 1 { continue; }
            let lt = link_time(w, lo, c);
            if lo.seg == to.seg { let frac = if lo.dir == 1 { 1. - to.t } else { to.t }; let cc = cst + tc + lt * frac; if cc < bc { bc = cc; best = Some((o, Some(id))); } }
            let nc = cst + tc + lt; if g.get(&o).map_or(true, |&x| nc < x - 1e-3) { g.insert(o, nc); prev.insert(o, id); heap.push(HItem { k: (nc + h(lo)) as f64, v: o }); } } }
    let (last, p) = best?; let mut path = vec![last]; let mut cur = p; let mut guard = 0;
    while let Some(x) = cur { path.push(x); cur = prev.get(&x).cloned(); guard += 1; if guard > 100000 { return None; } }
    path.reverse(); Some((path, bc)) }
/// удобная прокладка по координатам (с привязкой концов)
pub fn road_xy(w: &mut World, a: P2, b: P2, rt: RoadType, state: SegState) -> Vec<Id> { let net = rt.d().net; let p1 = snap_point(w, a[0], a[1], net, None, 0., 0., 0., 0.); let p2 = snap_point(w, b[0], b[1], net, None, 0., 0., 0., 0.); place_road(w, p1, p2, rt, None, 0., None, state) }
