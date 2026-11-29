//! Мир целиком и главный цикл симуляции.
use crate::defs::*;
use crate::model::*;
use crate::terrain::*;
use crate::util::*;
use crate::*;
use serde::{Deserialize, Serialize};
macro_rules! tm { ($w:expr, $n:expr, $e:expr) => {{ let t0 = std::time::Instant::now(); let r = $e; *$w.prof.entry($n).or_insert(0.) += t0.elapsed().as_secs_f64(); r }}; }
use std::collections::{BTreeMap, BTreeSet, HashMap};

#[derive(Clone, Serialize, Deserialize)]
pub struct World {
    pub seed: u64, pub rng: Rng, pub time: f64, pub next_id: Id, pub ter: Terrain,
    pub nodes: BTreeMap<Id, Node>, pub segs: BTreeMap<Id, Seg>, pub cells: Vec<Cell>, pub buildings: BTreeMap<Id, Building>,
    pub citizens: BTreeMap<Id, Citizen>, pub households: BTreeMap<Id, Household>, pub cars: BTreeMap<Id, Car>, pub vehicles: BTreeMap<Id, Vehicle>, pub pending: Vec<Id>,
    pub link_state: BTreeMap<u32, LinkState>, pub projects: BTreeMap<Id, Project>, pub crews: BTreeMap<Id, Crew>, pub stops: BTreeMap<Id, Stop>, pub lines: BTreeMap<Id, Line>,
    pub ferries: BTreeMap<Id, Ferry>, pub requests: BTreeMap<Id, Request>, #[serde(skip)] pub req_index: BTreeMap<(ReqCat, Id), Id>, pub districts: BTreeMap<u16, District>,
    pub policies: BTreeSet<Policy>, pub budget: Budget, pub econ: Econ, pub env: Env, pub demand: Demand, pub stats: Stats, pub settings: Settings, pub tiles: Vec<bool>,
    pub milestone: usize, pub tiles_bought: usize, pub outside: Vec<Outside>, pub defs: BTreeMap<String, BDef>, pub log: Vec<(f64, String)>, pub game_over: Option<String>,
    pub util: UtilStats, pub reloc_jobs: u32, pub topo_ver: u64, pub b_ver: u64, pub transit_ver: u64, pub cells_dirty: bool, pub step_n: u64, pub mods: Vec<String>, pub taxis_free: u32,
    #[serde(skip)] pub links: HashMap<u32, Link>, #[serde(skip)] pub node_in: HashMap<Id, Vec<u32>>, #[serde(skip)] pub node_out: HashMap<Id, Vec<u32>>,
    #[serde(skip)] pub graph_ver: u64, #[serde(skip)] pub turn_cache: HashMap<(u32, u32), char>, #[serde(skip)] pub cell_index: HashMap<(Id, i8, i16, i16), usize>,
    #[serde(skip)] pub path_cache: HashMap<(u8, Id, i32, Id, i32), (u64, f64, Option<(Vec<u32>, f32)>)>, #[serde(skip)] pub cov: Vec<HashMap<Id, f32>>, #[serde(skip)] pub cov_key: String,
    #[serde(skip)] pub tgraph: Option<transit::TGraph>, #[serde(skip)] pub targets_shop: Vec<Id>, #[serde(skip)] pub targets_leisure: Vec<Id>, #[serde(skip)] pub geom_ok: bool,
    #[serde(skip)] pub acc_min: f64, #[serde(skip)] pub acc_hour: f64, #[serde(skip)] pub prof: std::collections::BTreeMap<&'static str, f64>,
}

impl World {
    pub fn new(seed: u64, flat: bool) -> World {
        let ter = make_terrain(seed, flat);
        let mut funding = BTreeMap::new(); for c in SERVICE_CATS { funding.insert(c, Funding { day: 100., night: 100. }); } funding.insert(Cat::Transport, Funding { day: 100., night: 100. });
        let mut branch = BTreeMap::new(); for g in [Good::Oil, Good::Ore, Good::Food, Good::Wood, Good::Goods] { branch.insert(g, 10.); }
        let mut w = World { seed, rng: Rng::new(seed), time: 91. * DAY + 8. * 60., next_id: 1, ter, nodes: BTreeMap::new(), segs: BTreeMap::new(), cells: vec![], buildings: BTreeMap::new(),
            citizens: BTreeMap::new(), households: BTreeMap::new(), cars: BTreeMap::new(), vehicles: BTreeMap::new(), pending: vec![], link_state: BTreeMap::new(), projects: BTreeMap::new(),
            crews: BTreeMap::new(), stops: BTreeMap::new(), lines: BTreeMap::new(), ferries: BTreeMap::new(), requests: BTreeMap::new(), req_index: BTreeMap::new(), districts: BTreeMap::new(),
            policies: BTreeSet::new(), budget: Budget { money: 600000., tax: Taxes { res: [9.; 5], com: 10., off: 10., ind: 10., branch }, funding, loans: vec![], today: DayBook::default(), last: DayBook::default(), history: vec![], neg_days: 0 },
            econ: Econ { cycle: 0.1, wage_k: 1., price_idx: 1., ..Default::default() },
            env: Env { temp: 12., weather: Weather::Clear, wind_dir: 0.6, wind_speed: 6., daylight: 1., season: 1, snow_cover: 0. }, demand: Demand { res: 0.5, com: 0.3, ind: 0.3, off: 0.0, move_in: 0.5 },
            stats: Stats::default(), settings: Settings { instant_build: false, sandbox_money: false, unlock_all: false, style: Style::Euro, contractors: 0, trade_power: true, trade_water: true, trade_garbage: true, left_hand: false },
            tiles: vec![false; TILES * TILES], milestone: 0, tiles_bought: 0, outside: vec![], defs: defs_map(builtin_buildings()), log: vec![], game_over: None, util: UtilStats::default(),
            reloc_jobs: 0, topo_ver: 1, b_ver: 1, transit_ver: 1, cells_dirty: true, step_n: 0, mods: vec![], taxis_free: 0,
            links: HashMap::new(), node_in: HashMap::new(), node_out: HashMap::new(), graph_ver: 0, turn_cache: HashMap::new(), cell_index: HashMap::new(), path_cache: HashMap::new(),
            cov: vec![HashMap::new(); N_COV], cov_key: String::new(), tgraph: None, targets_shop: vec![], targets_leisure: vec![], geom_ok: true, acc_min: 0., acc_hour: 0., prof: Default::default() };
        w.tiles[2 * TILES + 2] = true;
        w
    }
    pub fn id(&mut self) -> Id { let i = self.next_id; self.next_id += 1; i }
    pub fn def(&self, id: &str) -> &BDef { self.defs.get(id).unwrap_or_else(|| self.defs.get("park").unwrap()) }
    pub fn bdef(&self, b: &Building) -> Option<&BDef> { b.def.as_ref().and_then(|d| self.defs.get(d)) }
    pub fn minute_of_day(&self) -> f64 { self.time % DAY }
    pub fn day(&self) -> i64 { (self.time / DAY) as i64 }
    pub fn dow(&self) -> i64 { self.day() % 7 }
    pub fn doy(&self) -> i64 { self.day() % 365 }
    pub fn year(&self) -> i64 { self.day() / 365 + 1 }
    pub fn log(&mut self, s: impl Into<String>) { let t = self.time; self.log.push((t, s.into())); if self.log.len() > 200 { self.log.remove(0); } }
    pub fn policy(&self, p: Policy, district: u16) -> bool { self.policies.contains(&p) || self.districts.get(&district).map(|d| d.policies.contains(&p)).unwrap_or(false) }
    pub fn fund_k(&self, c: Cat) -> f32 { let f = self.budget.funding.get(&c); let h = self.minute_of_day() / 60.; match f { Some(f) => (if (6.0..22.0).contains(&h) { f.day } else { f.night }) / 100., None => 1. } }
    pub fn earn(&mut self, v: f64, k: &str) { if v == 0. { return; } self.budget.money += v; *self.budget.today.inc.entry(k.into()).or_insert(0.) += v; }
    pub fn spend(&mut self, v: f64, k: &str) { if v == 0. { return; } if !self.settings.sandbox_money { self.budget.money -= v; } *self.budget.today.exp.entry(k.into()).or_insert(0.) += v; }
    pub fn can_afford(&self, v: f64) -> bool { self.settings.sandbox_money || self.budget.money >= v }
    pub fn unlocked(&self, d: &BDef) -> bool { self.settings.unlock_all || d.unlock <= self.milestone }
    pub fn place_xy(&self, p: Place) -> Option<P2> { match p { Place::B(id) => self.buildings.get(&id).map(|b| [b.x, b.y]), Place::Out(id) => self.outside.iter().find(|o| o.id == id).map(|o| [o.x, o.y]) } }
    pub fn place_loc(&self, p: Place) -> Option<Loc> { match p { Place::B(id) => self.buildings.get(&id).and_then(|b| b.seg.map(|s| Loc { seg: s, t: b.t })),
        Place::Out(id) => self.outside.iter().find(|o| o.id == id).and_then(|o| o.node).and_then(|n| self.nodes.get(&n)).and_then(|n| n.segs.first().map(|&s| { let sg = &self.segs[&s]; Loc { seg: s, t: if sg.a == n.id { 0.02 } else { 0.98 } } })) } }

    /// пересчитать кэши после загрузки
    pub fn after_load(&mut self) {
        let ids: Vec<Id> = self.segs.keys().cloned().collect(); for id in ids { roads::tessellate(self, id); }
        self.graph_ver = 0; self.cov_key.clear(); self.tgraph = None; roads::ensure_graph(self); zoning::index_cells(self); trips::refresh_targets(self);
        for l in self.lines.values_mut() { l.ver.clear(); }
        self.req_index = self.requests.values().map(|r| ((r.cat, r.b.or(r.seg).unwrap_or(0)), r.id)).collect();
    }

    /// главный шаг: dt — игровые секунды (машины), остальное — по минутам/часам/дням
    pub fn step(&mut self, dt: f32) {
        if self.game_over.is_some() { return; }
        let m0 = self.time.floor() as i64;
        self.step_n += 1;
        tm!(self, "traffic", { traffic::traffic_step(self, dt); });
        transit::ferry_step(self, dt);
        self.time += dt as f64 / 60.;
        let m1 = self.time.floor() as i64;
        for m in (m0 + 1)..=m1 { self.minute_tick(m); if m % 60 == 0 { self.hour_tick(); } if m % 1440 == 0 { self.day_tick(); } }
    }
    pub fn minute_tick(&mut self, m: i64) {
        tm!(self, "citizens", { trips::citizens_tick(self); });
        if m % 5 == 0 { tm!(self, "dispatch", { services::dispatch_tick(self); transit::transit_tick(self); }); }
        if m % 10 == 0 { tm!(self, "construction", { construction::construction_tick(self, 10.0); }); }
        if m % 3 == 0 { tm!(self, "water", { water_step(&mut self.ter, 1.0); }); }
    }
    pub fn hour_tick(&mut self) {
        if self.cells_dirty { tm!(self, "cells", { zoning::rebuild_cells(self); }); }
        traffic::update_street_parking(self);
        construction::crew_pool(self);
        tm!(self, "coverage", { services::coverage_tick(self); });
        tm!(self, "utilities", { utilities::utilities_tick(self); });
        tm!(self, "events", { services::events_tick(self); });
        tm!(self, "env", { environment::hour_tick(self); });
        tm!(self, "demand", { economy::demand_tick(self); });
        tm!(self, "zoning", { zoning::zoning_tick(self); });
        trips::refresh_targets(self);
        tm!(self, "freight", { economy::freight_hour(self); });
        tm!(self, "tourism", { economy::tourism_hour(self); });
        population::commuters_hour(self);
        for p in self.ter.build.iter_mut() { *p *= 0.9; }
    }
    pub fn day_tick(&mut self) {
        environment::day_tick(self);
        tm!(self, "population", { population::population_daily(self); });
        tm!(self, "economy", { economy::economy_daily(self); });
        tm!(self, "landvalue", { economy::land_value_daily(self); });
        tm!(self, "svcdaily", { services::services_daily(self); });
        progression::check_milestones(self);
        self.path_cache.clear();
    }
    /// прокрутить n игровых минут (для тестов и «ускорения»)
    pub fn run_minutes(&mut self, n: f64, dt: f32) { let steps = (n * 60. / dt as f64).ceil() as usize; for _ in 0..steps { self.step(dt); } }
}
