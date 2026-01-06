import RateLimiter from "./rate_limiter.js";

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function run() {
  const rl = new RateLimiter();

  const ips = ["10.0.0.1", "10.0.0.2"];

  const routes = {
    "/order": { max: 2, window: 4 },
    "/profile": { max: 3, window: 6 }
  };

  let t = 0;

  while (true) {
    console.log("time:", t);

    for (const ip of ips) {
      for (const route in routes) {
        const cfg = routes[route];
        const ok = await rl.allow_request(
          ip,
          route,
          cfg.max,
          cfg.window
        );

        console.log(ip, route, ok ? "allowed" : "blocked");
      }
    }

    console.log("-----------------");

    t++;
    await sleep(1000);
  }
}

run();
