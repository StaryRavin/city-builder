use sim::*;
#[test]
fn smoke_demo_city() {
    let mut w = scenario::demo_city(1);
    let t0 = std::time::Instant::now();
    for d in 0..90 { w.run_minutes(1440., 4.0);
        let s = &w.stats; let veh = w.vehicles.len();
        println!("day {} pop {} homes {} jobs_vac {} unemp {:.2} veh {} projects_open {} money {:.0} modes {:?} D {:.2}/{:.2}/{:.2}/{:.2} util gen {:.1} dem {:.2} unserved {:.2}",
            d, s.pop, s.homes, s.vac_jobs, s.unemp, veh, w.projects.values().filter(|p| p.status!=model::PStatus::Done).count(), w.budget.money, s.modes, w.demand.res, w.demand.com, w.demand.ind, w.demand.off, w.util.gen, w.util.dem, w.util.unserved);
    }
    println!("elapsed {:?}", t0.elapsed());
    println!("buildings {} open {}", w.buildings.len(), w.buildings.values().filter(|b| b.open()).count());
    println!("log: {:?}", w.log.iter().rev().take(14).collect::<Vec<_>>());
}
