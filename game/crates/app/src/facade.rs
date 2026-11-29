//! Процедурные фасады — как в прототипе (prototypes/shared/city3d.js): одно окно на клетку
//! 4 м по горизонтали и на этаж по вертикали, межэтажные тяги, наличники, подоконники,
//! арочные окна у части стилей; цоколь с рустом, дверью и витринами. Ночью — светящиеся окна.
use bevy::image::{ImageAddressMode, ImageFilterMode, ImageSampler, ImageSamplerDescriptor};
use bevy::prelude::*;
use bevy::render::render_asset::RenderAssetUsages;
use bevy::render::render_resource::{Extent3d, TextureDimension, TextureFormat};

#[derive(Clone, Copy)]
#[allow(dead_code)] // name — для чтения таблицы стилей человеком
pub struct FStyle { pub name: &'static str, pub wall: u32, pub trim: u32, pub plinth: u32, pub roof: u32, pub mansard: bool, pub arch: bool, pub glass: bool, pub gable: bool }
const fn s(name: &'static str, wall: u32, trim: u32, plinth: u32, roof: u32, mansard: bool, arch: bool) -> FStyle { FStyle { name, wall, trim, plinth, roof, mansard, arch, glass: false, gable: false } }
/// 0–7 — стили прототипа; 8–11 — американский; 12–15 — восточноевропейский; 16 — стеклянные офисы
pub const FSTYLES: [FStyle; 17] = [
    s("охра", 0xD6B36A, 0xF1EADB, 0xB89A6A, 0x2F4B3F, true, true), s("кремовый сталинский", 0xE2D2BA, 0xF5EFE4, 0x8F6A5A, 0x3A4048, true, false),
    s("оливковый", 0xC6CB9C, 0xECEADB, 0xA2A682, 0x4D535A, true, false), s("серо-сиреневый", 0xA7AAC2, 0xCDCFDD, 0x8A8DA6, 0x6C6F84, false, false),
    s("красно-белый", 0xB5533F, 0xEEE6D8, 0xE2D8C8, 0x3D6A56, true, true), s("терракотовый", 0xD58B7B, 0xF2E8DE, 0xC4AC93, 0x7A3D35, true, true),
    s("светло-серый", 0xCEC8BE, 0xE8E3DA, 0x9B948A, 0x5D6066, false, false), s("бежевый кирпич", 0xC7A07C, 0xEADDC9, 0x8A6C56, 0x4E4846, true, false),
    FStyle { gable: true, ..s("белый сайдинг", 0xE8E4D8, 0xFFFFFF, 0x9A8F80, 0x4A4A4A, false, false) }, FStyle { gable: true, ..s("серо-голубой сайдинг", 0xC9D3DC, 0xF4F6F8, 0x8C949C, 0x3E4E5E, false, false) },
    s("красный кирпич", 0xA0523C, 0xE8E0D0, 0x6E3A2C, 0x4A4A4A, false, false), FStyle { gable: true, ..s("песочный", 0xE5D0A8, 0xFBF5E8, 0xA89070, 0x6B5B4B, false, false) },
    s("серая панель", 0xC8C8C0, 0xDADAD2, 0x8E8E88, 0x606060, false, false), s("жёлтая панель", 0xD8D0B8, 0xE8E2D2, 0x9C947E, 0x505858, false, false),
    s("голубая панель", 0xB8C0C8, 0xD2D8DE, 0x848C94, 0x505858, false, false), s("сталинка", 0xC08A68, 0xEADCC8, 0x7A5644, 0x704838, true, false),
    FStyle { glass: true, ..s("стекло", 0x7E92A8, 0xB8C2CC, 0x5C6672, 0x5D6066, false, false) },
];
pub fn rgb_u(c: u32) -> [u8; 3] { [(c >> 16) as u8, (c >> 8) as u8, c as u8] }
const GLASS: u32 = 0x3F4D66; const GLASS2: u32 = 0x5C6E8C; const LIT: u32 = 0xF3E2A6; const LIT2: u32 = 0xE8C979; const DOOR: u32 = 0x5A4636;

pub struct Canvas { w: usize, h: usize, px: Vec<u8> }
impl Canvas {
    fn new(w: usize, h: usize, c: u32) -> Self { let mut px = vec![0; w * h * 4]; for p in px.chunks_mut(4) { let q = rgb_u(c); p[0] = q[0]; p[1] = q[1]; p[2] = q[2]; p[3] = 255; } Canvas { w, h, px } }
    fn put(&mut self, x: i32, y: i32, c: [u8; 3], a: f32) { if x < 0 || y < 0 || x as usize >= self.w || y as usize >= self.h { return; } let i = (y as usize * self.w + x as usize) * 4; for k in 0..3 { self.px[i + k] = (self.px[i + k] as f32 * (1. - a) + c[k] as f32 * a) as u8; } }
    fn rect(&mut self, x: f32, y: f32, w: f32, h: f32, c: u32) { self.rect_a(x, y, w, h, rgb_u(c), 1.); }
    fn rect_a(&mut self, x: f32, y: f32, w: f32, h: f32, c: [u8; 3], a: f32) { for yy in y.round() as i32..(y + h).round() as i32 { for xx in x.round() as i32..(x + w).round() as i32 { self.put(xx, yy, c, a); } } }
    /// вертикальный градиент
    fn grad(&mut self, x: f32, y: f32, w: f32, h: f32, c0: u32, c1: u32) { let (a, b) = (rgb_u(c0), rgb_u(c1)); for yy in y.round() as i32..(y + h).round() as i32 { let t = ((yy as f32 - y) / h.max(1.)).clamp(0., 1.);
        let c = [(a[0] as f32 + (b[0] as f32 - a[0] as f32) * t) as u8, (a[1] as f32 + (b[1] as f32 - a[1] as f32) * t) as u8, (a[2] as f32 + (b[2] as f32 - a[2] as f32) * t) as u8]; for xx in x.round() as i32..(x + w).round() as i32 { self.put(xx, yy, c, 1.); } } }
    /// прямоугольник с полукруглым верхом (арка)
    fn arch(&mut self, x: f32, y: f32, w: f32, h: f32, c: u32) { let r = w / 2.; let (cx, cy) = (x + r, y + r);
        for yy in y.round() as i32..(y + h).round() as i32 { for xx in x.round() as i32..(x + w).round() as i32 { let (fx, fy) = (xx as f32 + 0.5, yy as f32 + 0.5); if fy < cy && (fx - cx).powi(2) + (fy - cy).powi(2) > r * r { continue; } self.put(xx, yy, rgb_u(c), 1.); } } }
    fn archgrad(&mut self, x: f32, y: f32, w: f32, h: f32, c0: u32, c1: u32) { let r = w / 2.; let (cx, cy) = (x + r, y + r); let (a, b) = (rgb_u(c0), rgb_u(c1));
        for yy in y.round() as i32..(y + h).round() as i32 { let t = ((yy as f32 - y) / h).clamp(0., 1.); let c = [(a[0] as f32 + (b[0] as f32 - a[0] as f32) * t) as u8, (a[1] as f32 + (b[1] as f32 - a[1] as f32) * t) as u8, (a[2] as f32 + (b[2] as f32 - a[2] as f32) * t) as u8];
            for xx in x.round() as i32..(x + w).round() as i32 { let (fx, fy) = (xx as f32 + 0.5, yy as f32 + 0.5); if fy < cy && (fx - cx).powi(2) + (fy - cy).powi(2) > r * r { continue; } self.put(xx, yy, c, 1.); } } }
}
fn hash(i: u32) -> f32 { let mut z = (i as u64).wrapping_mul(0x9E3779B97F4A7C15); z = (z ^ (z >> 30)).wrapping_mul(0xBF58476D1CE4E5B9); ((z ^ (z >> 27)) % 10000) as f32 / 10000. }
const B: f32 = 64.; // пикселей на клетку/этаж

/// этажи: 4 клетки × 4 этажа. lit=true — карта свечения (ночь): чёрная, светятся только часть окон
pub fn tex_up(si: usize, lit: bool) -> Canvas { let st = FSTYLES[si]; let mut g = Canvas::new(256, 256, if lit { 0 } else { st.wall });
    for f in 0..4 { for b in 0..4 { let (x0, y0) = (b as f32 * B, f as f32 * B); let on = hash(si as u32 * 131 + (f * 4 + b) as u32 + 7) < 0.38;
        if !lit { g.rect_a(x0, y0, B, 2., [0, 0, 0], 0.06); } // межэтажная тяга
        let (wx, wy, ww, wh) = if st.glass { (x0 + B * 0.06, y0 + B * 0.14, B * 0.88, B * 0.72) } else { (x0 + B * 0.3, y0 + B * 0.22, B * 0.4, B * 0.56) };
        if lit { if on { if st.arch { g.archgrad(wx, wy, ww, wh, LIT, LIT2); } else { g.grad(wx, wy, ww, wh, LIT, LIT2); } } continue; }
        if st.glass { g.rect(wx - 2., wy - 2., ww + 4., wh + 4., st.trim); g.grad(wx, wy, ww, wh, GLASS2, GLASS); g.rect(x0 + B / 2. - 1., wy, 2., wh, st.trim); continue; }
        if st.arch { g.arch(wx - 3., wy - 3., ww + 6., wh + 5., st.trim); g.archgrad(wx, wy, ww, wh, GLASS2, GLASS); } else { g.rect(wx - 3., wy - 3., ww + 6., wh + 5., st.trim); g.grad(wx, wy, ww, wh, GLASS2, GLASS); }
        g.rect(wx + ww / 2. - 1., wy + if st.arch { ww / 2. } else { 0. }, 2., wh - if st.arch { ww / 2. } else { 0. }, st.trim); // переплёт
        g.rect(wx - 5., wy + wh + 1., ww + 10., 3., st.trim); } } // подоконник
    g }
/// цоколь (первый этаж уличного фасада): руст, дверь, витрины
pub fn tex_base(si: usize, lit: bool) -> Canvas { let st = FSTYLES[si]; let mut g = Canvas::new(256, 64, if lit { 0 } else { st.plinth });
    for b in 0..4 { let x0 = b as f32 * B; let on = hash(si as u32 * 17 + b as u32) < 0.7;
        if b == 1 { if !lit { g.rect(x0 + B * 0.3, B * 0.22, B * 0.4, B * 0.78, st.trim); g.rect(x0 + B * 0.34, B * 0.28, B * 0.32, B * 0.72, DOOR); } continue; }
        if lit { if on { g.grad(x0 + B * 0.16, B * 0.24, B * 0.68, B * 0.56, LIT, LIT2); } continue; }
        g.rect(x0 + B * 0.16 - 3., B * 0.24 - 3., B * 0.68 + 6., B * 0.56 + 5., st.trim); g.grad(x0 + B * 0.16, B * 0.24, B * 0.68, B * 0.56, GLASS2, GLASS); }
    if !lit { for k in 1..4 { g.rect_a(0., B * k as f32 / 4., 256., 1., [0, 0, 0], 0.12); } } // руст
    g }
/// картинка с цепочкой мип-уровней и повтором — чтобы окна вдали не рябили
pub fn image(c: Canvas) -> Image { let (mut w, mut h) = (c.w, c.h); let mut data = c.px.clone(); let mut cur = c.px; let mut levels = 1;
    while w > 1 && h > 1 { let (nw, nh) = (w / 2, h / 2); let mut nx = vec![0u8; nw * nh * 4];
        for y in 0..nh { for x in 0..nw { for k in 0..4 { let s = cur[((2 * y) * w + 2 * x) * 4 + k] as u32 + cur[((2 * y) * w + 2 * x + 1) * 4 + k] as u32 + cur[((2 * y + 1) * w + 2 * x) * 4 + k] as u32 + cur[((2 * y + 1) * w + 2 * x + 1) * 4 + k] as u32; nx[(y * nw + x) * 4 + k] = (s / 4) as u8; } } }
        data.extend_from_slice(&nx); cur = nx; w = nw; h = nh; levels += 1; }
    let base = data[..c.w * c.h * 4].to_vec(); let mut img = Image::new(Extent3d { width: c.w as u32, height: c.h as u32, depth_or_array_layers: 1 }, TextureDimension::D2, base, TextureFormat::Rgba8UnormSrgb, RenderAssetUsages::RENDER_WORLD); img.data = data;
    img.texture_descriptor.mip_level_count = levels;
    img.sampler = ImageSampler::Descriptor(ImageSamplerDescriptor { address_mode_u: ImageAddressMode::Repeat, address_mode_v: ImageAddressMode::Repeat, mag_filter: ImageFilterMode::Linear, min_filter: ImageFilterMode::Linear, mipmap_filter: ImageFilterMode::Linear, anisotropy_clamp: 8, ..default() });
    img }
