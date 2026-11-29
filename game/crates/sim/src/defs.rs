//! Каталог игры: типы дорог, зон, зданий, транспорта, политик, вех, стилей.
//! Сроки стройки — в бригадо-днях, цены — в рублях. Здания можно добавлять модами (JSON).
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Clone, Copy, PartialEq, Eq, Debug, Serialize, Deserialize, Hash, PartialOrd, Ord)]
pub enum Net { Road, Ped, Rail, Metro, Power }

#[derive(Clone, Copy, PartialEq, Eq, Debug, Serialize, Deserialize, Hash, PartialOrd, Ord)]
pub enum RoadType { Dirt, Gravel, Street2, Street4, Avenue6, Oneway2, Oneway3, Highway, Ramp, PedStreet, PedPath, Quay, BikePath, Rail, Metro, Power }
pub struct RoadDef { pub name: &'static str, pub lanes: [u8; 2], pub speed: f32, pub width: f32, pub cost: f64, pub upkeep: f64, pub paved: bool, pub util: bool,
    pub walk: bool, pub sidewalk: bool, pub zone: bool, pub days100: f64, pub net: Net, pub color: [u8; 3], pub hard: f32, pub highway: bool, pub bike: bool, pub ped_zone: bool, pub default_elev: f32 }
const fn rd(name: &'static str, lanes: [u8; 2], speed: f32, width: f32, cost: f64, upkeep: f64, paved: bool, util: bool, walk: bool, zone: bool, days100: f64, net: Net, color: [u8; 3], hard: f32) -> RoadDef {
    RoadDef { name, lanes, speed, width, cost, upkeep, paved, util, walk, sidewalk: util && walk, zone, days100, net, color, hard, highway: false, bike: false, ped_zone: false, default_elev: 0.0 } }
pub static ROADS: [RoadDef; 16] = [
    rd("Грунтовка", [1, 1], 30.0, 8.0, 2000.0, 10.0, false, false, true, true, 2.0, Net::Road, [160, 140, 100], 0.0),
    rd("Гравийка", [1, 1], 40.0, 8.0, 5000.0, 20.0, false, false, true, true, 4.0, Net::Road, [154, 148, 136], 0.5),
    rd("Улица, 2 полосы", [1, 1], 50.0, 12.0, 20000.0, 60.0, true, true, true, true, 18.0, Net::Road, [90, 95, 102], 1.0),
    rd("Улица, 4 полосы", [2, 2], 50.0, 18.0, 40000.0, 120.0, true, true, true, true, 35.0, Net::Road, [85, 89, 95], 1.4),
    rd("Проспект, 6 полос", [3, 3], 60.0, 28.0, 90000.0, 250.0, true, true, true, true, 75.0, Net::Road, [79, 83, 89], 2.0),
    rd("Односторонняя, 2 полосы", [2, 0], 50.0, 10.0, 22000.0, 60.0, true, true, true, true, 16.0, Net::Road, [90, 95, 102], 1.0),
    rd("Односторонняя, 3 полосы", [3, 0], 60.0, 13.0, 32000.0, 90.0, true, true, true, true, 24.0, Net::Road, [85, 89, 95], 1.2),
    RoadDef { highway: true, ..rd("Шоссе (одно направление)", [3, 0], 100.0, 14.0, 60000.0, 200.0, true, false, false, false, 40.0, Net::Road, [74, 77, 82], 1.6) },
    RoadDef { highway: true, ..rd("Съезд", [1, 0], 60.0, 7.0, 25000.0, 60.0, true, false, false, false, 20.0, Net::Road, [74, 77, 82], 1.2) },
    RoadDef { ped_zone: true, ..rd("Пешеходная улица", [1, 1], 15.0, 12.0, 18000.0, 40.0, true, true, true, true, 12.0, Net::Road, [201, 185, 154], 0.8) },
    rd("Пешеходная дорожка", [0, 0], 5.0, 4.0, 3000.0, 5.0, true, false, true, false, 3.0, Net::Ped, [216, 203, 176], 0.2),
    rd("Набережная", [0, 0], 5.0, 6.0, 9000.0, 12.0, true, false, true, false, 10.0, Net::Ped, [191, 182, 164], 0.6),
    RoadDef { bike: true, ..rd("Велодорожка", [0, 0], 18.0, 3.0, 3000.0, 5.0, true, false, false, false, 3.0, Net::Ped, [127, 178, 122], 0.2) },
    rd("Железная дорога", [1, 1], 120.0, 10.0, 50000.0, 120.0, false, false, false, false, 30.0, Net::Rail, [110, 94, 82], 1.3),
    RoadDef { default_elev: -12.0, ..rd("Линия метро", [1, 1], 80.0, 8.0, 120000.0, 300.0, false, false, false, false, 60.0, Net::Metro, [176, 74, 154], 2.0) },
    rd("ЛЭП высокого напряжения", [0, 0], 0.0, 2.0, 4000.0, 10.0, false, false, false, false, 2.0, Net::Power, [224, 176, 32], 0.1),
];
pub const ROAD_TOOLS: [RoadType; 16] = [RoadType::Dirt, RoadType::Gravel, RoadType::Street2, RoadType::Street4, RoadType::Avenue6, RoadType::Oneway2, RoadType::Oneway3, RoadType::Highway, RoadType::Ramp, RoadType::PedStreet, RoadType::PedPath, RoadType::Quay, RoadType::BikePath, RoadType::Rail, RoadType::Metro, RoadType::Power];
impl RoadType { pub fn d(self) -> &'static RoadDef { &ROADS[self as usize] } }

#[derive(Clone, Copy, PartialEq, Eq, Debug, Serialize, Deserialize, Hash, PartialOrd, Ord)]
pub enum Upgrade { Trees, Barrier, Sidewalk, BikeLane, BusLane, Tram, Parking, Utility }
pub const UPGRADES: [Upgrade; 8] = [Upgrade::Trees, Upgrade::Barrier, Upgrade::Sidewalk, Upgrade::BikeLane, Upgrade::BusLane, Upgrade::Tram, Upgrade::Parking, Upgrade::Utility];
impl Upgrade {
    pub fn name(self) -> &'static str { match self { Upgrade::Trees => "Деревья", Upgrade::Barrier => "Шумозащитные экраны", Upgrade::Sidewalk => "Тротуары", Upgrade::BikeLane => "Велополосы",
        Upgrade::BusLane => "Выделенная полоса для автобусов", Upgrade::Tram => "Трамвайные пути", Upgrade::Parking => "Парковочные карманы", Upgrade::Utility => "Коммуникации в полотне" } }
    pub fn cost(self) -> f64 { match self { Upgrade::Trees => 3000.0, Upgrade::Barrier => 8000.0, Upgrade::Sidewalk => 5000.0, Upgrade::BikeLane => 4000.0, Upgrade::BusLane => 3000.0, Upgrade::Tram => 30000.0, Upgrade::Parking => 4000.0, Upgrade::Utility => 8000.0 } }
    pub fn days100(self) -> f64 { match self { Upgrade::Trees => 2.0, Upgrade::Barrier => 4.0, Upgrade::Sidewalk => 4.0, Upgrade::BikeLane => 3.0, Upgrade::BusLane => 2.0, Upgrade::Tram => 20.0, Upgrade::Parking => 3.0, Upgrade::Utility => 6.0 } }
}
// мосты и тоннели: множители цены/срока
pub const BRIDGE_COST: f64 = 3.0; pub const BRIDGE_DAYS: f64 = 3.5; pub const WATER_COST: f64 = 4.5; pub const WATER_DAYS: f64 = 5.0; pub const TUNNEL_COST: f64 = 5.0; pub const TUNNEL_DAYS: f64 = 6.0;

// ---------- зоны ----------
#[derive(Clone, Copy, PartialEq, Eq, Debug, Serialize, Deserialize, Hash, PartialOrd, Ord)]
pub enum Zone { ResLow, ResMed, ResHigh, ComLow, ComHigh, Office, Ind, Mixed }
#[derive(Clone, Copy, PartialEq, Eq, Debug, Serialize, Deserialize, Hash)]
pub enum ZKind { Res, Com, Off, Ind, Mix }
pub struct ZoneDef { pub cover: f32, pub name: &'static str, pub short: &'static str, pub kind: ZKind, pub m2: f32, pub floors: [u8; 2], pub eff: f32, pub color: [u8; 3], pub depth: [u8; 2], pub wide: [u8; 2] }
pub static ZONES: [ZoneDef; 8] = [
    ZoneDef { cover: 0.25, name: "Жильё: малоэтажное", short: "Ж1", kind: ZKind::Res, m2: 40.0, floors: [1, 2], eff: 0.8, color: [123, 196, 127], depth: [3, 5], wide: [2, 4] },
    ZoneDef { cover: 0.45, name: "Жильё: среднеэтажное", short: "Ж2", kind: ZKind::Res, m2: 32.0, floors: [3, 6], eff: 0.75, color: [63, 159, 85], depth: [3, 5], wide: [3, 6] },
    ZoneDef { cover: 0.4, name: "Жильё: высотное", short: "Ж3", kind: ZKind::Res, m2: 30.0, floors: [9, 25], eff: 0.72, color: [30, 110, 55], depth: [4, 6], wide: [4, 6] },
    ZoneDef { cover: 0.6, name: "Коммерция: малая", short: "К1", kind: ZKind::Com, m2: 30.0, floors: [1, 2], eff: 0.8, color: [127, 179, 232], depth: [2, 4], wide: [2, 4] },
    ZoneDef { cover: 0.6, name: "Коммерция: крупная", short: "К2", kind: ZKind::Com, m2: 28.0, floors: [3, 8], eff: 0.75, color: [47, 111, 192], depth: [4, 6], wide: [4, 6] },
    ZoneDef { cover: 0.5, name: "Офисы", short: "О", kind: ZKind::Off, m2: 15.0, floors: [4, 40], eff: 0.7, color: [143, 127, 208], depth: [4, 6], wide: [4, 6] },
    ZoneDef { cover: 0.6, name: "Промышленность", short: "П", kind: ZKind::Ind, m2: 60.0, floors: [1, 2], eff: 0.9, color: [216, 176, 64], depth: [4, 6], wide: [4, 6] },
    ZoneDef { cover: 0.55, name: "Смешанная (магазины + жильё)", short: "См", kind: ZKind::Mix, m2: 32.0, floors: [3, 7], eff: 0.75, color: [79, 179, 168], depth: [3, 5], wide: [3, 5] },
];
pub const ALL_ZONES: [Zone; 8] = [Zone::ResLow, Zone::ResMed, Zone::ResHigh, Zone::ComLow, Zone::ComHigh, Zone::Office, Zone::Ind, Zone::Mixed];
impl Zone { pub fn d(self) -> &'static ZoneDef { &ZONES[self as usize] } pub fn kind(self) -> ZKind { self.d().kind } }
pub const CELL: f32 = 8.0;

pub const EDU: [&str; 5] = ["без образования", "начальное", "среднее", "колледж", "университет"];
pub const WAGE: [f64; 5] = [1400.0, 1800.0, 2400.0, 3200.0, 4200.0];
pub fn job_edu_zone(k: ZKind, level: u8) -> u8 { let l = level.min(4) as usize; match k { ZKind::Res => 0, ZKind::Com | ZKind::Mix => [0, 1, 1, 2, 2][l], ZKind::Off => [2, 2, 2, 3, 4][l], ZKind::Ind => [0, 0, 1, 1, 2][l] } }

// ---------- здания ----------
#[derive(Clone, Copy, PartialEq, Eq, Debug, Serialize, Deserialize, Hash, PartialOrd, Ord)]
pub enum Cat { Admin, Construction, Power, Water, Health, Death, Police, Fire, Garbage, Post, Telecom, Maint, Edu, Park, Transport, Freight, Extract, Process, Landmark, Trade }
pub const SERVICE_CATS: [Cat; 12] = [Cat::Health, Cat::Death, Cat::Police, Cat::Fire, Cat::Garbage, Cat::Post, Cat::Telecom, Cat::Maint, Cat::Edu, Cat::Park, Cat::Power, Cat::Water];
impl Cat { pub fn name(self) -> &'static str { match self { Cat::Admin => "Администрация", Cat::Construction => "Стройка", Cat::Power => "Энергия", Cat::Water => "Вода", Cat::Health => "Здоровье",
    Cat::Death => "Ритуальные услуги", Cat::Police => "Полиция", Cat::Fire => "Пожарные", Cat::Garbage => "Мусор", Cat::Post => "Почта", Cat::Telecom => "Связь", Cat::Maint => "Дороги", Cat::Edu => "Образование",
    Cat::Park => "Досуг", Cat::Transport => "Транспорт", Cat::Freight => "Грузы", Cat::Extract => "Добыча", Cat::Process => "Переработка", Cat::Landmark => "Знаковые", Cat::Trade => "Обмен" } } }
#[derive(Clone, Copy, PartialEq, Eq, Debug, Serialize, Deserialize, Hash, PartialOrd, Ord)]
pub enum Mat { Wood, Brick, Concrete, Steel }
impl Mat { pub fn k(self) -> f64 { match self { Mat::Wood => 0.35, Mat::Brick => 1.0, Mat::Concrete => 1.6, Mat::Steel => 1.25 } } }
#[derive(Clone, Copy, PartialEq, Eq, Debug, Serialize, Deserialize, Hash, PartialOrd, Ord)]
pub enum NatRes { Oil, Ore, Fertile, Forest }
#[derive(Clone, Copy, PartialEq, Eq, Debug, Serialize, Deserialize, Hash, PartialOrd, Ord)]
pub enum Good { Oil, Ore, Food, Wood, Goods, Materials }
pub const GOODS: [Good; 6] = [Good::Oil, Good::Ore, Good::Food, Good::Wood, Good::Goods, Good::Materials];
impl Good { pub fn name(self) -> &'static str { match self { Good::Oil => "нефть", Good::Ore => "руда", Good::Food => "продукты", Good::Wood => "древесина", Good::Goods => "товары", Good::Materials => "стройматериалы" } }
    pub fn price(self) -> f64 { match self { Good::Goods => 400.0, Good::Materials => 250.0, _ => 110.0 } } }
#[derive(Clone, Copy, PartialEq, Eq, Debug, Serialize, Deserialize, Hash, PartialOrd, Ord)]
pub enum Mode { Bus, Tram, Metro, Train, Ferry, Taxi, Air, Cruise, CargoTrain, CargoShip, CargoAir }

#[derive(Clone, Debug, Serialize, Deserialize, Default)]
#[serde(default)]
pub struct ModuleDef { pub id: String, pub name: String, pub cost: f64, pub days: f64, pub crews: u32, pub veh: u32, pub cap: u32, pub jobs: u32, pub power: f32, pub air: f32, pub leisure: f32 }
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(default)]
pub struct BDef { pub id: String, pub name: String, pub cat: Cat, pub size: [f32; 2], pub cost: f64, pub upkeep: f64, pub days: f64, pub jobs: u32, pub floors: u8, pub mat: Mat,
    pub crews: u32, pub veh: u32, pub cap: u32, pub radius: f32, pub power: f32, pub air: f32, pub ground: f32, pub noise: f32, pub wind: bool, pub solar: bool, pub lvcap: f32,
    pub water: f32, pub storage: f32, pub sewage: f32, pub clean: f32, pub needs_water: bool, pub groundwater: bool, pub level: u8, pub leisure: f32, pub lv: f32, pub tourism: f32,
    pub rooms: u32, pub spots: u32, pub mode: Option<Mode>, pub hub: Vec<Mode>, pub freight: f32, pub res: Option<NatRes>, pub out: Option<Good>, pub inp: Option<Good>, pub rate: f32,
    pub homes: u32, pub unique: bool, pub unlock: usize, pub earns: bool, pub job_edu: Option<u8>, pub modules: Vec<ModuleDef> }
impl Default for BDef { fn default() -> Self { BDef { id: String::new(), name: String::new(), cat: Cat::Admin, size: [16.0, 16.0], cost: 0.0, upkeep: 0.0, days: 30.0, jobs: 0, floors: 1, mat: Mat::Concrete,
    crews: 0, veh: 0, cap: 0, radius: 0.0, power: 0.0, air: 0.0, ground: 0.0, noise: 0.0, wind: false, solar: false, lvcap: 0.0, water: 0.0, storage: 0.0, sewage: 0.0, clean: 0.0, needs_water: false, groundwater: false,
    level: 0, leisure: 0.0, lv: 0.0, tourism: 0.0, rooms: 0, spots: 0, mode: None, hub: vec![], freight: 0.0, res: None, out: None, inp: None, rate: 0.0, homes: 0, unique: false, unlock: 0, earns: false, job_edu: None, modules: vec![] } } }
fn m(id: &str, name: &str, cost: f64, days: f64) -> ModuleDef { ModuleDef { id: id.into(), name: name.into(), cost, days, ..Default::default() } }
fn b(id: &str, name: &str, cat: Cat, size: [f32; 2], cost: f64, upkeep: f64, days: f64, jobs: u32, floors: u8, mat: Mat) -> BDef {
    BDef { id: id.into(), name: name.into(), cat, size, cost, upkeep, days, jobs, floors, mat, ..Default::default() } }
use Cat::*; use Mat::*;
pub fn builtin_buildings() -> Vec<BDef> { vec![
    BDef { unique: true, ..b("cityhall", "Мэрия", Admin, [32., 32.], 0., 200., 120., 40, 4, Concrete) },
    BDef { crews: 3, veh: 6, modules: vec![ModuleDef { crews: 2, veh: 3, ..m("yard", "Доп. площадка (+2 бригады)", 40000., 20.) }], ..b("depot", "Строительный трест", Construction, [40., 32.], 60000., 400., 30., 60, 1, Steel) },
    BDef { power: 100., air: 3., ground: 2., noise: 2., modules: vec![ModuleDef { power: 60., air: 1.5, ..m("unit", "Энергоблок (+60 МВт)", 150000., 240.) }], ..b("coal", "Угольная ТЭС", Power, [56., 48.], 250000., 1500., 420., 120, 3, Steel) },
    BDef { power: 70., air: 1., noise: 1., unlock: 1, ..b("gas", "Газовая ТЭС", Power, [40., 40.], 300000., 1800., 300., 60, 2, Steel) },
    BDef { power: 8., wind: true, noise: 1., ..b("wind", "Ветряк", Power, [16., 16.], 60000., 200., 40., 2, 8, Steel) },
    BDef { power: 25., solar: true, unlock: 2, ..b("solar", "Солнечная станция", Power, [48., 48.], 180000., 400., 90., 5, 1, Steel) },
    BDef { power: 800., unlock: 5, ..b("nuclear", "АЭС", Power, [72., 64.], 2000000., 6000., 1460., 400, 6, Concrete) },
    BDef { lvcap: 40., ..b("substation", "Подстанция", Power, [16., 16.], 25000., 150., 25., 2, 1, Steel) },
    BDef { water: 40., needs_water: true, ..b("pump", "Водозабор", Water, [16., 16.], 30000., 200., 40., 5, 1, Concrete) },
    BDef { water: 20., groundwater: true, ..b("wellpump", "Скважина (грунтовые воды)", Water, [16., 16.], 35000., 220., 30., 4, 1, Concrete) },
    BDef { storage: 60., ..b("tower", "Водонапорная башня", Water, [12., 12.], 20000., 80., 45., 1, 6, Steel) },
    BDef { sewage: 50., needs_water: true, ..b("outlet", "Сброс сточных вод", Water, [16., 16.], 20000., 120., 25., 2, 1, Concrete) },
    BDef { sewage: 100., needs_water: true, clean: 0.85, ..b("treatment", "Очистные сооружения", Water, [48., 40.], 180000., 900., 200., 40, 1, Concrete) },
    BDef { cap: 40, veh: 2, radius: 1500., ..b("clinic", "Поликлиника", Health, [24., 24.], 40000., 400., 150., 30, 2, Concrete) },
    BDef { cap: 300, veh: 6, radius: 3500., unlock: 2, modules: vec![ModuleDef { veh: 4, ..m("garage", "Гараж скорых (+4 машины)", 40000., 60.) }, ModuleDef { cap: 150, jobs: 80, ..m("wing", "Корпус (+150 мест)", 120000., 300.) }], ..b("hospital", "Больница", Health, [48., 40.], 200000., 1800., 730., 250, 6, Concrete) },
    BDef { cap: 3000, veh: 3, radius: 3000., modules: vec![ModuleDef { cap: 3000, ..m("ext", "Расширение (+3000 мест)", 20000., 20.) }], ..b("cemetery", "Кладбище", Death, [48., 48.], 30000., 200., 30., 10, 1, Wood) },
    BDef { rate: 40., veh: 4, radius: 3500., air: 0.5, unlock: 1, ..b("crematorium", "Крематорий", Death, [32., 24.], 90000., 500., 180., 20, 2, Concrete) },
    BDef { veh: 4, radius: 1800., cap: 10, modules: vec![ModuleDef { veh: 3, ..m("garage", "Гараж (+3 машины)", 20000., 40.) }], ..b("police", "Отделение полиции", Police, [24., 24.], 45000., 500., 150., 30, 2, Concrete) },
    BDef { cap: 800, veh: 3, unlock: 3, ..b("prison", "Тюрьма", Police, [56., 56.], 250000., 1500., 600., 120, 3, Concrete) },
    BDef { veh: 4, radius: 2000., modules: vec![ModuleDef { veh: 3, ..m("garage", "Гараж (+3 машины)", 20000., 40.) }], ..b("fire", "Пожарная часть", Fire, [24., 24.], 40000., 450., 120., 25, 2, Concrete) },
    BDef { cap: 60000, veh: 6, ground: 3., noise: 1., radius: 4000., modules: vec![ModuleDef { cap: 60000, ..m("ext", "Расширение (+60000 т)", 30000., 30.) }, ModuleDef { veh: 4, ..m("trucks", "Гараж (+4 мусоровоза)", 20000., 30.) }], ..b("landfill", "Полигон ТБО", Garbage, [56., 56.], 50000., 400., 40., 20, 1, Wood) },
    BDef { rate: 400., veh: 6, air: 2., power: 15., radius: 4000., unlock: 2, ..b("incinerator", "Мусоросжигательный завод", Garbage, [40., 40.], 220000., 1200., 400., 40, 3, Steel) },
    BDef { rate: 250., veh: 5, radius: 4000., unlock: 3, ..b("recycling", "Центр переработки", Garbage, [40., 32.], 180000., 900., 300., 60, 2, Steel) },
    BDef { veh: 3, radius: 2000., ..b("post", "Почтовое отделение", Post, [16., 16.], 20000., 200., 90., 12, 2, Brick) },
    BDef { veh: 8, radius: 5000., unlock: 3, ..b("sorting", "Сортировочный центр", Post, [48., 40.], 120000., 700., 240., 80, 2, Steel) },
    BDef { radius: 900., ..b("telecom", "Телекоммуникационная вышка", Telecom, [12., 12.], 30000., 200., 60., 3, 12, Steel) },
    BDef { veh: 4, radius: 3000., modules: vec![ModuleDef { veh: 3, ..m("plow", "Снегоуборочный гараж (+3 машины)", 25000., 30.) }], ..b("maint", "Дорожная служба", Maint, [32., 24.], 40000., 400., 60., 30, 1, Steel) },
    BDef { cap: 300, level: 1, radius: 1200., modules: vec![ModuleDef { cap: 200, jobs: 15, ..m("wing", "Новое крыло (+200 учеников)", 30000., 150.) }], ..b("school1", "Начальная школа", Edu, [32., 24.], 40000., 400., 240., 30, 2, Brick) },
    BDef { cap: 800, level: 2, radius: 2500., unlock: 1, modules: vec![ModuleDef { cap: 400, jobs: 30, ..m("wing", "Новое крыло (+400 учеников)", 60000., 200.) }, ModuleDef { leisure: 1., ..m("gym", "Спортзал (+досуг)", 20000., 60.) }], ..b("school2", "Средняя школа", Edu, [40., 32.], 90000., 900., 360., 60, 3, Brick) },
    BDef { cap: 1500, level: 3, radius: 5000., unlock: 2, ..b("college", "Колледж", Edu, [48., 40.], 200000., 1600., 500., 100, 4, Concrete) },
    BDef { cap: 3000, level: 4, radius: 9000., unlock: 4, modules: vec![ModuleDef { cap: 1000, jobs: 100, ..m("lab", "Лабораторный корпус (+1000 студентов)", 250000., 400.) }], ..b("university", "Университет", Edu, [64., 56.], 500000., 3500., 900., 250, 5, Concrete) },
    BDef { leisure: 2., radius: 400., lv: 0.15, ..b("park", "Сквер", Park, [24., 24.], 8000., 50., 15., 2, 0, Wood) },
    BDef { leisure: 8., radius: 900., lv: 0.3, tourism: 2., ..b("bigpark", "Городской парк", Park, [64., 64.], 50000., 300., 60., 10, 0, Wood) },
    BDef { leisure: 3., radius: 500., lv: 0.2, ..b("plaza", "Площадь", Park, [32., 32.], 20000., 80., 40., 2, 0, Concrete) },
    BDef { leisure: 3., radius: 600., lv: 0.1, ..b("sports", "Спортплощадка", Park, [32., 24.], 15000., 80., 20., 3, 0, Wood) },
    BDef { leisure: 30., radius: 5000., tourism: 15., noise: 2., unlock: 3, ..b("stadium", "Стадион", Park, [80., 72.], 600000., 3000., 1000., 150, 4, Concrete) },
    BDef { rooms: 120, tourism: 4., unlock: 1, earns: true, ..b("hotel", "Отель", Park, [24., 24.], 80000., 0., 300., 40, 8, Concrete) },
    BDef { spots: 40, ..b("parking", "Парковка", Transport, [32., 24.], 10000., 40., 10., 1, 0, Concrete) },
    BDef { spots: 300, unlock: 2, ..b("garage", "Многоуровневый паркинг", Transport, [32., 32.], 80000., 300., 200., 5, 5, Concrete) },
    BDef { mode: Some(Mode::Bus), ..b("busdepot", "Автобусный парк", Transport, [40., 32.], 50000., 400., 90., 30, 1, Steel) },
    BDef { mode: Some(Mode::Tram), unlock: 2, ..b("tramdepot", "Трамвайное депо", Transport, [48., 32.], 90000., 600., 180., 40, 1, Steel) },
    BDef { mode: Some(Mode::Taxi), veh: 10, unlock: 1, ..b("taxidepot", "Таксопарк", Transport, [24., 24.], 40000., 300., 60., 20, 1, Steel) },
    BDef { mode: Some(Mode::Metro), unlock: 3, ..b("metrostation", "Станция метро", Transport, [24., 24.], 150000., 500., 900., 20, 1, Concrete) },
    BDef { mode: Some(Mode::Train), unlock: 2, tourism: 2., ..b("trainstation", "Вокзал", Transport, [64., 32.], 200000., 700., 700., 60, 2, Concrete) },
    BDef { hub: vec![Mode::Train, Mode::Metro, Mode::Bus], unlock: 4, tourism: 3., ..b("hub", "Транспортно-пересадочный узел", Transport, [64., 48.], 500000., 1500., 1100., 120, 3, Concrete) },
    BDef { mode: Some(Mode::Ferry), needs_water: true, unlock: 2, ..b("ferrypier", "Паромный причал", Transport, [24., 24.], 60000., 300., 150., 10, 1, Concrete) },
    BDef { mode: Some(Mode::Cruise), needs_water: true, unlock: 4, tourism: 12., ..b("cruise", "Круизный терминал", Transport, [64., 40.], 400000., 1200., 700., 80, 2, Concrete) },
    BDef { mode: Some(Mode::Air), unlock: 5, tourism: 25., noise: 4., ..b("airport", "Аэропорт", Transport, [200., 96.], 2500000., 8000., 1460., 600, 2, Concrete) },
    BDef { mode: Some(Mode::CargoTrain), freight: 200., unlock: 2, noise: 2., ..b("cargotrain", "Грузовой ж/д терминал", Freight, [80., 40.], 250000., 900., 400., 80, 1, Steel) },
    BDef { mode: Some(Mode::CargoShip), freight: 400., needs_water: true, unlock: 3, noise: 2., ..b("harbor", "Грузовой порт", Freight, [80., 64.], 400000., 1300., 600., 120, 1, Steel) },
    BDef { mode: Some(Mode::CargoAir), freight: 150., unlock: 5, noise: 4., ..b("cargoair", "Грузовой аэропорт", Freight, [160., 80.], 1500000., 5000., 1100., 300, 1, Concrete) },
    BDef { res: Some(NatRes::Oil), out: Some(Good::Oil), rate: 10., ground: 2., earns: true, ..b("oilwell", "Нефтяная вышка", Extract, [24., 24.], 60000., 0., 60., 20, 3, Steel) },
    BDef { res: Some(NatRes::Ore), out: Some(Good::Ore), rate: 10., ground: 2., noise: 2., earns: true, ..b("mine", "Рудник", Extract, [32., 32.], 70000., 0., 90., 40, 2, Steel) },
    BDef { res: Some(NatRes::Fertile), out: Some(Good::Food), rate: 10., earns: true, ..b("farm", "Ферма", Extract, [48., 48.], 20000., 0., 30., 15, 1, Wood) },
    BDef { res: Some(NatRes::Forest), out: Some(Good::Wood), rate: 10., earns: true, ..b("forestry", "Лесозаготовка", Extract, [32., 32.], 25000., 0., 30., 20, 1, Wood) },
    BDef { inp: Some(Good::Oil), out: Some(Good::Goods), rate: 12., air: 3., earns: true, unlock: 2, ..b("refinery", "НПЗ", Process, [56., 48.], 300000., 0., 500., 150, 3, Steel) },
    BDef { inp: Some(Good::Ore), out: Some(Good::Materials), rate: 15., air: 2., noise: 2., earns: true, ..b("materials", "Завод стройматериалов", Process, [48., 40.], 150000., 0., 300., 100, 2, Steel) },
    BDef { inp: Some(Good::Wood), out: Some(Good::Materials), rate: 10., noise: 2., earns: true, ..b("sawmill", "Лесопилка", Process, [40., 32.], 60000., 0., 120., 50, 1, Wood) },
    BDef { inp: Some(Good::Food), out: Some(Good::Goods), rate: 12., earns: true, ..b("foodplant", "Пищевой комбинат", Process, [40., 32.], 80000., 0., 200., 80, 2, Steel) },
    BDef { radius: 3000., tourism: 20., leisure: 10., unique: true, unlock: 3, lv: 0.3, ..b("tvtower", "Телебашня «Игла»", Landmark, [32., 32.], 800000., 1500., 1100., 120, 60, Concrete) },
    BDef { job_edu: Some(3), tourism: 8., unique: true, unlock: 4, lv: 0.3, earns: true, ..b("citytower", "Бизнес-центр «Сити»", Landmark, [48., 48.], 1500000., 500., 1460., 3000, 70, Steel) },
    BDef { homes: 600, tourism: 3., unique: true, unlock: 3, lv: 0.2, ..b("panorama", "ЖК «Панорама»", Landmark, [48., 40.], 900000., 300., 1100., 0, 30, Concrete) },
    BDef { tourism: 25., leisure: 6., radius: 2000., unique: true, unlock: 3, lv: 0.35, ..b("cathedral", "Собор", Landmark, [48., 64.], 700000., 400., 1800., 20, 12, Brick) },
    BDef { unlock: 1, ..b("outsidelink", "Межсистемная связь (обмен ресурсами)", Trade, [24., 24.], 80000., 300., 120., 5, 2, Steel) },
] }
pub fn build_menu() -> Vec<(&'static str, Vec<&'static str>)> { vec![
    ("Службы", vec!["cityhall", "depot", "maint", "post", "sorting", "telecom"]),
    ("Энергия", vec!["coal", "gas", "wind", "solar", "nuclear", "substation", "outsidelink"]),
    ("Вода", vec!["pump", "wellpump", "tower", "outlet", "treatment"]),
    ("Здоровье", vec!["clinic", "hospital", "cemetery", "crematorium"]),
    ("Безопасность", vec!["police", "prison", "fire"]),
    ("Мусор", vec!["landfill", "incinerator", "recycling"]),
    ("Образование", vec!["school1", "school2", "college", "university"]),
    ("Досуг", vec!["park", "bigpark", "plaza", "sports", "stadium", "hotel"]),
    ("Транспорт", vec!["busdepot", "tramdepot", "taxidepot", "metrostation", "trainstation", "hub", "ferrypier", "cruise", "airport", "parking", "garage"]),
    ("Грузы", vec!["cargotrain", "harbor", "cargoair"]),
    ("Индустрия", vec!["oilwell", "mine", "farm", "forestry", "refinery", "materials", "sawmill", "foodplant"]),
    ("Знаковые", vec!["tvtower", "citytower", "panorama", "cathedral"]),
] }
pub fn defs_map(list: Vec<BDef>) -> BTreeMap<String, BDef> { list.into_iter().map(|d| (d.id.clone(), d)).collect() }

// ---------- транспорт ----------
pub struct TransitDef { pub name: &'static str, pub cap: usize, pub speed: f32, pub depot: Option<&'static str>, pub fare: f64, pub cost_day: f64, pub color: [u8; 3] }
pub fn transit(m: Mode) -> TransitDef { match m {
    Mode::Bus => TransitDef { name: "Автобус", cap: 70, speed: 50., depot: Some("busdepot"), fare: 30., cost_day: 400., color: [46, 139, 87] },
    Mode::Tram => TransitDef { name: "Трамвай", cap: 180, speed: 50., depot: Some("tramdepot"), fare: 30., cost_day: 700., color: [210, 105, 30] },
    Mode::Metro => TransitDef { name: "Метро", cap: 900, speed: 80., depot: None, fare: 40., cost_day: 2500., color: [176, 74, 154] },
    Mode::Train => TransitDef { name: "Пригородный поезд", cap: 700, speed: 110., depot: None, fare: 50., cost_day: 2500., color: [65, 105, 225] },
    _ => TransitDef { name: "Паром", cap: 200, speed: 30., depot: None, fare: 40., cost_day: 900., color: [30, 144, 255] } } }
pub const LINE_MODES: [Mode; 5] = [Mode::Bus, Mode::Tram, Mode::Metro, Mode::Train, Mode::Ferry];

// ---------- политики ----------
#[derive(Clone, Copy, PartialEq, Eq, Debug, Serialize, Deserialize, Hash, PartialOrd, Ord)]
pub enum Policy { TruckBan, FreeTransit, WaterSave, PowerSave, Bikes, HeightLimit, ParkingFee, SmokeDet, Recycling, NightShift }
pub const POLICIES: [Policy; 10] = [Policy::TruckBan, Policy::FreeTransit, Policy::WaterSave, Policy::PowerSave, Policy::Bikes, Policy::HeightLimit, Policy::ParkingFee, Policy::SmokeDet, Policy::Recycling, Policy::NightShift];
impl Policy { pub fn name(self) -> &'static str { match self { Policy::TruckBan => "Запрет въезда грузовиков", Policy::FreeTransit => "Бесплатный общественный транспорт", Policy::WaterSave => "Экономия воды",
    Policy::PowerSave => "Экономия энергии", Policy::Bikes => "Поощрение велосипедов", Policy::HeightLimit => "Ограничение высотности (5 этажей)", Policy::ParkingFee => "Платная парковка (100 ₽/ч)",
    Policy::SmokeDet => "Пожарные извещатели", Policy::Recycling => "Раздельный сбор мусора", Policy::NightShift => "Ночная смена в промзонах" } } }

// ---------- вехи и карта ----------
pub struct Milestone { pub pop: usize, pub name: &'static str, pub tiles: usize, pub money: f64 }
pub static MILESTONES: [Milestone; 7] = [Milestone { pop: 0, name: "Посёлок", tiles: 1, money: 0. }, Milestone { pop: 300, name: "Село", tiles: 1, money: 50000. }, Milestone { pop: 1000, name: "Городок", tiles: 1, money: 100000. },
    Milestone { pop: 3000, name: "Малый город", tiles: 2, money: 200000. }, Milestone { pop: 8000, name: "Город", tiles: 2, money: 400000. }, Milestone { pop: 20000, name: "Большой город", tiles: 3, money: 800000. },
    Milestone { pop: 50000, name: "Мегаполис", tiles: 4, money: 1500000. }];
pub const TILE: f32 = 512.0; pub const TILES: usize = 5; pub const MAP: f32 = TILE * TILES as f32;

// ---------- архитектурные стили ----------
#[derive(Clone, Copy, PartialEq, Eq, Debug, Serialize, Deserialize, Hash, PartialOrd, Ord)]
pub enum Style { Euro, Amer, East }
pub const STYLES: [Style; 3] = [Style::Euro, Style::Amer, Style::East];
pub struct StyleDef { pub name: &'static str, pub walls: &'static [[u8; 3]], pub roofs: &'static [[u8; 3]], pub pitched: f32, pub center_line: [u8; 3], pub cars: &'static [[u8; 3]] }
impl Style { pub fn d(self) -> StyleDef { match self {
    Style::Euro => StyleDef { name: "Европейский", walls: &[[226, 210, 186], [214, 179, 106], [199, 160, 124], [213, 139, 123], [206, 200, 190], [232, 220, 198]], roofs: &[[142, 74, 58], [93, 96, 102], [122, 61, 53], [58, 64, 72]], pitched: 0.7, center_line: [242, 242, 242], cars: &[[58, 91, 160], [192, 48, 48], [224, 224, 224], [32, 32, 32], [112, 128, 144]] },
    Style::Amer => StyleDef { name: "Американский", walls: &[[232, 228, 216], [201, 211, 220], [185, 199, 168], [229, 208, 168], [217, 217, 217]], roofs: &[[74, 74, 74], [107, 91, 75], [62, 78, 94]], pitched: 0.85, center_line: [242, 194, 48], cars: &[[128, 32, 32], [240, 240, 240], [48, 48, 48], [32, 80, 160], [128, 96, 64]] },
    Style::East => StyleDef { name: "Восточноевропейский", walls: &[[200, 200, 192], [216, 208, 184], [184, 192, 200], [224, 216, 200], [168, 176, 168]], roofs: &[[96, 96, 96], [80, 88, 88], [112, 72, 56]], pitched: 0.3, center_line: [242, 242, 242], cars: &[[208, 208, 208], [64, 96, 128], [160, 48, 32], [224, 208, 64], [48, 80, 48]] },
} } }
