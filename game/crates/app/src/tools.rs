//! Инструменты: дороги (прямые, кривые, свободные, сетка, параллельные, кольцо, развязка),
//! улучшения, зоны, здания, снос, остановки, районы, рельеф, покупка участков, выбор объектов.
use crate::meshbuf::*;
use crate::*;
use bevy::window::PrimaryWindow;
use sim::model::*;
use sim::roads::*;

fn snap(g: &Game, x: f32, y: f32) -> Snap { let net = g.road.d().net; let last = g.pts.last().cloned();
    let base = if g.pts.len() >= 2 { let a = g.pts[g.pts.len() - 2]; let b = g.pts[g.pts.len() - 1]; (b[1] - a[1]).atan2(b[0] - a[0]) } else { 0. };
    snap_point(&g.w, x, y, net, last, if g.snap_angle && last.is_some() { 15. } else { 0. }, if g.snap_len { 8. } else { 0. }, base, if g.snap_grid { 8. } else { 0. }) }
fn finish_road(g: &mut Game, segs: Vec<Id>) { if segs.is_empty() { return; }
    let w = &mut g.w; let cost: f64 = segs.iter().filter_map(|s| w.segs.get(s)).map(seg_cost).sum();
    let bad = segs.iter().filter_map(|s| w.segs.get(s)).any(|s| s.pts.iter().any(|p| !sim::zoning::owned(w, p[0], p[1]) && !(p[0] <= 30. || p[1] <= 30. || p[0] >= MAP - 30. || p[1] >= MAP - 30.) || p[0] < 0. || p[1] < 0. || p[0] > MAP || p[1] > MAP));
    if bad || !w.can_afford(cost * 0.2) { for s in segs { remove_segment(w, s); } g.say(if bad { "Нельзя строить за пределами купленных участков" } else { "Не хватает денег на дорогу" }); return; }
    let p = sim::construction::project_for_segments(w, &segs); let eta = p.and_then(|p| w.projects.get(&p)).map(sim::construction::eta_days).unwrap_or(0.);
    g.say(format!("Проект дороги: {} ₽, срок ≈ {:.0} дн. (стройка начнётся, когда освободится бригада)", fmt_money(cost), eta)); g.dirty_static = true; }
pub fn tools_system(mut g: ResMut<Game>, mouse: Res<ButtonInput<MouseButton>>, keys: Res<ButtonInput<KeyCode>>, windows: Query<&Window, With<PrimaryWindow>>, cams: Query<(&Camera, &GlobalTransform), With<crate::MainCam>>, mut contexts: EguiContexts) {
    let over_ui = contexts.ctx_mut().wants_pointer_input() || contexts.ctx_mut().is_pointer_over_area(); let kb = contexts.ctx_mut().wants_keyboard_input();
    g.cursor = pick(&g.w, &windows, &cams);
    if !kb { if keys.just_pressed(KeyCode::Escape) { g.pts.clear(); g.drag_from = None; if g.pts.is_empty() && g.tool != Tool::Road { g.tool = Tool::Select; } }
        if keys.just_pressed(KeyCode::Space) { g.speed = if g.speed == 0 { 1 } else { 0 }; }
        for (k, s) in [(KeyCode::Digit1, 1), (KeyCode::Digit2, 2), (KeyCode::Digit3, 3), (KeyCode::Digit4, 4), (KeyCode::Digit5, 5)] { if keys.just_pressed(k) { g.speed = s; } }
        if keys.just_pressed(KeyCode::PageUp) { g.elev += 4.; } if keys.just_pressed(KeyCode::PageDown) { g.elev -= 4.; }
        if keys.just_pressed(KeyCode::KeyT) { g.rot += std::f32::consts::FRAC_PI_8; } if keys.just_pressed(KeyCode::Delete) { g.tool = Tool::Demolish; } }
    if mouse.just_pressed(MouseButton::Right) && !g.pts.is_empty() { g.pts.clear(); }
    if over_ui { return; } let Some(c) = g.cursor else { return }; let (x, y) = (c[0], c[1]);
    let click = mouse.just_pressed(MouseButton::Left); let held = mouse.pressed(MouseButton::Left); let released = mouse.just_released(MouseButton::Left);
    match g.tool {
        Tool::Select => if click { g.sel = select_at(&g.w, x, y); g.follow = false; },
        Tool::Road => { let rt = g.road; let elev = g.elev;
            match g.road_mode {
                RoadMode::Straight | RoadMode::Free => if click { let s = snap(&g, x, y);
                    if g.pts.is_empty() { g.pts.push([s.x, s.y]); }
                    else { let a = *g.pts.last().unwrap(); let p1 = snap_point(&g.w, a[0], a[1], rt.d().net, None, 0., 0., 0., 0.);
                        let ctrl = if g.road_mode == RoadMode::Free && g.pts.len() >= 2 { let pr = g.pts[g.pts.len() - 2]; let d = [a[0] - pr[0], a[1] - pr[1]]; let l = (d[0] * d[0] + d[1] * d[1]).sqrt().max(1.); let k = dist(a, [s.x, s.y]) * 0.5; Some([a[0] + d[0] / l * k, a[1] + d[1] / l * k]) } else { None };
                        let segs = place_road(&mut g.w, p1, s, rt, ctrl, elev, None, SegState::Plan); g.pts.push([s.x, s.y]); finish_road(&mut g, segs); } },
                RoadMode::Curve => if click { let s = snap(&g, x, y); if g.pts.len() < 2 { g.pts.push([s.x, s.y]); } else { let a = g.pts[0]; let ctrl = g.pts[1];
                    let p1 = snap_point(&g.w, a[0], a[1], rt.d().net, None, 0., 0., 0., 0.); let segs = place_road(&mut g.w, p1, s, rt, Some(ctrl), elev, None, SegState::Plan); g.pts = vec![[s.x, s.y]]; finish_road(&mut g, segs); } },
                RoadMode::Grid => { if click { g.drag_from = Some([x, y]); } if released { if let Some(a) = g.drag_from.take() { let b = g.block; let segs = place_grid(&mut g.w, a[0], a[1], x, y, b, rt, SegState::Plan); finish_road(&mut g, segs); } } }
                RoadMode::Parallel => if click { if g.pts.is_empty() { g.pts.push([x, y]); } else { let a = g.pts[0]; let gap = g.gap; let segs = place_parallel(&mut g.w, a, [x, y], rt, gap, None, elev, SegState::Plan); g.pts.clear(); finish_road(&mut g, segs); } },
                RoadMode::Roundabout => if click { let r = g.brush_r.max(20.); let segs = place_roundabout(&mut g.w, x, y, r, RoadType::Oneway2, SegState::Plan); finish_road(&mut g, segs); },
                RoadMode::Interchange => if click { let rot = g.rot; let segs = place_diamond(&mut g.w, x, y, rot, SegState::Plan); finish_road(&mut g, segs); },
            } }
        Tool::Upgrade => if click { if let Some((sid, _, _)) = nearest_seg(&g.w, x, y, 14., &|s| s.state == SegState::Open || s.state == SegState::Plan) {
            let ch = match g.up_type { Some(t) if canon_net(t) == canon_net(g.w.segs[&sid].rtype) => Change { rtype: Some(t), add: vec![], remove: vec![] }, Some(_) => { g.say("Тип дороги другой сети"); return; }
                None => { let u = g.upgrade.unwrap_or(Upgrade::Trees); if g.up_remove { Change { rtype: None, add: vec![], remove: vec![u] } } else { Change { rtype: None, add: vec![u], remove: vec![] } } } };
            let st = g.w.segs[&sid].state;
            if st == SegState::Plan { let s = g.w.segs.get_mut(&sid).unwrap(); if let Some(t) = ch.rtype { s.rtype = t; } for u in &ch.add { s.up.insert(*u); } for u in &ch.remove { s.up.remove(u); } tessellate(&mut g.w, sid); g.say("План дороги изменён"); }
            else { let p = sim::construction::project_for_reconstruct(&mut g.w, &[sid], ch); if let Some(p) = p { let pr = &g.w.projects[&p]; let msg = format!("Реконструкция: {} ₽, участок {}", fmt_money(pr.cost), if pr.partial { "сузят на время работ" } else { "перекроют, транспорт пойдёт в объезд" }); g.say(msg); } }
            g.dirty_static = true; } },
        Tool::Zone => { if g.zone_rect { if click { g.drag_from = Some([x, y]); } if released { if let Some(a) = g.drag_from.take() { let z = g.zone; let n = sim::zoning::paint_zone_poly(&mut g.w, &[a, [x, a[1]], [x, y], [a[0], y]], z); g.say(format!("Размечено клеток: {}", n)); g.dirty_static = true; } } }
            else if held { let (r, z) = (g.brush_r, g.zone); sim::zoning::paint_zone(&mut g.w, x, y, r, z); g.dirty_static = true; } }
        Tool::Build => if click { let (d, rot) = (g.bdef.clone(), g.rot); match sim::zoning::place_building(&mut g.w, &d, x, y, rot, false) {
            Ok(id) => { let eta = g.w.buildings[&id].project.and_then(|p| g.w.projects.get(&p)).map(sim::construction::eta_days).unwrap_or(0.); let name = g.w.def(&d).name.clone(); g.say(format!("Проект: {} — срок ≈ {:.0} дн.", name, eta)); g.dirty_static = true; }
            Err(e) => g.say(e) } },
        Tool::Demolish => if click { if let Some(b) = g.w.buildings.values().find(|b| point_in_poly([x, y], &b.poly)).map(|b| b.id) {
                let r = sim::construction::project_for_demolish(&mut g.w, b); g.say(if r.is_some() { "Снос запланирован: сначала расселение и отключение сетей" } else { "Стройка отменена" }); }
            else if let Some((sid, _, _)) = nearest_seg(&g.w, x, y, 10., &|_| true) { let r = sim::construction::project_for_demolish_seg(&mut g.w, sid); g.say(if r.is_some() { "Снос дороги: участок перекроют, машины уедут, потом разборка" } else { "План дороги удалён" }); }
            g.dirty_static = true; },
        Tool::Stop => if click { let mode = g.stop_mode;
            let near_stop = g.w.stops.values().find(|s| dist([s.x, s.y], [x, y]) < 14.).map(|s| s.id);
            let sid = match near_stop { Some(s) => Some(s), None => { let need_tram = mode == Mode::Tram; nearest_seg(&g.w, x, y, 14., &|s| s.d().net == Net::Road && s.d().lanes[0] > 0 && !s.d().highway && (!need_tram || s.up.contains(&Upgrade::Tram))).and_then(|(s, t, _)| sim::transit::add_stop(&mut g.w, mode, s, t, None, None)) } };
            match (sid, g.line_edit) { (Some(s), Some(l)) => { if let Some(line) = g.w.lines.get_mut(&l) { if !line.stops.contains(&s) { line.stops.push(s); } } g.w.transit_ver += 1; g.say("Остановка добавлена в линию"); }
                (Some(_), None) => g.say("Остановка поставлена. Создайте линию в окне «Транспорт»"), (None, _) => g.say(if mode == Mode::Tram { "Трамвайная остановка — только на улице с трамвайными путями" } else { "Остановку ставят на улице" }) } },
        Tool::District => if held { let (r, d) = (g.brush_r * 2., g.district); sim::progression::paint_district(&mut g.w, x, y, r, d); g.w.ter.ver += 1; },
        Tool::Terrain => { use sim::terrain::Brush;
            if g.brush == Brush::Slope { if click { g.slope_from = Some([x, y, c[2]]); } if held { if let Some(f) = g.slope_from { let (r, s) = (g.brush_r, g.brush_str); sim::terrain::brush(&mut g.w.ter, Brush::Slope, x, y, r, s, None, Some([f[0], f[1], f[2], x, y, c[2]])); } } }
            else if held { let (b, r, s) = (g.brush, g.brush_r, g.brush_str * 0.3); let lvl = if b == Brush::Level { g.slope_from.map(|f| f[2]) } else { None }; if click && b == Brush::Level { g.slope_from = Some([x, y, c[2]]); }
                sim::terrain::brush(&mut g.w.ter, b, x, y, r, s, lvl, None); }
            if released { let ids: Vec<Id> = g.w.segs.keys().cloned().collect(); for s in ids { tessellate(&mut g.w, s); } g.w.cells_dirty = true; } }
        Tool::Tile => if click { let t = sim::zoning::tile_of(x, y); match sim::progression::buy_tile(&mut g.w, t) { Ok(()) => g.say("Участок куплен"), Err(e) => g.say(e) } g.w.ter.ver += 1; },
    }
}
fn canon_net(t: RoadType) -> Net { t.d().net }
pub fn select_at(w: &World, x: f32, y: f32) -> Sel {
    for v in w.vehicles.values() { if let Some(p) = sim::traffic::vehicle_pos(w, v) { if dist([p.0, p.1], [x, y]) < 6. { return Sel::Vehicle(v.id); } } }
    for c in w.citizens.values() { if c.trip.is_none() { continue; } if let Some((p, None)) = sim::trips::citizen_pos(w, c) { if dist(p, [x, y]) < 4. { return Sel::Citizen(c.id); } } }
    if let Some(b) = w.buildings.values().find(|b| point_in_poly([x, y], &b.poly)) { return Sel::Building(b.id); }
    if let Some(n) = w.nodes.values().find(|n| dist([n.x, n.y], [x, y]) < 9. && n.segs.len() >= 3) { return Sel::Node(n.id); }
    if let Some((s, _, _)) = nearest_seg(w, x, y, 10., &|_| true) { return Sel::Seg(s); }
    Sel::None }
pub fn preview_mesh(g: &Game) -> MB { let mut m = MB::default(); let Some(c) = g.cursor else { return m }; let (x, y) = (c[0], c[1]);
    let ring = |m: &mut MB, r: f32, col: [f32; 4]| { for i in 0..24 { let a0 = i as f32 / 24. * std::f32::consts::TAU; let a1 = (i + 1) as f32 / 24. * std::f32::consts::TAU; let p0 = [x + a0.cos() * r, y + a0.sin() * r]; let p1 = [x + a1.cos() * r, y + a1.sin() * r];
        let z0 = g.w.ter.ground(p0[0], p0[1]) + 1.; let z1 = g.w.ter.ground(p1[0], p1[1]) + 1.; m.ribbon(&[p0, p1], &[z0, z1], 1.5, 0., 0., &|_| col); } };
    match g.tool {
        Tool::Road => { let s = snap(g, x, y); let col = rgba([120, 200, 255], 0.6);
            match g.road_mode { RoadMode::Grid => if let Some(a) = g.drag_from { let nx = ((x - a[0]).abs() / g.block).round().max(1.) as i32; let ny = ((y - a[1]).abs() / g.block).round().max(1.) as i32;
                    for i in 0..=nx { let xx = a[0] + (x - a[0]) * i as f32 / nx as f32; let p = [[xx, a[1]], [xx, y]]; let z = [g.w.ter.ground(xx, a[1]) + 1., g.w.ter.ground(xx, y) + 1.]; m.ribbon(&p, &z, g.road.d().width, 0., 0., &|_| col); }
                    for j in 0..=ny { let yy = a[1] + (y - a[1]) * j as f32 / ny as f32; let p = [[a[0], yy], [x, yy]]; let z = [g.w.ter.ground(a[0], yy) + 1., g.w.ter.ground(x, yy) + 1.]; m.ribbon(&p, &z, g.road.d().width, 0., 0., &|_| col); } },
                RoadMode::Roundabout => ring(&mut m, g.brush_r.max(20.), col),
                _ => if let Some(&a) = g.pts.last() { let ctrl = if g.road_mode == RoadMode::Curve && g.pts.len() == 2 { Some(g.pts[1]) } else { None }; let a = if ctrl.is_some() { g.pts[0] } else { a };
                    let c2 = ctrl.unwrap_or([(a[0] + s.x) / 2., (a[1] + s.y) / 2.]); let n = 20; let pts: Vec<[f32; 2]> = (0..=n).map(|i| bez(a, c2, [s.x, s.y], i as f32 / n as f32)).collect(); let z: Vec<f32> = pts.iter().map(|p| g.w.ter.ground(p[0], p[1]) + 1. + g.elev.max(0.)).collect();
                    if g.road_mode == RoadMode::Parallel { for side in [-1., 1.] { m.ribbon(&pts, &z, g.road.d().width, side * g.gap / 2., 0., &|_| col); } } else { m.ribbon(&pts, &z, g.road.d().width, 0., 0., &|_| col); } } }
            let gz = g.w.ter.ground(s.x, s.y); m.bx([s.x, gz + 2., s.y], [2., 2., 2.], [1., 0.], if s.node.is_some() { [0.2, 1., 0.3, 0.9] } else if s.seg.is_some() { [1., 0.8, 0.2, 0.9] } else { [1., 1., 1., 0.7] }); }
        Tool::Build => { let d = g.w.def(&g.bdef); let (hw, hd) = (d.size[0] / 2., d.size[1] / 2.); let (cs, sn) = (g.rot.cos(), g.rot.sin()); let poly: Vec<[f32; 2]> = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].iter().map(|[u, v]| [x + u * cs - v * sn, y + u * sn + v * cs]).collect();
            let gz = g.w.ter.ground(x, y); m.prism(&poly, gz, gz + (d.floors.max(1) as f32) * 3.3, rgba([120, 220, 140], 0.5), rgba([120, 220, 140], 0.5)); }
        Tool::Zone | Tool::District | Tool::Terrain | Tool::Stop => { if !(g.tool == Tool::Zone && g.zone_rect) { ring(&mut m, if g.tool == Tool::District { g.brush_r * 2. } else if g.tool == Tool::Stop { 8. } else { g.brush_r }, rgba([255, 255, 255], 0.7)); }
            if let Some(a) = g.drag_from { let z = g.w.ter.ground(a[0], a[1]) + 1.; m.quad([a[0], z, a[1]], [x, z, a[1]], [x, z, y], [a[0], z, y], rgba([255, 255, 255], 0.25)); } }
        Tool::Tile => { let t = sim::zoning::tile_of(x, y); let (tx, ty) = ((t % TILES) as f32 * TILE, (t / TILES) as f32 * TILE); let z = 90.; let col = if g.w.tiles[t] { rgba([100, 255, 100], 0.15) } else { rgba([255, 220, 100], 0.25) };
            m.quad([tx, z, ty], [tx + TILE, z, ty], [tx + TILE, z, ty + TILE], [tx, z, ty + TILE], col); }
        _ => {} }
    m }
pub fn selection_mesh(g: &Game) -> MB { let mut m = MB::default(); let w = &g.w; let y = [1., 0.9, 0.2, 0.9];
    let route = |m: &mut MB, path: &[u32], from: usize| { for l in path.iter().skip(from) { if let Some(l) = w.links.get(l) { if let Some(s) = w.segs.get(&l.seg) { let z: Vec<f32> = s.z.iter().map(|v| v + 1.).collect(); m.ribbon(&s.pts, &z, 1.2, 0., 0., &|_| [0.3, 0.9, 1., 0.8]); } } } };
    match g.sel { Sel::Building(b) => if let Some(b) = w.buildings.get(&b) { let gz = w.ter.ground(b.x, b.y); for i in 0..b.poly.len() { let (p, q) = (b.poly[i], b.poly[(i + 1) % b.poly.len()]); m.ribbon(&[p, q], &[gz + 0.8, gz + 0.8], 1.2, 0., 0., &|_| y); } },
        Sel::Seg(s) => if let Some(s) = w.segs.get(&s) { let z: Vec<f32> = s.z.iter().map(|v| v + 0.8).collect(); m.ribbon(&s.pts, &z, s.d().width + 2., 0., 0., &|_| [1., 0.9, 0.2, 0.35]); },
        Sel::Node(n) => if let Some(n) = w.nodes.get(&n) { m.disc([n.x, n.z + 1., n.y], 12., [1., 0.9, 0.2, 0.4]); },
        Sel::Vehicle(v) => if let Some(v) = w.vehicles.get(&v) { route(&mut m, &v.path, v.pi); },
        Sel::Citizen(c) => if let Some(c) = w.citizens.get(&c) { if let Some(tr) = &c.trip { match tr.legs.get(tr.li) { Some(Leg::Walk { path, .. }) => route(&mut m, path, 0), Some(Leg::Drive { veh: Some(v), .. }) | Some(Leg::Taxi { veh: Some(v), .. }) | Some(Leg::Ride { veh: Some(v), .. }) => if let Some(v) = w.vehicles.get(v) { route(&mut m, &v.path, v.pi); }, _ => {} } } },
        Sel::None => {} }
    m }
