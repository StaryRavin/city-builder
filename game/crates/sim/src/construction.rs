//! Стройка как поэтапный проект. Любой объект сначала — план, затем стадии:
//! подготовка площадки → земляные работы → конструкции → ввод в эксплуатацию.
//! Работа меряется в бригадо-днях (одна бригада за 12-часовую смену = 1). Бригады —
//! у мэрии (городской подрядчик), у строительных трестов и наёмные (дороже); бригада
//! едет на объект на машине по дорогам, материалы привозят грузовики. Погода, уклон,
//! скала, вода и плотная застройка замедляют работы.
//! Реконструкция действующей дороги: ограждение (перекрытие или сужение) → ждём, пока
//! уедут машины → техника → демонтаж → перекладка коммуникаций → полотно → открытие.
//! Снос здания: расселение → отключение сетей → ограждение → разборка → вывоз мусора.
use crate::defs::*;
use crate::model::*;
use crate::roads::*;
use crate::util::*;
use crate::world::World;
use crate::{population, traffic, zoning};

fn stage(name: StageName, work: f64, weather: bool) -> Stage { Stage { name, work: if name.gate() { 0. } else { work.max(0.05) }, done: 0., weather, since: 0. } }
fn density(w: &World, x: f32, y: f32) -> f64 { let n = w.buildings.values().filter(|b| (b.x - x).abs() < 60. && (b.y - y).abs() < 60.).count(); 1. + (n as f64 * 0.04).min(0.5) }
fn new_project(w: &mut World, kind: PKind, targets: Vec<Id>, x: f32, y: f32, name: String, cost: f64, max_crews: usize, stages: Vec<Stage>) -> Id {
    let id = w.id(); let t = w.time;
    w.projects.insert(id, Project { id, kind, targets, stage: 0, stages, crews: vec![], cost, paid: 0., mat_need: 0., mat_got: 0., mat_on_way: 0., debris: 0., debris_on_way: 0, created: t, started: 0., finished: 0.,
        status: PStatus::Queued, priority: 0, max_crews: max_crews.clamp(1, 10), x, y, note: String::new(), name, private: false, change: Change::default(), partial: false, module: String::new(), to_level: 0, after: None }); id }

/// проект для новых сегментов дороги
pub fn project_for_segments(w: &mut World, segs: &[Id]) -> Option<Id> { if segs.is_empty() { return None; }
    let (mut work, mut cost, mut len, mut x, mut y, mut paved, mut mc, mut big) = (0., 0., 0., 0., 0., false, 0usize, false);
    for &sid in segs { let s = &w.segs[&sid]; let d = s.d(); let mid = seg_point(s, 0.5);
        let slope = w.ter.slope(mid[0], mid[1]) as f64; let rock = w.ter.rock(mid[0], mid[1]) as f64; let dens = density(w, mid[0], mid[1]);
        let mut k = 1. + s.f_elev as f64 * (BRIDGE_DAYS - 1.) + s.f_water as f64 * (WATER_DAYS - BRIDGE_DAYS) + s.f_tunnel as f64 * (TUNNEL_DAYS - 1.);
        k *= (1. + (slope * 3.).min(1.5) + s.grade as f64 * 4.) * (1. + rock * 0.8) * dens;
        work += d.days100 * s.len as f64 / 100. * k; cost += seg_cost(s); len += s.len; x += mid[0]; y += mid[1]; paved |= d.paved; mc += (s.len / 90.).ceil() as usize;
        big |= s.f_elev > 0.2 || s.f_tunnel > 0.2; }
    let n = segs.len() as f32; let rt = w.segs[&segs[0]].rtype;
    let name = format!("{}{}, {} м", rt.d().name, if segs.iter().any(|s| w.segs[s].f_elev > 0.1) { " (мост/эстакада)" } else if segs.iter().any(|s| w.segs[s].f_tunnel > 0.1) { " (тоннель)" } else { "" }, len.round());
    let st = vec![stage(StageName::Prep, work * 0.1, false), stage(StageName::Earth, work * if big { 0.35 } else { 0.3 }, false), stage(StageName::Struct, work * 0.45, paved || big), stage(StageName::Commission, work * 0.1, false)];
    let id = new_project(w, PKind::Seg, segs.to_vec(), x / n, y / n, name, cost, mc, st);
    let p = w.projects.get_mut(&id).unwrap(); p.mat_need = (cost / 4000.).ceil() as f32;
    for &s in segs { let g = w.segs.get_mut(&s).unwrap(); g.project = Some(id); g.state = SegState::Plan; }
    Some(id) }
/// срок здания (бригадо-дни): временные — дни, частные дома — недели, многоэтажки — месяцы, небоскрёбы — годы
pub fn building_work(w: &World, b: &Building) -> f64 { if b.temp.is_some() { return 1.5 + b.area as f64 / 200.; }
    if let Some(d) = w.bdef(b) { return d.days; }
    let fl = (crate::zoning::footprint(b) * b.floors as f32) as f64; 12. + fl / 60. * if b.floors > 12 { 1.5 } else if b.floors > 5 { 1.2 } else { 1. } + (b.floors as f64).powi(2) * 1.5 }
pub fn project_for_building(w: &mut World, bid: Id) -> Id { let b = w.buildings[&bid].clone();
    let slope = w.ter.slope(b.x, b.y) as f64; let rock = w.ter.rock(b.x, b.y) as f64;
    let work = building_work(w, &b) * (1. + (slope * 2.).min(1.)) * (1. + rock * 0.6) * density(w, b.x, b.y);
    let cost = w.bdef(&b).map(|d| d.cost).unwrap_or(0.);
    let st = if b.temp.is_some() { vec![stage(StageName::Prep, work * 0.2, false), stage(StageName::Struct, work * 0.7, false), stage(StageName::Commission, work * 0.1, false)] }
        else { vec![stage(StageName::Prep, work * 0.08, false), stage(StageName::Earth, work * 0.2, false), stage(StageName::Struct, work * 0.6, true), stage(StageName::Commission, work * 0.12, false)] };
    let mc = ((crate::zoning::footprint(&b) * (b.floors.max(1)) as f32 / 2000.).ceil() as usize).clamp(1, 6);
    let id = new_project(w, PKind::Bld, vec![bid], b.x, b.y, b.name.clone(), cost, mc, st);
    let p = w.projects.get_mut(&id).unwrap(); p.private = b.def.is_none(); p.mat_need = if b.temp.is_some() { 1. } else { (crate::zoning::footprint(&b) * b.floors.max(1) as f32 / 150.).ceil() };
    let bb = w.buildings.get_mut(&bid).unwrap(); bb.project = Some(id); bb.state = Some(BState::Plan); id }
pub fn project_for_module(w: &mut World, bid: Id, module: &str) -> Option<Id> { let b = w.buildings[&bid].clone(); let d = w.bdef(&b)?.clone(); let m = d.modules.iter().find(|m| m.id == module)?.clone();
    if b.modules.iter().any(|x| x == module) || w.projects.values().any(|p| p.kind == PKind::Module && p.targets[0] == bid && p.module == module && p.status != PStatus::Done) { return None; }
    let st = vec![stage(StageName::Prep, m.days * 0.1, false), stage(StageName::Struct, m.days * 0.75, true), stage(StageName::Commission, m.days * 0.15, false)];
    let id = new_project(w, PKind::Module, vec![bid], b.x, b.y, format!("{}: {}", d.name, m.name), m.cost, 3, st);
    let p = w.projects.get_mut(&id).unwrap(); p.module = module.into(); p.mat_need = (m.cost / 5000.).ceil() as f32; Some(id) }
/// реконструкция действующей дороги: смена типа без сноса и/или улучшения
pub fn project_for_reconstruct(w: &mut World, segs: &[Id], ch: Change) -> Option<Id> { let segs: Vec<Id> = segs.iter().cloned().filter(|s| w.segs.contains_key(s)).collect(); if segs.is_empty() { return None; }
    let (mut work, mut cost, mut x, mut y, mut len) = (0., 0., 0., 0., 0.);
    for &sid in &segs { let s = &w.segs[&sid]; let mid = seg_point(s, 0.5); x += mid[0]; y += mid[1]; len += s.len;
        if let Some(rt) = ch.rtype { if rt != s.rtype { work += rt.d().days100 * s.len as f64 / 100. * 0.8; cost += rt.d().cost * s.len as f64 / 100. * 0.8; } }
        for u in &ch.add { work += u.days100() * s.len as f64 / 100.; cost += u.cost() * s.len as f64 / 100.; }
        for _ in &ch.remove { work += 0.5 * s.len as f64 / 100.; } }
    let live = segs.iter().any(|s| w.segs[s].state == SegState::Open);
    let partial = segs.iter().all(|s| { let d = w.segs[s].d(); d.lanes[0] + d.lanes[1] >= 4 });
    let util = ch.rtype.map(|r| r.d().util && !w.segs[&segs[0]].rtype.d().util).unwrap_or(false) || ch.add.contains(&Upgrade::Utility);
    let mut st = vec![stage(StageName::Fence, 0.3, false), stage(StageName::Drain, 0., false), stage(StageName::Equip, 0., false), stage(StageName::Dismantle, work * 0.25, false),
        stage(StageName::Utility, work * if util { 0.2 } else { 0.05 }, false), stage(StageName::Rebuild, work * 0.45, true), stage(StageName::Open, 0.3, false)];
    if !live { st.drain(0..3); }
    let n = segs.len() as f32;
    let name = format!("Реконструкция: {}{}{}", ch.rtype.map(|r| r.d().name).unwrap_or(""), ch.add.iter().map(|u| format!(" +{}", u.name())).collect::<String>(), ch.remove.iter().map(|u| format!(" −{}", u.name())).collect::<String>());
    let id = new_project(w, PKind::Recon, segs.clone(), x / n, y / n, name, cost, (len / 90.).ceil() as usize, st);
    let p = w.projects.get_mut(&id).unwrap(); p.change = ch; p.partial = partial; p.mat_need = (cost / 5000.).ceil() as f32;
    for s in &segs { let g = w.segs.get_mut(s).unwrap(); if g.project.is_none() { g.project = Some(id); } }
    Some(id) }
pub fn demolish_material(w: &World, b: &Building) -> Mat { if let Some(d) = w.bdef(b) { return d.mat; } if b.temp.is_some() { Mat::Wood } else if b.floors >= 6 { Mat::Concrete } else if b.zone == Some(Zone::Ind) { Mat::Steel } else { Mat::Brick } }
pub fn project_for_demolish(w: &mut World, bid: Id) -> Option<Id> { let b = w.buildings.get(&bid)?.clone(); if w.projects.values().any(|p| p.kind == PKind::Demolish && p.targets[0] == bid && p.status != PStatus::Done) { return None; }
    // ещё не начатую стройку просто отменяем
    if b.st() == BState::Plan { if let Some(pid) = b.project { cancel_project(w, pid); } else { zoning::remove_building(w, bid); } return None; }
    let mat = demolish_material(w, &b); let vol = (if b.def.is_some() { b.area } else { crate::zoning::footprint(&b) } * b.floors.max(1) as f32) as f64; let work = (vol / 300. * mat.k()).max(0.5);
    let occupied = b.open();
    let mut st = vec![stage(StageName::Evict, 0., false), stage(StageName::Disconnect, 0.3, false), stage(StageName::Fence, 0.3, false), stage(StageName::Demolish, work, false), stage(StageName::Debris, 0., false)];
    if !occupied { st.remove(0); }
    let id = new_project(w, PKind::Demolish, vec![bid], b.x, b.y, format!("Снос: {}", b.name), vol * 3., (vol / 2000.).ceil() as usize, st);
    { let p = w.projects.get_mut(&id).unwrap(); p.debris = (vol * mat.k() / 40.).ceil() as f32; p.private = b.def.is_none(); if p.private { p.cost = 0.; } }
    if let Some(old) = b.project { if let Some(p) = w.projects.get(&old) { if p.status != PStatus::Done { cancel_project(w, old); } } }
    let bb = w.buildings.get_mut(&bid).unwrap(); bb.project = Some(id); if occupied { bb.state = Some(BState::Evict); }
    Some(id) }
pub fn project_for_demolish_seg(w: &mut World, sid: Id) -> Option<Id> { let s = w.segs.get(&sid)?.clone(); let d = s.d();
    if s.state == SegState::Plan { if let Some(pid) = s.project { if let Some(p) = w.projects.get_mut(&pid) { p.targets.retain(|&x| x != sid); if p.targets.is_empty() { p.status = PStatus::Cancelled; } } } remove_segment(w, sid); return None; }
    let work = d.days100 * s.len as f64 / 100. * 0.3 * (1. + s.f_elev as f64 * 2. + s.f_tunnel as f64 * 3.); let live = s.state == SegState::Open; let mid = seg_point(&s, 0.5);
    let st = if live { vec![stage(StageName::Fence, 0.2, false), stage(StageName::Drain, 0., false), stage(StageName::Dismantle, work, false), stage(StageName::Debris, 0., false)] } else { vec![stage(StageName::Dismantle, work, false), stage(StageName::Debris, 0., false)] };
    let id = new_project(w, PKind::DemolishSeg, vec![sid], mid[0], mid[1], format!("Снос: {}", d.name), d.cost * s.len as f64 / 100. * 0.2, (s.len / 100.).ceil() as usize, st);
    w.projects.get_mut(&id).unwrap().debris = (s.len * d.width * if d.paved { 1. } else { 0.3 } / 150. * (1. + s.f_elev * 3.)).ceil();
    w.segs.get_mut(&sid).unwrap().project = Some(id); Some(id) }
pub fn project_for_renovate(w: &mut World, bid: Id, lvl: u8) -> Id { let b = w.buildings[&bid].clone(); let work = building_work(w, &b) * 0.12;
    let id = new_project(w, PKind::Renovate, vec![bid], b.x, b.y, format!("Улучшение до уровня {}: {}", lvl, b.name), 0., 2, vec![stage(StageName::Renovate, work, true)]);
    let p = w.projects.get_mut(&id).unwrap(); p.private = true; p.to_level = lvl; p.mat_need = (b.area * b.floors as f32 / 600.).ceil(); id }

// ---------- бригады ----------
pub fn crew_pool(w: &mut World) {
    let mut want: Vec<(CrewSrc, usize)> = vec![(CrewSrc::City, 2)];
    for b in w.buildings.values() { if b.is("depot") && b.open() { let d = w.def("depot"); let n = d.crews as usize + b.modules.iter().map(|m| d.modules.iter().find(|x| &x.id == m).map(|x| x.crews as usize).unwrap_or(0)).sum::<usize>(); want.push((CrewSrc::Depot(b.id), n)); } }
    want.push((CrewSrc::Contractor, w.settings.contractors as usize));
    // частные застройщики: строительный рынок растёт вместе с городом
    want.push((CrewSrc::Private, 8 + w.stats.pop / 80));
    for (src, n) in &want { let have: Vec<Id> = w.crews.values().filter(|c| c.src == *src).map(|c| c.id).collect();
        for _ in have.len()..*n { let id = w.id(); w.crews.insert(id, Crew { id, src: *src, project: None, state: CrewState::Idle }); }
        if have.len() > *n { for id in have.iter().skip(*n) { if w.crews[id].state == CrewState::Idle { w.crews.remove(id); } } } }
    let srcs: Vec<CrewSrc> = want.iter().map(|x| x.0).collect(); w.crews.retain(|_, c| srcs.contains(&c.src) || c.state != CrewState::Idle);
}
fn crew_origin(w: &World, c: &Crew) -> Option<Loc> { match c.src {
    CrewSrc::City => w.buildings.values().find(|b| b.is("cityhall") && b.open()).and_then(|b| b.seg.map(|s| Loc { seg: s, t: b.t })).or_else(|| outside_road(w)),
    CrewSrc::Depot(id) => w.buildings.get(&id).and_then(|b| b.seg.map(|s| Loc { seg: s, t: b.t })), CrewSrc::Contractor => outside_road(w),
    CrewSrc::Private => w.buildings.values().find(|b| b.zone == Some(Zone::Ind) && b.open()).and_then(|b| b.seg.map(|s| Loc { seg: s, t: b.t })).or_else(|| outside_road(w)) } }
pub fn outside_road(w: &World) -> Option<Loc> { w.outside.iter().filter(|o| o.mode == OutMode::Road).find_map(|o| w.place_loc(Place::Out(o.id))) }
/// все выезды из города по дорогам: у шоссе из двух односторонних проезжих частей их два, и на въездную
/// проезжую часть выехать нельзя — поэтому перебираем все, а не берём первый
pub fn outside_roads(w: &World) -> Vec<Loc> { w.outside.iter().filter(|o| o.mode == OutMode::Road).filter_map(|o| w.place_loc(Place::Out(o.id))).collect() }
fn site_access(w: &World, p: &Project) -> Option<Loc> { match p.kind {
    PKind::Seg | PKind::Recon | PKind::DemolishSeg => { let tg = p.targets.clone(); let k = p.kind;
        nearest_road_point(w, p.x, p.y, 800., &|s: &Seg| s.d().net == Net::Road && s.d().lanes[0] > 0 && ((s.state == SegState::Open && !tg.contains(&s.id)) || (k != PKind::Seg && tg.contains(&s.id) && s.usable()))) }
    _ => { let b = w.buildings.get(&p.targets[0])?; if let Some(s) = b.seg { if w.segs.get(&s).is_some_and(|g| g.usable()) { return Some(Loc { seg: s, t: b.t }); } }
        nearest_road_point(w, p.x, p.y, 400., &|s: &Seg| s.state == SegState::Open && s.d().net == Net::Road && s.d().lanes[0] > 0) } } }
fn send_truck(w: &mut World, from: Option<Loc>, to: Option<Loc>, cb: Cb, kind: VKind) -> bool { let c = match &cb { Cb::Debris { .. } => 0, Cb::Mat { .. } => 1, _ => 2 };
    let ok = if let (Some(f), Some(t)) = (from, to) { traffic::spawn(w, VCls::Truck, kind, f, t, cb, false, [230, 160, 40]).is_some() } else { false };
    if ok { match c { 0 => w.stats.debris_trips += 1, 1 => w.stats.material_trips += 1, _ => w.stats.crew_trips += 1 } } ok }

/// шаг стройки (раз в 10 игровых минут)
pub fn construction_tick(w: &mut World, dt_min: f64) {
    let mut ids: Vec<Id> = w.projects.values().filter(|p| matches!(p.status, PStatus::Queued | PStatus::Active)).map(|p| p.id).collect();
    ids.sort_by(|a, b| { let (pa, pb) = (&w.projects[a], &w.projects[b]); pb.priority.cmp(&pa.priority).then(pa.created.partial_cmp(&pb.created).unwrap()) });
    let hour = w.minute_of_day() / 60.; let work_hours = (7.0..19.0).contains(&hour) && w.dow() != 6;
    for pid in ids { if !w.projects.contains_key(&pid) { continue; }
        { let p = w.projects.get_mut(&pid).unwrap(); if p.status == PStatus::Queued { p.status = PStatus::Active; p.started = w.time; } }
        if w.settings.instant_build { complete_now(w, pid); continue; }
        let (stage_i, nst) = { let p = &w.projects[&pid]; (p.stage, p.stages.len()) };
        if stage_i >= nst { finish(w, pid); continue; }
        let sname = w.projects[&pid].stages[stage_i].name;
        // назначить свободные бригады (ближайшие)
        let assigned = w.projects[&pid].crews.iter().filter(|c| w.crews.contains_key(c)).count();
        if assigned < w.projects[&pid].max_crews && !matches!(sname, StageName::Evict) {
            let acc = site_access(w, &w.projects[&pid]); let (px, py) = (w.projects[&pid].x, w.projects[&pid].y);
            let private = w.projects[&pid].private; let mut idle: Vec<(f32, Id)> = w.crews.values().filter(|c| c.state == CrewState::Idle && (c.src == CrewSrc::Private) == private).map(|c| { let o = crew_origin(w, c); let d = o.and_then(|l| w.segs.get(&l.seg)).map(|s| { let p = seg_point(s, 0.5); dist([p[0], p[1]], [px, py]) }).unwrap_or(5000.); (d, c.id) }).collect();
            idle.sort_by(|a, b| a.0.partial_cmp(&b.0).unwrap());
            for (_, cid) in idle.into_iter().take(w.projects[&pid].max_crews - assigned) {
                let c = w.crews.get_mut(&cid).unwrap(); c.project = Some(pid); c.state = CrewState::Travel; let c = c.clone();
                w.projects.get_mut(&pid).unwrap().crews.push(cid);
                let from = crew_origin(w, &c);
                if !send_truck(w, from, acc, Cb::Crew { crew: cid }, VKind::Construction) { w.crews.get_mut(&cid).unwrap().state = CrewState::Work; } } }
        let on_site = w.projects[&pid].crews.iter().filter(|c| w.crews.get(c).is_some_and(|c| c.state == CrewState::Work)).count();
        // ворота стадий
        match sname {
            StageName::Drain => { let p = &w.projects[&pid]; let partial = p.partial;
                let empty = p.targets.iter().all(|&s| [s * 2, s * 2 + 1].iter().all(|l| w.link_state.get(l).map_or(true, |st| st.q.is_empty())));
                let since = { let st = &mut w.projects.get_mut(&pid).unwrap().stages[stage_i]; if st.since == 0. { st.since = w.time; } st.since };
                if (empty || partial) && w.time - since > 5. { next_stage(w, pid); } continue; }
            StageName::Equip => { if on_site > 0 { next_stage(w, pid); } continue; }
            StageName::Evict => { let b = w.buildings.get(&w.projects[&pid].targets[0]);
                match b { None => next_stage(w, pid), Some(b) => if b.residents.is_empty() && b.workers.is_empty() && b.patients.is_empty() && b.households.is_empty() { next_stage(w, pid); }
                    else if w.time - w.projects[&pid].started > 14. * DAY || w.time - w.projects[&pid].started > 1. * 60. { let bid = b.id; population::evict_building(w, bid); } }
                continue; }
            StageName::Debris => { let p = &w.projects[&pid]; if p.debris <= 0. && p.debris_on_way == 0 { next_stage(w, pid); }
                else if on_site > 0 && p.debris_on_way < 2 && p.debris > 0. { let n = p.debris.min(10.); let (x, y) = (p.x, p.y);
                    let from = site_access(w, &w.projects[&pid]);
                    // куда везти: ближайшие полигоны, затем любой выезд из города — первый, до которого есть путь
                    let mut fills: Vec<(f32, Loc)> = w.buildings.values().filter(|b| b.is("landfill") && b.open()).filter_map(|b| b.seg.map(|s| (dist([b.x, b.y], [x, y]), Loc { seg: s, t: b.t }))).collect();
                    fills.sort_by(|a, b| a.0.partial_cmp(&b.0).unwrap()); let dumps: Vec<Loc> = fills.into_iter().map(|f| f.1).chain(outside_roads(w)).collect();
                    if dumps.is_empty() { w.projects.get_mut(&pid).unwrap().note = "Некуда вывозить мусор: нужен полигон или выезд из города".into(); continue; }
                    if dumps.into_iter().any(|d| send_truck(w, from, Some(d), Cb::Debris { pid, n }, VKind::Truck)) { let p = w.projects.get_mut(&pid).unwrap(); p.debris -= n; p.debris_on_way += 1; p.note = StageName::Debris.name().into(); }
                    else { w.projects.get_mut(&pid).unwrap().note = "Самосвалам не проехать к полигону".into(); } }
                continue; }
            _ => {} }
        // материалы везём заранее
        { let p = &w.projects[&pid]; if p.mat_got + p.mat_on_way < p.mat_need && p.mat_on_way < 30. * on_site.max(1) as f32 / 10. * 10. && p.mat_on_way < 30. {
            let n = (p.mat_need - p.mat_got - p.mat_on_way).min(10.); let to = site_access(w, p); let (x, y) = (p.x, p.y); let private = p.private;
            let stock = *w.econ.stock.get(&Good::Materials).unwrap_or(&0.);
            let from = if stock >= n { w.buildings.values().filter(|b| b.open() && w.bdef(b).is_some_and(|d| d.out == Some(Good::Materials))).min_by(|a, b| dist([a.x, a.y], [x, y]).partial_cmp(&dist([b.x, b.y], [x, y])).unwrap()).and_then(|b| b.seg.map(|s| Loc { seg: s, t: b.t })) } else { None };
            let local = from.is_some();
            let from = from.or_else(|| outside_road(w));
            w.projects.get_mut(&pid).unwrap().mat_on_way += n;
            if local { *w.econ.stock.entry(Good::Materials).or_insert(0.) -= n; } else if !private { w.spend(n as f64 * 200. * 1.4, "import"); }
            if !send_truck(w, from, to, Cb::Mat { pid, n }, VKind::Truck) { let p = w.projects.get_mut(&pid).unwrap(); p.mat_on_way -= n; p.mat_got += n; } } }
        if on_site == 0 || !work_hours { let note = if on_site == 0 { if assigned > 0 { "бригада в пути" } else { "ждёт свободную бригаду" } } else { "нерабочее время" }; w.projects.get_mut(&pid).unwrap().note = note.into(); continue; }
        let mut rate = (on_site as f64).powf(0.85) * dt_min / 720.;
        let st = &w.projects[&pid].stages[stage_i];
        if st.weather { if w.env.temp < 0. { rate *= 0.3; } match w.env.weather { Weather::Rain => rate *= 0.6, Weather::Storm => rate *= 0.3, Weather::Snow => rate *= 0.4, _ => {} } }
        let tot: f64 = w.projects[&pid].stages.iter().map(|s| s.work).sum::<f64>().max(0.01);
        if matches!(sname, StageName::Struct | StageName::Rebuild | StageName::Renovate) { let p = &w.projects[&pid]; let before: f64 = p.stages[..p.stage].iter().map(|s| s.work).sum();
            let allowed = if p.mat_need > 0. { (p.mat_got / p.mat_need) as f64 * tot } else { tot }; if before + st.done + rate > allowed + 0.01 { rate = (allowed - before - st.done).max(0.); if rate <= 0. { w.projects.get_mut(&pid).unwrap().note = "ждёт материалы".into(); continue; } } }
        let p = w.projects[&pid].clone(); let pay = p.cost * rate / tot;
        let contr = p.crews.iter().filter(|c| w.crews.get(c).is_some_and(|c| c.src == CrewSrc::Contractor && c.state == CrewState::Work)).count() as f64;
        let fee = contr * rate / on_site as f64 * 6000.; let private = p.private;
        if !private && !w.settings.sandbox_money && w.budget.money < pay + fee { w.projects.get_mut(&pid).unwrap().note = "нет денег — работы стоят".into(); continue; }
        if !private { w.spend(pay, "construction"); w.spend(fee, "contractors"); }
        let (x, y) = (p.x, p.y); let k = crate::terrain::idx(x, y); w.ter.build[k] = (w.ter.build[k] + 0.3).min(3.);
        let p = w.projects.get_mut(&pid).unwrap(); p.paid += pay; p.stages[stage_i].done += rate; p.note = sname.name().into();
        if p.stages[stage_i].done >= p.stages[stage_i].work { next_stage(w, pid); } }
}
fn next_stage(w: &mut World, pid: Id) {
    let (kind, sname, partial, targets) = { let p = &w.projects[&pid]; (p.kind, p.stages[p.stage].name, p.partial, p.targets.clone()) };
    if matches!(kind, PKind::Recon | PKind::DemolishSeg) && sname == StageName::Fence {
        for s in &targets { if let Some(g) = w.segs.get_mut(s) { g.state = SegState::Works; if partial { g.closed_lanes = (g.d().lanes[0] / 2).max(1); g.closed = false; } else { g.closed = true; } } } w.topo_ver += 1; }
    if sname == StageName::Utility { for s in &targets { if let Some(g) = w.segs.get_mut(s) { g.util_off = false; } } }
    if kind == PKind::Demolish && sname == StageName::Disconnect { if let Some(b) = w.buildings.get_mut(&targets[0]) { b.state = Some(BState::Demolish); } }
    if kind == PKind::Demolish && sname == StageName::Demolish { if let Some(b) = w.buildings.get_mut(&targets[0]) { b.state = Some(BState::Debris); } }
    if kind == PKind::DemolishSeg && sname == StageName::Dismantle { for s in &targets { remove_segment(w, *s); } }
    let p = w.projects.get_mut(&pid).unwrap(); p.stage += 1; let n2 = p.stages.get(p.stage).map(|s| s.name);
    if n2 == Some(StageName::Utility) { for s in &targets { if let Some(g) = w.segs.get_mut(s) { g.util_off = true; } } }
    if kind == PKind::Seg && matches!(n2, Some(StageName::Earth) | Some(StageName::Struct)) { for s in &targets { if let Some(g) = w.segs.get_mut(s) { g.state = SegState::Build; } } }
    if kind == PKind::Bld { if let Some(b) = w.buildings.get_mut(&targets[0]) { b.state = Some(BState::Build); } }
}
fn release_crews(w: &mut World, pid: Id) { let crews = std::mem::take(&mut w.projects.get_mut(&pid).unwrap().crews); let acc = site_access(w, &w.projects[&pid]);
    for cid in crews { let Some(c) = w.crews.get_mut(&cid) else { continue }; c.project = None;
        if c.state == CrewState::Work { c.state = CrewState::Return; let c = c.clone(); let to = crew_origin(w, &c); if !send_truck(w, acc, to, Cb::Crew { crew: cid }, VKind::Construction) { w.crews.get_mut(&cid).unwrap().state = CrewState::Idle; } }
        else if c.state == CrewState::Travel { c.state = CrewState::Return; } else { c.state = CrewState::Idle; } } }
fn finish(w: &mut World, pid: Id) {
    let p = w.projects[&pid].clone(); release_crews(w, pid);
    { let pp = w.projects.get_mut(&pid).unwrap(); pp.status = PStatus::Done; pp.finished = w.time; }
    match p.kind {
        PKind::Seg => { for s in &p.targets { if let Some(g) = w.segs.get_mut(s) { g.state = SegState::Open; g.project = None; } } w.topo_ver += 1; w.cells_dirty = true; crate::progression::detect_outside(w); }
        PKind::Bld => { if let Some(b) = w.buildings.get_mut(&p.targets[0]) { b.state = Some(BState::Open); b.project = None; b.built = w.time; } zoning::building_opened(w, p.targets[0]); }
        PKind::Module => { if let Some(b) = w.buildings.get_mut(&p.targets[0]) { b.modules.push(p.module.clone()); } zoning::building_opened(w, p.targets[0]); }
        PKind::Renovate => { if let Some(b) = w.buildings.get_mut(&p.targets[0]) { b.level = p.to_level; b.renovating = false; } }
        PKind::Recon => { for s in &p.targets { let Some(g) = w.segs.get_mut(s) else { continue };
                if let Some(rt) = p.change.rtype { g.rtype = rt; if rt.d().util { g.up.insert(Upgrade::Utility); } if rt.d().sidewalk { g.up.insert(Upgrade::Sidewalk); } }
                for u in &p.change.add { g.up.insert(*u); } for u in &p.change.remove { g.up.remove(u); }
                g.state = SegState::Open; g.closed = false; g.closed_lanes = 0; g.util_off = false; g.cond = 1.; g.project = None; tessellate(w, *s); }
            w.topo_ver += 1; w.cells_dirty = true; }
        PKind::Demolish => { let regrow = w.buildings.get(&p.targets[0]).and_then(|b| b.regrow); let cells = w.buildings.get(&p.targets[0]).map(|b| b.cells.clone()).unwrap_or_default();
            zoning::remove_building(w, p.targets[0]);
            if let Some(z) = regrow { zoning::grow_on_cells(w, z, &cells); } }
        PKind::DemolishSeg => { for s in &p.targets { remove_segment(w, *s); } }
    }
    w.log(format!("Готово: {}", p.name)); w.b_ver += 1;
}
/// отменить проект: до начала работ — без затрат
pub fn cancel_project(w: &mut World, pid: Id) { let Some(p) = w.projects.get(&pid).cloned() else { return }; if matches!(p.status, PStatus::Done | PStatus::Cancelled) { return; }
    release_crews(w, pid);
    if p.kind == PKind::Seg { for s in &p.targets { if w.segs.get(s).is_some_and(|g| g.state != SegState::Open) { remove_segment(w, *s); } } }
    if p.kind == PKind::Bld { zoning::remove_building(w, p.targets[0]); }
    if p.kind == PKind::Recon { for s in &p.targets { if let Some(g) = w.segs.get_mut(s) { if g.state == SegState::Works { g.state = SegState::Open; g.closed = false; g.closed_lanes = 0; g.util_off = false; } g.project = None; } } w.topo_ver += 1; }
    if p.kind == PKind::Demolish { if let Some(b) = w.buildings.get_mut(&p.targets[0]) { if b.st() == BState::Evict { b.state = Some(BState::Open); } b.project = None; } }
    let pp = w.projects.get_mut(&pid).unwrap(); pp.status = PStatus::Cancelled; w.cells_dirty = true; }
pub fn crew_arrived(w: &mut World, crew: Id) { if let Some(c) = w.crews.get_mut(&crew) { c.state = match c.state { CrewState::Travel => if c.project.is_some() { CrewState::Work } else { CrewState::Idle }, _ => CrewState::Idle }; } }
pub fn progress(p: &Project) -> f64 { let tot: f64 = p.stages.iter().map(|s| s.work).sum::<f64>().max(0.01); let mut d: f64 = p.stages[..p.stage.min(p.stages.len())].iter().map(|s| s.work).sum();
    if let Some(s) = p.stages.get(p.stage) { d += s.done.min(s.work); } clampd(d / tot, 0., 1.) }
/// оценка оставшегося срока, дней
pub fn eta_days(p: &Project) -> f64 { let crews = p.crews.len().clamp(1, p.max_crews) as f64; let left: f64 = p.stages.iter().skip(p.stage).map(|s| (s.work - s.done).max(0.)).sum(); left / crews.powf(0.85) * 7. / 6. }

/// песочница/редактор: завершить проект мгновенно (все стадии, без бригад)
pub fn complete_now(w: &mut World, pid: Id) { for _ in 0..20 { let Some(p) = w.projects.get(&pid).cloned() else { return }; if !matches!(p.status, PStatus::Queued | PStatus::Active) { return; }
    if p.stage >= p.stages.len() { finish(w, pid); return; } let k = p.kind; let st = p.stages[p.stage].name;
    if st == StageName::Evict { let b = p.targets[0]; crate::population::evict_building(w, b); }
    if k == PKind::Demolish || k == PKind::DemolishSeg { let p = w.projects.get_mut(&pid).unwrap(); p.debris = 0.; p.debris_on_way = 0; }
    if st == StageName::Drain { for s in p.targets.clone() { for l in [s * 2, s * 2 + 1] { if let Some(q) = w.link_state.get(&l).map(|x| x.q.clone()) { for v in q { crate::traffic::remove_vehicle(w, v); } } } } }
    let p = w.projects.get_mut(&pid).unwrap(); p.mat_got = p.mat_need; next_stage(w, pid); } }
