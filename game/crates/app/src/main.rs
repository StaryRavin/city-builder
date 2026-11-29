//! Градостроительный симулятор: окно Bevy, 3D-вид, ввод, панели egui поверх ядра `sim`.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod facade; mod meshbuf; mod render; mod tools; mod ui;
use bevy::prelude::*;
use bevy::core_pipeline::tonemapping::Tonemapping;
use bevy::input::mouse::{MouseMotion, MouseWheel};
use bevy::pbr::{CascadeShadowConfig, CascadeShadowConfigBuilder, DirectionalLightShadowMap, NotShadowCaster};
use bevy::render::camera::Exposure;
use bevy::window::PrimaryWindow;
use bevy_egui::{EguiContexts, EguiPlugin};
use render::Overlay;
use sim::defs::*;
use sim::util::*;
use sim::World;

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Sel { None, Building(Id), Seg(Id), Node(Id), Vehicle(Id), Citizen(Id) }
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Tool { Select, Road, Upgrade, Zone, Build, Demolish, Stop, District, Terrain, Tile }
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum RoadMode { Straight, Curve, Free, Grid, Parallel, Roundabout, Interchange }
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Win { None, Budget, Policies, Districts, Transit, Map, Editor, Settings, Help, Stats, Projects }

#[derive(Resource)]
pub struct Game { pub w: World, pub speed: usize, pub tool: Tool, pub ov: Overlay, pub sel: Sel, pub msg: String, pub msg_t: f64,
    pub road: RoadType, pub road_mode: RoadMode, pub elev: f32, pub snap_angle: bool, pub snap_len: bool, pub snap_grid: bool, pub pts: Vec<[f32; 2]>,
    pub zone: Option<Zone>, pub brush_r: f32, pub zone_rect: bool, pub bdef: String, pub rot: f32, pub upgrade: Option<Upgrade>, pub up_remove: bool, pub up_type: Option<RoadType>,
    pub line_edit: Option<Id>, pub line_mode: Mode, pub district: u16, pub brush: sim::terrain::Brush, pub brush_str: f32, pub cursor: Option<[f32; 3]>, pub follow: bool, pub show_tunnels: bool,
    pub win: Win, pub dirty_static: bool, pub last_static: f64, pub last_ter: (u64, u8, i32, usize, u64, u64), pub drag_from: Option<[f32; 2]>, pub block: f32, pub gap: f32, pub slope_from: Option<[f32; 3]>,
    pub editor_text: String, pub last_auto_signal: u64, pub lights_on: bool, pub stop_mode: Mode }
impl Game { pub fn new(w: World) -> Self { Game { w, speed: 1, tool: Tool::Select, ov: Overlay::None, sel: Sel::None, msg: String::new(), msg_t: 0., road: RoadType::Dirt, road_mode: RoadMode::Straight, elev: 0.,
    snap_angle: true, snap_len: false, snap_grid: false, pts: vec![], zone: Some(Zone::ResLow), brush_r: 24., zone_rect: false, bdef: "substation".into(), rot: 0., upgrade: Some(Upgrade::Trees), up_remove: false, up_type: None,
    line_edit: None, line_mode: Mode::Bus, district: 0, brush: sim::terrain::Brush::Raise, brush_str: 2., cursor: None, follow: false, show_tunnels: false, win: Win::None, dirty_static: true, last_static: -1., last_ter: (u64::MAX, 9, -1, 99, 0, 0), drag_from: None,
    block: 96., gap: 24., slope_from: None, editor_text: String::new(), last_auto_signal: 0, lights_on: false, stop_mode: Mode::Bus } }
    pub fn say(&mut self, s: impl Into<String>) { self.msg = s.into(); self.msg_t = 6.; } }
#[derive(Resource)]
pub struct Cam { pub target: Vec3, pub yaw: f32, pub pitch: f32, pub dist: f32 }
#[derive(Resource, Default)]
pub struct Handles { pub ent: Vec<(String, Entity, Handle<Mesh>)>, pub unlit: Vec<Handle<StandardMaterial>>, pub facades: Vec<Handle<StandardMaterial>> }
/// свет «как в прототипе»: экспозиция 1 и без тонмаппинга, цвет вершины × (окружающий + солнце·cos) даёт
/// ровно цвета карты. Окружающий свет Bevy дополнительно умножает на ≈0.452 (EnvBRDFApprox при шероховатости 1)
const AMBIENT_K: f32 = 0.452;
#[derive(Component)] pub struct MainCam;
#[derive(Component)] struct Sun;

pub const SPEEDS: [(f32, &str); 6] = [(0., "Пауза"), (60., "×1 (1 мин/с)"), (300., "×2 (5 мин/с)"), (1800., "×3 (30 мин/с)"), (7200., "×4 (2 ч/с)"), (21600., "×5 (6 ч/с)")];

fn main() {
    let mut w = if std::env::var("CITYSIM_DEMO").is_ok() { sim::scenario::demo_city(3) } else { sim::scenario::new_game(7) };
    if let Ok(d) = std::env::var("CITYSIM_DAYS") { let d: f64 = d.parse().unwrap_or(0.); w.run_minutes(d * 1440., 6.); }
    load_mods(&mut w);
    App::new()
        .insert_resource(ClearColor(Color::srgb_u8(render::SKY[0], render::SKY[1], render::SKY[2])))
        .insert_resource(DirectionalLightShadowMap { size: 4096 })
        // при автоснимке окно не забирает фокус: иначе колесо и клавиши, адресованные другим окнам, двигали камеру
        .add_plugins(DefaultPlugins.set(WindowPlugin { primary_window: Some(Window { title: "Город — градостроительный симулятор".into(), resolution: (1600f32, 900f32).into(), focused: std::env::var("CITYSIM_SHOT").is_err(), ..default() }), ..default() }))
        .add_plugins(EguiPlugin)
        .insert_resource(Game::new(w)).insert_resource(Cam { target: Vec3::new(1180., 20., 1170.), yaw: 2.2, pitch: 1.0, dist: 650. }).insert_resource(Handles::default())
        .add_systems(Startup, setup)
        .add_systems(Update, (sim_step, ui::ui_system, camera_input, tools::tools_system, rebuild_meshes, lighting, shot).chain())
        .run();
}
pub fn data_dir() -> std::path::PathBuf { std::env::current_exe().ok().and_then(|p| p.parent().map(|p| p.to_path_buf())).unwrap_or_else(|| ".".into()) }
fn load_mods(w: &mut World) { let dir = data_dir().join("mods"); if let Ok(rd) = std::fs::read_dir(&dir) { for e in rd.flatten() { if e.path().extension().is_some_and(|x| x == "json") {
    if let Ok(s) = std::fs::read_to_string(e.path()) { match sim::mods::apply_mod(w, &s) { Ok(m) => w.log(m), Err(e) => w.log(e) } } } } } }

fn setup(mut commands: Commands, mut meshes: ResMut<Assets<Mesh>>, mut mats: ResMut<Assets<StandardMaterial>>, mut images: ResMut<Assets<Image>>, mut h: ResMut<Handles>) {
    commands.spawn((Camera3d::default(), Projection::Perspective(PerspectiveProjection { fov: 40f32.to_radians(), near: 1., far: 20000., ..default() }), Transform::from_xyz(1500., 600., 1500.).looking_at(Vec3::new(1150., 0., 1150.), Vec3::Y), MainCam,
        DistanceFog { color: Color::srgb_u8(render::SKY[0], render::SKY[1], render::SKY[2]), falloff: FogFalloff::Linear { start: 3000., end: 9000. }, ..default() }, Msaa::Sample4,
        // цвета карты без искажений: тонмаппинг по умолчанию (TonyMcMapface) обесцвечивал палитру прототипа
        Tonemapping::None, Exposure { ev100: -(1.2f32).log2() }));
    commands.spawn((DirectionalLight { illuminance: 1500., shadows_enabled: true, shadow_depth_bias: 0.04, shadow_normal_bias: 1.2, ..default() }, Transform::from_xyz(-400., 700., -250.).looking_at(Vec3::ZERO, Vec3::Y), shadow_cascades(650.), Sun));
    commands.insert_resource(AmbientLight { color: Color::srgb(1., 0.98, 0.94), brightness: 0.5 / AMBIENT_K });
    // земля и дороги — со светом (на них ложатся тени), подобранным так, что ровная земля на солнце — ровно
    // цвет карты; клетки зон и вода — без освещения; дома, машины, деревья — со светом и отбрасывают тени
    let lit = mats.add(StandardMaterial { base_color: Color::WHITE, perceptual_roughness: 1.0, reflectance: 0.15, cull_mode: None, double_sided: true, ..default() });
    let ground = mats.add(StandardMaterial { base_color: Color::WHITE, perceptual_roughness: 1.0, reflectance: 0.0, cull_mode: None, double_sided: true, ..default() });
    let unlit = mats.add(StandardMaterial { base_color: Color::WHITE, unlit: true, cull_mode: None, double_sided: true, ..default() });
    let unlit_t = mats.add(StandardMaterial { base_color: Color::WHITE, unlit: true, alpha_mode: AlphaMode::Blend, cull_mode: None, double_sided: true, ..default() });
    let trans = mats.add(StandardMaterial { base_color: Color::WHITE, alpha_mode: AlphaMode::Blend, perceptual_roughness: 0.6, cull_mode: None, double_sided: true, ..default() });
    let glow = mats.add(StandardMaterial { base_color: Color::WHITE, unlit: true, cull_mode: None, double_sided: true, alpha_mode: AlphaMode::Blend, ..default() });
    h.unlit = vec![unlit.clone(), unlit_t.clone()];
    let spawn = |name: String, mat: Handle<StandardMaterial>, meshes: &mut Assets<Mesh>, h: &mut Handles, commands: &mut Commands| { let mh = meshes.add(meshbuf::MB::default().mesh());
        let mut e = commands.spawn((Mesh3d(mh.clone()), MeshMaterial3d(mat), Transform::default()));
        // тени отбрасывают только объёмные вещи; плоское (земля, дороги, вода, подсветка) — только принимает
        if !matches!(name.as_str(), "bld" | "vehicles" | "people" | "trees") && !name.starts_with("up") && !name.starts_with("base") { e.insert(NotShadowCaster); }
        h.ent.push((name, e.id(), mh)); };
    for (name, mat) in [("terrain", &ground), ("water", &unlit_t), ("roads", &ground), ("cells", &unlit), ("lights", &glow), ("bld", &lit), ("vehicles", &lit), ("people", &lit), ("trees", &lit), ("wind", &glow), ("precip", &trans), ("preview", &trans), ("select", &glow)] {
        spawn(name.into(), mat.clone(), &mut meshes, &mut h, &mut commands); }
    // фасады: текстура окон и карта ночного свечения на каждый стиль
    for (i, _) in facade::FSTYLES.iter().enumerate() { for kind in ["up", "base"] {
        let (tex, lt) = if kind == "up" { (facade::tex_up(i, false), facade::tex_up(i, true)) } else { (facade::tex_base(i, false), facade::tex_base(i, true)) };
        let m = mats.add(StandardMaterial { base_color: Color::WHITE, base_color_texture: Some(images.add(facade::image(tex))), emissive_texture: Some(images.add(facade::image(lt))), emissive: LinearRgba::BLACK, perceptual_roughness: 1.0, reflectance: 0.12, cull_mode: None, double_sided: true, ..default() });
        h.facades.push(m.clone()); spawn(format!("{}{}", kind, i), m, &mut meshes, &mut h, &mut commands); } }
}
fn set_mesh(h: &Handles, meshes: &mut Assets<Mesh>, name: &str, mb: meshbuf::MB) { if let Some((_, _, mh)) = h.ent.iter().find(|x| x.0.as_str() == name) { if let Some(m) = meshes.get_mut(mh) { *m = mb.mesh(); } } }

fn sim_step(mut g: ResMut<Game>, time: Res<Time>) { let dt = time.delta_secs(); if g.msg_t > 0. { g.msg_t -= dt as f64; }
    let rate = SPEEDS[g.speed].0; if rate <= 0. { return; } let game_sec = rate * dt.min(0.1); let step = if rate <= 300. { 2. } else if rate <= 1800. { 5. } else { 8. };
    let n = (game_sec / step).ceil() as usize; let t0 = std::time::Instant::now();
    for _ in 0..n { g.w.step(step); if t0.elapsed().as_millis() > 22 { break; } }
    if g.w.topo_ver != g.last_auto_signal { let tv = g.w.topo_ver; g.last_auto_signal = tv; sim::traffic::auto_signals(&mut g.w); }
}
fn camera_input(mut cam: ResMut<Cam>, keys: Res<ButtonInput<KeyCode>>, mouse: Res<ButtonInput<MouseButton>>, mut wheel: EventReader<MouseWheel>, mut motion: EventReader<MouseMotion>, time: Res<Time>, mut contexts: EguiContexts,
    mut q: Query<&mut Transform, With<MainCam>>, g: Res<Game>) {
    // в режиме автоснимка ввод игнорируется — кадр должен зависеть только от CITYSIM_CAM
    let auto = std::env::var("CITYSIM_SHOT").is_ok(); if auto { wheel.clear(); motion.clear(); }
    let over_ui = auto || contexts.ctx_mut().wants_pointer_input() || contexts.ctx_mut().is_pointer_over_area(); let kb = auto || contexts.ctx_mut().wants_keyboard_input();
    let dt = time.delta_secs(); let fwd = Vec3::new(cam.yaw.cos(), 0., cam.yaw.sin()); let right = Vec3::new(-fwd.z, 0., fwd.x); let sp = cam.dist * 1.2 * dt;
    if !kb { if keys.pressed(KeyCode::KeyW) || keys.pressed(KeyCode::ArrowUp) { cam.target -= fwd * sp; } if keys.pressed(KeyCode::KeyS) || keys.pressed(KeyCode::ArrowDown) { cam.target += fwd * sp; }
        if keys.pressed(KeyCode::KeyA) || keys.pressed(KeyCode::ArrowLeft) { cam.target += right * sp; } if keys.pressed(KeyCode::KeyD) || keys.pressed(KeyCode::ArrowRight) { cam.target -= right * sp; }
        if keys.pressed(KeyCode::KeyQ) { cam.yaw -= dt * 1.5; } if keys.pressed(KeyCode::KeyE) { cam.yaw += dt * 1.5; } if keys.pressed(KeyCode::KeyR) { cam.pitch = (cam.pitch + dt).min(1.45); } if keys.pressed(KeyCode::KeyF) { cam.pitch = (cam.pitch - dt).max(0.2); } }
    for e in wheel.read() { if !over_ui { cam.dist = (cam.dist * (1. - e.y * 0.1)).clamp(40., 4500.); } }
    for m in motion.read() { if over_ui { continue; } if mouse.pressed(MouseButton::Right) { cam.yaw += m.delta.x * 0.005; cam.pitch = (cam.pitch + m.delta.y * 0.004).clamp(0.2, 1.45); }
        if mouse.pressed(MouseButton::Middle) { let k = cam.dist * 0.0015; cam.target += right * m.delta.x * k; cam.target += fwd * m.delta.y * k; } }
    // следить за выбранной машиной/жителем
    if g.follow { let p = match g.sel { Sel::Vehicle(v) => g.w.vehicles.get(&v).and_then(|v| sim::traffic::vehicle_pos(&g.w, v)).map(|p| [p.0, p.1]), Sel::Citizen(c) => g.w.citizens.get(&c).and_then(|c| sim::trips::citizen_pos(&g.w, c)).map(|p| p.0), _ => None };
        if let Some(p) = p { cam.target.x += (p[0] - cam.target.x) * 0.2; cam.target.z += (p[1] - cam.target.z) * 0.2; } }
    cam.target.x = cam.target.x.clamp(0., MAP); cam.target.z = cam.target.z.clamp(0., MAP); cam.target.y = g.w.ter.ground(cam.target.x, cam.target.z);
    let off = Vec3::new(cam.yaw.cos() * cam.pitch.cos(), cam.pitch.sin(), cam.yaw.sin() * cam.pitch.cos()) * cam.dist;
    if let Ok(mut t) = q.get_single_mut() { *t = Transform::from_translation(cam.target + off).looking_at(cam.target, Vec3::Y); }
}
/// луч из курсора в рельеф
pub fn pick(w: &World, windows: &Query<&Window, With<PrimaryWindow>>, cams: &Query<(&Camera, &GlobalTransform), With<MainCam>>) -> Option<[f32; 3]> {
    let win = windows.get_single().ok()?; let cp = win.cursor_position()?; let (cam, gt) = cams.get_single().ok()?; let ray = cam.viewport_to_world(gt, cp).ok()?;
    let (o, d) = (ray.origin, *ray.direction); let mut t = 0.; let mut prev = o;
    for _ in 0..3000 { let p = o + d * t; let g = w.ter.ground(p.x, p.z) + w.ter.water(p.x, p.z);
        if p.y <= g { // уточнение
            let (mut a, mut b) = (prev, p); for _ in 0..12 { let m = (a + b) / 2.; if m.y <= w.ter.ground(m.x, m.z) + w.ter.water(m.x, m.z) { b = m; } else { a = m; } } return Some([b.x, b.z, b.y]); }
        prev = p; t += 3. + t * 0.004; if t > 12000. { break; } }
    None }
fn rebuild_meshes(mut g: ResMut<Game>, mut meshes: ResMut<Assets<Mesh>>, h: Res<Handles>, time: Res<Time>, cam: Res<Cam>) {
    let now = time.elapsed_secs_f64(); let night = g.w.env.daylight < 0.25; let season = g.w.env.season; let snow = g.w.env.snow_cover;
    // topo_ver — рельеф под дорогами подгоняется к полотну, поэтому новые дороги тоже обновляют землю
    let tk = (g.w.ter.ver, season, (snow * 10.) as i32, g.ov as usize, if matches!(g.ov, Overlay::None | Overlay::Districts | Overlay::Resources | Overlay::Groundwater) { 0 } else { (now / 3.) as u64 }, g.w.topo_ver);
    if tk != g.last_ter { g.last_ter = tk; set_mesh(&h, &mut meshes, "terrain", render::terrain_mesh(&g.w, g.ov, season, snow)); set_mesh(&h, &mut meshes, "trees", render::trees_mesh(&g.w, season, snow)); }
    if g.dirty_static || now - g.last_static > 0.7 || night != g.lights_on { g.dirty_static = false; g.last_static = now; g.lights_on = night;
        let (r, l) = render::roads_mesh(&g.w, g.ov, g.show_tunnels, night); set_mesh(&h, &mut meshes, "roads", r); set_mesh(&h, &mut meshes, "lights", l);
        let bm = render::buildings_mesh(&g.w, g.ov); set_mesh(&h, &mut meshes, "bld", bm.plain); for (i, m) in bm.up.into_iter().enumerate() { set_mesh(&h, &mut meshes, &format!("up{}", i), m); } for (i, m) in bm.base.into_iter().enumerate() { set_mesh(&h, &mut meshes, &format!("base{}", i), m); }
        set_mesh(&h, &mut meshes, "water", render::water_mesh(&g.w));
        let show_cells = g.tool == Tool::Zone || g.ov == Overlay::Zones; set_mesh(&h, &mut meshes, "cells", if show_cells { render::cells_mesh(&g.w) } else { meshbuf::MB::default() });
        set_mesh(&h, &mut meshes, "wind", if g.ov == Overlay::Wind { render::wind_mesh(&g.w) } else { meshbuf::MB::default() }); }
    let blink = (now * 4.) as i64 % 2 == 0; let selv = if let Sel::Vehicle(v) = g.sel { Some(v) } else { None }; let selc = if let Sel::Citizen(c) = g.sel { Some(c) } else { None };
    set_mesh(&h, &mut meshes, "vehicles", render::vehicles_mesh(&g.w, blink, selv)); set_mesh(&h, &mut meshes, "people", render::people_mesh(&g.w, selc));
    set_mesh(&h, &mut meshes, "precip", render::precipitation_mesh(&g.w, [cam.target.x, cam.target.z], now as f32));
    let pv = tools::preview_mesh(&g); set_mesh(&h, &mut meshes, "preview", pv); let sm = tools::selection_mesh(&g); set_mesh(&h, &mut meshes, "select", sm);
}
/// каскады теней под текущий масштаб камеры: вблизи — чёткие, издалека — до края видимой карты
fn shadow_cascades(dist: f32) -> CascadeShadowConfig { CascadeShadowConfigBuilder { num_cascades: 4, minimum_distance: 1., first_cascade_far_bound: (dist * 0.8).max(120.), maximum_distance: (dist * 3.).clamp(800., 9000.), overlap_proportion: 0.25 }.build() }
fn lighting(g: Res<Game>, cam: Res<Cam>, mut last_dist: Local<f32>, mut sun: Query<(&mut DirectionalLight, &mut Transform, &mut CascadeShadowConfig), With<Sun>>, mut amb: ResMut<AmbientLight>, mut clear: ResMut<ClearColor>, mut fog: Query<&mut DistanceFog>, h: Res<Handles>, mut mats: ResMut<Assets<StandardMaterial>>) {
    let e = &g.w.env; let h_ = (g.w.minute_of_day() / 60.) as f32; let dl = e.daylight; let ang = (h_ - 6.) / 12. * std::f32::consts::PI;
    let cloudy = matches!(e.weather, sim::model::Weather::Cloudy | sim::model::Weather::Rain | sim::model::Weather::Storm | sim::model::Weather::Snow);
    // яркость ровной земли: днём — цвет карты, ночью — четверть; доля окружающего света задаёт глубину теней
    // (в пасмурную погоду тени мягче). Солнце подбирается так, чтобы ровная земля всегда давала эту яркость
    let target = (0.25 + 0.75 * dl) * if cloudy { 0.95 } else { 1. }; let amb_share = if cloudy { 0.72 } else if dl < 0.3 { 0.6 } else { 0.45 };
    let dir = Vec3::new(-0.55 * ang.cos() - 0.3, ang.sin().max(0.25) * 1.2, -0.35).normalize();
    let a = target * amb_share; let d = ((target - a) / dir.y.max(0.3)).min(1.2);
    if let Ok((mut l, mut t, mut casc)) = sun.get_single_mut() { l.illuminance = d * std::f32::consts::PI; let dusk = (1. - ang.sin().abs()).powi(2) * dl; l.color = Color::srgb(1., 1. - dusk * 0.3, 1. - dusk * 0.55);
        *t = Transform::from_translation(dir * 1000.).looking_at(Vec3::ZERO, Vec3::Y);
        if (cam.dist - *last_dist).abs() > *last_dist * 0.15 { *last_dist = cam.dist; *casc = shadow_cascades(cam.dist); } }
    amb.brightness = a / AMBIENT_K; amb.color = if dl < 0.3 { Color::srgb(0.62, 0.68, 1.) } else { Color::srgb(1., 0.98, 0.94) };
    let day = Vec3::new(223., 231., 234.) / 255.; let sky = day.lerp(Vec3::new(0.06, 0.08, 0.16), 1. - dl).lerp(Vec3::new(0.7, 0.72, 0.74), if cloudy { 0.35 * dl } else { 0. });
    clear.0 = Color::srgb(sky.x, sky.y, sky.z); if let Ok(mut f) = fog.get_single_mut() { f.color = Color::srgb(sky.x, sky.y, sky.z); }
    // клетки зон и вода без освещения темнеют к ночи вручную; окна светятся ночью
    let k = target; for m in &h.unlit { if let Some(mm) = mats.get_mut(m) { let c = Color::srgb(k, k, k * (if dl < 0.3 { 1.15 } else { 1. })); if mm.base_color != c { mm.base_color = c; } } }
    let glow = ((0.35 - dl) / 0.35).clamp(0., 1.) * 1.6; for m in &h.facades { if let Some(mm) = mats.get_mut(m) { let e2 = LinearRgba::rgb(glow, glow * 0.9, glow * 0.7); if mm.emissive != e2 { mm.emissive = e2; } } }
}
/// автоскриншот для проверки (CITYSIM_SHOT=файл.png, CITYSIM_CAM=x,z,dist,pitch,yaw, CITYSIM_HOUR, CITYSIM_OV).
/// Снимок — не раньше чем через CITYSIM_SHOT_WAIT секунд (по умолчанию 5) и 60 кадров: при первом запуске
/// шейдеры компилируются несколько секунд, и ранний кадр выходил пустым; через 30 кадров после снимка — выход
fn shot(mut commands: Commands, mut n: Local<u32>, mut taken: Local<Option<u32>>, mut child: Local<Option<std::process::Child>>, time: Res<Time<Real>>, mut exit: EventWriter<AppExit>, mut cam: ResMut<Cam>, mut g: ResMut<Game>) {
    let Ok(path) = std::env::var("CITYSIM_SHOT") else { return }; *n += 1;
    if *n == 1 { if let Ok(c) = std::env::var("CITYSIM_CAM") { let v: Vec<f32> = c.split(',').filter_map(|x| x.parse().ok()).collect(); if v.len() >= 5 { cam.target.x = v[0]; cam.target.z = v[1]; cam.dist = v[2]; cam.pitch = v[3]; cam.yaw = v[4]; } }
        if let Ok(h) = std::env::var("CITYSIM_HOUR") { let h: f64 = h.parse().unwrap_or(12.); let d = g.w.day() as f64; g.w.time = d * 1440. + h * 60.; g.w.env.daylight = sim::environment::daylight(g.w.doy() as f64, h); }
        if let Ok(o) = std::env::var("CITYSIM_OV") { if let Some((ov, _)) = render::OVERLAYS.iter().find(|x| x.1.contains(o.as_str())) { g.ov = *ov; } }
        if let Ok(t) = std::env::var("CITYSIM_TOOL") { g.tool = match t.as_str() { "zone" => Tool::Zone, "road" => Tool::Road, "build" => Tool::Build, _ => Tool::Select }; }
        if let Ok(wn) = std::env::var("CITYSIM_WIN") { g.win = match wn.as_str() { "budget" => Win::Budget, "stats" => Win::Stats, "transit" => Win::Transit, "projects" => Win::Projects, "districts" => Win::Districts, "editor" => Win::Editor, _ => Win::None }; }
        g.speed = std::env::var("CITYSIM_SPEED").ok().and_then(|s| s.parse().ok()).unwrap_or(0); }
    let wait: f32 = std::env::var("CITYSIM_SHOT_WAIT").ok().and_then(|s| s.parse().ok()).unwrap_or(5.);
    if taken.is_none() && *n >= 60 && time.elapsed_secs() >= wait { *taken = Some(*n);
        // встроенный снимок Bevy берёт кадр до панелей egui; CITYSIM_XSHOT=1 — снимок окна целиком, с панелями
        if std::env::var("CITYSIM_XSHOT").is_ok() { *child = window_shot(&path); } else { commands.spawn(bevy::render::view::screenshot::Screenshot::primary_window()).observe(bevy::render::view::screenshot::save_to_disk(path)); } }
    let child_done = match child.as_mut() { Some(c) => !matches!(c.try_wait(), Ok(None)), None => true };
    if taken.is_some_and(|t| *n >= t + 30) && child_done { exit.send(AppExit::Success); } }
/// снимок окна игры вместе с панелями: на Windows — PrintWindow через PowerShell (только наше окно,
/// не экран), в Linux — `import` из ImageMagick
fn window_shot(path: &str) -> Option<std::process::Child> {
    if cfg!(windows) {
        let script = std::env::temp_dir().join("citysim_shot.ps1");
        let _ = std::fs::write(&script, r#"param([int]$procId, [string]$out)
Add-Type -AssemblyName System.Drawing
Add-Type 'using System; using System.Runtime.InteropServices; public class W { [DllImport("user32.dll")] public static extern bool SetProcessDPIAware(); [DllImport("user32.dll")] public static extern bool GetClientRect(IntPtr h, out RECT r); [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr hdc, uint f); public struct RECT { public int L, T, R, B; } }'
[W]::SetProcessDPIAware() | Out-Null
$h = (Get-Process -Id $procId).MainWindowHandle
$r = New-Object W+RECT; [W]::GetClientRect($h, [ref]$r) | Out-Null
$bmp = New-Object System.Drawing.Bitmap ($r.R - $r.L), ($r.B - $r.T)
$g = [System.Drawing.Graphics]::FromImage($bmp); $hdc = $g.GetHdc()
[W]::PrintWindow($h, $hdc, 3) | Out-Null   # PW_CLIENTONLY | PW_RENDERFULLCONTENT
$g.ReleaseHdc($hdc); $bmp.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)
"#);
        std::process::Command::new("powershell").args(["-NoProfile", "-ExecutionPolicy", "Bypass", "-File"]).arg(&script).args(["-procId", &std::process::id().to_string(), "-out", path]).spawn().ok()
    } else { std::process::Command::new("import").args(["-window", "root", path]).spawn().ok() } }
