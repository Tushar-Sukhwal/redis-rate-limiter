# redis rate limiter

basic rate limiter using redis. limits requests per ip+route.

## setup

need nodejs and redis installed

```bash
npm install
```

make sure redis is running:
```bash
redis-server
```

## usage

```javascript
import RateLimiter from "./rate_limiter.js";

const rl = new RateLimiter();

// ip, route, max requests, window in seconds
const ok = await rl.allow_request("192.168.0.101", "/api/data", 100, 60);

if (ok) {
  // do stuff
} else {
  // return 429 or whatever
}

await rl.close(); 
```

## with express

```javascript
const rl = new RateLimiter();

app.use(async (req, res, next) => {
  const allowed = await rl.allow_request(req.ip, req.path, 100, 60);
  if (!allowed) {
    return res.status(429).json({ error: "tham jao bhai, server ko aaram do" });
  }
  next();
});
```

## testing

```bash
node test.js
```

## how it works

uses redis INCR + EXPIRE. key format is `rate:{ip}:{route}`. when count exceeds limit, blocks the request. redis auto-deletes expired keys so no cleanup needed.

basically:
- first request sets counter to 1 and adds TTL
- subsequent requests increment counter
- if counter > limit, block it
- after TTL expires, resets automatically

