//! Данные мира. Всё сериализуется (сохранения); кэши помечены #[serde(skip)] и пересчитываются.
use crate::defs::*;
use crate::util::*;
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet, HashMap};

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Phase { pub links: Vec<u32>, pub turns: String, pub dur: f32 }
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Signal { pub phases: Vec<Phase>, pub cur: usize, pub t: f32, pub all_red: f32, pub separate_left: bool, pub preempt: Option<u32>, pub preempt_t: f64 }
#[derive(Clone, Debug, Serialize, Deserialize, Default)]
pub struct Node { pub id: Id, pub x: f32, pub y: f32, pub z: f32, pub segs: Vec<Id>, pub signal: Option<Signal>,
    /// запреты поворотов: (входящее звено, исходящее звено)
    pub bans: Vec<(u32, u32)>,
    /// ручные связи полос: (вход, выход) -> полосы входа (0 — правая)
    pub lane_conn: Vec<((u32, u32), Vec<u8>)>,
    /// главная дорога: входящие звенья с приоритетом (пусто — авто)
    pub prio: Vec<u32>, pub keep: bool }
impl Node { pub fn p(&self) -> P2 { [self.x, self.y] } }

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub enum SegState { Plan, Build, Open, Works }
#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub enum PtKind { Ground, Bridge, BridgeWater, Tunnel }
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Seg { pub id: Id, pub a: Id, pub b: Id, pub c: P2, pub rtype: RoadType, pub up: BTreeSet<Upgrade>, pub state: SegState, pub name: String,
    pub closed: bool, pub closed_lanes: u8, pub cond: f32, pub snow: f32, pub traffic: f32, pub district: u16, pub project: Option<Id>, pub util_off: bool,
    pub park_cap: u32, pub park_used: u32, #[serde(default)] pub federal: bool,
    #[serde(skip)] pub pts: Vec<P2>, #[serde(skip)] pub z: Vec<f32>, #[serde(skip)] pub kind: Vec<PtKind>, #[serde(skip)] pub len: f32,
    #[serde(skip)] pub bb: [f32; 4], #[serde(skip)] pub f_elev: f32, #[serde(skip)] pub f_water: f32, #[serde(skip)] pub f_tunnel: f32, #[serde(skip)] pub grade: f32 }
impl Seg { pub fn d(&self) -> &'static RoadDef { self.rtype.d() } pub fn usable(&self) -> bool { matches!(self.state, SegState::Open | SegState::Works) } }

#[derive(Clone, Debug, Default)]
pub struct Link { pub id: u32, pub seg: Id, pub dir: u8, pub from: Id, pub to: Id, pub lanes: u8, pub len: f32, pub speed: f32, pub net: Option<Net>,
    pub walk: bool, pub bike: bool, pub car: bool, pub service: bool, pub bus: bool, pub tram: bool, pub highway: bool }
#[derive(Clone, Debug, Serialize, Deserialize, Default)]
pub struct LinkState { pub q: Vec<Id>, pub flow: u32, pub avg: f32 }

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Cell { pub seg: Id, pub side: i8, pub i: i16, pub j: i16, pub poly: [P2; 4], pub c: P2, pub zone: Option<Zone>, pub b: Option<Id> }

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub enum BState { Plan, Build, Open, Evict, Demolish, Debris }
#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub enum TempKind { Barrack, Trailer, Modular, Shed }
impl TempKind { pub fn name(self) -> &'static str { match self { TempKind::Barrack => "Барак", TempKind::Trailer => "Трейлер", TempKind::Modular => "Модульный домик", TempKind::Shed => "Временный ангар" } } }
pub const N_COV: usize = 10;
#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub enum Cov { Health = 0, Death, Police, Fire, Garbage, Post, Telecom, Maint, Edu, Park }
pub const COV_NAMES: [&str; N_COV] = ["Здоровье", "Ритуальные", "Полиция", "Пожарные", "Мусор", "Почта", "Связь", "Дороги", "Образование", "Досуг"];

#[derive(Clone, Debug, Serialize, Deserialize, Default)]
#[serde(default)]
pub struct Building { pub id: Id, pub zone: Option<Zone>, pub def: Option<String>, pub x: f32, pub y: f32, pub rot: f32, pub poly: Vec<P2>, pub area: f32, pub floors: u8,
    pub seg: Option<Id>, pub t: f32, pub state: Option<BState>, pub project: Option<Id>, pub level: u8, pub historic: bool, pub temp: Option<TempKind>, pub replacing: bool, pub renovating: bool,
    pub homes: u32, pub cap: u32, pub jobs: u32, pub residents: Vec<Id>, pub workers: Vec<Id>, pub households: Vec<Id>, pub students: Vec<Id>, pub patients: Vec<Id>, pub modules: Vec<String>,
    pub garbage: f32, pub mail: f32, pub crime: u32, pub burning: bool, pub fire: f32, pub bodies: u32, pub profit: f64, pub goods: f32, pub lost_sales: f32,
    pub park_cap: u32, pub park_used: u32, pub visitors: u32, pub revenue: f64, pub power: bool, pub water: bool, pub sewage: bool, pub power_ok: f32, pub water_ok: f32, pub water_q: f32,
    pub district: u16, pub style: Option<Style>, pub wall: [u8; 3], pub roof: [u8; 3], pub name: String, pub cells: Vec<usize>, pub cov: [f32; N_COV], pub serve: Vec<u16>,
    pub stored: f32, pub queue: f32, pub jailed: u32, pub in_use: u32, pub warn: String, pub downsized: bool, pub closed: bool, pub closed_since: f64, pub loss_days: u32,
    pub built: f64, pub guests: u32, pub burned: f32, pub pd: f32, pub wd: f32, pub output: f32, pub quality: f32, pub hv_ratio: f32, pub load: f32, pub overload: bool, pub tower_store: f32,
    pub regrow: Option<Zone>, pub dist_cache: HashMap<Id, f32> }
impl Building {
    pub fn st(&self) -> BState { self.state.unwrap_or(BState::Plan) }
    pub fn open(&self) -> bool { self.state == Some(BState::Open) }
    pub fn zkind(&self) -> Option<ZKind> { self.zone.map(|z| z.kind()) }
    pub fn is(&self, d: &str) -> bool { self.def.as_deref() == Some(d) }
}

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum Place { B(Id), Out(Id) }
#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub enum Shift { Day, Late, Night }
#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub enum Act { Home, Work, School, Shop, Leisure, Travel, Hospital, Ambulance }
impl Act { pub fn name(self) -> &'static str { match self { Act::Home => "дома", Act::Work => "на работе", Act::School => "учится", Act::Shop => "покупки", Act::Leisure => "досуг", Act::Travel => "в пути", Act::Hospital => "в больнице", Act::Ambulance => "в скорой" } } }
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct PlanItem { pub act: Act, pub place: Place, pub from: f64, pub until: f64, pub arrived: bool }
#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq)]
pub struct Loc { pub seg: Id, pub t: f32 }
#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub enum TMode { Walk, Bike, Car, Transit, Taxi }
impl TMode { pub fn name(self) -> &'static str { match self { TMode::Walk => "пешком", TMode::Bike => "велосипед", TMode::Car => "своя машина", TMode::Transit => "общественный транспорт", TMode::Taxi => "такси" } } }
#[derive(Clone, Debug, Serialize, Deserialize)]
pub enum Leg { Walk { path: Vec<u32>, dur: f64, t0: f64 }, WalkTo { dur: f64, t0: f64 }, WalkCar { car: Id, dur: f64, t0: f64 }, Drive { car: Id, to: Loc, veh: Option<Id> },
    Wait { stop: Id, line: Id, t0: f64 }, Ride { line: Id, to: Id, veh: Option<Id> }, Taxi { to: Loc, veh: Option<Id>, t0: f64 } }
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Trip { pub mode: TMode, pub dest: Place, pub purpose: Act, pub t0: f64, pub legs: Vec<Leg>, pub li: usize, pub from: Place }
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Citizen { pub id: Id, pub name: String, pub age: f32, pub female: bool, pub edu: u8, pub hh: Id, pub home: Option<Place>, pub job: Option<Id>, pub shift: Shift,
    pub school: Option<Id>, pub school_level: u8, pub state: Act, pub at: Option<Place>, pub trip: Option<Trip>, pub health: f32, pub happy: f32, pub sick: bool, pub sick_since: f64,
    pub hosp_until: f64, pub next_act: f64, pub bike: bool, pub edu_days: u32, pub jobless: u32, pub memory_np: Vec<(Place, f64)>, pub plan: Vec<PlanItem>, pub plan_day: i64,
    pub est: Vec<(Place, f32)>, pub shop_due: f64, pub leisure_due: f64, pub outside: bool, pub tourist: bool, pub leave_at: f64, pub arrived: f64 }
#[derive(Clone, Debug, Serialize, Deserialize, Default)]
pub struct Household { pub id: Id, pub members: Vec<Id>, pub home: Option<Id>, pub money: f64, pub income: f64, pub rent: f64, pub move_wish: u32, pub homeless_since: Option<f64>, pub cars: Vec<Id>, pub unhappy_days: u32, pub burden: f32 }
#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub enum Park { B(Id), S(Id), Out(Id) }
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Car { pub id: Id, pub hh: Id, pub park: Option<Park>, pub veh: Option<Id>, pub color: [u8; 3], pub x: f32, pub y: f32, pub reserved: bool, pub parked_at: f64 }

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub enum VCls { Car, Truck, Bus, Tram, Metro, Train, Service, Walk, Bike }
#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub enum VKind { Car, Taxi, Truck, Construction, Bus, Tram, Metro, Train, Intercity, Svc(Cat), Snow }
impl VKind { pub fn name(self) -> &'static str { match self { VKind::Car => "Легковая", VKind::Taxi => "Такси", VKind::Truck => "Грузовик", VKind::Construction => "Стройтехника", VKind::Bus => "Автобус",
    VKind::Tram => "Трамвай", VKind::Metro => "Метро", VKind::Train => "Поезд", VKind::Intercity => "Междугородний поезд", VKind::Snow => "Снегоуборщик",
    VKind::Svc(c) => match c { Cat::Health => "Скорая помощь", Cat::Death => "Катафалк", Cat::Police => "Полиция", Cat::Fire => "Пожарная", Cat::Garbage => "Мусоровоз", Cat::Post => "Почта", Cat::Maint => "Дорожная служба", _ => "Служебная" } } } }
#[derive(Clone, Debug, Serialize, Deserialize)]
pub enum Cb { None, Car { cid: Id }, Crew { crew: Id }, Mat { pid: Id, n: f32 }, Debris { pid: Id, n: f32 }, Svc { req: Option<Id> }, Line { line: Id }, Freight { to: Option<Id>, good: Good, n: f32, export: bool },
    Return, Taxi { cid: Id, pickup: bool, to: Loc }, Intercity { station: Id, back: bool } }
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Vehicle { pub id: Id, pub cls: VCls, pub kind: VKind, pub path: Vec<u32>, pub pi: usize, pub pos: f32, pub lane: u8, pub v: f32, pub dest: Loc, pub cb: Cb,
    pub emergency: bool, pub color: [u8; 3], pub owner: Option<Id>, pub car: Option<Id>, pub t0: f64, pub waited: f32, pub last_route: f64, pub passengers: Vec<Id>, pub line: Option<Id>,
    pub len: f32, pub dwell: f32, pub yielding: f64, pub step: u64, pub park_target: Option<Park>, pub park_tries: u8, pub going_home: bool, pub orphan: bool, pub home: Option<Id>,
    pub returning: bool, pub patient: Option<Id>, pub load: f32, pub leg: i32, pub pending_next: bool, pub at_stop: Option<Id>, pub driving: bool, pub rerouted: u32 }
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Ferry { pub id: Id, pub line: Id, pub leg: usize, pub x: f32, pub y: f32, pub prog: f32, pub dwell: f32, pub passengers: Vec<Id> }

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub enum StageName { Prep, Earth, Struct, Commission, Fence, Drain, Equip, Dismantle, Utility, Rebuild, Open, Evict, Disconnect, Demolish, Debris, Renovate }
impl StageName { pub fn name(self) -> &'static str { match self { StageName::Prep => "Подготовка площадки", StageName::Earth => "Земляные работы", StageName::Struct => "Возведение конструкций",
    StageName::Commission => "Ввод в эксплуатацию", StageName::Fence => "Ограждение и временные знаки", StageName::Drain => "Ожидание: участок освобождается", StageName::Equip => "Прибытие техники и рабочих",
    StageName::Dismantle => "Демонтаж старого полотна", StageName::Utility => "Перекладка коммуникаций", StageName::Rebuild => "Строительство нового полотна", StageName::Open => "Снятие ограничений",
    StageName::Evict => "Расселение и закрытие бизнеса", StageName::Disconnect => "Отключение коммуникаций", StageName::Demolish => "Разборка", StageName::Debris => "Вывоз строительного мусора", StageName::Renovate => "Реконструкция" } }
    pub fn gate(self) -> bool { matches!(self, StageName::Drain | StageName::Equip | StageName::Evict | StageName::Debris) } }
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Stage { pub name: StageName, pub work: f64, pub done: f64, pub weather: bool, pub since: f64 }
#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub enum PKind { Seg, Bld, Module, Recon, Demolish, DemolishSeg, Renovate }
#[derive(Clone, Debug, Serialize, Deserialize, Default)]
pub struct Change { pub rtype: Option<RoadType>, pub add: Vec<Upgrade>, pub remove: Vec<Upgrade> }
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Project { pub id: Id, pub kind: PKind, pub targets: Vec<Id>, pub stage: usize, pub stages: Vec<Stage>, pub crews: Vec<Id>, pub cost: f64, pub paid: f64,
    pub mat_need: f32, pub mat_got: f32, pub mat_on_way: f32, pub debris: f32, pub debris_on_way: u32, pub created: f64, pub started: f64, pub finished: f64, pub status: PStatus,
    pub priority: i32, pub max_crews: usize, pub x: f32, pub y: f32, pub note: String, pub name: String, pub private: bool, pub change: Change, pub partial: bool,
    pub module: String, pub to_level: u8, pub after: Option<Id> }
#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub enum PStatus { Queued, Active, Done, Cancelled }
#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub enum CrewSrc { City, Depot(Id), Contractor, Private }
#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub enum CrewState { Idle, Travel, Work, Return }
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Crew { pub id: Id, pub src: CrewSrc, pub project: Option<Id>, pub state: CrewState }

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Stop { pub id: Id, pub mode: Mode, pub seg: Option<Id>, pub t: f32, pub x: f32, pub y: f32, pub b: Option<Id>, pub name: String, pub waiting: Vec<Id> }
#[derive(Clone, Debug, Serialize, Deserialize, Default)]
pub struct LineStats { pub riders: u64, pub income: f64, pub today: u32 }
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct LegPath { pub from: Id, pub to: Id, pub path: Vec<u32>, pub time: f32 }
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Line { pub id: Id, pub mode: Mode, pub name: String, pub color: [u8; 3], pub stops: Vec<Id>, pub nveh: usize, pub fare: f64, pub veh: Vec<Id>, pub stats: LineStats, pub active: bool,
    pub warn: String, #[serde(skip)] pub legs: Vec<LegPath>, #[serde(skip)] pub skipped: Vec<Id>, #[serde(skip)] pub ver: String, #[serde(skip)] pub cycle: f32 }

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub enum ReqCat { Health, Death, Police, Fire, Garbage, Post, Maint, Snow }
impl ReqCat { pub fn cat(self) -> Cat { match self { ReqCat::Health => Cat::Health, ReqCat::Death => Cat::Death, ReqCat::Police => Cat::Police, ReqCat::Fire => Cat::Fire, ReqCat::Garbage => Cat::Garbage, ReqCat::Post => Cat::Post, _ => Cat::Maint } } }
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Request { pub id: Id, pub cat: ReqCat, pub b: Option<Id>, pub seg: Option<Id>, pub t: f64, pub veh: Option<Id>, pub unserved: u32, pub by: Option<Id> }

#[derive(Clone, Debug, Serialize, Deserialize, Default)]
pub struct DTax { pub res: f32, pub com: f32, pub off: f32, pub ind: f32 }
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct District { pub id: u16, pub name: String, pub style: Option<Style>, pub tax: DTax, pub policies: BTreeSet<Policy>, pub color: [u8; 3] }
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Loan { pub amount: f64, pub rate: f64, pub days: u32, pub days_left: u32 }
#[derive(Clone, Debug, Serialize, Deserialize, Default)]
pub struct DayBook { pub inc: BTreeMap<String, f64>, pub exp: BTreeMap<String, f64> }
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct HistRow { pub day: i64, pub inc: f64, pub exp: f64, pub money: f64, pub pop: usize }
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Funding { pub day: f32, pub night: f32 }
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Taxes { pub res: [f32; 5], pub com: f32, pub off: f32, pub ind: f32, pub branch: BTreeMap<Good, f32> }
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Budget { pub money: f64, pub tax: Taxes, pub funding: BTreeMap<Cat, Funding>, pub loans: Vec<Loan>, pub today: DayBook, pub last: DayBook, pub history: Vec<HistRow>, pub neg_days: u32 }
#[derive(Clone, Debug, Serialize, Deserialize, Default)]
pub struct Econ { pub cycle: f32, pub wage_k: f32, pub price_idx: f32, pub stock: BTreeMap<Good, f32>, pub produced: BTreeMap<Good, f32>, pub imported: BTreeMap<Good, f32>, pub exported: BTreeMap<Good, f32>,
    pub goods_local: f32, pub goods_imported: f32 }
#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub enum Weather { Clear, Cloudy, Rain, Storm, Snow, Heat }
impl Weather { pub fn name(self) -> &'static str { match self { Weather::Clear => "ясно", Weather::Cloudy => "облачно", Weather::Rain => "дождь", Weather::Storm => "ливень", Weather::Snow => "снег", Weather::Heat => "жара" } } }
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Env { pub temp: f32, pub weather: Weather, pub wind_dir: f32, pub wind_speed: f32, pub daylight: f32, pub season: u8, pub snow_cover: f32 }
#[derive(Clone, Debug, Serialize, Deserialize, Default)]
pub struct Demand { pub res: f32, pub com: f32, pub ind: f32, pub off: f32, #[serde(default)] pub move_in: f32 }
#[derive(Clone, Debug, Serialize, Deserialize, Default)]
pub struct Stats { pub pop: usize, pub labor: usize, pub employed: usize, pub unemp: f32, pub vac_jobs: u32, pub homes: u32, pub vac_homes: u32, pub happy: f32,
    pub births: u64, pub deaths: u64, pub immigrated: u64, pub emigrated: u64, pub emig_reason: BTreeMap<String, u64>, pub moved_cheaper: u64, pub modes: BTreeMap<String, u64>,
    pub no_parking: u64, pub park_search: u64, pub reroutes: u64, pub aborted: u64, pub dispatched: u64, pub served: u64, pub resp_time: f64, pub crimes: u64, pub fires: u64,
    pub shop_visits: u64, pub trip_time: f64, pub tourists_today: u32, pub tourists_total: u64, pub commuters: u32, pub death_ages: Vec<u8>, pub downsized: u32, pub closed: u32, pub reopened: u32,
    pub relocated_biz: u32, pub homeless: u32, pub no_trip: u64, pub free_rides: u64, pub gave_up_wait: u64, pub freight_trips: u64, pub burned_down: u32, #[serde(default)] pub debris_trips: u64, #[serde(default)] pub material_trips: u64, #[serde(default)] pub crew_trips: u64 }
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Settings { #[serde(default)] pub instant_build: bool, pub sandbox_money: bool, pub unlock_all: bool, pub style: Style, pub contractors: u32, pub trade_power: bool, pub trade_water: bool, pub trade_garbage: bool, pub left_hand: bool }
#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub enum OutMode { Road, Rail, Water, Air }
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Outside { pub id: Id, pub mode: OutMode, pub node: Option<Id>, pub x: f32, pub y: f32, pub name: String }
#[derive(Clone, Debug, Serialize, Deserialize, Default)]
pub struct UtilStats { pub gen: f32, pub dem: f32, pub imp: f32, pub exp: f32, pub unserved: f32, pub water: f32, pub water_sup: f32 }
