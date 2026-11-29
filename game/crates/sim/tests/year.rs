use sim::*;
#[test] #[ignore]
fn year_run() { let mut w = scenario::demo_city(5); let t0 = std::time::Instant::now();
    for m in 0..8 { w.run_minutes(30.*1440., 6.); let s = &w.stats;
        println!("m{} pop {} homes {} vac {} jobs_vac {} unemp {:.2} commut {} veh {} money {:.0} D {:.2}/{:.2}/{:.2}/{:.2} happy {:.2} price {:.2} pend_proj {} t {:?}", m, s.pop, s.homes, s.vac_homes, s.vac_jobs, s.unemp, s.commuters, w.vehicles.len(), w.budget.money, w.demand.res, w.demand.com, w.demand.ind, w.demand.off, s.happy, w.econ.price_idx, w.projects.values().filter(|p| p.status!=model::PStatus::Done).count(), t0.elapsed()); }
    println!("modes {:?}\nemig {:?}\nbirths {} deaths {} served {} disp {} resp {:.0} crimes {} fires {} noPark {} parkSearch {} reroutes {}", w.stats.modes, w.stats.emig_reason, w.stats.births, w.stats.deaths, w.stats.served, w.stats.dispatched, w.stats.resp_time, w.stats.crimes, w.stats.fires, w.stats.no_parking, w.stats.park_search, w.stats.reroutes);
    println!("budget last {:?}", w.budget.last); println!("prof {:?}", w.prof);
}
