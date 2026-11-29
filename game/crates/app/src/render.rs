//! Построение мешей мира: рельеф, вода, дороги (мосты, опоры, тоннели), здания (стадии стройки,
//! стили), машины, люди, инфовиды, подсветка ночью, снег и дождь.
use crate::meshbuf::*;
use sim::defs::*;
use sim::model::*;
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

// палитра прототипа: светлая «картографическая» земля, клетки зон, вода
pub const SKY: [u8; 3] = [223, 231, 234]; pub const ZONE_CELL: [u8; 3] = [181, 216, 164]; pub const ROAD: [u8; 3] = [90, 95, 102]; pub const LINE: [u8; 3] = [242, 242, 242];
/// земля в цветах карты прототипа; свет подобран так, что ровная земля на солнце даёт ровно цвет карты,
/// склоны оттеняются по нормалям, а дома и деревья отбрасывают тени
/// высоты рельефа для отрисовки: под дорогами земля подрезается или подсыпается до полотна (выемки и
/// насыпи), иначе на косогоре плоская лента дороги наполовину уходила в склон. Мосты и тоннели не трогаем
pub fn graded_heights(w: &World) -> Vec<f32> { let t = &w.ter; let n = N; let mut h = t.h.clone(); let mut best = vec![f32::MAX; n * n];
    // до inner — земля ровно под полотном; дальше до reach — откосы 1:2.5, чтобы треугольник сетки 16 м
    // с вершиной на склоне не «протыкал» край дороги
    for s in w.segs.values() { let d = s.d(); if d.net == Net::Power || s.f_tunnel > 0.6 || s.pts.len() < 2 || s.z.len() != s.pts.len() { continue; } let inner = d.width / 2. + CS * 0.6; let reach = d.width / 2. + CS * 1.5;
        for i in 0..s.pts.len() - 1 { if s.kind[i] != PtKind::Ground || s.kind[i + 1] != PtKind::Ground { continue; } let (a, b) = (s.pts[i], s.pts[i + 1]);
            let (i0, i1) = (((a[0].min(b[0]) - reach) / CS - 0.5).floor().max(0.) as usize, (((a[0].max(b[0]) + reach) / CS - 0.5).ceil().max(0.) as usize).min(n - 1));
            let (j0, j1) = (((a[1].min(b[1]) - reach) / CS - 0.5).floor().max(0.) as usize, (((a[1].max(b[1]) + reach) / CS - 0.5).ceil().max(0.) as usize).min(n - 1));
            for j in j0..=j1 { for ii in i0..=i1 { let k = j * n + ii; let p = [(ii as f32 + 0.5) * CS, (j as f32 + 0.5) * CS]; let (dd, tt) = seg_point_dist(p, a, b);
                if dd >= reach || dd >= best[k] { continue; } let road = s.z[i] + (s.z[i + 1] - s.z[i]) * tt - 0.15; let slack = (dd - inner).max(0.) * 0.4;
                if (t.h[k] - road).abs() < 4. + slack { best[k] = dd; h[k] = t.h[k].clamp(road - slack, road + slack); } } } } }
    h }
pub fn terrain_mesh(w: &World, ov: Overlay, season: u8, snow: f32) -> MB { let t = &w.ter; let mut m = MB::default(); let n = N; let gh = graded_heights(w);
    let base = match season { 0 => [226, 224, 214], 1 => [228, 226, 200], 2 => [232, 224, 196], _ => [232, 218, 192] };
    for j in 0..n { for i in 0..n { let k = j * n + i; let x = (i as f32 + 0.5) * CS; let y = (j as f32 + 0.5) * CS; let h = gh[k];
        let hl = gh[j * n + i.saturating_sub(1)]; let hr = gh[j * n + (i + 1).min(n - 1)]; let hd = gh[j.saturating_sub(1) * n + i]; let hu = gh[(j + 1).min(n - 1) * n + i];
        let nor = bevy::math::Vec3::new(hl - hr, 2. * CS, hd - hu).normalize();
        let mut c = rgb(base);
        if t.d[k] > 0.2 { c = rgb([196, 186, 160]); } // берег/дно под водой
        if t.trees[k] > 30 { c = mix(c, rgb([196, 208, 170]), (t.trees[k] as f32 / 200.).min(0.7)); } // под лесом — зелёный подлесок
        if h > 70. { c = mix(c, rgb([214, 208, 196]), 0.5); }
        if snow > 0.05 && t.d[k] < 0.2 { c = mix(c, rgb([246, 248, 252]), snow); }
        let owned = w.settings.unlock_all || w.tiles[sim::zoning::tile_of(x, y)]; if !owned { c = mix(c, rgb([200, 196, 184]), 0.45); }
        let ov_c: Option<[f32; 4]> = match ov { Overlay::WaterPol => if t.d[k] > 0.05 { Some(heat(t.wpol[k])) } else { None }, Overlay::Air => if t.apol[k] > 0.01 { Some(heat(t.apol[k] / 0.5)) } else { None }, Overlay::Ground => if t.gpol[k] > 0.01 { Some(heat(t.gpol[k] / 0.4)) } else { None },
            Overlay::Noise => if t.noise[k] > 0.02 { Some(heat(t.noise[k] / 1.)) } else { None }, Overlay::LandValue => Some(heat(t.lv[k])), Overlay::Groundwater => Some(mix(rgb([220, 200, 160]), rgb([60, 130, 220]), t.gw[k])),
            Overlay::Resources => { let v = [(t.oil[k], [30, 30, 30]), (t.ore[k], [170, 90, 50]), (t.fertile[k], [200, 190, 60]), (t.forest[k], [30, 120, 40])].into_iter().fold((0.05f32, None), |a, (v, col)| if v > a.0 { (v, Some(col)) } else { a });
                v.1.map(|col| mix(c, rgb(col), clamp(v.0 * 1.5, 0.2, 0.9))) }
            Overlay::Districts => { let d = t.district[k]; w.districts.get(&d).map(|dd| mix(c, rgb(dd.color), 0.5)) } _ => None };
        if let Some(o) = ov_c { c = mix(c, o, 0.7); }
        m.v([x, h, y], nor.to_array(), c); } }
    for j in 0..n - 1 { for i in 0..n - 1 { let a = (j * n + i) as u32; let b = a + 1; let c = a + n as u32; let d = c + 1; m.idx.extend([a, c, b, b, c, d]); } }
    m }
fn water_color(t: &sim::terrain::Terrain, k: usize) -> [f32; 4] { let deep = clamp(t.d[k] / 6., 0., 1.);
    mix(mix(rgba([150, 196, 222], 0.85), rgba([96, 150, 196], 0.9), deep), rgba([140, 130, 90], 0.9), clamp(t.wpol[k] * 2., 0., 1.)) }
/// вода — сплошная поверхность по тем же вершинам, что и рельеф. Сухим вершинам у кромки даём уровень
/// соседней воды, но чуть ниже земли: поверхность уходит под берег, и линия берега ложится между
/// вершинами по рельефу — плавно, без «ступенек» по клеткам
pub fn water_mesh(w: &World) -> MB { let t = &w.ter; let mut m = MB::default(); let n = N; let wet = |k: usize| t.d[k] >= 0.08;
    let mut raw = vec![f32::NAN; n * n]; let mut lvl = vec![f32::NAN; n * n]; let mut col = vec![[0f32; 4]; n * n];
    for k in 0..n * n { if wet(k) { raw[k] = t.h[k] + t.d[k]; col[k] = water_color(t, k); } }
    // уровень сглажен по соседям 3×3: поверхность ровная, и кромка идёт по горизонтали рельефа, а не по клеткам.
    // У сухих вершин — тот же ровный уровень (под берегом его скрывает земля); если земля ниже — чуть под ней
    for j in 0..n { for i in 0..n { let k = j * n + i; let (mut s, mut c, mut cc) = (0f32, 0f32, [0f32; 4]);
        for dj in -1i32..=1 { for di in -1i32..=1 { let (ii, jj) = (i as i32 + di, j as i32 + dj); if ii < 0 || jj < 0 || ii >= n as i32 || jj >= n as i32 { continue; } let kk = jj as usize * n + ii as usize;
            if wet(kk) { s += raw[kk]; c += 1.; for q in 0..4 { cc[q] += col[kk][q]; } } } }
        if c == 0. { continue; } let avg = s / c; lvl[k] = if wet(k) { avg.max(t.h[k] + 0.05) } else { col[k] = [cc[0] / c, cc[1] / c, cc[2] / c, cc[3] / c]; avg.min(t.h[k] - 0.05) }; } }
    let mut vi = vec![u32::MAX; n * n]; let mut vert = |m: &mut MB, k: usize| -> u32 { if vi[k] == u32::MAX { let (i, j) = (k % n, k / n); vi[k] = m.v([(i as f32 + 0.5) * CS, lvl[k], (j as f32 + 0.5) * CS], [0., 1., 0.], col[k]); } vi[k] };
    for j in 0..n - 1 { for i in 0..n - 1 { let a = j * n + i; let (b, c, d) = (a + 1, a + n, a + n + 1);
        if !(wet(a) || wet(b) || wet(c) || wet(d)) { continue; } if [a, b, c, d].iter().any(|k| lvl[*k].is_nan()) { continue; }
        let (va, vb, vc, vd) = (vert(&mut m, a), vert(&mut m, b), vert(&mut m, c), vert(&mut m, d)); m.idx.extend([va, vc, vb, vb, vc, vd]); } }
    m }

fn road_color(w: &World, s: &Seg, ov: Overlay) -> [f32; 4] { let d = s.d(); let base = if d.paved && d.net == Net::Road { rgb(ROAD) } else { rgb(d.color) };
    match s.state { SegState::Plan => return rgb([176, 196, 214]), SegState::Build => return rgb([214, 170, 110]), _ => {} }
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
        if s.up.contains(&Upgrade::Sidewalk) && d.net == Net::Road { for side in [-1., 1.] { m.ribbon(&s.pts, &z, 2.2, side * (hw - 1.1), 0.45, &|_| rgb([204, 199, 188])); m.ribbon(&s.pts, &z, 0.25, side * (hw - 2.2), 0.47, &|_| rgb([236, 233, 226])); } }
        // разметка
        if d.paved && d.net == Net::Road && s.state == SegState::Open { if d.lanes[1] > 0 { let cc = rgb(style.center_line); m.ribbon(&s.pts, &z, if d.lanes[0] >= 3 { 2.0 } else { 0.3 }, 0., 0.5, &|i| if d.lanes[0] >= 3 { rgb([150, 176, 130]) } else if i % 2 == 0 { cc } else { col }); }
            for lane in 1..d.lanes[0] { let off = hw * lane as f32 / d.lanes[0] as f32 * if d.lanes[1] > 0 { 1. } else { 2. } - if d.lanes[1] > 0 { 0. } else { hw }; for sgn in if d.lanes[1] > 0 { vec![-1., 1.] } else { vec![1.] } { m.ribbon(&s.pts, &z, 0.22, off * sgn, 0.5, &|i| if i % 2 == 0 { rgb(LINE) } else { col }); } } }
        if d.net == Net::Rail || d.net == Net::Metro { for side in [-1., 1.] { m.ribbon(&s.pts, &z, 0.3, side * 1.6, 0.55, &|_| rgb([90, 90, 95])); } }
        if s.up.contains(&Upgrade::Tram) { for side in [-1., 1.] { for r in [-0.7, 0.7] { m.ribbon(&s.pts, &z, 0.15, side * hw * 0.5 + r, 0.52, &|_| rgb([70, 70, 75])); } } }
        if s.up.contains(&Upgrade::BusLane) { for side in [-1., 1.] { m.ribbon(&s.pts, &z, 2.6, side * (hw - 3.6), 0.48, &|_| rgb([170, 60, 50])); } }
        if s.up.contains(&Upgrade::BikeLane) { for side in [-1., 1.] { m.ribbon(&s.pts, &z, 1.4, side * (hw - 2.3), 0.49, &|_| rgb([70, 150, 80])); } }
        if s.up.contains(&Upgrade::Parking) { for side in [-1., 1.] { m.ribbon(&s.pts, &z, 2.2, side * (hw + 1.1), 0.4, &|i| if i % 2 == 0 { rgb([120, 120, 125]) } else { rgb([150, 150, 150]) }); } }
        if s.up.contains(&Upgrade::Trees) { for (i, p) in s.pts.iter().enumerate().step_by(2) { for side in [-1f32, 1.] { let dd = sim::roads::seg_dir(s, i as f32 / (s.pts.len() - 1) as f32); let q = [p[0] - dd[1] * side * (hw + 1.5), p[1] + dd[0] * side * (hw + 1.5)];
            tree(&mut m, [q[0], z[i], q[1]], 7., rgb([86, 140, 80])); } } }
        if s.up.contains(&Upgrade::Barrier) { for side in [-1., 1.] { let zz: Vec<f32> = z.iter().map(|v| v + 1.8).collect(); m.ribbon(&s.pts, &zz, 0.3, side * (hw + 0.4), 0., &|_| rgb([130, 135, 140]));
            for (i, p) in s.pts.iter().enumerate() { let _ = (i, p); } } }
        // опоры мостов и эстакад
        for (i, p) in s.pts.iter().enumerate() { if i % 5 == 2 && matches!(kinds[i], PtKind::Bridge | PtKind::BridgeWater) { let g = w.ter.ground(p[0], p[1]); let h = (z[i] - g).max(0.); m.bx([p[0], g + h / 2., p[1]], [1.2, h / 2., d.width * 0.35], [1., 0.], rgb([150, 145, 140])); } }
        // уличные фонари ночью
        if night && d.net == Net::Road && d.paved && s.state == SegState::Open { for (i, p) in s.pts.iter().enumerate().step_by(4) { let dd = sim::roads::seg_dir(s, i as f32 / (s.pts.len() - 1) as f32); let q = [p[0] - dd[1] * (hw + 0.5), p[1] + dd[0] * (hw + 0.5)];
            lights.bx([q[0], z[i] + 6., q[1]], [0.6, 0.3, 0.6], [1., 0.], [1., 0.85, 0.5, 1.]); lights.disc([q[0], z[i] + 0.6, q[1]], 3.5, [0.5, 0.42, 0.22, 0.07]); } } }
    for n in w.nodes.values() { let segs: Vec<&Seg> = n.segs.iter().filter_map(|s| w.segs.get(s)).collect(); if segs.len() < 2 { continue; } let s0 = segs[0]; let d = s0.d(); if d.net == Net::Power || s0.f_tunnel > 0.6 { continue; }
        // площадка перекрёстка — выпуклая оболочка «устьев» проезжих частей, поверх тротуаров и разметки
        // (0.45–0.5 м): они не пересекают перекрёсток, а углы между улицами остаются тротуаром
        let r = segs.iter().map(|s| s.d().width).fold(0., f32::max) / 2.; let col = road_color(w, s0, ov); let (mut mouth, mut outer) = (vec![], vec![]); let mut walk = false;
        for s in &segs { if s.pts.len() < 2 { continue; } let at_a = s.a == n.id; let l = s.pts.len();
            let (p0, p1) = if at_a { (s.pts[0], s.pts[1.min(l - 1)]) } else { (s.pts[l - 1], s.pts[l - 2]) }; let dl = dist(p0, p1).max(0.01); let dd = [(p1[0] - p0[0]) / dl, (p1[1] - p0[1]) / dl];
            let sw = s.up.contains(&Upgrade::Sidewalk) && s.d().net == Net::Road; walk |= sw; let hw = s.d().width / 2.; let hwc = hw - if sw { 2.2 } else { 0. };
            for along in [0., r] { for side in [-1., 1.] { mouth.push([n.x + dd[0] * along - dd[1] * hwc * side, n.y + dd[1] * along + dd[0] * hwc * side]); outer.push([n.x + dd[0] * along - dd[1] * hw * side, n.y + dd[1] * along + dd[0] * hw * side]); } } }
        // снизу — площадка во всю ширину (тротуар на углах и на стыке звеньев под углом), сверху — проезжая часть
        for (pts, y, c) in [(outer, n.z + 0.44, if walk { rgb([204, 199, 188]) } else { col }), (mouth, n.z + 0.53, col)] { let hull = convex_hull(pts); if hull.len() < 3 { continue; } let cc = centroid(&hull);
            for i in 0..hull.len() { let (p, q) = (hull[i], hull[(i + 1) % hull.len()]); m.tri([cc[0], y, cc[1]], [p[0], y, p[1]], [q[0], y, q[1]], c); } }
        if let Some(sg) = &n.signal { let c = if sg.all_red > 0. { [1., 0.1, 0.1, 1.] } else if sg.cur % 2 == 0 { [0.1, 0.9, 0.2, 1.] } else { [1., 0.6, 0.1, 1.] }; m.bx([n.x + r, n.z + 5., n.y + r], [0.4, 0.8, 0.4], [1., 0.], c); } }
    (m, lights) }

/// точка участка по долям: u — вдоль улицы (0 — левый край фасада), v — вглубь (0 — улица)
fn lot_pt(p: &[[f32; 2]], u: f32, v: f32) -> [f32; 2] { let f = [p[0][0] + (p[1][0] - p[0][0]) * u, p[0][1] + (p[1][1] - p[0][1]) * u]; let r = [p[3][0] + (p[2][0] - p[3][0]) * u, p[3][1] + (p[2][1] - p[3][1]) * u]; [f[0] + (r[0] - f[0]) * v, f[1] + (r[1] - f[1]) * v] }
/// пятно застройки: дома стоят фасадом к улице; рядовая застройка — на всю ширину участка
/// (боковые стены — брандмауэры), частный дом — с отступами, двор — сзади
pub fn footprint(b: &Building) -> Vec<[f32; 2]> {
    let Some(z) = b.zone else { return b.poly.clone() }; if b.poly.len() != 4 { return b.poly.clone(); }
    let p = &b.poly; let wid = dist(p[0], p[1]).max(1.); let dep = dist(p[0], p[3]).max(1.);
    let (u0, u1, v0, v1) = if b.temp.is_some() { (0.15, 0.85, 0.12, 0.55) } else { match z {
        Zone::ResLow => { let ww = (10.5f32).min(wid * 0.75) / wid; let dd = (9.5f32).min(dep * 0.6) / dep; (0.5 - ww / 2., 0.5 + ww / 2., 4. / dep, 4. / dep + dd) }
        Zone::Ind => (0.05, 0.95, 0.1, (0.1 + z.d().cover * 1.1).min(0.95)),
        Zone::ResHigh | Zone::Office if b.floors > 8 => { let ww = 0.8; (0.1, 0.1 + ww, 0.05, 0.05 + (z.d().cover / ww).min(0.9)) }
        _ => (0., 1., 0.02, (0.02 + z.d().cover).min(0.95)) } };
    vec![lot_pt(p, u0, v0), lot_pt(p, u1, v0), lot_pt(p, u1, v1), lot_pt(p, u0, v1)] }
fn cat_color(c: Cat) -> [u8; 3] { match c { Cat::Power => [200, 170, 80], Cat::Water => [120, 160, 200], Cat::Health => [235, 235, 240], Cat::Police => [70, 100, 170], Cat::Fire => [190, 70, 60],
    Cat::Garbage => [150, 140, 110], Cat::Edu => [200, 160, 120], Cat::Park => [158, 211, 143], _ => [206, 200, 190] } }
/// стиль фасада: по архитектурной теме района/города, типу здания и номеру
pub fn facade_style(b: &Building, cat: Option<Cat>) -> usize { let th = b.style.unwrap_or(Style::Euro); let id = b.id as usize;
    let pick = |v: &[usize]| v[id % v.len()];
    if let Some(c) = cat { return match c { Cat::Edu | Cat::Health | Cat::Admin => pick(&[1, 7, 15]), Cat::Landmark => pick(&[16, 1]), Cat::Power | Cat::Water | Cat::Garbage | Cat::Process | Cat::Extract | Cat::Freight | Cat::Construction | Cat::Maint => 3, _ => pick(&[6, 1, 12]) }; }
    match (th, b.zkind()) { (_, Some(ZKind::Off)) => if b.floors > 8 { 16 } else { pick(&[6, 16]) }, (_, Some(ZKind::Ind)) => 3,
        (Style::Euro, Some(ZKind::Com)) => pick(&[6, 1]), (Style::Amer, Some(ZKind::Com)) => pick(&[10, 6]), (Style::East, Some(ZKind::Com)) => pick(&[6, 12]),
        (Style::Euro, _) => pick(&[0, 5, 7, 1, 2, 4]), (Style::Amer, _) => if b.floors <= 3 { pick(&[8, 9, 11]) } else { pick(&[10, 6, 9]) }, (Style::East, _) => if b.floors >= 5 { pick(&[12, 13, 14]) } else { pick(&[15, 13, 12]) } } }
pub struct BMeshes { pub plain: MB, pub up: Vec<MB>, pub base: Vec<MB> }
const FH: f32 = 3.3; const BAY: f32 = 4.;
/// выпуклая оболочка точек (монотонная цепочка Эндрю)
fn convex_hull(mut p: Vec<[f32; 2]>) -> Vec<[f32; 2]> { p.sort_by(|a, b| a[0].total_cmp(&b[0]).then(a[1].total_cmp(&b[1]))); p.dedup(); if p.len() < 3 { return p; }
    let cross = |o: [f32; 2], a: [f32; 2], b: [f32; 2]| (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); let mut h: Vec<[f32; 2]> = vec![];
    for pass in 0..2 { let start = h.len(); let it: Vec<[f32; 2]> = if pass == 0 { p.clone() } else { p.iter().rev().cloned().collect() };
        for q in it { while h.len() >= start + 2 && cross(h[h.len() - 2], h[h.len() - 1], q) <= 0. { h.pop(); } h.push(q); } h.pop(); }
    h }
fn centroid(p: &[[f32; 2]]) -> [f32; 2] { let n = p.len() as f32; [p.iter().map(|q| q[0]).sum::<f32>() / n, p.iter().map(|q| q[1]).sum::<f32>() / n] }
fn grow(p: &[[f32; 2]], d: f32) -> Vec<[f32; 2]> { let c = centroid(p); let r = p.iter().map(|q| dist(*q, c)).fold(0., f32::max).max(0.1); p.iter().map(|q| { let k = (dist(*q, c) + d) / dist(*q, c).max(0.01); let _ = r; [c[0] + (q[0] - c[0]) * k, c[1] + (q[1] - c[1]) * k] }).collect() }
fn hexc(c: u32) -> [f32; 4] { rgb(crate::facade::rgb_u(c)) }
pub fn building_color(w: &World, b: &Building, ov: Overlay) -> Option<[f32; 4]> { Some(match ov {
    Overlay::Power => if b.power { rgb([80, 200, 90]) } else { rgb([220, 60, 50]) }, Overlay::Water => if !b.water { rgb([220, 60, 50]) } else if b.water_q < 0.7 { rgb([220, 180, 60]) } else { rgb([70, 140, 220]) },
    Overlay::Edu => { let p = if b.residents.is_empty() { &b.workers } else { &b.residents }; if p.is_empty() { return None; } let e = p.iter().filter_map(|i| w.citizens.get(i)).map(|c| c.edu as f32).sum::<f32>() / p.len() as f32; mix(rgb([220, 220, 200]), rgb([60, 60, 200]), e / 4.) }
    Overlay::Happy => { if b.residents.is_empty() { return None; } let h = b.residents.iter().filter_map(|i| w.citizens.get(i)).map(|c| c.happy).sum::<f32>() / b.residents.len() as f32; good(h) }
    Overlay::Pop => { let n = (b.residents.len() + b.workers.len()) as f32 / (b.area / 100.).max(1.); heat(n / 4.) }
    Overlay::Zones => match b.zone { Some(z) => rgb(z.d().color), None => return None },
    o if cov_idx(o).is_some() => good(b.cov[cov_idx(o).unwrap()]), _ => return None }) }
/// здания: процедурные фасады (уличный фасад с цоколем, задние и боковые с окнами, брандмауэры),
/// карниз, мансардные/плоские/скатные крыши; стадии стройки, сноса и завалов
pub fn buildings_mesh(w: &World, ov: Overlay) -> BMeshes { let ns = crate::facade::FSTYLES.len();
    let mut out = BMeshes { plain: MB::default(), up: (0..ns).map(|_| MB::default()).collect(), base: (0..ns).map(|_| MB::default()).collect() };
    let fps: std::collections::HashMap<Id, Vec<[f32; 2]>> = w.buildings.values().filter(|b| b.zone.is_some() && !matches!(b.st(), BState::Plan)).map(|b| (b.id, footprint(b))).collect();
    let near_wall = |me: Id, p: [f32; 2]| fps.iter().any(|(id, f)| *id != me && (f[0][0] - p[0]).abs() < 60. && (f[0][1] - p[1]).abs() < 60. && point_in_poly(p, f));
    for b in w.buildings.values() { let m = &mut out.plain; let fp = footprint(b);
        let gmin = b.poly.iter().map(|p| w.ter.ground(p[0], p[1])).fold(f32::MAX, f32::min).min(w.ter.ground(b.x, b.y)); let gmax = b.poly.iter().map(|p| w.ter.ground(p[0], p[1])).fold(f32::MIN, f32::max).max(w.ter.ground(b.x, b.y));
        let g = gmax; // на склоне дом стоит на цоколе от нижней точки
        let d = w.bdef(b); let fh = if b.temp.is_some() { 2.7 } else { FH }; let nfl = b.floors.max(1) as f32; let full = nfl * fh;
        let si = facade_style(b, d.map(|d| d.cat)); let st = crate::facade::FSTYLES[si];
        let tint = building_color(w, b, ov); let prog = b.project.and_then(|p| w.projects.get(&p)).map(sim::construction::progress).unwrap_or(1.) as f32;
        match b.st() {
            BState::Plan => { let gm = gmax; let c = b.zone.map(|z| mix(rgb(z.d().color), rgb([255, 255, 255]), 0.55)).unwrap_or(rgb([200, 210, 220]));
                m.prism(&b.poly, gm + 0.1, gm + 0.35, c, c); continue; }
            BState::Build => { let h = (full * prog).max(0.8); m.prism(&b.poly, gmin, g + 0.25, rgb([196, 180, 150]), rgb([196, 180, 150]));
                // бетонный каркас, растущий по этажам, и строительные леса
                m.prism(&fp, g, g + h, rgb([196, 194, 188]), rgb([170, 168, 162])); let gr = grow(&fp, 0.6); for i in 0..gr.len() { let (p, q) = (gr[i], gr[(i + 1) % gr.len()]); let fl = (h / fh).ceil() as i32;
                    for f in 0..fl { let y = g + f as f32 * fh + fh * 0.5; m.ribbon(&[p, q], &[y, y], 0.25, 0., 0., &|_| rgb([214, 150, 60])); } }
                let c = fp[0]; m.bx([c[0], g + full * 0.6 + 5., c[1]], [0.6, full * 0.3 + 5., 0.6], [1., 0.], rgb([232, 184, 40])); let top = g + full * 1.2 + 10.; m.bx([c[0] + 8., top, c[1]], [9., 0.4, 0.4], [1., 0.], rgb([232, 184, 40])); continue; }
            BState::Debris => { m.prism(&fp, gmin, g + 1.6, rgb([150, 130, 110]), rgb([128, 112, 96])); continue; }
            BState::Demolish => { let h = full * (1. - prog * 0.8).max(0.2); m.prism(&fp, g, g + h, rgb([180, 176, 170]), rgb([128, 112, 96])); continue; }
            _ => {} }
        let id = d.map(|d| d.id.as_str()).unwrap_or("");
        // особые формы служб
        match id {
            "park" | "bigpark" | "plaza" | "sports" | "cemetery" => { let c = rgb(match id { "plaza" => [214, 206, 188], "sports" => [196, 120, 96], "cemetery" => [168, 186, 150], _ => [158, 211, 143] }); m.prism(&b.poly, gmin, g + 0.35, c, c);
                if id != "plaza" && id != "sports" { let n = (b.area / 220.).clamp(3., 18.) as usize; for k in 0..n { let hsh = ((b.id as usize * 31 + k * 97) % 1000) as f32 / 1000.; let q = lot_pt(&b.poly, 0.15 + hsh * 0.7, 0.15 + ((hsh * 7.31) % 1.) * 0.7); tree(m, [q[0], g, q[1]], 6. + hsh * 4., rgb([86, 140, 80])); } } continue; }
            "parking" => { m.prism(&b.poly, gmin, g + 0.3, rgb([150, 150, 154]), rgb([150, 150, 154])); continue; }
            "wind" => { m.bx([b.x, g + 20., b.y], [0.8, 20., 0.8], [1., 0.], rgb([240, 240, 240])); for k in 0..3 { let a = k as f32 * 2.094 + (w.time as f32 * 0.3); m.bx([b.x + a.cos() * 6., g + 40. + a.sin() * 6., b.y + 1.2], [0.5, 6., 0.25], [a.cos(), a.sin()], rgb([245, 245, 245])); } continue; }
            "tvtower" => { m.bx([b.x, g + 90., b.y], [2.5, 90., 2.5], [1., 0.], rgb([226, 226, 228])); m.bx([b.x, g + 140., b.y], [8., 5., 8.], [1., 0.], rgb([190, 70, 60])); m.bx([b.x, g + 190., b.y], [0.6, 15., 0.6], [1., 0.], rgb([220, 220, 220])); continue; }
            "stadium" => { m.prism(&fp, gmin, g + 16., rgb([220, 216, 206]), rgb([118, 170, 100])); continue; }
            "landfill" => { m.prism(&b.poly, gmin, g + 1. + b.stored / 6000., rgb([150, 135, 105]), rgb([140, 125, 95])); continue; }
            _ => {} }
        let wall_c = tint.unwrap_or([1., 1., 1., 1.]); let roof_c = tint.map(|c| shade(c, 0.8)).unwrap_or(if b.historic { mix(hexc(st.roof), rgb([210, 170, 60]), 0.5) } else if b.burning { rgb([255, 90, 20]) } else { hexc(st.roof) });
        // плоская кровля (и верх мансарды) — светлая, как рубероид/гравий: тёмный цвет крыши стиля хорош для
        // скатов маленьких домов, но на больших корпусах служб превращался в чёрное пятно. У служб кровля
        // слегка подкрашена цветом категории (энергетика — жёлтая, пожарные — красноватая…), как на карте
        let flat_c = if tint.is_some() || b.historic || b.burning { roof_c } else if let Some(dd) = d { mix(rgb([204, 202, 196]), rgb(cat_color(dd.cat)), 0.4) } else { mix(hexc(st.roof), rgb([190, 188, 182]), 0.7) };
        let evict = b.st() == BState::Evict; let wall_c = if evict { mix(wall_c, rgb([230, 150, 130]), 0.4) } else { wall_c };
        let n = fp.len(); let c = centroid(&fp);
        if gmax - gmin > 0.2 { let pl = hexc(st.plinth); out.plain.prism(&fp, gmin - 0.2, g, shade(pl, 0.9), pl); }
        let shop = matches!(b.zkind(), Some(ZKind::Com) | Some(ZKind::Mix)) || (d.is_some() && nfl > 1.) || (b.zkind() == Some(ZKind::Res) && nfl > 1. && b.zone != Some(Zone::ResLow));
        for i in 0..n { let (a2, b2) = (fp[i], fp[(i + 1) % n]); let l = dist(a2, b2); if l < 0.3 { continue; }
            let mid = [(a2[0] + b2[0]) / 2., (a2[1] + b2[1]) / 2.]; let dd = [(b2[0] - a2[0]) / l, (b2[1] - a2[1]) / l]; let mut nn = [dd[1], -dd[0]]; if (mid[0] - c[0]) * nn[0] + (mid[1] - c[1]) * nn[1] < 0. { nn = [-nn[0], -nn[1]]; }
            let u1 = (l / BAY).round().max(1.) / 4.;
            let party = b.zone.is_some() && b.zone != Some(Zone::ResLow) && (i == 1 || i == 3) && near_wall(b.id, [mid[0] + nn[0] * 1.5, mid[1] + nn[1] * 1.5]);
            if party { out.plain.wall_uv(a2, b2, g, g + full, nn, 0., 0., 0., shade(mix(hexc(st.wall), wall_c, if tint.is_some() { 1. } else { 0. }), 0.9)); continue; } // брандмауэр — глухая стена
            if i == 0 && shop && tint.is_none() { out.base[si].wall_uv(a2, b2, g, g + fh, nn, u1, 0., 1., wall_c); if nfl > 1. { out.up[si].wall_uv(a2, b2, g + fh, g + full, nn, u1, 0., (nfl - 1.) / 4., wall_c); } }
            else if tint.is_some() { out.plain.wall_uv(a2, b2, g, g + full, nn, 0., 0., 0., shade(wall_c, 0.85 + 0.15 * nn[0].abs())); }
            else { out.up[si].wall_uv(a2, b2, g, g + full, nn, u1, 0., nfl / 4., wall_c); } }
        let m = &mut out.plain; let trim = tint.map(|t| shade(t, 1.1)).unwrap_or(hexc(st.trim)); let top = g + full;
        let detached = b.zone == Some(Zone::ResLow) || b.temp.is_some() || (st.gable && nfl <= 3.);
        if detached && fp.len() == 4 { // скатная крыша вдоль длинной стороны
            let (a, bb, cc, dd) = if dist(fp[0], fp[1]) >= dist(fp[1], fp[2]) { (fp[0], fp[1], fp[2], fp[3]) } else { (fp[1], fp[2], fp[3], fp[0]) };
            let ov = 0.5; let ex = |p: [f32; 2]| { let k = (dist(p, c) + ov) / dist(p, c).max(0.01); [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k] }; let (a, bb, cc, dd) = (ex(a), ex(bb), ex(cc), ex(dd));
            let rh = (dist(bb, cc) * 0.32).clamp(1.8, 4.); let m1 = [(a[0] + dd[0]) / 2., (a[1] + dd[1]) / 2.]; let m2 = [(bb[0] + cc[0]) / 2., (bb[1] + cc[1]) / 2.];
            m.quad([a[0], top, a[1]], [bb[0], top, bb[1]], [m2[0], top + rh, m2[1]], [m1[0], top + rh, m1[1]], roof_c); m.quad([dd[0], top, dd[1]], [cc[0], top, cc[1]], [m2[0], top + rh, m2[1]], [m1[0], top + rh, m1[1]], shade(roof_c, 0.82));
            m.tri([a[0], top, a[1]], [dd[0], top, dd[1]], [m1[0], top + rh, m1[1]], shade(trim, 0.95)); m.tri([bb[0], top, bb[1]], [cc[0], top, cc[1]], [m2[0], top + rh, m2[1]], shade(trim, 0.95));
            continue; }
        // карниз
        let oc = grow(&fp, 0.5); for i in 0..oc.len() { let (p, q) = (oc[i], oc[(i + 1) % oc.len()]); let l = dist(p, q).max(0.01); let mut nn = [(q[1] - p[1]) / l, -(q[0] - p[0]) / l]; let mid = [(p[0] + q[0]) / 2., (p[1] + q[1]) / 2.]; if (mid[0] - c[0]) * nn[0] + (mid[1] - c[1]) * nn[1] < 0. { nn = [-nn[0], -nn[1]]; }
            m.wall_uv(p, q, top - 0.3, top + 0.6, nn, 0., 0., 0., trim); }
        let depth = fp.iter().map(|p| dist(*p, c)).fold(f32::MAX, f32::min);
        if st.mansard && depth > 4. && nfl >= 2. && tint.is_none() { let rd = (depth * 0.5).min(3.5); let inn = grow(&fp, -rd); let rh = rd * 0.95;
            for i in 0..oc.len() { let j = (i + 1) % oc.len(); m.quad([oc[i][0], top + 0.6, oc[i][1]], [oc[j][0], top + 0.6, oc[j][1]], [inn[j][0], top + 0.6 + rh, inn[j][1]], [inn[i][0], top + 0.6 + rh, inn[i][1]], if i % 2 == 0 { roof_c } else { shade(roof_c, 0.85) }); }
            for i in 1..inn.len() - 1 { m.tri([inn[0][0], top + 0.6 + rh, inn[0][1]], [inn[i][0], top + 0.6 + rh, inn[i][1]], [inn[i + 1][0], top + 0.6 + rh, inn[i + 1][1]], flat_c); }
            // слуховые окна
            if nfl >= 3. { let (p, q) = (fp[0], fp[1]); let l = dist(p, q); let k = (l / BAY) as i32; for j in 0..k { if j % 2 == 1 { continue; } let u = (j as f32 + 0.5) / k as f32; let x = [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]; let inw = [x[0] + (c[0] - x[0]) * 0.18, x[1] + (c[1] - x[1]) * 0.18]; m.bx([inw[0], top + 1.6, inw[1]], [0.8, 0.8, 0.6], [(q[0] - p[0]) / l, (q[1] - p[1]) / l], trim); } } }
        else { for i in 1..oc.len() - 1 { m.tri([oc[0][0], top + 0.6, oc[0][1]], [oc[i][0], top + 0.6, oc[i][1]], [oc[i + 1][0], top + 0.6, oc[i + 1][1]], flat_c); }
            let ip = grow(&fp, 0.2); for i in 0..ip.len() { let (p, q) = (ip[i], ip[(i + 1) % ip.len()]); m.ribbon(&[p, q], &[top + 0.6, top + 0.6], 0.3, 0., 0.5, &|_| trim); }
            if nfl > 6. { let cc = centroid(&fp); m.bx([cc[0], top + 1.8, cc[1]], [2.5, 1.2, 2.5], [1., 0.], shade(trim, 0.8)); } } // техэтаж
    }
    out }
/// дерево: ствол и крона (низкополигональный конус в два яруса)
pub fn tree(m: &mut MB, p: [f32; 3], h: f32, leaf: [f32; 4]) { m.bx([p[0], p[1] + h * 0.2, p[2]], [0.25, h * 0.2, 0.25], [1., 0.], rgb([110, 86, 60]));
    for (y0, r, hh, k) in [(h * 0.3, h * 0.32, h * 0.45, 1.0), (h * 0.55, h * 0.24, h * 0.45, 1.1)] { let seg = 7; let apex = [p[0], p[1] + y0 + hh, p[2]];
        for i in 0..seg { let a0 = i as f32 / seg as f32 * std::f32::consts::TAU; let a1 = (i + 1) as f32 / seg as f32 * std::f32::consts::TAU;
            let q0 = [p[0] + a0.cos() * r, p[1] + y0, p[2] + a0.sin() * r]; let q1 = [p[0] + a1.cos() * r, p[1] + y0, p[2] + a1.sin() * r]; m.tri(q0, q1, apex, shade(leaf, k * (0.85 + 0.15 * ((a0 + a1) / 2. - 0.8).cos()))); } } }
/// клетки зонирования (когда включён инструмент зон или инфовид зон)
pub fn cells_mesh(w: &World) -> MB { let mut m = MB::default();
    for c in &w.cells { if c.b.is_some() { continue; } let col = match c.zone { Some(z) => mix(rgb(z.d().color), rgb([255, 255, 255]), 0.25), None => rgb(ZONE_CELL) }; let g = w.ter.ground(c.c[0], c.c[1]) + 0.45; let k = 0.88;
        let p: Vec<[f32; 2]> = c.poly.iter().map(|q| [c.c[0] + (q[0] - c.c[0]) * k, c.c[1] + (q[1] - c.c[1]) * k]).collect(); m.quad([p[0][0], g, p[0][1]], [p[1][0], g, p[1][1]], [p[2][0], g, p[2][1]], [p[3][0], g, p[3][1]], col); } m }
/// машины, паромы, пешеходы, деревья — динамические меши
/// машина по умолчанию из прототипа: кузов, кабина со стёклами, колёса, фары
fn car(m: &mut MB, x: f32, y: f32, z: f32, d: [f32; 2], body: [f32; 4], len: f32) { let p = |u: f32| [x + d[0] * u, y + d[1] * u];
    let glass = rgb([44, 58, 74]); let tyre = rgb([30, 31, 34]); let k = len / 4.5;
    m.bx([x, z + 0.75, y], [2.25 * k, 0.42, 0.95], d, body); let c = p(-0.3 * k); m.bx([c[0], z + 1.47, c[1]], [1.15 * k, 0.32, 0.86], d, glass); m.bx([c[0], z + 1.83, c[1]], [1.05 * k, 0.05, 0.8], d, body);
    let (sx, sy) = (-d[1], d[0]); for (u, v) in [(1.4, 0.98), (1.4, -0.98), (-1.4, 0.98), (-1.4, -0.98)] { let q = p(u * k); m.bx([q[0] + sx * v, z + 0.42, q[1] + sy * v], [0.42, 0.42, 0.18], d, tyre); }
    for v in [0.65, -0.65] { let f = p(2.27 * k); m.bx([f[0] + sx * v, z + 0.9, f[1] + sy * v], [0.05, 0.12, 0.22], d, [1., 0.95, 0.8, 1.]); let r = p(-2.27 * k); m.bx([r[0] + sx * v, z + 0.9, r[1] + sy * v], [0.05, 0.12, 0.22], d, rgb([181, 40, 30])); } }
/// машины, паромы, самолёты — динамические меши
pub fn vehicles_mesh(w: &World, blink: bool, selected: Option<Id>) -> MB { let mut m = MB::default();
    for v in w.vehicles.values() { let Some((x, y, z, d)) = sim::traffic::vehicle_pos(w, v) else { continue }; if !v.driving { continue; }
        let s = w.segs.get(&(v.path[v.pi] >> 1)); if s.is_some_and(|s| s.f_tunnel > 0.6) { continue; }
        let c = rgb(v.color); let z = z + 0.35;
        match v.cls {
            VCls::Bus | VCls::Tram => { let l = if v.cls == VCls::Bus { 6. } else { 14. }; m.bx([x, z + 1.6, y], [l, 1.45, 1.25], d, c); m.bx([x, z + 1.9, y], [l * 0.97, 0.5, 1.27], d, rgb([44, 58, 74])); m.bx([x, z + 3.1, y], [l * 0.95, 0.06, 1.2], d, rgb([235, 235, 235])); }
            VCls::Metro | VCls::Train => { m.bx([x, z + 2., y], [40., 1.8, 1.5], d, c); m.bx([x, z + 2.4, y], [39., 0.5, 1.52], d, rgb([44, 58, 74])); }
            VCls::Truck => { let f = [x + d[0] * 3.6, y + d[1] * 3.6]; m.bx([f[0], z + 1.4, f[1]], [1.1, 1.2, 1.2], d, c); m.bx([f[0] + d[0] * 0.4, z + 1.9, f[1] + d[1] * 0.4], [0.7, 0.4, 1.22], d, rgb([44, 58, 74]));
                let b = [x - d[0] * 1.1, y - d[1] * 1.1]; m.bx([b[0], z + 1.8, b[1]], [3.6, 1.6, 1.25], d, if v.kind == VKind::Construction { rgb([214, 150, 40]) } else { rgb([226, 222, 214]) }); }
            VCls::Service => { car(&mut m, x, y, z - 0.35, d, c, 5.); if v.emergency { m.bx([x, z + 1.65, y], [0.5, 0.15, 0.8], d, if blink { [1., 0., 0., 1.] } else { [0., 0.3, 1., 1.] }); } }
            _ => car(&mut m, x, y, z - 0.35, d, c, 4.5) }
        if Some(v.id) == selected { m.bx([x, z + 6., y], [0.8, 0.8, 0.8], d, [1., 0.9, 0., 1.]); } }
    for f in w.ferries.values() { let g = w.ter.ground(f.x, f.y) + w.ter.water(f.x, f.y); m.bx([f.x, g + 1.2, f.y], [12., 1.2, 4.], [1., 0.], rgb([240, 240, 245])); m.bx([f.x, g + 3., f.y], [5., 0.8, 3.], [1., 0.], rgb([60, 90, 140])); }
    for b in w.buildings.values() { if b.is("airport") && b.open() { let t = (w.time * 0.5) as f32 % 600.; m.bx([b.x - 300. + t, 80. + t * 0.2, b.y], [18., 1.5, 2.], [1., 0.], rgb([236, 236, 240])); m.bx([b.x - 300. + t, 80. + t * 0.2, b.y], [3., 0.4, 16.], [1., 0.], rgb([236, 236, 240])); } }
    m }
pub fn people_mesh(w: &World, selected: Option<Id>) -> MB { let mut m = MB::default(); let mut n = 0;
    for c in w.citizens.values() { if c.trip.is_none() && Some(c.id) != selected { continue; } let Some((p, inv)) = sim::trips::citizen_pos(w, c) else { continue }; if inv.is_some() && Some(c.id) != selected { continue; }
        let g = w.ter.ground(p[0], p[1]); let col = if Some(c.id) == selected { [1., 1., 0., 1.] } else if c.tourist { rgb([230, 120, 200]) } else { rgb([240, 220, 190]) };
        let s = if Some(c.id) == selected { 2.5 } else { 0.7 }; m.bx([p[0], g + 1. + s, p[1]], [s, s * 1.5, s], [1., 0.], col); n += 1; if n > 4000 { break; } } m }
pub fn trees_mesh(w: &World, season: u8, snow: f32) -> MB { let mut m = MB::default(); let t = &w.ter; let leaf = match season { 0 => [96, 120, 100], 3 => [186, 140, 70], _ => [86, 140, 80] }; let leaf = if snow > 0.4 { mix(rgb(leaf), rgb([236, 240, 244]), 0.55) } else { rgb(leaf) };
    for j in 0..N { for i in 0..N { let k = j * N + i; let n = t.trees[k] / 60; if n == 0 || t.d[k] > 0.1 { continue; }
        for q in 0..n { let hsh = ((k * 2654435761usize + q as usize * 97) % 1000) as f32 / 1000.; let x = (i as f32 + 0.15 + hsh * 0.7) * CS; let y = (j as f32 + 0.15 + ((hsh * 7.3) % 1.) * 0.7) * CS;
            if w.buildings.values().any(|b| (b.x - x).abs() < 40. && (b.y - y).abs() < 40. && point_in_poly([x, y], &b.poly)) { continue; }
            if w.segs.values().any(|s| x > s.bb[0] && x < s.bb[2] && y > s.bb[1] && y < s.bb[3] && s.pts.windows(2).any(|p| seg_point_dist([x, y], p[0], p[1]).0 < s.d().width * 0.6 + 2.)) { continue; }
            let g = t.ground(x, y); tree(&mut m, [x, g, y], 7. + hsh * 6., shade(leaf, 0.9 + hsh * 0.2)); } } } m }
pub fn wind_mesh(w: &World) -> MB { let mut m = MB::default(); let d = [w.env.wind_dir.cos(), w.env.wind_dir.sin()]; let l = 10. + w.env.wind_speed * 3.;
    for j in (8..N).step_by(16) { for i in (8..N).step_by(16) { let x = i as f32 * CS; let y = j as f32 * CS; let g = w.ter.ground(x, y) + 20.; m.bx([x, g, y], [l, 1., 1.5], d, [0.9, 0.9, 1., 1.]); m.bx([x + d[0] * l, g, y + d[1] * l], [3., 1.2, 3.], d, [1., 0.4, 0.3, 1.]); } } m }
pub fn precipitation_mesh(w: &World, center: [f32; 2], t: f32) -> MB { let mut m = MB::default(); let snow = w.env.weather == Weather::Snow; let rain = matches!(w.env.weather, Weather::Rain | Weather::Storm); if !snow && !rain { return m; }
    let n = if w.env.weather == Weather::Storm { 1400 } else { 800 }; let g = w.ter.ground(center[0], center[1]);
    for i in 0..n { let hs = |k: u64| { let mut z = (i as u64).wrapping_mul(0x9E3779B97F4A7C15).wrapping_add(k); z = (z ^ (z >> 30)).wrapping_mul(0xBF58476D1CE4E5B9); ((z ^ (z >> 27)) % 1000) as f32 / 1000. }; let h = hs(1); let h2 = hs(7); let x = center[0] + (h - 0.5) * 600.; let y = center[1] + (h2 - 0.5) * 600.;
        let fall = if snow { 8. } else { 60. }; let z = g + 150. - ((t * fall + h * 150.) % 150.);
        if snow { m.bx([x, z, y], [0.5, 0.5, 0.5], [1., 0.], [1., 1., 1., 1.]); } else { m.bx([x, z, y], [0.03, 0.9, 0.03], [1., 0.], [0.85, 0.88, 0.95, 0.35]); } } m }
