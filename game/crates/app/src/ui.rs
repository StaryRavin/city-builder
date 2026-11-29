//! Панели egui: верхняя строка, инструменты, инспектор, окна бюджета, политик, районов,
//! транспорта, карты, редактора, настроек и справки.
use crate::render::{Overlay, OVERLAYS};
use crate::*;
use bevy_egui::egui::{self, Color32, RichText};
use sim::model::*;

fn bar(ui: &mut egui::Ui, label: &str, v: f32) { let c = if v > 0. { Color32::from_rgb(80, 190, 90) } else { Color32::from_rgb(210, 80, 70) };
    ui.vertical(|ui| { ui.label(RichText::new(label).small()); let (r, p) = ui.allocate_painter(egui::vec2(14., 34.), egui::Sense::hover()); let rect = r.rect; p.rect_filled(rect, 2., Color32::from_gray(50));
        let mid = rect.center().y; let h = (v.abs().min(1.)) * rect.height() / 2.; let rr = if v > 0. { egui::Rect::from_min_max(egui::pos2(rect.left(), mid - h), egui::pos2(rect.right(), mid)) } else { egui::Rect::from_min_max(egui::pos2(rect.left(), mid), egui::pos2(rect.right(), mid + h)) }; p.rect_filled(rr, 2., c); }); }
pub fn ui_system(mut contexts: EguiContexts, mut g: ResMut<Game>) { let ctx = contexts.ctx_mut().clone(); let g = &mut *g;
    top_bar(&ctx, g); tool_panel(&ctx, g); inspector(&ctx, g); bottom(&ctx, g); windows(&ctx, g);
    if g.msg_t > 0. { egui::Area::new("msg".into()).anchor(egui::Align2::CENTER_TOP, egui::vec2(0., 70.)).show(&ctx, |ui| { egui::Frame::popup(ui.style()).show(ui, |ui| { ui.label(RichText::new(&g.msg).size(15.)); }); }); }
    if let Some(go) = g.w.game_over.clone() { egui::Window::new("Игра окончена").collapsible(false).anchor(egui::Align2::CENTER_CENTER, egui::vec2(0., 0.)).show(&ctx, |ui| { ui.heading(go); if ui.button("Новая игра").clicked() { g.w = sim::scenario::new_game(7); } if ui.button("Включить бесконечные деньги и продолжить").clicked() { g.w.game_over = None; g.w.settings.sandbox_money = true; } }); }
}
fn top_bar(ctx: &egui::Context, g: &mut Game) { egui::TopBottomPanel::top("top").show(ctx, |ui| { ui.horizontal(|ui| { let w = &g.w;
    ui.label(RichText::new(fmt_money(w.budget.money)).size(17.).color(if w.budget.money < 0. { Color32::RED } else { Color32::from_rgb(120, 220, 120) }));
    if w.settings.sandbox_money { ui.label("∞"); }
    ui.separator(); ui.label(RichText::new(format!("Жителей: {}", w.stats.pop)).size(16.)); ui.label(format!("· {} · {}", MILESTONES[w.milestone].name, if w.stats.unemp > 0. { format!("безработица {:.0}%", w.stats.unemp * 100.) } else { String::new() }));
    ui.separator(); let (m, dow) = (w.minute_of_day(), w.dow()); let doy = w.doy(); let months = ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"]; let md = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    let (mut mo, mut d) = (0, doy); while mo < 11 && d >= md[mo] { d -= md[mo]; mo += 1; }
    ui.label(RichText::new(format!("{} {} {}, год {} · {:02}:{:02}", ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"][dow as usize], d + 1, months[mo], w.year(), (m / 60.) as i32, (m % 60.) as i32)).size(15.));
    ui.label(format!("{} · {:+.0}°C · {} · ветер {:.0} м/с", sim::environment::season_name(w.env.season), w.env.temp, w.env.weather.name(), w.env.wind_speed));
    ui.separator(); for (i, (_, n)) in SPEEDS.iter().enumerate() { if ui.selectable_label(g.speed == i, if i == 0 { "⏸" } else { &n[..n.find(' ').unwrap_or(n.len())] }).on_hover_text(*n).clicked() { g.speed = i; } }
    ui.separator(); let d = g.w.demand.clone(); bar(ui, "Ж", d.res); bar(ui, "К", d.com); bar(ui, "П", d.ind); bar(ui, "О", d.off);
    ui.separator(); for (wn, label) in [(Win::Budget, "Бюджет"), (Win::Policies, "Политики"), (Win::Districts, "Районы"), (Win::Transit, "Транспорт"), (Win::Projects, "Стройки"), (Win::Stats, "Статистика"), (Win::Map, "Карта"), (Win::Editor, "Редактор"), (Win::Settings, "Настройки"), (Win::Help, "Справка")] {
        if ui.selectable_label(g.win == wn, label).clicked() { g.win = if g.win == wn { Win::None } else { wn }; } } }); }); }

fn tool_panel(ctx: &egui::Context, g: &mut Game) { egui::SidePanel::left("tools").default_width(250.).show(ctx, |ui| { egui::ScrollArea::vertical().show(ui, |ui| {
    ui.horizontal_wrapped(|ui| { for (t, n) in [(Tool::Select, "Выбор"), (Tool::Road, "Дороги"), (Tool::Upgrade, "Улучшить"), (Tool::Zone, "Зоны"), (Tool::Build, "Здания"), (Tool::Demolish, "Снос"), (Tool::Stop, "Остановки"), (Tool::District, "Районы"), (Tool::Terrain, "Рельеф"), (Tool::Tile, "Участки")] {
        if ui.selectable_label(g.tool == t, n).clicked() { g.tool = t; g.pts.clear(); g.dirty_static = true; } } });
    ui.separator();
    match g.tool {
        Tool::Select => { ui.label("Клик — выбрать здание, дорогу, перекрёсток, машину или жителя."); ui.label("Камера: WASD/стрелки, колесо — масштаб, ПКМ — поворот, СКМ — сдвиг, Q/E, R/F."); }
        Tool::Road => { ui.label(RichText::new("Тип").strong()); egui::Grid::new("rt").num_columns(2).show(ui, |ui| { for (i, t) in ROAD_TOOLS.iter().enumerate() { if ui.selectable_label(g.road == *t, t.d().name).on_hover_text(format!("{} руб./100 м, {} бриг.-дн./100 м", t.d().cost, t.d().days100)).clicked() { g.road = *t; } if i % 2 == 1 { ui.end_row(); } } });
            ui.label(RichText::new("Способ").strong()); ui.horizontal_wrapped(|ui| { for (m, n) in [(RoadMode::Straight, "Прямая"), (RoadMode::Curve, "Кривая (3 клика)"), (RoadMode::Free, "Свободная (плавно)"), (RoadMode::Grid, "Сетка кварталов"), (RoadMode::Parallel, "Параллельные"), (RoadMode::Roundabout, "Кольцо"), (RoadMode::Interchange, "Развязка «ромб»")] { if ui.selectable_label(g.road_mode == m, n).clicked() { g.road_mode = m; g.pts.clear(); } } });
            ui.checkbox(&mut g.snap_angle, "Привязка к углу 15°"); ui.checkbox(&mut g.snap_len, "Привязка к длине 8 м"); ui.checkbox(&mut g.snap_grid, "Привязка к сетке 8 м");
            ui.horizontal(|ui| { ui.label(format!("Высота: {:+.0} м", g.elev)); if ui.button("+4 м").clicked() { g.elev += 4.; } if ui.button("−4 м").clicked() { g.elev -= 4.; } if ui.button("0").clicked() { g.elev = 0.; } });
            ui.label(RichText::new("> 4 м — эстакада/мост с опорами, < −4 м — тоннель. Над водой мост строится сам. PgUp/PgDn.").small());
            if g.road_mode == RoadMode::Grid { ui.add(egui::Slider::new(&mut g.block, 48.0..=200.0).text("квартал, м")); }
            if g.road_mode == RoadMode::Parallel { ui.add(egui::Slider::new(&mut g.gap, 12.0..=80.0).text("между осями, м")); }
            if g.road_mode == RoadMode::Roundabout { ui.add(egui::Slider::new(&mut g.brush_r, 20.0..=80.0).text("радиус, м")); }
            if g.road_mode == RoadMode::Interchange { ui.label("T — повернуть развязку"); }
            ui.checkbox(&mut g.show_tunnels, "Показывать тоннели и метро"); ui.label(RichText::new("ПКМ/Esc — закончить линию").small()); }
        Tool::Upgrade => { ui.label("Клик по дороге — реконструкция без сноса (действующая дорога перекрывается или сужается на время работ)."); ui.label(RichText::new("Сменить тип").strong());
            ui.horizontal_wrapped(|ui| { if ui.selectable_label(g.up_type.is_none(), "— (улучшение)").clicked() { g.up_type = None; } for t in ROAD_TOOLS { if ui.selectable_label(g.up_type == Some(t), t.d().name).clicked() { g.up_type = Some(t); } } });
            ui.label(RichText::new("Улучшение").strong()); ui.horizontal_wrapped(|ui| { for u in UPGRADES { if ui.selectable_label(g.upgrade == Some(u) && g.up_type.is_none(), u.name()).clicked() { g.upgrade = Some(u); g.up_type = None; } } });
            ui.checkbox(&mut g.up_remove, "Убрать улучшение вместо добавления"); }
        Tool::Zone => { for z in ALL_ZONES { let c = z.d().color; if ui.selectable_label(g.zone == Some(z), RichText::new(format!("■ {}", z.d().name)).color(Color32::from_rgb(c[0], c[1], c[2]))).clicked() { g.zone = Some(z); } }
            if ui.selectable_label(g.zone.is_none(), "✖ Снять зонирование").clicked() { g.zone = None; }
            ui.checkbox(&mut g.zone_rect, "Прямоугольником (тянуть)"); ui.add(egui::Slider::new(&mut g.brush_r, 8.0..=80.0).text("кисть, м"));
            ui.label(RichText::new("На грунтовых улицах сначала вырастут временные дома (трейлеры, бараки); на мощёных — капитальные. Нужны электричество и вода.").small()); }
        Tool::Build => { ui.label("T — повернуть. Здание строится как проект."); for (cat, items) in build_menu() { egui::CollapsingHeader::new(cat).default_open(cat == "Энергия" || cat == "Вода").show(ui, |ui| { for id in items { let d = g.w.def(id).clone(); let ok = g.w.unlocked(&d);
            let t = format!("{} — {}", d.name, if d.cost > 0. { fmt_money(d.cost) } else { "бесплатно".into() }); let r = ui.add_enabled(ok, egui::SelectableLabel::new(g.bdef == id, t)).on_hover_text(bdef_tip(&d)).on_disabled_hover_text(format!("Откроется: {}", MILESTONES[d.unlock.min(6)].name));
            if r.clicked() { g.bdef = id.into(); } } }); }
            let mods: Vec<String> = g.w.defs.keys().filter(|k| !build_menu().iter().any(|(_, v)| v.contains(&k.as_str()))).cloned().collect();
            if !mods.is_empty() { egui::CollapsingHeader::new("Из модов").show(ui, |ui| { for id in mods { let n = g.w.defs[&id].name.clone(); if ui.selectable_label(g.bdef == id, n).clicked() { g.bdef = id; } } }); } }
        Tool::Demolish => { ui.label("Клик по зданию — снос (расселение → отключение сетей → разборка → вывоз мусора). Клик по дороге — снос дороги (перекрытие, машины уезжают, разборка). Непостроенный план удаляется сразу."); }
        Tool::Stop => { ui.horizontal(|ui| { for m in [Mode::Bus, Mode::Tram] { if ui.selectable_label(g.stop_mode == m, transit(m).name).clicked() { g.stop_mode = m; } } });
            ui.label("Клик по улице — остановка. Если в окне «Транспорт» выбрана линия для правки, клик по остановке добавит её в линию. Станции метро, вокзалы и причалы ставятся как здания у путей/воды."); }
        Tool::District => { ui.label("Кисть района:"); let ds: Vec<(u16, String)> = g.w.districts.values().map(|d| (d.id, d.name.clone())).collect(); if ui.selectable_label(g.district == 0, "— Без района (стереть)").clicked() { g.district = 0; }
            for (id, n) in ds { if ui.selectable_label(g.district == id, n).clicked() { g.district = id; } } if ui.button("+ Новый район").clicked() { let n = format!("Район {}", g.w.districts.len() + 1); g.district = sim::progression::new_district(&mut g.w, &n); }
            ui.add(egui::Slider::new(&mut g.brush_r, 8.0..=120.0).text("кисть")); g.ov = Overlay::Districts; }
        Tool::Terrain => { use sim::terrain::Brush; ui.horizontal_wrapped(|ui| { for (b, n) in [(Brush::Raise, "Поднять"), (Brush::Lower, "Опустить"), (Brush::Level, "Выровнять"), (Brush::Smooth, "Сгладить"), (Brush::Slope, "Склон"), (Brush::Trees, "Посадить деревья"), (Brush::Untrees, "Вырубить")] { if ui.selectable_label(g.brush == b, n).clicked() { g.brush = b; } } });
            ui.add(egui::Slider::new(&mut g.brush_r, 8.0..=120.0).text("радиус")); ui.add(egui::Slider::new(&mut g.brush_str, 0.2..=8.0).text("сила")); ui.label(RichText::new("Склон: зажать в начале и тянуть к концу.").small()); }
        Tool::Tile => { ui.label(format!("Цена участка: {}", fmt_money(sim::progression::tile_cost(&g.w)))); ui.label(format!("Можно купить всего: {} (по вехам)", sim::progression::tiles_allowed(&g.w))); ui.label("Клик по соседнему участку — купить."); }
    }
    ui.separator(); ui.label(RichText::new("Инфовид").strong()); egui::ComboBox::from_id_salt("ov").selected_text(OVERLAYS.iter().find(|o| o.0 == g.ov).map(|o| o.1).unwrap_or("")).show_ui(ui, |ui| { for (o, n) in OVERLAYS { if ui.selectable_value(&mut g.ov, o, n).clicked() { g.dirty_static = true; } } });
    legend(ui, g.ov);
}); }); }
fn legend(ui: &mut egui::Ui, ov: Overlay) { let t = match ov { Overlay::None | Overlay::Districts | Overlay::Zones => return, Overlay::Power => "зелёный — есть ток, красный — нет; синие улицы — с коммуникациями", Overlay::Water => "синий — вода есть, жёлтый — плохое качество, красный — нет",
    Overlay::Resources => "чёрный — нефть, рыжий — руда, жёлтый — плодородные земли, зелёный — лес", Overlay::Wind => "стрелки — направление ветра (загрязнение воздуха сносит по ветру)", Overlay::Edu => "белый → синий: средний уровень образования",
    Overlay::Traffic => "зелёный — свободно, красный — пробка", _ => "зелёный — хорошо, красный — плохо" }; ui.label(RichText::new(t).small()); }
fn bdef_tip(d: &BDef) -> String { let mut s = format!("{}\nСтройка: {:.0} бригадо-дней\nСодержание: {}/день", d.name, d.days, fmt_money(d.upkeep));
    if d.jobs > 0 { s += &format!("\nРабочих мест: {}", d.jobs); } if d.power > 0. { s += &format!("\nМощность: {} МВт", d.power); } if d.lvcap > 0. { s += &format!("\nПодстанция: до {} МВт", d.lvcap); } if d.water > 0. { s += &format!("\nВода: {}", d.water); } if d.cap > 0 { s += &format!("\nВместимость: {}", d.cap); } if d.veh > 0 { s += &format!("\nМашин: {}", d.veh); } if d.radius > 0. { s += &format!("\nРадиус: {} м", d.radius); }
    if d.tourism > 0. { s += &format!("\nТуризм: +{}", d.tourism); } if d.homes > 0 { s += &format!("\nКвартир: {}", d.homes); } if !d.modules.is_empty() { s += "\nМодули: "; s += &d.modules.iter().map(|m| m.name.clone()).collect::<Vec<_>>().join(", "); } if d.needs_water { s += "\nСтавить у воды"; } s }

fn inspector(ctx: &egui::Context, g: &mut Game) { if g.sel == Sel::None { return; } egui::SidePanel::right("insp").default_width(310.).show(ctx, |ui| { egui::ScrollArea::vertical().show(ui, |ui| {
    if ui.button("✖ Закрыть").clicked() { g.sel = Sel::None; return; }
    match g.sel {
        Sel::Building(id) => building_panel(ui, g, id), Sel::Seg(id) => seg_panel(ui, g, id), Sel::Node(id) => node_panel(ui, g, id),
        Sel::Vehicle(id) => { let Some(v) = g.w.vehicles.get(&id).cloned() else { ui.label("Машина уехала"); return }; ui.heading(v.kind.name()); ui.checkbox(&mut g.follow, "Следить камерой");
            ui.label(format!("Скорость: {:.0} км/ч, ждёт: {:.0} с, перестроений маршрута: {}", v.v * 3.6, v.waited, v.rerouted)); if v.emergency { ui.label(RichText::new("! С сиреной — приоритет на перекрёстках").color(Color32::RED)); }
            if let Some(o) = v.owner.and_then(|o| g.w.citizens.get(&o)) { ui.label(format!("Водитель: {}", o.name)); if ui.button("Показать водителя").clicked() { g.sel = Sel::Citizen(o.id); } }
            if !v.passengers.is_empty() { ui.label(format!("Пассажиров: {}", v.passengers.len())); } if let Some(l) = v.line.and_then(|l| g.w.lines.get(&l)) { ui.label(format!("Линия: {}", l.name)); }
            ui.label(format!("Осталось звеньев маршрута: {}", v.path.len() - v.pi)); }
        Sel::Citizen(id) => { let Some(c) = g.w.citizens.get(&id).cloned() else { ui.label("Житель покинул город"); return }; ui.heading(&c.name); ui.checkbox(&mut g.follow, "Следить камерой");
            ui.label(format!("Возраст: {:.0}, образование: {}", c.age, EDU[c.edu as usize])); ui.label(format!("Сейчас: {}{}", c.state.name(), if c.tourist { " (турист)" } else if c.outside { " (живёт за городом)" } else { "" }));
            let pname = |p: Option<Place>| p.map(|p| match p { Place::B(b) => g.w.buildings.get(&b).map(|b| b.name.clone()).unwrap_or("?".into()), Place::Out(o) => g.w.outside.iter().find(|x| x.id == o).map(|x| x.name.clone()).unwrap_or("за городом".into()) }).unwrap_or("—".into());
            ui.label(format!("Дом: {}", pname(c.home))); ui.label(format!("Работа: {}", pname(c.job.map(Place::B)))); if let Some(s) = c.school { ui.label(format!("Учёба: {}", pname(Some(Place::B(s))))); }
            ui.label(format!("Счастье: {:.0}%, здоровье: {:.0}%{}", c.happy * 100., c.health * 100., if c.sick { ", болен" } else { "" }));
            if let Some(tr) = &c.trip { ui.label(format!("Едет: {} → {} ({})", tr.mode.name(), pname(Some(tr.dest)), match tr.legs.get(tr.li) { Some(Leg::Walk { .. }) => "идёт", Some(Leg::WalkTo { .. }) | Some(Leg::WalkCar { .. }) => "идёт пешком", Some(Leg::Drive { .. }) => "за рулём", Some(Leg::Wait { .. }) => "ждёт на остановке", Some(Leg::Ride { .. }) => "в транспорте", Some(Leg::Taxi { .. }) => "в такси", None => "" })); }
            ui.label(RichText::new("План на сегодня").strong()); for p in &c.plan { ui.label(format!("{:02}:{:02}–{:02}:{:02} {} — {}", ((p.from % 1440.) / 60.) as i32, (p.from % 60.) as i32, ((p.until % 1440.) / 60.) as i32, (p.until % 60.) as i32, p.act.name(), pname(Some(p.place)))); }
            if let Some(Place::B(h)) = c.home { if ui.button("К дому").clicked() { g.sel = Sel::Building(h); } } }
        Sel::None => {} } }); }); }
fn building_panel(ui: &mut egui::Ui, g: &mut Game, id: Id) { let Some(b) = g.w.buildings.get(&id).cloned() else { ui.label("Здания больше нет"); return }; let d = g.w.bdef(&b).cloned();
    ui.heading(&b.name); if let Some(z) = b.zone { ui.label(format!("{} · уровень {}{}", z.d().name, b.level, b.temp.map(|_| " · временное").unwrap_or(""))); }
    ui.label(format!("Состояние: {}", match b.st() { BState::Plan => "проект", BState::Build => "строится", BState::Open => "работает", BState::Evict => "расселение перед сносом", BState::Demolish => "разбирается", BState::Debris => "завалы — вывоз мусора" }));
    if let Some(p) = b.project.and_then(|p| g.w.projects.get(&p)) { ui.add(egui::ProgressBar::new(sim::construction::progress(p) as f32).text(format!("{} · ≈{:.0} дн.", p.note, sim::construction::eta_days(p)))); }
    ui.label(format!("Этажей: {}, участок {:.0} м², застройка {:.0} м²", b.floors, b.area, sim::zoning::footprint(&b)));
    if b.homes > 0 { ui.label(format!("Квартир: {} (занято {}), жителей: {}", b.homes, b.households.len(), b.residents.len())); if let Some(h) = b.households.first().and_then(|h| g.w.households.get(h)) { ui.label(format!("Аренда: {}/день, нагрузка {:.0}% дохода", fmt_money(h.rent), h.burden * 100.)); } }
    let ej = sim::population::effective_jobs(&g.w, &b); if ej > 0 || b.jobs > 0 { ui.label(format!("Рабочих мест: {} (занято {}), нужно образование: {}{}{}", ej, b.workers.len(), EDU[sim::zoning::job_edu(&g.w, &b) as usize], if b.downsized { " · сокращение" } else { "" }, if b.closed { " · закрыто, ищет арендатора" } else { "" })); }
    if b.zone.map(|z| matches!(z.kind(), ZKind::Com | ZKind::Mix)).unwrap_or(false) { ui.label(format!("Товары на складе: {:.0}, прибыль/день: {}", b.goods, fmt_money(b.profit))); }
    ui.label(format!("Электричество: {} · Вода: {} · Канализация: {}", if b.power { "да" } else { "НЕТ" }, if b.water { "да" } else { "НЕТ" }, if b.sewage { "да" } else { "НЕТ" }));
    ui.label(format!("Парковка: {}/{}", b.park_used, b.park_cap));
    ui.collapsing("Покрытие службами", |ui| { for (i, n) in COV_NAMES.iter().enumerate() { ui.add(egui::ProgressBar::new(b.cov[i]).text(*n)); } });
    if !b.warn.is_empty() { ui.label(RichText::new(&b.warn).color(Color32::YELLOW)); }
    if let Some(d) = &d { if d.cap > 0 { ui.label(format!("Загрузка: {} / {}", if d.cat == Cat::Edu { b.students.len() as f32 } else if d.cat == Cat::Health { b.patients.len() as f32 } else { b.stored }, sim::services::cap_of(&g.w, &b))); }
        if d.veh > 0 { ui.label(format!("Машин: {} в работе из {}", b.in_use, sim::services::veh_count(&g.w, &b))); }
        if d.power > 0. { ui.label(format!("Выработка: {:.1} МВт", sim::utilities::power_of(&g.w, &b))); } if b.is("substation") { ui.label(format!("Нагрузка: {:.2} / {} МВт{}", b.load, d.lvcap, if b.overload { " — ПЕРЕГРУЗ" } else { "" })); ui.label(format!("Питание по ЛЭП: {:.0}%", b.hv_ratio * 100.)); }
        if d.water > 0. { ui.label(format!("Подача воды: {:.1}, качество {:.0}%", b.output, b.quality * 100.)); } if d.sewage > 0. { ui.label(format!("Сброс: {:.1}", b.output)); }
        if b.is("hotel") { ui.label(format!("Гостей: {}/{}", b.guests, d.rooms)); }
        if !d.modules.is_empty() { ui.label(RichText::new("Модули").strong()); for m in &d.modules { let has = b.modules.contains(&m.id); ui.horizontal(|ui| { ui.label(format!("{}{}", if has { "✔ " } else { "" }, m.name)); if !has && ui.button(format!("Пристроить {}", fmt_money(m.cost))).clicked() { if sim::construction::project_for_module(&mut g.w, id, &m.id).is_some() { g.say("Пристройка запланирована"); } } }); } }
        if d.veh > 0 || d.radius > 0. { ui.label(RichText::new("Закреплено за районами").strong()); let ds: Vec<(u16, String)> = g.w.districts.values().map(|d| (d.id, d.name.clone())).collect(); if ds.is_empty() { ui.label(RichText::new("Создайте районы, чтобы закреплять службы").small()); }
            for (did, n) in ds { let mut on = b.serve.contains(&did); if ui.checkbox(&mut on, n).changed() { let bb = g.w.buildings.get_mut(&id).unwrap(); if on { bb.serve.push(did); } else { bb.serve.retain(|&x| x != did); } g.w.b_ver += 1; } }
            ui.label(RichText::new("Пусто — обслуживает весь город (ближайшие вызовы)").small()); } }
    if b.zone.is_some() { let mut h = b.historic; if ui.checkbox(&mut h, "Исторический статус (не меняет облик и уровень)").changed() { g.w.buildings.get_mut(&id).unwrap().historic = h; } }
    if !b.residents.is_empty() { ui.collapsing(format!("Жители ({})", b.residents.len()), |ui| { for r in b.residents.iter().take(40) { if let Some(c) = g.w.citizens.get(r) { if ui.link(format!("{}, {:.0} лет — {}", c.name, c.age, c.state.name())).clicked() { g.sel = Sel::Citizen(*r); } } } }); }
    if !b.workers.is_empty() { ui.collapsing(format!("Работники ({})", b.workers.len()), |ui| { for r in b.workers.iter().take(40) { if let Some(c) = g.w.citizens.get(r) { if ui.link(format!("{} — {}", c.name, EDU[c.edu as usize])).clicked() { g.sel = Sel::Citizen(*r); } } } }); }
    if ui.button("Снести").clicked() { sim::construction::project_for_demolish(&mut g.w, id); } }
fn seg_panel(ui: &mut egui::Ui, g: &mut Game, id: Id) { let Some(s) = g.w.segs.get(&id).cloned() else { ui.label("Дороги больше нет"); return }; let d = s.d();
    ui.heading(d.name); ui.label(format!("Длина {:.0} м · {} · состояние покрытия {:.0}%{}", s.len, match s.state { SegState::Plan => "проект", SegState::Build => "строится", SegState::Open => "открыта", SegState::Works => if s.closed { "перекрыта на ремонт" } else { "сужена на ремонт" } }, s.cond * 100., if s.snow > 0.3 { " · снег" } else { "" }));
    if s.f_elev > 0.05 { ui.label(format!("Мост/эстакада: {:.0}%", s.f_elev * 100.)); } if s.f_tunnel > 0.05 { ui.label(format!("Тоннель: {:.0}%", s.f_tunnel * 100.)); }
    if let Some(p) = s.project.and_then(|p| g.w.projects.get(&p)) { ui.add(egui::ProgressBar::new(sim::construction::progress(p) as f32).text(format!("{} · ≈{:.0} дн.", p.note, sim::construction::eta_days(p)))); }
    let q: usize = [id * 2, id * 2 + 1].iter().filter_map(|l| g.w.link_state.get(l)).map(|x| x.q.len()).sum(); ui.label(format!("Машин сейчас: {}, поток: {:.0}/ч", q, s.traffic));
    ui.label(format!("Улучшения: {}", s.up.iter().map(|u| u.name()).collect::<Vec<_>>().join(", "))); if s.park_cap > 0 { ui.label(format!("Парковка у обочины: {}/{}", s.park_used, s.park_cap)); }
    let mut nm = s.name.clone(); ui.horizontal(|ui| { ui.label("Название:"); if ui.text_edit_singleline(&mut nm).changed() { g.w.segs.get_mut(&id).unwrap().name = nm.clone(); } }); }
fn node_panel(ui: &mut egui::Ui, g: &mut Game, id: Id) { sim::roads::ensure_graph(&mut g.w); let Some(n) = g.w.nodes.get(&id).cloned() else { return }; ui.heading("Перекрёсток");
    let has = n.signal.is_some(); if ui.button(if has { "Убрать светофор" } else { "Поставить светофор" }).clicked() { let sg = if has { None } else { sim::traffic::auto_signal(&g.w, id, false) }; g.w.nodes.get_mut(&id).unwrap().signal = sg; }
    if let Some(sg) = n.signal.clone() { let mut sep = sg.separate_left; if ui.checkbox(&mut sep, "Раздельные фазы левых поворотов").changed() { let s2 = sim::traffic::auto_signal(&g.w, id, sep); g.w.nodes.get_mut(&id).unwrap().signal = s2; }
        for (i, ph) in sg.phases.iter().enumerate() { let mut dur = ph.dur; ui.horizontal(|ui| { ui.label(format!("Фаза {} ({}), подходов {}:", i + 1, ph.turns, ph.links.len())); if ui.add(egui::Slider::new(&mut dur, 6.0..=90.0).suffix(" с")).changed() { if let Some(s) = g.w.nodes.get_mut(&id).unwrap().signal.as_mut() { s.phases[i].dur = dur; } } }); } }
    let ins: Vec<u32> = g.w.node_in.get(&id).cloned().unwrap_or_default(); let outs: Vec<u32> = g.w.node_out.get(&id).cloned().unwrap_or_default();
    let name = |w: &World, l: u32| { let s = &w.segs[&(l >> 1)]; format!("{}{}", if s.name.is_empty() { s.d().name.to_string() } else { s.name.clone() }, if l & 1 == 1 { " ←" } else { " →" }) };
    ui.label(RichText::new("Приоритет (главная дорога)").strong()); for &i in &ins { let mut on = n.prio.contains(&i); if ui.checkbox(&mut on, format!("Главная: {}", name(&g.w, i))).changed() { let nn = g.w.nodes.get_mut(&id).unwrap(); if on { nn.prio.push(i); } else { nn.prio.retain(|&x| x != i); } } }
    ui.label(RichText::new("Разрешённые повороты").strong());
    for &i in &ins { if g.w.links[&i].lanes == 0 { continue; } ui.label(format!("С {}:", name(&g.w, i))); for &o in &outs { if g.w.links[&o].lanes == 0 { continue; } let tt = sim::roads::turn_type(&g.w, i, o); if tt == 'U' && (i >> 1) == (o >> 1) { continue; }
        let mut on = !n.bans.contains(&(i, o)); let lanes = sim::roads::lanes_for(&g.w, i, o);
        ui.horizontal(|ui| { if ui.checkbox(&mut on, format!("{} на {} (полосы {:?})", match tt { 'L' => "налево", 'R' => "направо", 'S' => "прямо", _ => "разворот" }, name(&g.w, o), lanes)).changed() { let nn = g.w.nodes.get_mut(&id).unwrap(); if on { nn.bans.retain(|x| *x != (i, o)); } else { nn.bans.push((i, o)); } g.w.topo_ver += 1; }
            let nl = g.w.links[&i].lanes; if nl > 1 { for k in 0..nl { let mut has = lanes.contains(&k); if ui.checkbox(&mut has, format!("{}", k + 1)).on_hover_text("полоса (1 — правая)").changed() { let mut v = lanes.clone(); if has { v.push(k); } else { v.retain(|&x| x != k); } v.sort(); let nn = g.w.nodes.get_mut(&id).unwrap(); nn.lane_conn.retain(|(key, _)| *key != (i, o)); if !v.is_empty() { nn.lane_conn.push(((i, o), v)); } } } } }); } } }

fn bottom(ctx: &egui::Context, g: &mut Game) { egui::TopBottomPanel::bottom("bottom").default_height(90.).resizable(true).show(ctx, |ui| { ui.columns(2, |cols| {
    cols[0].label(RichText::new("События").strong()); egui::ScrollArea::vertical().id_salt("log").max_height(70.).stick_to_bottom(true).show(&mut cols[0], |ui| { for (t, s) in g.w.log.iter().rev().take(30).collect::<Vec<_>>().into_iter().rev() { ui.label(format!("д.{} {}", (*t / 1440.) as i64, s)); } });
    let act: Vec<&Project> = g.w.projects.values().filter(|p| matches!(p.status, PStatus::Queued | PStatus::Active)).collect(); let crews_busy = g.w.crews.values().filter(|c| c.state != CrewState::Idle && c.src != CrewSrc::Private).count(); let crews = g.w.crews.values().filter(|c| c.src != CrewSrc::Private).count();
    cols[1].label(RichText::new(format!("Стройки: {} · городские бригады заняты {}/{} · частные застройщики {}", act.len(), crews_busy, crews, g.w.crews.values().filter(|c| c.src == CrewSrc::Private).count())).strong());
    egui::ScrollArea::vertical().id_salt("pr").max_height(70.).show(&mut cols[1], |ui| { for p in act.iter().filter(|p| !p.private).take(12) { ui.add(egui::ProgressBar::new(sim::construction::progress(p) as f32).text(format!("{} — {}", p.name, p.note))); } });
}); }); }

fn windows(ctx: &egui::Context, g: &mut Game) { let mut open = g.win != Win::None; let title = match g.win { Win::Budget => "Бюджет и налоги", Win::Policies => "Политики города", Win::Districts => "Районы", Win::Transit => "Общественный транспорт", Win::Map => "Карта и участки", Win::Editor => "Редактор и моды", Win::Settings => "Настройки и песочница", Win::Help => "Справка", Win::Stats => "Статистика", Win::Projects => "Стройки и бригады", Win::None => return };
    egui::Window::new(title).open(&mut open).default_width(460.).default_pos(egui::pos2(300., 80.)).show(ctx, |ui| { egui::ScrollArea::vertical().max_height(650.).show(ui, |ui| { match g.win {
        Win::Budget => budget_win(ui, g), Win::Policies => policies_win(ui, g, None), Win::Districts => districts_win(ui, g), Win::Transit => transit_win(ui, g), Win::Map => map_win(ui, g), Win::Editor => editor_win(ui, g), Win::Settings => settings_win(ui, g), Win::Help => help_win(ui), Win::Stats => stats_win(ui, g), Win::Projects => projects_win(ui, g), Win::None => {} } }); });
    if !open { g.win = Win::None; } }
fn budget_win(ui: &mut egui::Ui, g: &mut Game) { let b = &g.w.budget; let inc: f64 = b.last.inc.values().sum(); let exp: f64 = b.last.exp.values().sum();
    ui.label(RichText::new(format!("Вчера: доход {} · расход {} · итог {}", fmt_money(inc), fmt_money(exp), fmt_money(inc - exp))).strong());
    ui.columns(2, |c| { c[0].label("Доходы:"); for (k, v) in &b.last.inc { c[0].label(format!("{}: {}", tr(k), fmt_money(*v))); } c[1].label("Расходы:"); for (k, v) in &b.last.exp { c[1].label(format!("{}: {}", tr(k), fmt_money(*v))); } });
    ui.separator(); ui.label(RichText::new("Налоги, %").strong()); let t = &mut g.w.budget.tax;
    for (i, e) in EDU.iter().enumerate() { ui.add(egui::Slider::new(&mut t.res[i], 0.0..=29.0).text(format!("Жильё — {}", e))); }
    ui.add(egui::Slider::new(&mut t.com, 0.0..=29.0).text("Коммерция")); ui.add(egui::Slider::new(&mut t.off, 0.0..=29.0).text("Офисы")); ui.add(egui::Slider::new(&mut t.ind, 0.0..=29.0).text("Промышленность"));
    for (gd, v) in t.branch.iter_mut() { ui.add(egui::Slider::new(v, 0.0..=29.0).text(format!("Отрасль: {}", gd.name()))); }
    ui.separator(); ui.label(RichText::new("Финансирование служб, % (день / ночь)").strong());
    for (c, f) in g.w.budget.funding.iter_mut() { ui.horizontal(|ui| { ui.label(c.name()); ui.add(egui::Slider::new(&mut f.day, 50.0..=150.0).text("день")); ui.add(egui::Slider::new(&mut f.night, 50.0..=150.0).text("ночь")); }); }
    ui.separator(); ui.label(RichText::new("Кредиты").strong()); for l in &g.w.budget.loans { ui.label(format!("{} под {:.0}% — осталось {} дн.", fmt_money(l.amount), l.rate * 100., l.days_left)); }
    ui.horizontal(|ui| { for a in [100000., 300000., 1000000.] { if ui.button(format!("Взять {}", fmt_money(a))).clicked() { if !sim::economy::take_loan(&mut g.w, a) { g.say("Не больше трёх кредитов"); } } } });
    ui.separator(); ui.label("История (деньги):"); let hist: Vec<f64> = g.w.budget.history.iter().map(|h| h.money).collect(); spark(ui, &hist); }
fn tr(k: &str) -> &str { match k { "tax_res" => "налог с жителей", "tax_com" => "налог коммерции", "tax_off" => "налог офисов", "tax_ind" => "налог промышленности", "services" => "службы", "roads" => "содержание дорог", "transit" => "транспорт", "construction" => "стройка", "contractors" => "подрядчики", "import" => "импорт", "export" => "экспорт", "parking" => "парковки", "tourism" => "туризм", "loan" => "кредит", "loans" => "выплаты по кредитам", "policies" => "политики", "tiles" => "покупка участков", "milestone" => "награда за веху", "taxi" => "такси", _ => k } }
fn spark(ui: &mut egui::Ui, v: &[f64]) { let (r, p) = ui.allocate_painter(egui::vec2(420., 60.), egui::Sense::hover()); let rect = r.rect; p.rect_filled(rect, 3., Color32::from_gray(30)); if v.len() < 2 { return; }
    let (mn, mx) = v.iter().fold((f64::MAX, f64::MIN), |a, &x| (a.0.min(x), a.1.max(x))); let pts: Vec<egui::Pos2> = v.iter().enumerate().map(|(i, &x)| egui::pos2(rect.left() + i as f32 / (v.len() - 1) as f32 * rect.width(), rect.bottom() - ((x - mn) / (mx - mn).max(1.)) as f32 * rect.height())).collect();
    p.add(egui::Shape::line(pts, egui::Stroke::new(1.5f32, Color32::LIGHT_GREEN))); }
fn policies_win(ui: &mut egui::Ui, g: &mut Game, district: Option<u16>) { for p in POLICIES { let mut on = match district { None => g.w.policies.contains(&p), Some(d) => g.w.districts.get(&d).is_some_and(|x| x.policies.contains(&p)) };
    if ui.checkbox(&mut on, p.name()).changed() { match district { None => { if on { g.w.policies.insert(p); } else { g.w.policies.remove(&p); } } Some(d) => if let Some(x) = g.w.districts.get_mut(&d) { if on { x.policies.insert(p); } else { x.policies.remove(&p); } } } g.w.topo_ver += 1; } } }
fn districts_win(ui: &mut egui::Ui, g: &mut Game) { if ui.button("+ Новый район").clicked() { let n = format!("Район {}", g.w.districts.len() + 1); sim::progression::new_district(&mut g.w, &n); }
    ui.label("Границы рисуются инструментом «Районы»."); let ids: Vec<u16> = g.w.districts.keys().cloned().collect();
    for id in ids { egui::CollapsingHeader::new(g.w.districts[&id].name.clone()).id_salt(id).show(ui, |ui| { let d = g.w.districts.get_mut(&id).unwrap(); ui.text_edit_singleline(&mut d.name);
        ui.horizontal(|ui| { ui.label("Стиль:"); if ui.selectable_label(d.style.is_none(), "как в городе").clicked() { d.style = None; } for s in STYLES { if ui.selectable_label(d.style == Some(s), s.d().name).clicked() { d.style = Some(s); } } });
        ui.add(egui::Slider::new(&mut d.tax.res, -5.0..=10.0).text("надбавка: жильё")); ui.add(egui::Slider::new(&mut d.tax.com, -5.0..=10.0).text("коммерция")); ui.add(egui::Slider::new(&mut d.tax.off, -5.0..=10.0).text("офисы")); ui.add(egui::Slider::new(&mut d.tax.ind, -5.0..=10.0).text("промышленность"));
        ui.label(RichText::new("Политики района").strong()); policies_win(ui, g, Some(id));
        let n = sim::services::needs(&g.w, Some(id)); needs_ui(ui, &n); }); }
    ui.separator(); ui.label(RichText::new("Весь город").strong()); let n = sim::services::needs(&g.w, None); needs_ui(ui, &n); }
fn needs_ui(ui: &mut egui::Ui, n: &sim::services::Needs) { ui.label(format!("Жителей {}: детей 6–13 — {} (мест в нач. школах {}, занято {}), подростков — {} (мест {}, занято {}), 18–22 — {} (мест в вузах {})", n.pop, n.kids, n.cap_school1, n.used_school1, n.teens, n.cap_school2, n.used_school2, n.young, n.cap_college));
    ui.label(format!("Пожилых: {} · нужно больничных мест ≈ {} (есть {}, занято {})", n.elderly, n.hospital_need, n.cap_health, n.used_health)); ui.label(format!("Ожидаемо смертей в год ≈ {:.0} · кладбище {:.0}/{}", n.exp_deaths, n.used_cem, n.cap_cem)); ui.label(format!("Мусор ≈ {:.2} т/день · полигон {:.0}/{} т", n.garbage_t, n.used_land, n.cap_land)); }
fn transit_win(ui: &mut egui::Ui, g: &mut Game) { ui.horizontal(|ui| { ui.label("Новая линия:"); for m in LINE_MODES { if ui.button(transit(m).name).clicked() { let id = sim::transit::create_line(&mut g.w, m, vec![], None); g.line_edit = Some(id); g.tool = Tool::Stop; g.stop_mode = if m == Mode::Tram { Mode::Tram } else { Mode::Bus }; } } });
    ui.label(RichText::new("Автобус и трамвай: остановки ставятся инструментом «Остановки». Метро, поезд, паром: остановки — станции/вокзалы/причалы (выбирайте их ниже).").small());
    let ids: Vec<Id> = g.w.lines.keys().cloned().collect();
    for id in ids { let l = g.w.lines[&id].clone(); egui::CollapsingHeader::new(format!("{} — {} ост., {} маш., {} пасс.", l.name, l.stops.len(), l.veh.len(), l.stats.riders)).id_salt(id).show(ui, |ui| {
        let ln = g.w.lines.get_mut(&id).unwrap(); ui.text_edit_singleline(&mut ln.name); ui.add(egui::Slider::new(&mut ln.nveh, 0..=40).text("машин на линии")); ui.add(egui::Slider::new(&mut ln.fare, 0.0..=200.0).text("цена билета, руб.")); ui.checkbox(&mut ln.active, "Работает");
        if !l.warn.is_empty() { ui.label(RichText::new(&l.warn).color(Color32::YELLOW)); }
        ui.label(format!("Интервал ≈ {:.1} мин · сегодня пассажиров {} · доход {}", sim::transit::headway(&g.w, &l), l.stats.today, fmt_money(l.stats.income)));
        if ui.selectable_label(g.line_edit == Some(id), "Добавлять остановки кликом").clicked() { g.line_edit = if g.line_edit == Some(id) { None } else { Some(id) }; g.tool = Tool::Stop; }
        for (k, s) in l.stops.iter().enumerate() { ui.horizontal(|ui| { ui.label(format!("{}. {}", k + 1, g.w.stops.get(s).map(|x| x.name.clone()).unwrap_or("?".into()))); if ui.small_button("✖").clicked() { g.w.lines.get_mut(&id).unwrap().stops.retain(|x| x != s); g.w.transit_ver += 1; } }); }
        if matches!(l.mode, Mode::Metro | Mode::Train | Mode::Ferry) { let want = match l.mode { Mode::Metro => Mode::Metro, Mode::Train => Mode::Train, _ => Mode::Ferry }; let st: Vec<(Id, String)> = g.w.stops.values().filter(|s| s.mode == want && !l.stops.contains(&s.id)).map(|s| (s.id, s.name.clone())).collect();
            for (s, n) in st { if ui.button(format!("+ {}", n)).clicked() { g.w.lines.get_mut(&id).unwrap().stops.push(s); g.w.transit_ver += 1; } } }
        if ui.button("Удалить линию").clicked() { sim::transit::delete_line(&mut g.w, id); } }); }
    ui.separator(); let m = &g.w.stats.modes; let tot: u64 = m.values().sum(); ui.label(RichText::new("Выбор способа поездок (всего)").strong()); for (k, v) in m { ui.label(format!("{}: {:.0}%", k, *v as f64 / tot.max(1) as f64 * 100.)); } }
fn map_win(ui: &mut egui::Ui, g: &mut Game) { ui.label(format!("Веха: {} · куплено участков {} из {} доступных · цена следующего {}", MILESTONES[g.w.milestone].name, g.w.tiles.iter().filter(|x| **x).count(), sim::progression::tiles_allowed(&g.w), fmt_money(sim::progression::tile_cost(&g.w))));
    egui::Grid::new("tiles").show(ui, |ui| { for j in 0..TILES { for i in 0..TILES { let t = j * TILES + i; let own = g.w.tiles[t]; let ok = sim::progression::can_buy_tile(&g.w, t).is_ok();
        let b = egui::Button::new(if own { "✔" } else if ok { "купить" } else { "·" }).min_size(egui::vec2(56., 40.)).fill(if own { Color32::from_rgb(60, 120, 60) } else if ok { Color32::from_rgb(120, 110, 50) } else { Color32::from_gray(50) });
        if ui.add(b).clicked() && !own { match sim::progression::buy_tile(&mut g.w, t) { Ok(()) => g.say("Участок куплен"), Err(e) => g.say(e) } g.w.ter.ver += 1; } } ui.end_row(); } });
    ui.separator(); ui.label(RichText::new("Внешние связи").strong()); for o in &g.w.outside { ui.label(format!("{} — {:?}", o.name, o.mode)); }
    ui.label(RichText::new("Доведите шоссе или железную дорогу до края карты — появится новая связь. Порт и аэропорт открывают морской и воздушный пути.").small());
    ui.separator(); ui.label(RichText::new("Вехи").strong()); for (i, m) in MILESTONES.iter().enumerate() { ui.label(format!("{} {} — от {} жителей, +{} уч., награда {}", if i <= g.w.milestone { "✔" } else { "○" }, m.name, m.pop, m.tiles, fmt_money(m.money))); } }
fn editor_win(ui: &mut egui::Ui, g: &mut Game) { ui.label(RichText::new("Редактор карты").strong()); ui.label("Рельеф и деревья — инструмент «Рельеф». Ниже — вода и ресурсы той же кистью:");
    use sim::terrain::Brush; ui.horizontal_wrapped(|ui| { for (b, n) in [(Brush::Water, "Добавить воду"), (Brush::Oil, "Нефть"), (Brush::Ore, "Руда"), (Brush::Fertile, "Плодородная земля"), (Brush::Forest, "Лес (ресурс)")] { if ui.button(n).clicked() { g.brush = b; g.tool = Tool::Terrain; g.ov = if b == Brush::Water { Overlay::None } else { Overlay::Resources }; } } });
    if ui.button("Поставить исток реки под камерой").clicked() { if let Some(c) = g.cursor { let i = (c[0] / sim::terrain::CS) as usize; let j = (c[1] / sim::terrain::CS) as usize; g.w.ter.sources.push(sim::terrain::Source { i: i.min(159), j: j.min(159), rate: 3. }); g.say("Исток добавлен"); } }
    if ui.button("Новая пустая плоская карта").clicked() { g.w = World::new(9, true); g.w.tiles = vec![true; 25]; g.say("Пустая карта: всё куплено, рисуйте рельеф и воду"); }
    ui.separator(); ui.label(RichText::new("Редактор объектов и моды").strong()); ui.label("Каталог зданий в JSON: правьте поля (размер, цена, рабочие места, мощность…) или добавляйте свои здания и нажмите «Применить». «Сохранить как мод» запишет файл в папку mods рядом с игрой — он загрузится при следующем запуске.");
    if ui.button("Загрузить каталог в редактор").clicked() { g.editor_text = sim::mods::export_defs(&g.w); }
    ui.add(egui::TextEdit::multiline(&mut g.editor_text).code_editor().desired_rows(14).desired_width(440.));
    ui.horizontal(|ui| { if ui.button("Применить").clicked() { let t = g.editor_text.clone(); match sim::mods::apply_mod(&mut g.w, &t) { Ok(m) => g.say(m), Err(e) => g.say(e) } }
        if ui.button("Сохранить как мод").clicked() { let dir = data_dir().join("mods"); let _ = std::fs::create_dir_all(&dir); let p = dir.join(format!("my_mod_{}.json", g.w.day())); match std::fs::write(&p, &g.editor_text) { Ok(()) => g.say(format!("Сохранено: {}", p.display())), Err(e) => g.say(e.to_string()) } } });
    ui.label(format!("Загруженные моды: {}", if g.w.mods.is_empty() { "нет".into() } else { g.w.mods.join(", ") })); }
fn settings_win(ui: &mut egui::Ui, g: &mut Game) { let s = &mut g.w.settings; ui.label(RichText::new("Песочница").strong()); ui.checkbox(&mut s.sandbox_money, "Бесконечные деньги"); ui.checkbox(&mut s.unlock_all, "Открыть всё сразу (здания и вся карта)"); ui.checkbox(&mut s.instant_build, "Мгновенная стройка");
    ui.separator(); ui.label(RichText::new("Стройка").strong()); ui.add(egui::Slider::new(&mut s.contractors, 0..=20).text("наёмные бригады (+6000 руб./смена, +2000 руб./день)"));
    ui.separator(); ui.label(RichText::new("Обмен с соседями (нужна «Межсистемная связь»)").strong()); ui.checkbox(&mut s.trade_power, "Покупать/продавать электричество"); ui.checkbox(&mut s.trade_water, "Покупать воду"); ui.checkbox(&mut s.trade_garbage, "Вывозить мусор за город");
    ui.separator(); ui.label(RichText::new("Архитектурный стиль города").strong()); ui.horizontal(|ui| { for st in STYLES { if ui.selectable_label(s.style == st, st.d().name).clicked() { s.style = st; for b in g.w.buildings.values_mut() { if b.historic { continue; } if g.w.districts.get(&b.district).and_then(|d| d.style).is_none() { let sd = st.d(); b.style = Some(st); b.wall = sd.walls[b.id as usize % sd.walls.len()]; b.roof = sd.roofs[(b.id as usize >> 2) % sd.roofs.len()]; } } g.dirty_static = true; } } });
    ui.separator(); ui.horizontal(|ui| { if ui.button("Сохранить").clicked() { let p = data_dir().join("saves"); let _ = std::fs::create_dir_all(&p); match std::fs::write(p.join("city.json"), sim::mods::save(&g.w)) { Ok(()) => g.say("Сохранено в saves/city.json"), Err(e) => g.say(e.to_string()) } }
        if ui.button("Загрузить").clicked() { match std::fs::read_to_string(data_dir().join("saves").join("city.json")).map_err(|e| e.to_string()).and_then(|s| sim::mods::load(&s)) { Ok(w) => { g.w = w; g.sel = Sel::None; g.say("Загружено"); } Err(e) => g.say(e) } }
        if ui.button("Новая игра").clicked() { g.w = sim::scenario::new_game(7); g.sel = Sel::None; } if ui.button("Демо-город").clicked() { g.w = sim::scenario::demo_city(3); g.sel = Sel::None; } }); }
fn stats_win(ui: &mut egui::Ui, g: &mut Game) { let s = &g.w.stats; ui.label(format!("Население {} · трудоспособных {} · занятых {} · безработица {:.1}%", s.pop, s.labor, s.employed, s.unemp * 100.)); ui.label(format!("Жильё: {} квартир, свободно {} · бездомных семей {}", s.homes, s.vac_homes, s.homeless));
    ui.label(format!("Свободных рабочих мест: {} · приезжих работников {}", s.vac_jobs, s.commuters)); ui.label(format!("Счастье: {:.0}% · индекс цен {:.2} · экономический цикл {:+.2}", s.happy * 100., g.w.econ.price_idx, g.w.econ.cycle));
    ui.label(format!("Родилось {} · умерло {} · въехало семей {} · уехало {}", s.births, s.deaths, s.immigrated, s.emigrated)); for (k, v) in &s.emig_reason { ui.label(format!("  уехали: {} — {}", k, v)); }
    ui.label(format!("Переехали в жильё дешевле: {} · бизнес сократился {} / закрылся {} / открылся вновь {}", s.moved_cheaper, s.downsized, s.closed, s.reopened));
    let mut ages = [0u32; 10]; for c in g.w.citizens.values() { if !c.tourist && !c.outside { ages[(c.age as usize / 10).min(9)] += 1; } } ui.label(RichText::new("Возрастная пирамида").strong()); for (i, a) in ages.iter().enumerate() { ui.horizontal(|ui| { ui.label(format!("{:>2}–{:<2}", i * 10, i * 10 + 9)); ui.add(egui::ProgressBar::new(*a as f32 / s.pop.max(1) as f32 * 3.).text(format!("{}", a))); }); }
    ui.separator(); ui.label(format!("Поездок без парковки (отказ): {} · поиск парковки дальше: {} · перестроений маршрута: {}", s.no_parking, s.park_search, s.reroutes)); ui.label(format!("Среднее время в пути: {:.0} мин · машин на дорогах: {}", s.trip_time, g.w.vehicles.len()));
    ui.label(format!("Вызовов служб: {} · выполнено {} · среднее время реакции {:.0} мин · преступлений {} · пожаров {}", s.dispatched, s.served, s.resp_time, s.crimes, s.fires)); ui.label(format!("Туристов сегодня {} · всего {}", s.tourists_today, s.tourists_total));
    let u = &g.w.util; ui.label(format!("Электричество: выработка {:.1} МВт, потребление {:.2} МВт, импорт {:.2}, экспорт {:.2}, не хватает {:.2}", u.gen, u.dem, u.imp, u.exp, u.unserved)); ui.label(format!("Вода: потребление {:.1}, подача {:.1}", u.water, u.water_sup));
    ui.label(RichText::new("Склад ресурсов").strong()); for (k, v) in &g.w.econ.stock { ui.label(format!("{}: {:.0}", k.name(), v)); } ui.label(format!("Грузовых рейсов: {}", s.freight_trips)); }
fn projects_win(ui: &mut egui::Ui, g: &mut Game) { ui.label(format!("Наёмные бригады: {} (настройки)", g.w.settings.contractors)); let ids: Vec<Id> = g.w.projects.values().filter(|p| matches!(p.status, PStatus::Queued | PStatus::Active)).map(|p| p.id).collect();
    for id in ids { let p = g.w.projects[&id].clone(); ui.horizontal(|ui| { ui.add(egui::ProgressBar::new(sim::construction::progress(&p) as f32).desired_width(140.)); ui.label(format!("{}{} — {} · бригад {}/{} · ≈{:.0} дн. · материалы {:.0}/{:.0}", if p.private { "[частн.] " } else { "" }, p.name, p.note, p.crews.len(), p.max_crews, sim::construction::eta_days(&p), p.mat_got, p.mat_need));
        if ui.small_button("+").on_hover_text("повысить приоритет").clicked() { g.w.projects.get_mut(&id).unwrap().priority += 1; } if ui.small_button("✖").on_hover_text("отменить").clicked() { sim::construction::cancel_project(&mut g.w, id); } }); } }
fn help_win(ui: &mut egui::Ui) { for l in ["Цель: вырастить город. Всё строится как проект — бригады приезжают по дорогам, работа идёт сменами 7–19, зима и дожди замедляют асфальт и бетон.",
    "1. От съезда с шоссе проложите улицы (на старте дешевле грунтовки — на них быстро вырастут временные бараки и трейлеры).", "2. Разметьте зоны вдоль улиц: жильё, коммерцию, промышленность. Спрос — столбики Ж/К/П/О сверху.",
    "3. Электричество: электростанция → ЛЭП → подстанция у улиц с коммуникациями (мощёные улицы). Вода: водозабор на реке выше по течению, сброс — ниже, по улицам с коммуникациями.",
    "4. Службы: поликлиника, школа, пожарные, полиция, полигон, кладбище. Покрытие — инфовиды.", "5. Транспорт: автобусный парк, остановки и линии в окне «Транспорт». Машины жителей паркуются реально — без мест у цели они едут дальше или отказываются от поездки.",
    "Пробел — пауза, 1–5 — скорость, Esc — отмена, Delete — снос, T — повернуть здание, PgUp/PgDn — высота дороги."] { ui.label(l); } }
