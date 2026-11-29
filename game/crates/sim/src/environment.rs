//! Климат и экология: календарь и времена года, погода (снег, дождь, жара), смена дня и ночи,
//! ветер. Загрязнения раздельно: воздух (переносится ветром), почва, вода (переносится течением,
//! см. terrain.rs) и шум. Они влияют на здоровье и счастье жителей и на стоимость земли.
use crate::defs::*;
use crate::model::*;
use crate::util::*;
use crate::world::World;
use crate::terrain::{N, CS, idx};

pub fn season_name(s: u8) -> &'static str { ["Зима", "Весна", "Лето", "Осень"][s as usize % 4] }
/// температура по дню года и часу
pub fn base_temp(doy: f64, hour: f64) -> f32 { (10. - 14. * ((2. * std::f64::consts::PI * (doy - 15.) / 365.).cos()) + 4. * ((hour - 9.) / 24. * 2. * std::f64::consts::PI).sin()) as f32 }
pub fn daylight(doy: f64, hour: f64) -> f32 { let len = 12. + 4. * (2. * std::f64::consts::PI * (doy - 80.) / 365.).sin(); let rise = 12. - len / 2.; let set = 12. + len / 2.;
    if hour < rise - 1. || hour > set + 1. { 0. } else if hour < rise + 1. { ((hour - rise + 1.) / 2.) as f32 } else if hour > set - 1. { ((set + 1. - hour) / 2.) as f32 } else { 1. } }
pub fn hour_tick(w: &mut World) { let doy = w.doy() as f64; let h = w.minute_of_day() / 60.;
    let mut t = base_temp(doy, h) + w.rng.normal(0., 1.) as f32 * 0.5; if w.env.weather == Weather::Heat { t += 6.; } if matches!(w.env.weather, Weather::Rain | Weather::Storm) { t -= 2.; }
    w.env.temp = w.env.temp * 0.6 + t * 0.4; w.env.daylight = daylight(doy, h) * if matches!(w.env.weather, Weather::Clear | Weather::Heat) { 1. } else { 0.7 };
    w.env.season = (((doy + 31.) / 91.25) as u8) % 4;
    // ветер блуждает
    w.env.wind_dir += (w.rng.f32() - 0.5) * 0.3; w.env.wind_speed = clamp(w.env.wind_speed + (w.rng.f32() - 0.5) * 1.5, 0.5, 18.);
    // смена погоды
    if w.rng.chance(0.08) { let r = w.rng.f(); let t = w.env.temp; w.env.weather = if t < 1. && r < 0.35 { Weather::Snow } else if t > 28. && r < 0.4 { Weather::Heat } else if r < 0.5 { Weather::Clear } else if r < 0.72 { Weather::Cloudy } else if r < 0.92 { if t < 1. { Weather::Snow } else { Weather::Rain } } else { Weather::Storm }; }
    if w.env.weather == Weather::Snow { w.env.snow_cover = (w.env.snow_cover + 0.05).min(1.); } else if w.env.temp > 1. { w.env.snow_cover = (w.env.snow_cover - 0.03).max(0.); }
    pollution(w); happiness(w); }
pub fn day_tick(_w: &mut World) {}
fn blur(a: &mut Vec<f32>, k: f32) { let n = N; let src = a.clone(); for j in 1..n - 1 { for i in 1..n - 1 { let p = j * n + i; a[p] = src[p] * (1. - k) + (src[p - 1] + src[p + 1] + src[p - n] + src[p + n]) * k / 4.; } } }
/// загрязнения: источники, перенос ветром, затухание
pub fn pollution(w: &mut World) { let n = N;
    let mut noise = vec![0f32; n * n];
    for s in w.segs.values() { if !s.usable() || s.d().net == Net::Power || s.f_tunnel > 0.5 { continue; } let tr = s.traffic + if s.d().net == Net::Rail { 2. } else { 0. }; if tr <= 0. { continue; }
        let k = if s.up.contains(&Upgrade::Barrier) { 0.3 } else if s.up.contains(&Upgrade::Trees) { 0.7 } else { 1. }; let v = (tr * 0.02 * k).min(1.5);
        for p in s.pts.iter().step_by(2) { noise[idx(p[0], p[1])] += v; let ka = idx(p[0], p[1]); w.ter.apol[ka] += tr * 0.0004; } }
    let mut add_a: Vec<(usize, f32, f32)> = vec![];
    for b in w.buildings.values() { if !b.open() { continue; } let k = idx(b.x, b.y);
        if let Some(d) = w.bdef(b) { noise[k] += d.noise * 0.6; add_a.push((k, d.air * 0.05, d.ground * 0.002)); }
        if b.zone == Some(Zone::Ind) { add_a.push((k, 0.02, 0.0008)); noise[k] += 0.4; }
        if b.zkind() == Some(ZKind::Com) { noise[k] += 0.1; } }
    for (k, a, g) in add_a { w.ter.apol[k] += a; w.ter.gpol[k] = (w.ter.gpol[k] + g).min(2.); }
    for k in 0..n * n { let c = w.ter.build[k]; if c > 0.05 { noise[k] += c * 0.5; w.ter.apol[k] += c * 0.01; } } // стройплощадки: шум и пыль
    for _ in 0..2 { blur(&mut noise, 0.6); } w.ter.noise = noise.iter().map(|x| x.min(2.)).collect();
    // воздух: перенос по ветру (полулагранжев), затухание, поглощение деревьями
    let (wx, wy) = (w.env.wind_dir.cos() * w.env.wind_speed * 60. / CS * 0.05, w.env.wind_dir.sin() * w.env.wind_speed * 60. / CS * 0.05);
    let src = w.ter.apol.clone(); let mut out = vec![0f32; n * n];
    for j in 0..n { for i in 0..n { let sx = (i as f32 - wx).clamp(0., n as f32 - 1.001); let sy = (j as f32 - wy).clamp(0., n as f32 - 1.001); let (i0, j0) = (sx as usize, sy as usize); let (u, v) = (sx - i0 as f32, sy - j0 as f32);
        let g = |a: usize, b: usize| src[b.min(n - 1) * n + a.min(n - 1)]; let val = g(i0, j0) * (1. - u) * (1. - v) + g(i0 + 1, j0) * u * (1. - v) + g(i0, j0 + 1) * (1. - u) * v + g(i0 + 1, j0 + 1) * u * v;
        let k = j * n + i; out[k] = (val * 0.93 - w.ter.trees[k] as f32 / 255. * 0.01).max(0.).min(3.); } }
    blur(&mut out, 0.3); w.ter.apol = out;
    for v in w.ter.gpol.iter_mut() { *v *= 0.9995; }
    // почва загрязняет грунтовые воды
    for k in 0..n * n { if w.ter.gpol[k] > 0.3 { w.ter.gw[k] = (w.ter.gw[k] - 0.0001).max(0.); } } }
/// счастье и здоровье жителей (раз в час, по чуть-чуть)
pub fn happiness(w: &mut World) { let ids: Vec<Id> = w.citizens.keys().cloned().collect(); let price = w.econ.price_idx;
    for cid in ids { let c = &w.citizens[&cid]; if c.tourist { continue; } let Some(Place::B(h)) = c.home else { continue }; let Some(b) = w.buildings.get(&h) else { continue }; let k = idx(b.x, b.y); let t = &w.ter;
        let cv = &b.cov; let svc = (cv[0] + cv[2] + cv[3] + cv[4] + cv[5] + cv[6] + cv[8]) / 7.;
        let mut x = 0.55 + svc * 0.3 + (cv[Cov::Park as usize] * 0.1);
        if c.age >= 18. && c.age < 65. && c.school.is_none() { x += if c.job.is_some() { 0.1 } else { -0.15 }; }
        x -= t.apol[k] * 0.15 + t.noise[k] * 0.1 + t.gpol[k] * 0.1 + t.build[k] * 0.05;
        if !b.power { x -= 0.2; } if !b.water { x -= 0.25; } if !b.sewage { x -= 0.1; } if b.garbage > 80. { x -= 0.1; } if b.temp.is_some() { x -= 0.05; } if b.water_q < 0.7 { x -= 0.1; }
        if let Some(hh) = w.households.get(&c.hh) { if hh.burden > 0.45 { x -= 0.08; } }
        x -= (price - 1.).max(0.) * 0.15; if w.policy(Policy::WaterSave, b.district) { x -= 0.02; } if b.level >= 3 { x += 0.05; }
        let health_d = -t.apol[k] * 0.002 - (1. - b.water_q) * 0.003 + cv[Cov::Health as usize] * 0.001;
        let c = w.citizens.get_mut(&cid).unwrap(); c.happy = clamp(c.happy * 0.9 + clamp(x, 0., 1.) * 0.1, 0., 1.); c.health = clamp(c.health + health_d, 0.05, 1.); } }
