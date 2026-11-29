//! Рельеф, вода (течение рек), грунтовые воды, ресурсы, деревья, слои загрязнений.
//! Вода — модель «виртуальных труб»: течёт вниз по рельефу от истока у края карты к устью.
//! Загрязнение воды переносится потоком: сбросы ниже по течению не портят водозабор выше.
use crate::defs::MAP;
use crate::util::*;
use serde::{Deserialize, Serialize};

pub const CS: f32 = 16.0;
pub const N: usize = (MAP / CS) as usize;

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Source { pub i: usize, pub j: usize, pub rate: f32 }
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Terrain { pub h: Vec<f32>, pub d: Vec<f32>, pub fl: Vec<f32>, pub fr: Vec<f32>, pub ft: Vec<f32>, pub fb: Vec<f32>,
    pub wpol: Vec<f32>, pub gpol: Vec<f32>, pub apol: Vec<f32>, pub noise: Vec<f32>, pub lv: Vec<f32>, pub gw: Vec<f32>,
    pub oil: Vec<f32>, pub ore: Vec<f32>, pub fertile: Vec<f32>, pub forest: Vec<f32>, pub trees: Vec<u8>, pub district: Vec<u16>, pub build: Vec<f32>,
    pub sources: Vec<Source>, pub sinks: Vec<(usize, usize, usize)>, pub ver: u64 }

pub fn idx(x: f32, y: f32) -> usize { let i = ((x / CS) as i64).clamp(0, N as i64 - 1) as usize; let j = ((y / CS) as i64).clamp(0, N as i64 - 1) as usize; j * N + i }
fn sample(a: &[f32], x: f32, y: f32) -> f32 {
    let fx = clamp(x / CS - 0.5, 0.0, N as f32 - 1.001); let fy = clamp(y / CS - 0.5, 0.0, N as f32 - 1.001);
    let i = fx as usize; let j = fy as usize; let u = fx - i as f32; let v = fy - j as f32;
    a[j * N + i] * (1. - u) * (1. - v) + a[j * N + i + 1] * u * (1. - v) + a[(j + 1) * N + i] * (1. - u) * v + a[(j + 1) * N + i + 1] * u * v }
impl Terrain {
    pub fn ground(&self, x: f32, y: f32) -> f32 { sample(&self.h, x, y) }
    pub fn water(&self, x: f32, y: f32) -> f32 { self.d[idx(x, y)] }
    pub fn slope(&self, x: f32, y: f32) -> f32 { let a = self.ground(x - 8., y); let b = self.ground(x + 8., y); let c = self.ground(x, y - 8.); let d = self.ground(x, y + 8.); ((b - a).powi(2) + (d - c).powi(2)).sqrt() / 16.0 }
    pub fn rock(&self, x: f32, y: f32) -> f32 { clamp(self.ore[idx(x, y)] * 1.5 + if self.ground(x, y) > 60. { 0.5 } else { 0.0 }, 0., 1.) }
    pub fn flow(&self, x: f32, y: f32) -> P2 { let k = idx(x, y); [self.fr[k] - self.fl[k], self.fb[k] - self.ft[k]] }
}

struct Noise { g: Vec<f32> }
impl Noise { fn new(r: &mut Rng) -> Self { Noise { g: (0..33 * 33).map(|_| r.f32()).collect() } }
    fn f(&self, x: f32, y: f32) -> f32 { let gg = 33usize; let i = (x.floor() as usize) % (gg - 1); let j = (y.floor() as usize) % (gg - 1); let u = x - x.floor(); let v = y - y.floor();
        let s = |t: f32| t * t * (3. - 2. * t); let a = self.g[j * gg + i]; let b = self.g[j * gg + i + 1]; let c = self.g[(j + 1) * gg + i]; let d = self.g[(j + 1) * gg + i + 1];
        a + (b - a) * s(u) + (c - a) * s(v) + (a - b - c + d) * s(u) * s(v) }
    fn oct(&self, x: f32, y: f32) -> f32 { self.f(x, y) * 0.55 + self.f(x * 2.1 + 3., y * 2.1 + 7.) * 0.28 + self.f(x * 4.3 + 11., y * 4.3 + 5.) * 0.17 } }

pub fn river_y(x: f32) -> f32 { MAP * 0.62 + (x / MAP * std::f32::consts::PI * 2.2).sin() * MAP * 0.09 + (x / MAP * std::f32::consts::PI * 5.1).sin() * MAP * 0.025 }

pub fn make_terrain(seed: u64, flat: bool) -> Terrain {
    let mut r = Rng::new(seed * 7 + 3); let nz = Noise::new(&mut r); let nz2 = Noise::new(&mut r); let nz3 = Noise::new(&mut r); let n = N * N;
    let z = || vec![0f32; n];
    let mut t = Terrain { h: z(), d: z(), fl: z(), fr: z(), ft: z(), fb: z(), wpol: z(), gpol: z(), apol: z(), noise: z(), lv: vec![0.3; n], gw: z(), oil: z(), ore: z(), fertile: z(), forest: z(),
        trees: vec![0; n], district: vec![0; n], build: z(), sources: vec![], sinks: vec![], ver: 0 };
    let nf = N as f32;
    for j in 0..N { for i in 0..N { let x = (i as f32 + 0.5) * CS; let y = (j as f32 + 0.5) * CS; let k = j * N + i;
        let fi = i as f32 / nf; let fj = j as f32 / nf;
        let mut h = 30. + nz.oct(fi * 6., fj * 6.) * 40. + (0.35 - y / MAP).max(0.) * 120. * nz2.oct(fi * 3., fj * 3.);
        let dy = (y - river_y(x)).abs(); let bank = clamp(dy / 140., 0., 1.);
        h = h * (0.35 + 0.65 * bank) + (1. - bank) * 4.;
        // русло: плавный спуск к дну за 30–110 м от оси. Раньше был обрыв на 34 м — на сетке 16 м
        // он превращался в «пилу» вдоль всего берега
        let bed = 6. + dy * 0.05; let s = clamp((dy - 30.) / 80., 0., 1.); let c = 1. - s * s * (3. - 2. * s);
        if h > bed { h += (bed - h) * c; }
        if flat { h = 20.; }
        t.h[k] = h;
        t.gw[k] = clamp(0.9 - dy / 900. + nz3.oct(fi * 5., fj * 5.) * 0.3, 0., 1.);
        let fert = clamp(1. - dy / 500., 0., 1.) * if h < 35. { 1. } else { 0.3 }; t.fertile[k] = if fert > 0.35 && !flat { fert } else { 0. };
        let ore = nz2.oct(fi * 8. + 4., fj * 8. + 1.); t.ore[k] = if y < MAP * 0.35 && ore > 0.62 { (ore - 0.62) * 2.5 } else { 0. };
        let oil = nz3.oct(fi * 7. + 9., fj * 7. + 2.); t.oil[k] = if oil > 0.66 && dy > 200. { (oil - 0.66) * 3. } else { 0. };
        let fo = nz.oct(fi * 9. + 5., fj * 9. + 3.); if fo > 0.6 && dy > 120. && !flat { t.forest[k] = (fo - 0.6) * 2.5; t.trees[k] = ((fo - 0.6) * 600.).min(255.) as u8; }
    } }
    if !flat {
        t.sources.push(Source { i: 0, j: (river_y(CS) / CS) as usize, rate: 9. });
        t.sinks.push((N - 1, (river_y(MAP - CS) / CS) as usize, 4));
        for k in 0..n { if t.h[k] < 8. { t.d[k] = (9. - t.h[k]).max(0.); } }
    }
    t
}

/// один шаг течения воды и переноса загрязнения
pub fn water_step(t: &mut Terrain, dt: f32) {
    let n = N; let kk = 0.2 * dt;
    for s in &t.sources { for dj in -1i64..=1 { let j = (s.j as i64 + dj).clamp(0, n as i64 - 1) as usize; t.d[j * n + s.i] += s.rate * dt / 3. * 0.2; } }
    // сухие клетки без воды вокруг пропускаем (быстрый путь)
    let wet = |t: &Terrain, k: usize, i: usize, j: usize| t.d[k] > 0. || (i > 0 && t.d[k - 1] > 0.) || (i < n - 1 && t.d[k + 1] > 0.) || (j > 0 && t.d[k - n] > 0.) || (j < n - 1 && t.d[k + n] > 0.);
    for j in 0..n { for i in 0..n { let k = j * n + i; if t.d[k] <= 0. { t.fl[k] = 0.; t.fr[k] = 0.; t.ft[k] = 0.; t.fb[k] = 0.; continue; } let hh = t.h[k] + t.d[k];
        let f = |fv: f32, o: usize| (fv * 0.98 + kk * (hh - t.h[o] - t.d[o])).max(0.);
        let mut a = if i > 0 { f(t.fl[k], k - 1) } else { 0. }; let mut b = if i < n - 1 { f(t.fr[k], k + 1) } else { 0. };
        let mut c = if j > 0 { f(t.ft[k], k - n) } else { 0. }; let mut e = if j < n - 1 { f(t.fb[k], k + n) } else { 0. };
        let tot = (a + b + c + e) * dt; if tot > t.d[k] && tot > 0. { let s = t.d[k] / tot; a *= s; b *= s; c *= s; e *= s; }
        t.fl[k] = a; t.fr[k] = b; t.ft[k] = c; t.fb[k] = e; } }
    let mut nwp = vec![0f32; n * n];
    for j in 0..n { for i in 0..n { let k = j * n + i; if !wet(t, k, i, j) { nwp[k] = 0.; continue; }
        let ir = if i > 0 { t.fr[k - 1] } else { 0. }; let il = if i < n - 1 { t.fl[k + 1] } else { 0. };
        let ib = if j > 0 { t.fb[k - n] } else { 0. }; let it = if j < n - 1 { t.ft[k + n] } else { 0. };
        let out = t.fl[k] + t.fr[k] + t.ft[k] + t.fb[k];
        let nd = (t.d[k] + dt * (ir + il + ib + it - out)).max(0.);
        let wp = &t.wpol;
        let m = wp[k] * t.d[k] - dt * out * wp[k] + dt * ((if i > 0 { ir * wp[k - 1] } else { 0. }) + (if i < n - 1 { il * wp[k + 1] } else { 0. }) + (if j > 0 { ib * wp[k - n] } else { 0. }) + (if j < n - 1 { it * wp[k + n] } else { 0. }));
        nwp[k] = if nd > 0.02 { clamp(m / nd, 0., 5.) * 0.9998 } else { 0. };
        t.d[k] = nd; } }
    t.wpol = nwp;
    for &(si, sj, r) in &t.sinks { for dj in -(r as i64)..=(r as i64) { let j = (sj as i64 + dj).clamp(0, n as i64 - 1) as usize; let k = j * n + si; t.d[k] = t.d[k].min(t.d[k] * 0.6 + 1.); t.wpol[k] *= 0.5; } }
    for v in t.d.iter_mut() { if *v < 0.05 { *v = 0.; } }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Brush { Raise, Lower, Level, Smooth, Slope, Trees, Untrees, Water, Oil, Ore, Fertile, Forest }
/// кисти рельефа и деревьев; slope — от точки (ax,ay,az) к (bx,by,bz)
pub fn brush(t: &mut Terrain, mode: Brush, x: f32, y: f32, r: f32, str_: f32, level: Option<f32>, slope: Option<[f32; 6]>) {
    let ci = x / CS; let cj = y / CS; let rr = r / CS; let target = level.unwrap_or_else(|| t.ground(x, y));
    let j0 = (cj - rr).floor() as i64; let j1 = (cj + rr).ceil() as i64; let i0 = (ci - rr).floor() as i64; let i1 = (ci + rr).ceil() as i64;
    for j in j0..=j1 { for i in i0..=i1 { if i < 0 || j < 0 || i >= N as i64 || j >= N as i64 { continue; }
        let (iu, ju) = (i as usize, j as usize); let dd = ((i as f32 + 0.5 - ci).powi(2) + (j as f32 + 0.5 - cj).powi(2)).sqrt() / rr; if dd > 1. { continue; }
        let f = (1. - dd * dd) * str_; let k = ju * N + iu;
        match mode {
            Brush::Raise => t.h[k] += f, Brush::Lower => t.h[k] = (t.h[k] - f).max(-5.),
            Brush::Level => t.h[k] += (target - t.h[k]) * (f * 0.3).min(1.),
            Brush::Smooth => { let mut s = 0.; let mut c = 0.; for b in -1i64..=1 { for a in -1i64..=1 { let ii = (i + a).clamp(0, N as i64 - 1) as usize; let jj = (j + b).clamp(0, N as i64 - 1) as usize; s += t.h[jj * N + ii]; c += 1.; } } t.h[k] += (s / c - t.h[k]) * (f * 0.3).min(1.); }
            Brush::Slope => if let Some([ax, ay, az, bx, by, bz]) = slope { let px = (i as f32 + 0.5) * CS; let py = (j as f32 + 0.5) * CS; let l2 = ((bx - ax).powi(2) + (by - ay).powi(2)).max(1.);
                let tt = clamp(((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / l2, 0., 1.); let tz = az + (bz - az) * tt; t.h[k] += (tz - t.h[k]) * (f * 0.3).min(1.); },
            Brush::Trees => t.trees[k] = (t.trees[k] as f32 + f * 40.).min(255.) as u8,
            Brush::Untrees => t.trees[k] = (t.trees[k] as f32 - f * 60.).max(0.) as u8,
            Brush::Water => t.d[k] += f * 0.5,
            Brush::Oil => t.oil[k] = clamp(t.oil[k] + f * 0.1, 0., 1.), Brush::Ore => t.ore[k] = clamp(t.ore[k] + f * 0.1, 0., 1.),
            Brush::Fertile => t.fertile[k] = clamp(t.fertile[k] + f * 0.1, 0., 1.), Brush::Forest => t.forest[k] = clamp(t.forest[k] + f * 0.1, 0., 1.),
        } } }
    t.ver += 1;
}
