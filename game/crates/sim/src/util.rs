//! Общие утилиты: детерминированный ГСЧ, куча для Дейкстры, геометрия, имена.
use serde::{Deserialize, Serialize};
use std::cmp::Ordering;
use std::collections::BinaryHeap;

pub type Id = u32;
pub const DAY: f64 = 1440.0;
pub type P2 = [f32; 2];

#[derive(Clone, Serialize, Deserialize, Debug)]
pub struct Rng { pub s: u64 }
impl Rng {
    pub fn new(seed: u64) -> Self { Rng { s: seed.wrapping_mul(0x9E3779B97F4A7C15) | 1 } }
    pub fn next_u64(&mut self) -> u64 { // splitmix64
        self.s = self.s.wrapping_add(0x9E3779B97F4A7C15);
        let mut z = self.s; z = (z ^ (z >> 30)).wrapping_mul(0xBF58476D1CE4E5B9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94D049BB133111EB); z ^ (z >> 31)
    }
    pub fn f(&mut self) -> f64 { (self.next_u64() >> 11) as f64 / (1u64 << 53) as f64 }
    pub fn f32(&mut self) -> f32 { self.f() as f32 }
    pub fn int(&mut self, a: i64, b: i64) -> i64 { a + (self.f() * ((b - a + 1) as f64)) as i64 }
    pub fn chance(&mut self, p: f64) -> bool { self.f() < p }
    pub fn pick<'a, T>(&mut self, v: &'a [T]) -> &'a T { &v[(self.f() * v.len() as f64) as usize % v.len()] }
    pub fn idx(&mut self, n: usize) -> usize { (self.f() * n as f64) as usize % n.max(1) }
    pub fn normal(&mut self, m: f64, s: f64) -> f64 { let u = self.f().max(1e-9); let v = self.f(); m + s * (-2.0 * u.ln()).sqrt() * (2.0 * std::f64::consts::PI * v).cos() }
}

/// Элемент кучи: минимальная стоимость первой.
#[derive(Clone, Copy)]
pub struct HItem<T: Copy> { pub k: f64, pub v: T }
impl<T: Copy> PartialEq for HItem<T> { fn eq(&self, o: &Self) -> bool { self.k == o.k } }
impl<T: Copy> Eq for HItem<T> {}
impl<T: Copy> PartialOrd for HItem<T> { fn partial_cmp(&self, o: &Self) -> Option<Ordering> { Some(self.cmp(o)) } }
impl<T: Copy> Ord for HItem<T> { fn cmp(&self, o: &Self) -> Ordering { o.k.partial_cmp(&self.k).unwrap_or(Ordering::Equal) } }
pub type MinHeap<T> = BinaryHeap<HItem<T>>;

pub fn clamp(v: f32, a: f32, b: f32) -> f32 { v.max(a).min(b) }
pub fn clampd(v: f64, a: f64, b: f64) -> f64 { v.max(a).min(b) }
pub fn dist(a: P2, b: P2) -> f32 { ((a[0] - b[0]).powi(2) + (a[1] - b[1]).powi(2)).sqrt() }
pub fn bez(a: P2, c: P2, b: P2, t: f32) -> P2 { let u = 1.0 - t; [u * u * a[0] + 2.0 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2.0 * u * t * c[1] + t * t * b[1]] }
/// расстояние от точки до отрезка и параметр проекции
pub fn seg_point_dist(p: P2, a: P2, b: P2) -> (f32, f32) {
    let dx = b[0] - a[0]; let dy = b[1] - a[1]; let l2 = dx * dx + dy * dy;
    let t = if l2 > 0.0 { clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2, 0.0, 1.0) } else { 0.0 };
    (((p[0] - a[0] - dx * t).powi(2) + (p[1] - a[1] - dy * t).powi(2)).sqrt(), t)
}
/// пересечение отрезков ab и cd без концов: (t, u, точка)
pub fn seg_intersect(a: P2, b: P2, c: P2, d: P2) -> Option<(f32, f32, P2)> {
    let r = [b[0] - a[0], b[1] - a[1]]; let s = [d[0] - c[0], d[1] - c[1]];
    let den = r[0] * s[1] - r[1] * s[0]; if den.abs() < 1e-9 { return None; }
    let t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den;
    let u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
    if t > 1e-4 && t < 1.0 - 1e-4 && u > 1e-4 && u < 1.0 - 1e-4 { Some((t, u, [a[0] + r[0] * t, a[1] + r[1] * t])) } else { None }
}
pub fn point_in_poly(p: P2, poly: &[P2]) -> bool {
    let mut c = false; let n = poly.len(); let mut j = n - 1;
    for i in 0..n { let a = poly[i]; let b = poly[j];
        if (a[1] > p[1]) != (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0] { c = !c; }
        j = i; }
    c
}
pub fn poly_overlap(a: &[P2], b: &[P2]) -> bool {
    if a.iter().any(|p| point_in_poly(*p, b)) || b.iter().any(|p| point_in_poly(*p, a)) { return true; }
    for i in 0..a.len() { for j in 0..b.len() {
        if seg_intersect(a[i], a[(i + 1) % a.len()], b[j], b[(j + 1) % b.len()]).is_some() { return true; } } }
    false
}
const FIRST: [&str; 30] = ["Анна","Борис","Вера","Глеб","Дарья","Егор","Жанна","Захар","Ирина","Кирилл","Лена","Марк","Нина","Олег","Полина","Роман","Света","Тимур","Ульяна","Фёдор","Юлия","Яков","Милош","Ана","Петар","Мария","Иван","Софья","Лука","Ева"];
const LAST: [&str; 20] = ["Иванов","Петров","Смирнов","Ковач","Йович","Новак","Соколов","Попов","Лебедев","Марков","Орлов","Зайцев","Павлов","Жуков","Белов","Стоянов","Николич","Савич","Волков","Морозов"];
pub fn make_name(r: &mut Rng) -> String { format!("{} {}", r.pick(&FIRST), r.pick(&LAST)) }
pub fn fmt_money(v: f64) -> String {
    let neg = v < 0.0; let s = format!("{}", v.abs().round() as i64); let mut o = String::new();
    for (i, ch) in s.chars().enumerate() { if i > 0 && (s.len() - i) % 3 == 0 { o.push(' '); } o.push(ch); }
    format!("{}{} руб.", if neg { "−" } else { "" }, o)
}
