//! Построение мешей мира: рельеф, вода, дороги (мосты, опоры, тоннели), здания (стадии стройки,
//! стили), машины, люди, инфовиды, подсветка ночью, снег и дождь.
use crate::meshbuf::*;
use sim::defs::*;
use sim::model::*;
use sim::roads::seg_point;
use sim::terrain::{CS, N};
use sim::util::*;
use sim::World;

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Overlay { None, Traffic, Zones, Power, Water, WaterPol, Air, Ground, Noise, LandValue, Wind, Resources, Edu, Happy, Health, Police, Fire, Garbage, Post, Telecom, EduCov, Park, Death, Districts, Pop, Construction, Groundwater }
pub const OVERLAYS: [(Overlay, &str); 27] = [(Overlay::None, "Нет"), (Overlay::Traffic, "Загруженность дорог"), (Overlay::Zones, "Зоны"), (Overlay::Power, "Электричество"), (Overlay::Water, "Водоснабжение"),
    (Overlay::WaterPol, "Загрязнение воды"), (Overlay::Air, "Загрязнение воздуха"), (Overlay::Ground, "Загрязнение почвы"), (Overlay::Noise, "Шум"), (Overlay::LandValue, "Стоимость земли"), (Overlay::Wind, "Ветер"),
    (Overlay::Resources, "Природные ресурсы"), (Overlay::Edu, "Образование жителей"), (Overlay::Happy, "Счастье"), (Overlay::Health, "Покрытие: здоровье"), (Overlay::Police, "Покрытие: полиция"), (Overlay::Fire, "Покрытие: пожарные"),
    (Overlay::Garbage, "Покрытие: мусор"), (Overlay::Post, "Покрытие: почта"), (Overlay::Telecom, "Покрытие: связь"), (Overlay::EduCov, "Покрытие: школы"), (Overlay::Park, "Покрытие: досуг"), (Overlay::Death, "Покрытие: ритуальные"),
    (Overlay::Districts, "Районы"), (Overlay::Pop, "Плотность населения"), (Overlay::Construction, "Стройки"), (Overlay::Groundwater, "Грунтовые воды")];
fn cov_idx(o: Overlay) -> Option<usize> { Some(match o { Overlay::Health => 0, Overlay::Death => 1, Overlay::Police => 2, Overlay::Fire => 3, Overlay::Garbage => 4, Overlay::Post => 5, Overlay::Telecom => 6, Overlay::EduCov => 8, Overlay::Park => 9, _ => return None }) }
/// тепловая шкала: зелёный → жёлтый → красный
pub fn heat(t: f32) -> [f32; 4] { let t = clamp(t, 0., 1.); if t < 0.5 { mix(rgb([60, 170, 80]), rgb([240, 210, 60]), t * 2.) } else { mix(rgb([240, 210, 60]), rgb([210, 50, 40]), (t - 0.5) * 2.) } }
pub fn good(t: f32) -> [f32; 4] { heat(1. - t) }

pub fn terrain_mesh(w: &World, ov: Overlay, season: u8, snow: f32) -> MB { let t = &w.ter; let mut m = MB::default(); let n = N;
    let grass = match season { 0 => [120, 130, 95], 1 => [110, 160, 80], 2 => [95, 150, 70], _ => [150, 140, 80] };
    for j in 0..n { for i in 0..n { let k = j * n + i; let x = (i as f32 + 0.5) * CS; let y = (j as f32 + 0.5) * CS; let h = t.h[k];
        let mut c = if t.d[k] > 0.2 { rgb([60, 80, 90]) } else if h > 70. { rgb([140, 135, 120]) } else { rgb(grass) };
        if t.trees[k] > 30 { c = mix(c, rgb([50, 95, 50]), (t.trees[k] as f32 / 255.).min(0.8)); }
        if snow > 0.05 && t.d[k] < 0.2 { c = mix(c, rgb([240, 244, 250]), snow); }
        let owned = w.settings.unlock_all || w.tiles[sim::zoning::tile_of(x, y)]; if !owned { c = shade(c, 0.72); }
        let ov_c: Option<[f32; 4]> = match ov { Overlay::WaterPol => if t.d[k] > 0.05 { Some(heat(t.wpol[k])) } else { None }, Overlay::Air => if t.apol[k] > 0.01 { Some(heat(t.apol[k] / 0.5)) } else { None }, Overlay::Ground => if t.gpol[k] > 0.01 { Some(heat(t.gpol[k] / 0.4)) } else { None },
            Overlay::Noise => if t.noise[k] > 0.02 { Some(heat(t.noise[k] / 1.)) } else { None }, Overlay::LandValue => Some(heat(t.lv[k])), Overlay::Groundwater => Some(mix(rgb([200, 180, 140]), rgb([40, 110, 210]), t.gw[k])),
            Overlay::Resources => { let v = [(t.oil[k], [30, 30, 30]), (t.ore[k], [170, 90, 50]), (t.fertile[k], [200, 190, 60]), (t.forest[k], [30, 120, 40])].into_iter().fold((0.05f32, None), |a, (v, col)| if v > a.0 { (v, Some(col)) } else { a });
                v.1.map(|col| mix(c, rgb(col), clamp(v.0 * 1.5, 0.2, 0.9))) }
            Overlay::Districts => { let d = t.district[k]; w.districts.get(&d).map(|dd| mix(c, rgb(dd.color), 0.5)) } _ => None };
        if let Some(o) = ov_c { c = mix(c, o, 0.75); }
        m.v([x, h, y], [0., 1., 0.], c); } }
    // нормали
    for j in 0..n { for i in 0..n { let k = j * n + i; let hl = t.h[j * n + i.saturating_sub(1)]; let hr = t.h[j * n + (i + 1).min(n - 1)]; let hd = t.h[j.saturating_sub(1) * n + i]; let hu = t.h[(j + 1).min(n - 1) * n + i];
        m.nor[k] = bevy::math::Vec3::new(hl - hr, 2. * CS, hd - hu).normalize().to_array(); } }
    for j in 0..n - 1 { for i in 0..n - 1 { let a = (j * n + i) as u32; let b = a + 1; let c = a + n as u32; let d = c + 1; m.idx.extend([a, c, b, b, c, d]); } }
    m }
pub fn water_mesh(w: &World) -> MB { let t = &w.ter; let mut m = MB::default(); let n = N;
    for j in 0..n { for i in 0..n { let k = j * n + i; if t.d[k] < 0.08 { continue; } let x0 = i as f32 * CS; let y0 = j as f32 * CS; let hh = t.h[k] + t.d[k];
        let c = mix(rgba([30, 110, 210], 0.8), rgba([110, 100, 60], 0.85), clamp(t.wpol[k] * 2., 0., 1.));
        m.quad([x0, hh, y0], [x0 + CS, hh, y0], [x0 + CS, hh, y0 + CS], [x0, hh, y0 + CS], c); } } m }

fn road_color(w: &World, s: &Seg, ov: Overlay) -> [f32; 4] { let d = s.d(); let base = rgb(d.color);
    match s.state { SegState::Plan => return rgba([150, 190, 230], 0.9), SegState::Build => return rgb([220, 150, 60]), _ => {} }
    match ov { Overlay::Traffic if d.net == Net::Road => { let l0 = w.link_state.get(&(s.id * 2)).map(|x| x.avg).unwrap_or(0.); let l1 = w.link_state.get(&(s.id * 2 + 1)).map(|x| x.avg).unwrap_or(0.);
            let cap = s.len * (d.lanes[0] + d.lanes[1]).max(1) as f32 / 7.5; heat((l0 + l1) / cap.max(1.) * 2.5) }
        Overlay::Power | Overlay::Water => if s.up.contains(&Upgrade::Utility) && !s.util_off { rgb([80, 140, 220]) } else { shade(base, 0.6) },
        o if cov_idx(o).is_some() => w.cov.get(cov_idx(o).unwrap()).and_then(|c| c.get(&s.id)).map(|v| good(*v)).unwrap_or(rgb([120, 120, 120])),
        _ => if s.cond < 0.4 { mix(base, rgb([120, 100, 80]), 0.4) } else { base } } }
/// дороги: полотно, разметка, улучшения, опоры мостов, ЛЭП
pub fn roads_mesh(w: &World, ov: Overlay, show_tunnels: bool, night: bool) -> (MB, MB) { let mut m = MB::default(); let mut lights = MB::default(); let style = w.settings.style.d();
    for s in w.segs.values() { let d = s.d(); if s.pts.len() < 2 { continue; }
        let tunnel_all = s.f_tunnel > 0.6; if tunnel_all && !show_tunnels { // тоннель/метро: пунктир на поверхности
            let col = rgba(d.color, 0.8); for i in (0..s.pts.len() - 1).step_by(2) { let g0 = w.ter.ground(s.pts[i][0], s.pts[i][1]) + 0.6; let g1 = w.ter.ground(s.pts[i + 1][0], s.pts[i + 1][1]) + 0.6;
                m.ribbon(&s.pts[i..i + 2], &[g0, g1], 2.5, 0., 0., &|_| col); } continue; }
        if d.net == Net::Power { for (i, p) in s.pts.iter().enumerate() { if i % 8 == 0 || i == s.pts.len() - 1 { let g = w.ter.ground(p[0], p[1]); m.bx([p[0], g + 9., p[1]], [0.6, 9., 0.6], [1., 0.], rgb([150, 150, 150])); } }
            let z: Vec<f32> = s.pts.iter().map(|p| w.ter.ground(p[0], p[1]) + 17.).collect(); m.ribbon(&s.pts, &z, 0.4, 0., 0., &|_| rgb(if s.state == SegState::Open { [60, 60, 60] } else { [150, 190, 230] })); continue; }
        let col = road_color(w, s, ov); let works = s.state == SegState::Works; let hw = d.width / 2.;
        let kinds = &s.kind; let z: Vec<f32> = s.z.iter().enumerate().map(|(i, z)| if kinds[i] == PtKind::Tunnel && !show_tunnels { w.ter.ground(s.pts[i][0], s.pts[i][1]) + 0.3 } else { *z }).collect();
        m.ribbon(&s.pts, &z, d.width, 0., 0.35, &|i| if works && (i / 2) % 2 == 0 { rgb([230, 130, 30]) } else if kinds[i] == PtKind::Tunnel && !show_tunnels { rgba([40, 40, 50], 0.9) } else { col });
        // тротуары
        if s.up.contains(&Upgrade::Sidewalk) && d.net == Net::Road { for side in [-1., 1.] { m.ribbon(&s.pts, &z, 2., side * (hw - 1.), 0.45, &|_| rgb([180, 178, 170])); } }
        // разметка
        if d.paved && d.net == Net::Road && s.state == SegState::Open { if d.lanes[1] > 0 { let cc = rgb(style.center_line); m.ribbon(&s.pts, &z, if d.lanes[0] >= 3 { 2.0 } else { 0.25 }, 0., 0.5, &|i| if d.lanes[0] >= 3 { rgb([110, 140, 90]) } else if i % 2 == 0 { cc } else { col }); }
            for lane in 1..d.lanes[0] { let off = hw * lane as f32 / d.lanes[0] as f32 * if d.lanes[1] > 0 { 1. } else { 2. } - if d.lanes[1] > 0 { 0. } else { hw }; for sgn in if d.lanes[1] > 0 { vec![-1., 1.] } else { vec![1.] } { m.ribbon(&s.pts, &z, 0.18, off * sgn, 0.5, &|i| if i % 2 == 0 { rgb([235, 235, 235]) } else { col }); } } }
        if d.net == Net::Rail || d.net == Net::Metro { for side in [-1., 1.] { m.ribbon(&s.pts, &z, 0.3, side * 1.6, 0.55, &|_| rgb([90, 90, 95])); } }
        if s.up.contains(&Upgrade::Tram) { for side in [-1., 1.] { for r in [-0.7, 0.7] { m.ribbon(&s.pts, &z, 0.15, side * hw * 0.5 + r, 0.52, &|_| rgb([70, 70, 75])); } } }
        if s.up.contains(&Upgrade::BusLane) { for side in [-1., 1.] { m.ribbon(&s.pts, &z, 2.6, side * (hw - 3.6), 0.48, &|_| rgb([170, 60, 50])); } }
        if s.up.contains(&Upgrade::BikeLane) { for side in [-1., 1.] { m.ribbon(&s.pts, &z, 1.4, side * (hw - 2.3), 0.49, &|_| rgb([70, 150, 80])); } }
        if s.up.contains(&Upgrade::Parking) { for side in [-1., 1.] { m.ribbon(&s.pts, &z, 2.2, side * (hw + 1.1), 0.4, &|i| if i % 2 == 0 { rgb([120, 120, 125]) } else { rgb([150, 150, 150]) }); } }
        if s.up.contains(&Upgrade::Trees) { for (i, p) in s.pts.iter().enumerate().step_by(2) { for side in [-1f32, 1.] { let dd = sim::roads::seg_dir(s, i as f32 / (s.pts.len() - 1) as f32); let q = [p[0] - dd[1] * side * (hw + 1.5), p[1] + dd[0] * side * (hw + 1.5)];
            m.bx([q[0], z[i] + 3., q[1]], [1.6, 2.2, 1.6], [1., 0.], rgb([60, 120, 60])); } } }
        if s.up.contains(&Upgrade::Barrier) { for side in [-1., 1.] { let zz: Vec<f32> = z.iter().map(|v| v + 1.8).collect(); m.ribbon(&s.pts, &zz, 0.3, side * (hw + 0.4), 0., &|_| rgb([130, 135, 140]));
            for (i, p) in s.pts.iter().enumerate() { let _ = (i, p); } } }
        // опоры мостов и эстакад
        for (i, p) in s.pts.iter().enumerate() { if i % 5 == 2 && matches!(kinds[i], PtKind::Bridge | PtKind::BridgeWater) { let g = w.ter.ground(p[0], p[1]); let h = (z[i] - g).max(0.); m.bx([p[0], g + h / 2., p[1]], [1.2, h / 2., d.width * 0.35], [1., 0.], rgb([150, 145, 140])); } }
        // уличные фонари ночью
        if night && d.net == Net::Road && d.paved && s.state == SegState::Open { for (i, p) in s.pts.iter().enumerate().step_by(4) { let dd = sim::roads::seg_dir(s, i as f32 / (s.pts.len() - 1) as f32); let q = [p[0] - dd[1] * (hw + 0.5), p[1] + dd[0] * (hw + 0.5)];
            lights.bx([q[0], z[i] + 6., q[1]], [0.6, 0.3, 0.6], [1., 0.], [1., 0.85, 0.5, 1.]); lights.disc([q[0], z[i] + 0.6, q[1]], 4., [0.5, 0.42, 0.22, 0.18]); } } }
    for n in w.nodes.values() { let segs: Vec<&Seg> = n.segs.iter().filter_map(|s| w.segs.get(s)).collect(); if segs.len() < 2 { continue; } let s0 = segs[0]; let d = s0.d(); if d.net == Net::Power || s0.f_tunnel > 0.6 { continue; }
        let r = segs.iter().map(|s| s.d().width).fold(0., f32::max) / 2.; let col = road_color(w, s0, ov); m.disc([n.x, n.z + 0.38, n.y], r * 1.05, col);
        if let Some(sg) = &n.signal { let c = if sg.all_red > 0. { [1., 0.1, 0.1, 1.] } else if sg.cur % 2 == 0 { [0.1, 0.9, 0.2, 1.] } else { [1., 0.6, 0.1, 1.] }; m.bx([n.x + r, n.z + 5., n.y + r], [0.4, 0.8, 0.4], [1., 0.], c); } }
    (m, lights) }

/// контур здания (без двора): участок, сжатый по доле застройки
pub fn footprint(b: &Building) -> Vec<[f32; 2]> { let k = match b.zone { Some(z) if b.temp.is_none() => z.d().cover.sqrt(), Some(_) => 0.6, None => 0.96 };
    let c = [b.x, b.y]; let mut p: Vec<[f32; 2]> = b.poly.iter().map(|q| [c[0] + (q[0] - c[0]) * k, c[1] + (q[1] - c[1]) * k]).collect();
    if b.zone.is_some() && b.poly.len() == 4 { // ближе к улице
        let f = [(b.poly[0][0] + b.poly[1][0]) / 2. - c[0], (b.poly[0][1] + b.poly[1][1]) / 2. - c[1]]; let sh = (1. - k) * 0.7; for q in p.iter_mut() { q[0] += f[0] * sh; q[1] += f[1] * sh; } }
    p }
fn cat_color(c: Cat) -> [u8; 3] { match c { Cat::Power => [200, 170, 80], Cat::Water => [90, 150, 200], Cat::Health => [235, 235, 240], Cat::Death => [110, 110, 120], Cat::Police => [70, 100, 170], Cat::Fire => [190, 70, 60],
    Cat::Garbage => [130, 120, 90], Cat::Post => [220, 190, 80], Cat::Telecom => [170, 170, 190], Cat::Maint => [220, 140, 60], Cat::Edu => [200, 160, 120], Cat::Park => [90, 160, 90], Cat::Transport => [150, 160, 170],
    Cat::Freight => [150, 120, 100], Cat::Extract => [120, 100, 80], Cat::Process => [140, 130, 120], Cat::Landmark => [210, 200, 220], _ => [190, 185, 175] } }
pub fn building_color(w: &World, b: &Building, ov: Overlay) -> Option<[f32; 4]> { Some(match ov {
    Overlay::Power => if b.power { rgb([80, 200, 90]) } else { rgb([220, 60, 50]) }, Overlay::Water => if !b.water { rgb([220, 60, 50]) } else if b.water_q < 0.7 { rgb([220, 180, 60]) } else { rgb([70, 140, 220]) },
    Overlay::Edu => { let p = if b.residents.is_empty() { &b.workers } else { &b.residents }; if p.is_empty() { return None; } let e = p.iter().filter_map(|i| w.citizens.get(i)).map(|c| c.edu as f32).sum::<f32>() / p.len() as f32; mix(rgb([220, 220, 200]), rgb([60, 60, 200]), e / 4.) }
    Overlay::Happy => { if b.residents.is_empty() { return None; } let h = b.residents.iter().filter_map(|i| w.citizens.get(i)).map(|c| c.happy).sum::<f32>() / b.residents.len() as f32; good(h) }
    Overlay::Pop => { let n = (b.residents.len() + b.workers.len()) as f32 / (b.area / 100.).max(1.); heat(n / 4.) }
    Overlay::Zones => match b.zone { Some(z) => rgb(z.d().color), None => return None },
    o if cov_idx(o).is_some() => good(b.cov[cov_idx(o).unwrap()]), _ => return None }) }
/// здания: стадии стройки, стили, огни в окнах ночью
pub fn buildings_mesh(w: &World, ov: Overlay, night: bool) -> (MB, MB) { let mut m = MB::default(); let mut win = MB::default();
    for b in w.buildings.values() { let fp = footprint(b); let g = b.poly.iter().map(|p| w.ter.ground(p[0], p[1])).fold(f32::MAX, f32::min).min(w.ter.ground(b.x, b.y)); let g = if g < -100. { 0. } else { g };
        let d = w.bdef(b); let floor_h = if b.temp.is_some() { 2.7 } else { 3.3 }; let full = (b.floors.max(1) as f32) * floor_h;
        let mut wall = match d { Some(d) => rgb(cat_color(d.cat)), None => rgb(b.wall) }; let mut roof = rgb(b.roof);
        if let Some(c) = building_color(w, b, ov) { wall = c; roof = shade(c, 0.8); }
        let prog = b.project.and_then(|p| w.projects.get(&p)).map(sim::construction::progress).unwrap_or(1.) as f32;
        match b.st() {
            BState::Plan => { let gm = b.poly.iter().map(|p| w.ter.ground(p[0], p[1])).fold(f32::MIN, f32::max); m.prism(&b.poly, gm + 0.2, gm + 0.5, rgba([150, 190, 230], 0.6), rgba([150, 190, 230], 0.6)); continue; }
            BState::Build => { let h = (full * prog).max(0.6); m.prism(&b.poly, g + 0.1, g + 0.3, rgb([150, 130, 100]), rgb([150, 130, 100]));
                m.prism(&fp, g, g + h, mix(rgb([170, 170, 170]), wall, prog * 0.7), rgb([200, 120, 40])); // каркас и леса
                let c = fp[0]; m.bx([c[0], g + full * 0.6 + 4., c[1]], [0.5, full * 0.3 + 4., 0.5], [1., 0.], rgb([230, 180, 30])); continue; } // кран
            BState::Debris => { m.prism(&fp, g, g + 1.5, rgb([120, 100, 80]), rgb([100, 85, 70])); continue; }
            BState::Demolish => { let h = full * (1. - prog * 0.8).max(0.2); m.prism(&fp, g, g + h, shade(wall, 0.7), rgb([120, 100, 80])); continue; }
            BState::Evict => { wall = mix(wall, rgb([220, 120, 100]), 0.35); } _ => {} }
        if b.burning { roof = rgb([255, 90, 20]); }
        if b.historic { roof = mix(roof, rgb([210, 170, 60]), 0.6); }
        let id = d.map(|d| d.id.as_str()).unwrap_or("");
        match id {
            "park" | "bigpark" | "plaza" | "sports" | "cemetery" => { m.prism(&b.poly, g, g + 0.4, rgb(if id == "plaza" { [200, 190, 170] } else if id == "sports" { [170, 90, 70] } else { [90, 150, 80] }), rgb(if id == "plaza" { [200, 190, 170] } else if id == "sports" { [170, 90, 70] } else if id == "cemetery" { [110, 130, 100] } else { [100, 165, 85] }));
                for (k, p) in b.poly.iter().enumerate() { let q = [b.x + (p[0] - b.x) * 0.6, b.y + (p[1] - b.y) * 0.6]; if id != "plaza" && id != "sports" { m.bx([q[0], g + 4., q[1]], [2.5, 3.5, 2.5], [1., 0.], rgb([50, 110, 50])); } let _ = k; } }
            "parking" => m.prism(&b.poly, g, g + 0.3, rgb([110, 110, 115]), rgb([120, 120, 125])),
            "wind" => { m.bx([b.x, g + 20., b.y], [0.8, 20., 0.8], [1., 0.], rgb([235, 235, 235])); m.bx([b.x, g + 40., b.y + 1.], [0.4, 12., 0.4], [1., 0.], rgb([240, 240, 240])); }
            "tvtower" => { m.bx([b.x, g + 90., b.y], [3., 90., 3.], [1., 0.], rgb([220, 220, 225])); m.bx([b.x, g + 140., b.y], [8., 5., 8.], [1., 0.], rgb([180, 60, 60])); }
            "stadium" => { m.prism(&fp, g, g + 14., wall, rgb([80, 160, 80])); }
            "landfill" => m.prism(&b.poly, g, g + 1. + b.stored / 6000., rgb([140, 125, 95]), rgb([130, 115, 85])),
            _ => { // обычное здание: стены, крыша (скатная у низких), окна ночью
                let pitched = b.zone.is_some() && b.floors <= 3 && b.style.map(|s| s.d().pitched).unwrap_or(0.5) > 0.5 && fp.len() == 4;
                m.prism(&fp, g, g + full, wall, roof);
                if pitched { let (a, bb, c, dd) = (fp[0], fp[1], fp[2], fp[3]); let rh = 3.; let m1 = [(a[0] + dd[0]) / 2., (a[1] + dd[1]) / 2.]; let m2 = [(bb[0] + c[0]) / 2., (bb[1] + c[1]) / 2.]; let top = g + full;
                    m.quad([a[0], top, a[1]], [bb[0], top, bb[1]], [m2[0], top + rh, m2[1]], [m1[0], top + rh, m1[1]], roof); m.quad([dd[0], top, dd[1]], [c[0], top, c[1]], [m2[0], top + rh, m2[1]], [m1[0], top + rh, m1[1]], shade(roof, 0.85)); }
                if night && b.open() && (b.residents.len() + b.workers.len()) > 0 { let lit = if b.zkind() == Some(ZKind::Res) || b.zkind() == Some(ZKind::Mix) { 0.8 } else { 0.25 }; let fl = b.floors.min(40);
                    for f in 0..fl { if ((b.id as usize * 31 + f as usize * 7) % 10) as f32 / 10. > lit { continue; } let y = g + f as f32 * floor_h + 1.2; let n = fp.len();
                        for i in 0..n { let (p, q) = (fp[i], fp[(i + 1) % n]); let o = 0.15; let c = [(p[0] + q[0]) / 2. - b.x, (p[1] + q[1]) / 2. - b.y]; let l = (c[0] * c[0] + c[1] * c[1]).sqrt().max(0.1); let (ox, oy) = (c[0] / l * o, c[1] / l * o);
                            win.quad([p[0] + ox, y, p[1] + oy], [q[0] + ox, y, q[1] + oy], [q[0] + ox, y + 1.2, q[1] + oy], [p[0] + ox, y + 1.2, p[1] + oy], [1., 0.85, 0.45, 1.]); } } } } }
    }
    (m, win) }
/// клетки зонирования (когда включён инструмент зон или инфовид зон)
pub fn cells_mesh(w: &World) -> MB { let mut m = MB::default();
    for c in &w.cells { if c.b.is_some() { continue; } let col = match c.zone { Some(z) => rgba(z.d().color, 0.75), None => rgba([230, 230, 230], 0.25) }; let g = w.ter.ground(c.c[0], c.c[1]) + 0.45; let k = 0.88;
        let p: Vec<[f32; 2]> = c.poly.iter().map(|q| [c.c[0] + (q[0] - c.c[0]) * k, c.c[1] + (q[1] - c.c[1]) * k]).collect(); m.quad([p[0][0], g, p[0][1]], [p[1][0], g, p[1][1]], [p[2][0], g, p[2][1]], [p[3][0], g, p[3][1]], col); } m }
/// машины, паромы, пешеходы, деревья — динамические меши
pub fn vehicles_mesh(w: &World, blink: bool, selected: Option<Id>) -> MB { let mut m = MB::default();
    for v in w.vehicles.values() { let Some((x, y, z, d)) = sim::traffic::vehicle_pos(w, v) else { continue }; if !v.driving { continue; }
        let (l, wd, h) = match v.cls { VCls::Bus => (6., 1.3, 1.6), VCls::Tram => (14., 1.3, 1.7), VCls::Metro | VCls::Train => (40., 1.5, 2.), VCls::Truck => (5., 1.2, 1.7), VCls::Service => (2.8, 1.0, 1.3), _ => (2.2, 0.9, 0.8) };
        let s = w.segs.get(&(v.path[v.pi] >> 1)); let tun = s.is_some_and(|s| s.f_tunnel > 0.6); if tun && v.cls == VCls::Metro { continue; }
        let c = rgb(v.color); m.bx([x, z + 0.4 + h, y], [l, h, wd], d, c);
        if v.emergency { m.bx([x, z + 0.4 + h * 2. + 0.25, y], [0.6, 0.25, wd * 0.8], d, if blink { [1., 0., 0., 1.] } else { [0., 0.2, 1., 1.] }); }
        if Some(v.id) == selected { m.bx([x, z + h * 2. + 4., y], [1., 1., 1.], d, [1., 1., 0., 1.]); } }
    for f in w.ferries.values() { let g = w.ter.ground(f.x, f.y) + w.ter.water(f.x, f.y); m.bx([f.x, g + 1.5, f.y], [12., 1.5, 4.], [1., 0.], rgb([240, 240, 245])); }
    // самолёты над аэропортом
    for b in w.buildings.values() { if b.is("airport") && b.open() { let t = (w.time * 0.5) as f32 % 600.; m.bx([b.x - 300. + t, 80. + t * 0.2, b.y], [18., 2., 16.], [1., 0.], rgb([230, 230, 240])); } }
    m }
pub fn people_mesh(w: &World, selected: Option<Id>) -> MB { let mut m = MB::default(); let mut n = 0;
    for c in w.citizens.values() { if c.trip.is_none() && Some(c.id) != selected { continue; } let Some((p, inv)) = sim::trips::citizen_pos(w, c) else { continue }; if inv.is_some() && Some(c.id) != selected { continue; }
        let g = w.ter.ground(p[0], p[1]); let col = if Some(c.id) == selected { [1., 1., 0., 1.] } else if c.tourist { rgb([230, 120, 200]) } else { rgb([240, 220, 190]) };
        let s = if Some(c.id) == selected { 2.5 } else { 0.7 }; m.bx([p[0], g + 1. + s, p[1]], [s, s * 1.5, s], [1., 0.], col); n += 1; if n > 4000 { break; } } m }
pub fn trees_mesh(w: &World, season: u8, snow: f32) -> MB { let mut m = MB::default(); let t = &w.ter; let leaf = match season { 0 => [70, 90, 70], 3 => [170, 120, 50], _ => [55, 120, 55] }; let leaf = if snow > 0.4 { mix(rgb(leaf), rgb([230, 235, 240]), 0.5) } else { rgb(leaf) };
    for j in 0..N { for i in 0..N { let k = j * N + i; let n = t.trees[k] / 70; if n == 0 || t.d[k] > 0.1 { continue; }
        for q in 0..n { let hsh = ((k * 2654435761usize + q as usize * 97) % 1000) as f32 / 1000.; let x = (i as f32 + 0.2 + hsh * 0.6) * CS; let y = (j as f32 + 0.2 + ((hsh * 7.3) % 1.) * 0.6) * CS;
            let blocked = w.buildings.values().any(|b| (b.x - x).abs() < 30. && (b.y - y).abs() < 30. && point_in_poly([x, y], &b.poly)); if blocked { continue; }
            let g = t.ground(x, y); let h = 5. + hsh * 5.; m.bx([x, g + h * 0.5, y], [0.4, h * 0.5, 0.4], [1., 0.], rgb([90, 70, 50])); m.bx([x, g + h, y], [2.2, h * 0.45, 2.2], [1., 0.], leaf); } } } m }
pub fn wind_mesh(w: &World) -> MB { let mut m = MB::default(); let d = [w.env.wind_dir.cos(), w.env.wind_dir.sin()]; let l = 10. + w.env.wind_speed * 3.;
    for j in (8..N).step_by(16) { for i in (8..N).step_by(16) { let x = i as f32 * CS; let y = j as f32 * CS; let g = w.ter.ground(x, y) + 20.; m.bx([x, g, y], [l, 1., 1.5], d, [0.9, 0.9, 1., 1.]); m.bx([x + d[0] * l, g, y + d[1] * l], [3., 1.2, 3.], d, [1., 0.4, 0.3, 1.]); } } m }
pub fn precipitation_mesh(w: &World, center: [f32; 2], t: f32) -> MB { let mut m = MB::default(); let snow = w.env.weather == Weather::Snow; let rain = matches!(w.env.weather, Weather::Rain | Weather::Storm); if !snow && !rain { return m; }
    let n = if w.env.weather == Weather::Storm { 1400 } else { 800 }; let g = w.ter.ground(center[0], center[1]);
    for i in 0..n { let hs = |k: u64| { let mut z = (i as u64).wrapping_mul(0x9E3779B97F4A7C15).wrapping_add(k); z = (z ^ (z >> 30)).wrapping_mul(0xBF58476D1CE4E5B9); ((z ^ (z >> 27)) % 1000) as f32 / 1000. }; let h = hs(1); let h2 = hs(7); let x = center[0] + (h - 0.5) * 600.; let y = center[1] + (h2 - 0.5) * 600.;
        let fall = if snow { 8. } else { 60. }; let z = g + 150. - ((t * fall + h * 150.) % 150.);
        if snow { m.bx([x, z, y], [0.5, 0.5, 0.5], [1., 0.], [1., 1., 1., 1.]); } else { m.bx([x, z, y], [0.08, 2., 0.08], [1., 0.], [0.7, 0.75, 0.9, 0.6]); } } m }
pub fn segment_center(s: &Seg) -> [f32; 3] { seg_point(s, 0.5) }
