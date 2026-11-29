//! Сборка мешей с цветами вершин.
use bevy::prelude::*;
use bevy::render::mesh::{Indices, PrimitiveTopology};
use bevy::render::render_asset::RenderAssetUsages;

#[derive(Default)]
pub struct MB { pub pos: Vec<[f32; 3]>, pub nor: Vec<[f32; 3]>, pub col: Vec<[f32; 4]>, pub uv: Vec<[f32; 2]>, pub idx: Vec<u32> }
pub fn rgb(c: [u8; 3]) -> [f32; 4] { [srgb(c[0]), srgb(c[1]), srgb(c[2]), 1.] }
pub fn rgba(c: [u8; 3], a: f32) -> [f32; 4] { [srgb(c[0]), srgb(c[1]), srgb(c[2]), a] }
fn srgb(v: u8) -> f32 { let c = v as f32 / 255.; if c <= 0.04045 { c / 12.92 } else { ((c + 0.055) / 1.055).powf(2.4) } }
pub fn mix(a: [f32; 4], b: [f32; 4], t: f32) -> [f32; 4] { [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t] }
pub fn shade(c: [f32; 4], k: f32) -> [f32; 4] { [c[0] * k, c[1] * k, c[2] * k, c[3]] }
impl MB {
    pub fn v(&mut self, p: [f32; 3], n: [f32; 3], c: [f32; 4]) -> u32 { self.pos.push(p); self.nor.push(n); self.col.push(c); self.uv.push([0., 0.]); (self.pos.len() - 1) as u32 }
    /// стена с текстурой: a, b — низ (x, z), высоты y0..y1, нормаль n (в плане), u1 — повторов по ширине, v0..v1 — по высоте
    pub fn wall_uv(&mut self, a: [f32; 2], b: [f32; 2], y0: f32, y1: f32, n: [f32; 2], u1: f32, v0: f32, v1: f32, col: [f32; 4]) {
        let nn = [n[0], 0., n[1]]; let i = self.pos.len() as u32;
        for (p, uv) in [([a[0], y0, a[1]], [0., v1]), ([b[0], y0, b[1]], [u1, v1]), ([b[0], y1, b[1]], [u1, v0]), ([a[0], y1, a[1]], [0., v0])] { self.pos.push(p); self.nor.push(nn); self.col.push(col); self.uv.push(uv); }
        // обход вершин должен совпадать с нормалью: у двусторонних материалов Bevy разворачивает нормаль
        // для обратной стороны, и стена с «перевёрнутым» обходом освещалась бы как внутренняя
        let wn = [-(b[1] - a[1]) * (y1 - y0), (b[0] - a[0]) * (y1 - y0)];
        if wn[0] * n[0] + wn[1] * n[1] >= 0. { self.idx.extend([i, i + 1, i + 2, i, i + 2, i + 3]); } else { self.idx.extend([i, i + 2, i + 1, i, i + 3, i + 2]); } }
    /// четырёхугольник a b c d (против часовой, смотрит по нормали)
    pub fn quad(&mut self, a: [f32; 3], b: [f32; 3], c: [f32; 3], d: [f32; 3], col: [f32; 4]) {
        let u = Vec3::from(b) - Vec3::from(a); let v = Vec3::from(d) - Vec3::from(a); let mut n = u.cross(v).normalize_or_zero(); let flip = n.y < -0.01; if flip { n = -n; }
        let n = n.to_array(); let i = self.v(a, n, col); self.v(b, n, col); self.v(c, n, col); self.v(d, n, col);
        // нормаль смотрит вверх — обход тоже разворачиваем, иначе Bevy (двусторонний материал) считает верх
        // обратной стороной, переворачивает нормаль вниз, и крыша/дорога остаётся в тени
        if flip { self.idx.extend([i, i + 2, i + 1, i, i + 3, i + 2]); } else { self.idx.extend([i, i + 1, i + 2, i, i + 2, i + 3]); } }
    pub fn tri(&mut self, a: [f32; 3], b: [f32; 3], c: [f32; 3], col: [f32; 4]) { let n = (Vec3::from(b) - Vec3::from(a)).cross(Vec3::from(c) - Vec3::from(a)).normalize_or_zero(); let flip = n.y < 0.; let n = if flip { -n } else { n }.to_array();
        let i = self.v(a, n, col); self.v(b, n, col); self.v(c, n, col); if flip { self.idx.extend([i, i + 2, i + 1]); } else { self.idx.extend([i, i + 1, i + 2]); } }
    /// призма по контуру (стены + крыша)
    pub fn prism(&mut self, poly: &[[f32; 2]], y0: f32, y1: f32, wall: [f32; 4], roof: [f32; 4]) {
        let n = poly.len(); for i in 0..n { let a = poly[i]; let b = poly[(i + 1) % n]; let k = 0.85 + 0.15 * (((b[0] - a[0]).atan2(b[1] - a[1])).sin().abs());
            self.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], shade(wall, k)); }
        for i in 1..n - 1 { self.tri([poly[0][0], y1, poly[0][1]], [poly[i][0], y1, poly[i][1]], [poly[i + 1][0], y1, poly[i + 1][1]], roof); } }
    pub fn bx(&mut self, c: [f32; 3], half: [f32; 3], dir: [f32; 2], col: [f32; 4]) { let (dx, dz) = (dir[0], dir[1]); let (px, pz) = (-dz, dx);
        let p = |u: f32, w: f32| [c[0] + dx * u * half[0] + px * w * half[2], c[2] + dz * u * half[0] + pz * w * half[2]];
        let poly = [p(-1., -1.), p(1., -1.), p(1., 1.), p(-1., 1.)]; self.prism(&poly, c[1] - half[1], c[1] + half[1], col, shade(col, 1.1)); }
    /// лента вдоль ломаной: ширина w, высоты z, сдвиг off от оси
    pub fn ribbon(&mut self, pts: &[[f32; 2]], z: &[f32], w: f32, off: f32, lift: f32, col: &dyn Fn(usize) -> [f32; 4]) {
        if pts.len() < 2 { return; }
        // нормали в вершинах со скосом (miter): соседние куски стыкуются без клиновидных щелей на изгибах
        let seg_n = |i: usize| { let d = Vec2::new(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]).normalize_or_zero(); Vec2::new(-d.y, d.x) };
        let nv: Vec<Vec2> = (0..pts.len()).map(|i| { if i == 0 { return seg_n(0); } if i == pts.len() - 1 { return seg_n(i - 1); }
            let (a, b) = (seg_n(i - 1), seg_n(i)); let m = (a + b).normalize_or_zero(); if m == Vec2::ZERO { return b; } m / m.dot(b).max(0.5) }).collect();
        let l0 = off - w / 2.; let l1 = off + w / 2.;
        for i in 0..pts.len() - 1 { let (a, b) = (pts[i], pts[i + 1]); let (na, nb) = (nv[i], nv[i + 1]); let (za, zb) = (z[i] + lift, z[i + 1] + lift); let c = col(i);
            self.quad([a[0] + na.x * l0, za, a[1] + na.y * l0], [b[0] + nb.x * l0, zb, b[1] + nb.y * l0], [b[0] + nb.x * l1, zb, b[1] + nb.y * l1], [a[0] + na.x * l1, za, a[1] + na.y * l1], c); } }
    pub fn disc(&mut self, c: [f32; 3], r: f32, col: [f32; 4]) { let n = 10; for i in 0..n { let a0 = i as f32 / n as f32 * std::f32::consts::TAU; let a1 = (i + 1) as f32 / n as f32 * std::f32::consts::TAU;
        self.tri(c, [c[0] + a0.cos() * r, c[1], c[2] + a0.sin() * r], [c[0] + a1.cos() * r, c[1], c[2] + a1.sin() * r], col); } }
    pub fn mesh(self) -> Mesh { let mut m = Mesh::new(PrimitiveTopology::TriangleList, RenderAssetUsages::default());
        m.insert_attribute(Mesh::ATTRIBUTE_POSITION, self.pos); m.insert_attribute(Mesh::ATTRIBUTE_NORMAL, self.nor); m.insert_attribute(Mesh::ATTRIBUTE_COLOR, self.col); m.insert_attribute(Mesh::ATTRIBUTE_UV_0, self.uv); m.insert_indices(Indices::U32(self.idx)); m }
}
