//! Экономика: бюджет, налоги (по зонам, по образованию для жилья, по отраслям, районные надбавки),
//! финансирование служб днём и ночью, кредиты и банкротство. Спрос RCIO зависит от налогов,
//! услуг, безработицы, свободного жилья и экономического цикла (бывают рецессии). Цена земли
//! меняется не быстрее 2% в день и не растекается по дорогам; аренда для старых жильцов растёт
//! медленно. Бизнес при убытках сначала сокращается, потом закрывается и ждёт нового арендатора.
//! Цепочки поставок: добыча → переработка → промышленность → магазины; грузы возят грузовики
//! (через грузовые терминалы дешевле), дефицит — импорт и рост цен, излишки — экспорт.
use crate::defs::*;
use crate::model::*;
use crate::population::effective_jobs;
use crate::traffic::*;
use crate::util::*;
use crate::world::World;

/// доля налогов, которая остаётся в городском бюджете
pub const CITY_SHARE: f64 = 0.25;
pub fn tax_for(w: &World, b: &Building, kind: ZKind, edu: u8) -> f32 { let t = &w.budget.tax; let mut x = match kind { ZKind::Res => t.res[edu as usize], ZKind::Com | ZKind::Mix => t.com, ZKind::Off => t.off, ZKind::Ind => t.ind };
    if kind == ZKind::Ind { if let Some(o) = w.bdef(b).and_then(|d| d.out) { if let Some(v) = t.branch.get(&o) { x = *v; } } }
    if let Some(d) = w.districts.get(&b.district) { x += match kind { ZKind::Res => d.tax.res, ZKind::Com | ZKind::Mix => d.tax.com, ZKind::Off => d.tax.off, ZKind::Ind => d.tax.ind }; } x.max(0.) }
fn rent_biz(w: &World, b: &Building) -> f64 { (40. + w.ter.lv[crate::terrain::idx(b.x, b.y)] as f64 * 200.) * (crate::zoning::footprint(b) * b.floors.max(1) as f32) as f64 / 400. }
pub fn economy_daily(w: &mut World) {
    // налог на доходы жителей
    let mut inc = 0.; for c in w.citizens.values() { if c.job.is_none() || c.outside || c.tourist { continue; } let Some(Place::B(h)) = c.home else { continue }; let Some(b) = w.buildings.get(&h) else { continue };
        inc += crate::population::job_wage(w, c) * w.econ.wage_k as f64 * tax_for(w, b, ZKind::Res, c.edu) as f64 / 100.; } w.earn(inc * CITY_SHARE, "tax_res");
    let price = w.econ.price_idx as f64; let ids: Vec<Id> = w.buildings.keys().cloned().collect();
    for id in ids { let b = w.buildings[&id].clone(); if !b.open() { continue; } let d = w.bdef(&b).cloned(); let kind = match (b.zkind(), &d) { (Some(k), _) => k, (None, Some(d)) if d.earns => ZKind::Ind, _ => continue }; if kind == ZKind::Res { continue; }
        let wages: f64 = b.workers.iter().filter_map(|i| w.citizens.get(i)).map(|c| crate::population::job_wage(w, c)).sum::<f64>() * 0.5; let staff = b.workers.len() as f64; let staff = b.workers.len() as f64;
        let (mut rev, mut cost) = (0., 0.);
        match kind { ZKind::Com | ZKind::Mix => { let need = (b.revenue / 600.) as f32; let sold = need.min(b.goods); rev = if need > 0. { b.revenue * (sold / need) as f64 } else { 0. };
                if w.ter.build[crate::terrain::idx(b.x, b.y)] > 0.3 { rev *= 0.85; } // стройка рядом отпугивает покупателей
                cost = wages + sold as f64 * 280. * price + rent_biz(w, &b); let bb = w.buildings.get_mut(&id).unwrap(); bb.goods -= sold; bb.lost_sales = bb.lost_sales * 0.9 + (need - sold) * 0.1; bb.revenue = 0.; }
            ZKind::Off => { let tele = b.cov[Cov::Telecom as usize] as f64; rev = b.workers.iter().filter_map(|i| w.citizens.get(i)).map(|c| WAGE[c.edu as usize]).sum::<f64>() * 0.75 * (0.7 + tele * 0.5) * (1. + 0.3 * w.econ.cycle as f64) * (b.level as f64 * 0.1 + 0.9); cost = wages + rent_biz(w, &b); }
            ZKind::Ind => { let (rate, inp, out) = match &d { Some(d) => (if d.cat == Cat::Extract { 8.0 } else if d.inp.is_some() { 5.0 } else { d.rate as f64 / d.jobs.max(1) as f64 * 6. }, d.inp, d.out.unwrap_or(Good::Goods)), None => (4.0, None, Good::Goods) };
                let mut made = (staff * rate * if b.power || d.as_ref().is_some_and(|d| d.cat == Cat::Extract) { 1. } else { 0.2 }) as f32;
                if let Some(d) = &d { if d.cat == Cat::Extract { let k = crate::terrain::idx(b.x, b.y); let r = match d.res { Some(NatRes::Oil) => &mut w.ter.oil, Some(NatRes::Ore) => &mut w.ter.ore, Some(NatRes::Forest) => &mut w.ter.forest, _ => &mut w.ter.fertile };
                    if r[k] <= 0.01 { made = 0.; } else if d.res != Some(NatRes::Fertile) { r[k] = (r[k] - made * 0.0002).max(0.); } } }
                if b.zone.is_some() { // обычная промзона: сырьё местное (дешевле) или импорт (дороже)
                    let local = [Good::Oil, Good::Ore, Good::Food, Good::Wood].into_iter().find(|g| w.econ.stock.get(g).cloned().unwrap_or(0.) > made);
                    match local { Some(g) => { *w.econ.stock.get_mut(&g).unwrap() -= made; cost += made as f64 * 110.; } None => { cost += made as f64 * 110. * 1.3; *w.econ.imported.entry(Good::Ore).or_insert(0.) += made; } } }
                else if let Some(i) = inp { let have = w.econ.stock.get(&i).cloned().unwrap_or(0.); let use_ = have.min(made / 1.5); *w.econ.stock.entry(i).or_insert(0.) -= use_; made = use_ * 1.5; }
                *w.econ.stock.entry(out).or_insert(0.) += made; *w.econ.produced.entry(out).or_insert(0.) += made;
                rev = made as f64 * out.price() * (1. + 0.2 * w.econ.cycle as f64); cost += wages + rent_biz(w, &b);
                if made > 0. && w.rng.chance(0.5) { ship_from(w, id, out, made.min(20.)); } }
            _ => {} }
        let profit = rev - cost; let bb = w.buildings.get_mut(&id).unwrap(); bb.profit = bb.profit * 0.85 + profit * 0.15;
        if profit > 0. { let t = tax_for(w, &b, kind, 0) as f64; w.earn(profit * t / 100. * CITY_SHARE * 2., match kind { ZKind::Off => "tax_off", ZKind::Ind => "tax_ind", _ => "tax_com" }); }
        // адаптация бизнеса: сокращение → закрытие → новый арендатор, а не мгновенное забрасывание
        if b.zone.is_some() { let dem = match kind { ZKind::Off => w.demand.off, ZKind::Ind => w.demand.ind, _ => w.demand.com }; let t = w.time; let bb = w.buildings.get_mut(&id).unwrap();
            if bb.profit < -200. { bb.loss_days += 1; } else { bb.loss_days = bb.loss_days.saturating_sub(2); }
            if bb.loss_days > 30 && !bb.downsized { bb.downsized = true; w.stats.downsized += 1; }
            else if bb.loss_days > 60 && !bb.closed { bb.closed = true; bb.closed_since = t; w.stats.closed += 1; }
            let bb = w.buildings.get_mut(&id).unwrap();
            if bb.closed && dem > 0.15 && t - bb.closed_since > 10. * DAY { bb.closed = false; bb.downsized = false; bb.loss_days = 0; bb.profit = 0.; w.stats.reopened += 1; }
            else if bb.closed && t - bb.closed_since > 120. * DAY && dem < -0.2 && bb.project.is_none() { crate::construction::project_for_demolish(w, id); } } }
    for b in w.buildings.values() { if b.is("hotel") && b.open() { let g = b.guests as f64; w.budget.money += 0.; let _ = g; } }
    let hotel: f64 = w.buildings.values().filter(|b| b.is("hotel") && b.open()).map(|b| b.guests as f64 * 3000. * 0.12).sum(); w.earn(hotel, "tourism");
    // расходы служб (с учётом финансирования днём 16 ч и ночью 8 ч)
    let mut up = 0.; for b in w.buildings.values() { if !b.open() { continue; } let Some(d) = w.bdef(b) else { continue }; let mut u = d.upkeep; for m in &b.modules { u += d.modules.iter().find(|x| &x.id == m).map(|x| x.cost * 0.004).unwrap_or(0.); }
        let f = w.budget.funding.get(&d.cat).map(|f| (f.day * 16. + f.night * 8.) / 2400.).unwrap_or(1.); up += u * f as f64; } w.spend(up, "services");
    let roads: f64 = w.segs.values().filter(|s| s.state == SegState::Open && !s.federal).map(|s| s.d().upkeep * s.len as f64 / 100.).sum(); w.spend(roads, "roads");
    let tr: f64 = w.lines.values().map(|l| l.veh.len() as f64 * transit(l.mode).cost_day).sum(); w.spend(tr, "transit"); for l in w.lines.values_mut() { l.stats.today = 0; }
    let npol = w.policies.len() + w.districts.values().map(|d| d.policies.len()).sum::<usize>(); w.spend(npol as f64 * w.stats.pop as f64 * 0.2, "policies");
    w.spend(w.settings.contractors as f64 * 2000., "contractors");
    // экспорт излишков сырья
    for g in [Good::Oil, Good::Ore, Good::Food, Good::Wood, Good::Materials] { let s = w.econ.stock.get(&g).cloned().unwrap_or(0.); if s > 300. { w.earn((s - 300.) as f64 * g.price() * 0.05, "export"); *w.econ.exported.entry(g).or_insert(0.) += s - 300.; w.econ.stock.insert(g, 300.); } }
    // индекс цен: дефицит товаров в магазинах и доля импорта поднимают цены
    let (mut lost, mut tot) = (0., 0.); for b in w.buildings.values() { if b.open() && matches!(b.zkind(), Some(ZKind::Com) | Some(ZKind::Mix)) { lost += b.lost_sales; tot += b.lost_sales + b.goods * 0.1 + 1.; } }
    let ls = w.econ.goods_local / (w.econ.goods_local + w.econ.goods_imported + 1.);
    w.econ.price_idx = clamp(w.econ.price_idx * 0.9 + 0.1 * (1. + 0.6 * lost / tot.max(1.) + 0.15 * (1. - ls) - 0.1 * ls), 0.8, 1.8); w.econ.goods_local *= 0.9; w.econ.goods_imported *= 0.9;
    // кредиты
    let mut pay = 0.; for l in w.budget.loans.iter_mut() { pay += l.amount * (1. + l.rate * l.days as f64 / 365.) / l.days as f64; l.days_left -= 1; } w.spend(pay, "loans"); w.budget.loans.retain(|l| l.days_left > 0);
    // банкротство
    if w.budget.money < 0. && !w.settings.sandbox_money { w.budget.neg_days += 1; if w.budget.neg_days == 30 { w.log("⚠ Бюджет в минусе месяц. Возьмите кредит, поднимите налоги или сократите расходы."); }
        if w.budget.neg_days > 120 && w.budget.money < -200000. { w.game_over = Some("Банкротство: казна пуста больше 4 месяцев".into()); } } else { w.budget.neg_days = 0; }
    let ti: f64 = w.budget.today.inc.values().sum(); let te: f64 = w.budget.today.exp.values().sum();
    let row = HistRow { day: w.day(), inc: ti, exp: te, money: w.budget.money, pop: w.stats.pop }; w.budget.history.push(row); if w.budget.history.len() > 400 { w.budget.history.remove(0); }
    w.budget.last = std::mem::take(&mut w.budget.today);
    // экономический цикл
    let r = w.rng.f32(); w.econ.cycle = clamp(w.econ.cycle * 0.995 + (r - 0.5) * 0.06, -1., 1.); if w.econ.cycle > -0.3 && w.rng.chance(0.0007) { w.econ.cycle = -0.8; w.log("📉 Рецессия: спрос на промышленность и офисы упал"); }
    w.econ.wage_k = clamp(1. + 0.1 * w.econ.cycle, 0.85, 1.15); w.stats.tourists_today = 0;
}
pub fn take_loan(w: &mut World, amount: f64) -> bool { let (rate, days) = match amount as i64 { 100000 => (0.03, 730), 300000 => (0.05, 1460), 1000000 => (0.07, 2920), _ => return false };
    if w.budget.loans.len() >= 3 { return false; } w.budget.loans.push(Loan { amount, rate, days, days_left: days }); w.earn(amount, "loan"); true }

/// спрос RCIO
pub fn demand_tick(w: &mut World) { let (mut pop, mut labor, mut empl, mut edu_hi, mut low_un, mut hap) = (0usize, 0usize, 0usize, 0usize, 0usize, 0f32);
    for c in w.citizens.values() { if c.outside || c.tourist { continue; } pop += 1; hap += c.happy; if c.age >= 18. && c.age < 65. && c.school.is_none() { labor += 1; if c.job.is_some() { empl += 1; } else if c.edu <= 1 { low_un += 1; } if c.edu >= 3 { edu_hi += 1; } } }
    let (mut homes, mut hh, mut vac, mut jc, mut jo, mut ji, mut open_homes) = (0u32, 0u32, 0u32, 0u32, 0u32, 0u32, 0u32);
    for b in w.buildings.values() { if matches!(b.st(), BState::Evict | BState::Demolish | BState::Debris) { continue; } homes += b.homes; if b.open() { hh += b.households.len() as u32; open_homes += b.homes; }
        let j = if b.open() { effective_jobs(w, b) } else { b.jobs }; match b.zkind() { Some(ZKind::Com) | Some(ZKind::Mix) => jc += j, Some(ZKind::Off) => jo += j, Some(ZKind::Ind) => ji += j, _ => if w.bdef(b).is_some_and(|d| d.earns) { ji += j } }
        if b.open() { vac += effective_jobs(w, b).saturating_sub(b.workers.len() as u32); } }
    let unemp = if labor > 0 { 1. - empl as f32 / labor as f32 } else { 0. }; let vh = if open_homes > 0 { 1. - hh as f32 / open_homes as f32 } else { 0. }; let t = &w.budget.tax; let avg = t.res.iter().sum::<f32>() / 5.;
    let h = if pop > 0 { hap / pop as f32 } else { 0.6 }; let cy = w.econ.cycle;
    let unemployed = labor.saturating_sub(empl) as f32; let excess_unemp = ((unemployed - vac as f32 * 0.5).max(0.)) / (labor as f32).max(1.); // безработица сверх свободных мест
    let res = 0.35 + (1.4 * vac as f32 / (labor as f32 + 60.)).min(0.6) - 2.2 * excess_unemp - 2. * (vh - 0.08).max(0.) - (avg - 9.) * 0.06 + (h - 0.55) * 0.8 + cy * 0.15;
    let shop = pop as f32 * 0.09 + w.stats.tourists_today as f32 * 0.05; let com = ((shop - jc as f32) / shop.max(25.)).clamp(-1., 0.8) - (t.com - 10.) * 0.05 + cy * 0.15 - (w.econ.price_idx - 1.) * 0.3;
    let all_jobs: u32 = w.buildings.values().filter(|b| b.open()).map(|b| effective_jobs(w, b)).sum(); let job_gap = (labor as f32 * 0.95 - all_jobs as f32) / (labor as f32).max(30.); // нехватка рабочих мест
    let need = pop as f32 * 0.11 + 25.; let ind = (((need - ji as f32) / need.max(30.)) * 0.4 + job_gap * 1.5).clamp(-1., 0.9) + 0.15 * cy + (w.econ.price_idx - 1.) * 0.5 + low_un as f32 / (labor as f32 + 30.) - (t.ind - 10.) * 0.05;
    let on = edu_hi as f32 * 0.6 + pop as f32 * 0.02; let off = (((on - jo as f32) / on.max(20.)) + job_gap * 0.5).clamp(-1., 0.8) - (t.off - 10.) * 0.05 + 0.2 * cy;
    // желание переехать в город: работа, счастье, налоги и цикл (пустые квартиры его не снижают — они снижают только спрос на новую стройку)
    let mv = 0.35 + (1.4 * vac as f32 / (labor as f32 + 60.)).min(0.6) - 2.2 * excess_unemp - (avg - 9.) * 0.06 + (h - 0.55) * 0.8 + cy * 0.15;
    let sm = |a: f32, b: f32| a * 0.8 + clamp(b, -1., 1.) * 0.2; let d = &w.demand;
    w.demand = Demand { res: sm(d.res, res), com: sm(d.com, com), ind: sm(d.ind, ind), off: sm(d.off, off), move_in: sm(d.move_in, mv) };
    let s = &mut w.stats; s.pop = pop; s.labor = labor; s.employed = empl; s.unemp = unemp; s.vac_jobs = vac; s.homes = homes; s.vac_homes = homes.saturating_sub(hh); s.happy = h; }

/// стоимость земли (раз в день): не быстрее ±2% в день, без «растекания» по дорогам
pub fn land_value_daily(w: &mut World) { let n = crate::terrain::N; let cs = crate::terrain::CS; let mut tgt = vec![0.12f32; n * n];
    let mut stamp = |x: f32, y: f32, r: f32, v: f32| { let ci = (x / cs) as i64; let cj = (y / cs) as i64; let rr = (r / cs).ceil() as i64; for j in cj - rr..=cj + rr { for i in ci - rr..=ci + rr { if i < 0 || j < 0 || i >= n as i64 || j >= n as i64 { continue; } let d = (((i - ci).pow(2) + (j - cj).pow(2)) as f32).sqrt() / rr as f32; if d > 1. { continue; } tgt[j as usize * n + i as usize] += v * (1. - d); } } };
    for b in w.buildings.values() { if !b.open() { continue; } let c = &b.cov; let svc = (c[0] + c[2] + c[3] + c[4] + c[5] + c[6] + c[8]) / 7.; stamp(b.x, b.y, 64., svc * 0.35);
        if let Some(d) = w.bdef(b) { if d.lv > 0. { stamp(b.x, b.y, d.radius.max(300.), d.lv); } if d.air > 0. || d.ground > 0. { stamp(b.x, b.y, 250., -0.2); } }
        if b.zkind() == Some(ZKind::Com) { stamp(b.x, b.y, 150., 0.04); } }
    for s in w.stops.values() { let big = matches!(s.mode, Mode::Metro | Mode::Train); stamp(s.x, s.y, if big { 500. } else { 250. }, if big { 0.15 } else { 0.06 }); }
    let t = &mut w.ter; for k in 0..n * n { let x = clamp(tgt[k] - t.apol[k] * 0.25 - t.noise[k] * 0.12 - t.gpol[k] * 0.2 + if t.trees[k] > 40 { 0.03 } else { 0. }, 0.02, 1.); t.lv[k] += clamp(x - t.lv[k], -0.02, 0.02); } }

// ---------- грузы ----------
/// ворота для импорта/экспорта: грузовой терминал (дешевле) или выезд на шоссе
fn freight_gate(w: &World, near: P2) -> Option<(Loc, bool)> {
    if let Some(b) = w.buildings.values().filter(|b| b.open() && w.bdef(b).is_some_and(|d| d.cat == Cat::Freight)).min_by(|a, b| dist([a.x, a.y], near).partial_cmp(&dist([b.x, b.y], near)).unwrap()) { return b.seg.map(|s| (Loc { seg: s, t: b.t }, true)); }
    w.outside.iter().filter(|o| o.mode == OutMode::Road).filter_map(|o| w.place_loc(Place::Out(o.id)).map(|l| (dist([o.x, o.y], near), l))).min_by(|a, b| a.0.partial_cmp(&b.0).unwrap()).map(|x| (x.1, false)) }
fn ship_from(w: &mut World, bid: Id, good: Good, n: f32) { let b = &w.buildings[&bid]; let Some(from) = b.seg.map(|s| Loc { seg: s, t: b.t }) else { return }; let xy = [b.x, b.y];
    // сырьё — на перерабатывающий завод, если он есть; иначе на экспорт
    let dest = w.buildings.values().filter(|o| o.open() && w.bdef(o).is_some_and(|d| d.inp == Some(good))).min_by(|a, c| dist([a.x, a.y], xy).partial_cmp(&dist([c.x, c.y], xy)).unwrap()).and_then(|o| o.seg.map(|s| (o.id, Loc { seg: s, t: o.t })));
    let (to, tid, export) = match dest { Some((id, l)) => (l, Some(id), false), None => { if good == Good::Goods && w.econ.stock.get(&Good::Goods).cloned().unwrap_or(0.) < 100. { return; } match freight_gate(w, xy) { Some((l, _)) => (l, None, true), None => return } } };
    if export { *w.econ.stock.entry(good).or_insert(0.) -= n; }
    if spawn(w, VCls::Truck, VKind::Truck, from, to, Cb::Freight { to: tid, good, n, export }, false, [200, 120, 40]).is_some() { w.stats.freight_trips += 1; } else if export { *w.econ.stock.entry(good).or_insert(0.) += n; } }
/// заказ товаров магазинами: местное производство или импорт (через терминал дешевле)
pub fn freight_hour(w: &mut World) { let ids: Vec<Id> = w.buildings.values().filter(|b| b.open() && matches!(b.zkind(), Some(ZKind::Com) | Some(ZKind::Mix)) && b.goods < 6. && b.queue <= 0. && !b.closed).map(|b| b.id).collect();
    for id in ids.into_iter().take(30) { let b = &w.buildings[&id]; let Some(to) = b.seg.map(|s| Loc { seg: s, t: b.t }) else { continue }; let xy = [b.x, b.y];
        let stock = w.econ.stock.get(&Good::Goods).cloned().unwrap_or(0.);
        let src = if stock >= 20. { w.buildings.values().filter(|o| o.open() && (o.zone == Some(Zone::Ind) || w.bdef(o).is_some_and(|d| d.out == Some(Good::Goods)))).min_by(|a, c| dist([a.x, a.y], xy).partial_cmp(&dist([c.x, c.y], xy)).unwrap()).and_then(|o| o.seg.map(|s| Loc { seg: s, t: o.t })) } else { None };
        let (from, local, term) = match src { Some(l) => (l, true, false), None => match freight_gate(w, xy) { Some((l, t)) => (l, false, t), None => continue } };
        if local { *w.econ.stock.get_mut(&Good::Goods).unwrap() -= 20.; } else { let k = if term { 0.85 } else { 1.0 }; let p = 20. * Good::Goods.price() * 1.3 * k; w.spend(p * 0.0, "import"); }
        w.buildings.get_mut(&id).unwrap().queue = 20.;
        if spawn(w, VCls::Truck, VKind::Truck, from, to, Cb::Freight { to: Some(id), good: Good::Goods, n: 20., export: false }, false, if local { [200, 120, 40] } else { [120, 120, 200] }).is_some() { w.stats.freight_trips += 1; if local { w.econ.goods_local += 20.; } else { w.econ.goods_imported += 20.; } }
        else { w.buildings.get_mut(&id).unwrap().queue = 0.; } } }
pub fn freight_arrived(w: &mut World, to: Option<Id>, good: Good, n: f32, export: bool) { if export { w.earn(n as f64 * good.price() * 0.05, "export"); *w.econ.exported.entry(good).or_insert(0.) += n; return; } // выручка — у предприятий, городу — пошлина 5%
    if let Some(b) = to.and_then(|t| w.buildings.get_mut(&t)) { if good == Good::Goods && b.zone.is_some() { b.goods += n; b.queue = 0.; } else { *w.econ.stock.entry(good).or_insert(0.) += n; } } }

// ---------- туризм ----------
pub fn attractiveness(w: &World) -> f32 { w.buildings.values().filter(|b| b.open()).filter_map(|b| w.bdef(b)).map(|d| d.tourism + d.leisure * 0.3).sum() }
pub fn tourism_hour(w: &mut World) { let h = w.minute_of_day() / 60.; if !(8.0..18.0).contains(&h) { return; } let a = attractiveness(w); if a < 1. { return; }
    let n = ((a * 0.08) as f64 * (0.5 + w.rng.f())) as u32; let outs: Vec<Id> = w.outside.iter().filter(|o| o.mode == OutMode::Road && o.node.is_some()).map(|o| o.id).collect(); if outs.is_empty() { return; }
    let arrivals: Vec<Place> = { let mut v: Vec<Place> = outs.iter().map(|o| Place::Out(*o)).collect(); for b in w.buildings.values() { if b.open() && (b.is("airport") || b.is("trainstation") || b.is("cruise") || b.is("hub")) { v.push(Place::B(b.id)); v.push(Place::B(b.id)); } } v };
    for _ in 0..n.min(25) { let hotel = w.buildings.values().find(|b| b.is("hotel") && b.open() && b.guests < w.bdef(b).unwrap().rooms).map(|b| b.id);
        let at = arrivals[w.rng.idx(arrivals.len())]; let home = match hotel { Some(hh) => Place::B(hh), None => match at { Place::Out(_) => at, _ => Place::Out(outs[0]) } };
        let hid = crate::population::new_household(w, None); w.households.get_mut(&hid).unwrap().homeless_since = None; w.households.get_mut(&hid).unwrap().money = 20000.;
        let age = w.rng.int(18, 70) as f32; let cid = crate::population::new_citizen(w, hid, age, 3);
        let mut plan = vec![]; let t0 = w.time + 10.; let mut t = t0;
        for k in 0..3 { let lst = if k == 1 { &w.targets_shop } else { &w.targets_leisure }; if lst.is_empty() { continue; } let p = lst[w.rng.idx(lst.len())]; plan.push(PlanItem { act: if k == 1 { Act::Shop } else { Act::Leisure }, place: Place::B(p), from: t, until: t + 90., arrived: false }); t += 150.; }
        let nights = if hotel.is_some() { w.rng.int(1, 3) as f64 } else { 0. };
        let c = w.citizens.get_mut(&cid).unwrap(); c.tourist = true; c.home = Some(home); c.at = Some(at); c.plan = plan; c.plan_day = ((w.time - 240.) / DAY).floor() as i64 + nights as i64 + 5; c.leave_at = w.time + nights * DAY + 8. * 60.;
        if let Some(hh) = hotel { w.buildings.get_mut(&hh).unwrap().guests += 1; }
        if let Place::Out(o) = at { let car = crate::population::add_car(w, hid); let xy = w.place_xy(Place::Out(o)).unwrap(); let cr = w.cars.get_mut(&car).unwrap(); cr.park = Some(Park::Out(o)); cr.x = xy[0]; cr.y = xy[1]; }
        w.stats.tourists_today += 1; w.stats.tourists_total += 1; }
    // туристы уезжают
    let leaving: Vec<Id> = w.citizens.values().filter(|c| c.tourist && c.trip.is_none() && w.time > c.leave_at && c.plan.iter().all(|p| p.arrived || w.time > p.until)).map(|c| c.id).collect();
    for cid in leaving { let Some(c) = w.citizens.get(&cid) else { continue }; if let Some(Place::B(h)) = c.home { if let Some(b) = w.buildings.get_mut(&h) { b.guests = b.guests.saturating_sub(1); } }
        let out = Place::Out(outs[w.rng.idx(outs.len())]); if c.at == Some(out) || matches!(c.at, Some(Place::Out(_))) { let hh = c.hh; crate::population::emigrate(w, hh, "турист уехал"); continue; }
        let c = w.citizens.get_mut(&cid).unwrap(); c.home = Some(out); c.leave_at = f64::MAX; crate::trips::start_trip(w, cid, out, Act::Home); } }
pub fn intercity_arrived(_w: &mut World, _station: Id, _back: bool) {}
