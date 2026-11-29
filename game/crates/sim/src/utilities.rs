//! Инженерные сети. Низкое напряжение, водопровод и канализация идут внутри полотна мощёных
//! улиц (или добавляются улучшением «коммуникации») — трубы вручную тянуть не нужно.
//! Высокое напряжение — отдельные ЛЭП: станции → ЛЭП → подстанции; подстанция питает свою
//! связную сеть улиц, но не больше своей мощности — сеть надо балансировать.
//! Вода: водозабор берёт речную воду (качество — по загрязнению в точке забора; стоки
//! сбросов текут вниз по течению), скважина — грунтовые воды, башня сглаживает пики.
//! Межсистемная связь докупает недостающее у соседей и продаёт излишки.
use crate::defs::*;
use crate::model::*;
use crate::util::*;
use crate::world::World;
use std::collections::HashMap;

pub struct Uf { p: HashMap<u64, u64> }
impl Uf { pub fn new() -> Self { Uf { p: HashMap::new() } }
    pub fn f(&mut self, x: u64) -> u64 { let mut r = x; while let Some(&q) = self.p.get(&r) { if q == r { break; } r = q; } let mut c = x; while let Some(&q) = self.p.get(&c) { if q == r { break; } self.p.insert(c, r); c = q; } r }
    pub fn u(&mut self, a: u64, b: u64) { let (a, b) = (self.f(a), self.f(b)); if a != b { self.p.insert(a, b); } } }
const NODE: u64 = 1 << 40;
fn util_seg(s: &Seg) -> bool { s.usable() && s.up.contains(&Upgrade::Utility) && !s.util_off }
pub fn util_components(w: &World) -> Uf { let mut u = Uf::new(); for s in w.segs.values() { if util_seg(s) { u.u(NODE + s.a as u64, NODE + s.b as u64); } } u }
fn bcomp(w: &World, u: &mut Uf, b: &Building) -> Option<u64> { let s = w.segs.get(&b.seg?)?; if !util_seg(s) { return None; } Some(u.f(NODE + s.a as u64)) }
pub fn power_of(w: &World, b: &Building) -> f32 { let Some(d) = w.bdef(b) else { return 0. }; if d.power == 0. { return 0.; }
    let mut p = d.power; for m in &b.modules { p += d.modules.iter().find(|x| &x.id == m).map(|x| x.power).unwrap_or(0.); }
    if d.wind { p *= clamp(w.env.wind_speed / 8., 0.1, 1.2); } if d.solar { p *= w.env.daylight * if w.env.weather == Weather::Clear { 1. } else { 0.4 }; }
    if b.is("incinerator") { p *= clamp(b.burned / 200., 0., 1.); } p * w.fund_k(Cat::Power) }
/// потребление здания: МВт и вода (усл. ед./ч); зимой отопление, летом кондиционеры
pub fn demand_of(w: &World, b: &Building) -> (f32, f32) { if !b.open() { return (0., 0.); } let mut n = b.residents.len() as f32 * 0.0012 + b.workers.len() as f32 * 0.002;
    if let Some(d) = w.bdef(b) { n += d.jobs as f32 * 0.001 + if d.cat == Cat::Transport { 0.05 } else { 0. }; } if b.zone == Some(Zone::Ind) { n *= 2.; }
    let h = w.minute_of_day() / 60.; let tod = if h < 6. { 0.55 } else if h < 9. { 1.1 } else if h < 17. { 0.95 } else if h < 22. { 1.25 } else { 0.75 };
    let t = w.env.temp; let mut season = 1.; if t < 5. { season += (5. - t) * 0.02; } if t > 26. { season += (t - 26.) * 0.04; }
    n *= tod * season; if w.policy(Policy::PowerSave, b.district) { n *= 0.85; }
    let mut wt = (b.residents.len() as f32 * 0.15 + b.workers.len() as f32 * 0.08) * if h < 6. { 0.4 } else if h < 9. { 1.4 } else { 1. }; if w.policy(Policy::WaterSave, b.district) { wt *= 0.8; }
    if b.temp.is_some() { n *= 0.5; wt *= 0.6; } (n, wt) }
#[derive(Default)]
struct Comp { pd: f32, wd: f32, sd: f32, subs: Vec<Id>, pumps: Vec<Id>, towers: Vec<Id>, outs: Vec<Id>, bs: Vec<Id> }
pub fn utilities_tick(w: &mut World) {
    let mut u = util_components(w); let mut comp: HashMap<u64, Comp> = HashMap::new(); let ids: Vec<Id> = w.buildings.keys().cloned().collect();
    for &id in &ids { let b = &w.buildings[&id]; if !b.open() { let bb = w.buildings.get_mut(&id).unwrap(); bb.power = false; bb.water = false; bb.sewage = false; continue; }
        if b.temp.is_some() { let bb = w.buildings.get_mut(&id).unwrap(); bb.power = true; bb.water = true; bb.sewage = true; bb.power_ok = 1.; bb.water_ok = 1.; continue; } // генератор и бак
        let Some(k) = bcomp(w, &mut u, b) else { let bb = w.buildings.get_mut(&id).unwrap(); bb.power = false; bb.water = false; bb.sewage = false; bb.power_ok = 0.; bb.water_ok = 0.; continue };
        let (p, wt) = demand_of(w, b); let c = comp.entry(k).or_default(); c.bs.push(id); c.pd += p; c.wd += wt; c.sd += wt * 0.9;
        match b.def.as_deref() { Some("substation") => c.subs.push(id), Some("pump") | Some("wellpump") => c.pumps.push(id), Some("tower") => c.towers.push(id), Some("outlet") | Some("treatment") => c.outs.push(id), _ => {} }
        let bb = w.buildings.get_mut(&id).unwrap(); bb.pd = p; bb.wd = wt; }
    // высокое напряжение: ЛЭП + станции/подстанции у опор и вплотную друг к другу
    let mut hv = Uf::new(); for s in w.segs.values() { if s.d().net == Net::Power && s.state == SegState::Open { hv.u(NODE + s.a as u64, NODE + s.b as u64); } }
    let pnodes: Vec<(Id, P2)> = w.nodes.values().filter(|n| n.segs.iter().any(|s| w.segs.get(s).is_some_and(|s| s.d().net == Net::Power && s.state == SegState::Open))).map(|n| (n.id, n.p())).collect();
    let hvb: Vec<(Id, P2, f32)> = w.buildings.values().filter(|b| b.open() && w.bdef(b).is_some_and(|d| d.cat == Cat::Power || d.power > 0. || b.is("outsidelink"))).map(|b| (b.id, [b.x, b.y], w.bdef(b).unwrap().size[0].max(w.bdef(b).unwrap().size[1]) / 2.)).collect();
    for (bid, p, r) in &hvb { for (nid, np) in &pnodes { if dist(*p, *np) < r + 30. { hv.u(*bid as u64, NODE + *nid as u64); } } for (o, op, or) in &hvb { if o != bid && dist(*p, *op) < r + or + 12. { hv.u(*bid as u64, *o as u64); } } }
    let sub_cap = w.def("substation").lvcap;
    let mut sub_load: HashMap<Id, f32> = HashMap::new(); for c in comp.values() { if c.subs.is_empty() { continue; } let share = c.pd / c.subs.len() as f32; for s in &c.subs { sub_load.insert(*s, share); } }
    struct G { gen: f32, link: bool, subs: Vec<Id> }
    let mut groups: HashMap<u64, G> = HashMap::new();
    for (bid, _, _) in &hvb { let b = &w.buildings[bid]; let r = hv.f(*bid as u64); let g = groups.entry(r).or_insert(G { gen: 0., link: false, subs: vec![] }); g.gen += power_of(w, b); if b.is("outsidelink") { g.link = true; } if b.is("substation") { g.subs.push(*bid); } }
    let (mut imp, mut exp, mut gen, mut unserved) = (0f32, 0f32, 0f32, 0f32); let mut ratio: HashMap<Id, f32> = HashMap::new();
    for g in groups.values() { let want: f32 = g.subs.iter().map(|s| sub_load.get(s).cloned().unwrap_or(0.).min(sub_cap)).sum(); gen += g.gen; let mut sup = g.gen;
        if sup < want && g.link && w.settings.trade_power { imp += want - sup; sup = want; } if sup > want && g.link && w.settings.trade_power { exp += sup - want; }
        let r = if want > 0. { clamp(sup / want, 0., 1.) } else { 1. }; for s in &g.subs { ratio.insert(*s, r); } }
    let wq_cell = |w: &World, b: &Building| crate::terrain::idx(b.x, b.y);
    let (mut wsup_tot, mut wd_tot, mut pd_tot) = (0., 0., 0.);
    for c in comp.values() { pd_tot += c.pd; wd_tot += c.wd;
        let cap: f32 = c.subs.iter().map(|s| (c.pd / c.subs.len() as f32).min(sub_cap) * ratio.get(s).cloned().unwrap_or(0.)).sum();
        let ok = if c.pd > 0. { clamp(cap / c.pd, 0., 1.) } else if c.subs.is_empty() { 0. } else { 1. }; if ok < 1. { unserved += c.pd * (1. - ok); }
        for s in &c.subs { let bb = w.buildings.get_mut(s).unwrap(); bb.overload = c.pd / c.subs.len() as f32 > sub_cap; bb.load = c.pd / c.subs.len() as f32; bb.hv_ratio = *ratio.get(s).unwrap_or(&0.); }
        // вода
        let mut wsup = 0.; let mut qsum = 0.;
        for p in &c.pumps { let b = w.buildings[p].clone(); let d = w.bdef(&b).unwrap().clone(); let k = wq_cell(w, &b); let mut q = d.water * w.fund_k(Cat::Water);
            let k = wettest(w, &b); let quality = if b.is("pump") { q *= clamp(w.ter.d[k] / 2., 0., 1.); clamp(1. - w.ter.wpol[k], 0., 1.) } else { q *= clamp(w.ter.gw[k] * 1.4, 0., 1.); w.ter.gw[k] = (w.ter.gw[k] - 0.0004).max(0.); clamp(1. - w.ter.gpol[k] * 1.5, 0., 1.) };
            let bb = w.buildings.get_mut(p).unwrap(); bb.output = q; bb.quality = quality; wsup += q; qsum += q * quality; }
        let quality = if wsup > 0. { qsum / wsup } else { 1. };
        let tcap = w.def("tower").storage;
        for t in &c.towers { let bb = w.buildings.get_mut(t).unwrap(); if wsup > c.wd { let put = (tcap - bb.tower_store).min(wsup - c.wd); bb.tower_store += put; wsup -= put; } else { let take = bb.tower_store.min(c.wd - wsup); bb.tower_store -= take; wsup += take; } }
        if wsup < c.wd && w.settings.trade_water && has_link(w) { let need = c.wd - wsup; w.spend(need as f64 * 20., "import"); wsup = c.wd; }
        wsup_tot += wsup; let wok = if c.wd > 0. { clamp(wsup / c.wd, 0., 1.) } else if c.pumps.is_empty() { 0. } else { 1. };
        // канализация и сброс: загрязнение воды в точке сброса (очистные — на 85% меньше)
        let scap: f32 = c.outs.iter().map(|o| w.bdef(&w.buildings[o]).unwrap().sewage * w.fund_k(Cat::Water)).sum(); let sok = if c.sd > 0. { clamp(scap / c.sd, 0., 1.) } else if c.outs.is_empty() { 0. } else { 1. };
        for o in &c.outs { let b = w.buildings[o].clone(); let cl = w.bdef(&b).unwrap().clean; let share = c.sd * sok / c.outs.len() as f32; let k = wettest(w, &b);
            w.ter.wpol[k] = clamp(w.ter.wpol[k] + share * (1. - cl) * 0.004 / w.ter.d[k].max(0.5), 0., 5.); w.buildings.get_mut(o).unwrap().output = share; }
        for id in &c.bs { let bb = w.buildings.get_mut(id).unwrap(); bb.power_ok = ok; bb.power = ok > 0.5; bb.water_ok = wok; bb.water = wok > 0.5; bb.sewage = sok > 0.5 || c.sd == 0.; bb.water_q = quality;
            if !bb.sewage { let k = crate::terrain::idx(bb.x, bb.y); w.ter.gpol[k] = (w.ter.gpol[k] + 0.0005).min(2.); } } }
    w.util = UtilStats { gen, dem: pd_tot, imp, exp, unserved, water: wd_tot, water_sup: wsup_tot };
    if imp > 0. { w.spend(imp as f64 * 900., "import"); } if exp > 0. { w.earn(exp as f64 * 350., "export"); }
}
pub fn has_link(w: &World) -> bool { w.buildings.values().any(|b| b.is("outsidelink") && b.open()) }
/// клетка с наибольшей глубиной воды под зданием (водозабор/сброс стоят у кромки)
pub fn wettest(w: &World, b: &Building) -> usize { let mut best = crate::terrain::idx(b.x, b.y); let mut bd = w.ter.d[best];
    for p in b.poly.iter().chain(std::iter::once(&[b.x, b.y])) { for (dx, dy) in [(0., 0.), (8., 0.), (-8., 0.), (0., 8.), (0., -8.)] { let k = crate::terrain::idx(p[0] + dx, p[1] + dy); if w.ter.d[k] > bd { bd = w.ter.d[k]; best = k; } } } best }
