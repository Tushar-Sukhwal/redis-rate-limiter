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

the test simulates 2 IPs hitting 2 different routes:
- `/order`: 2 requests per 4 seconds
- `/profile`: 3 requests per 6 seconds

output looks like this:

```
time: 0
10.0.0.1 /order allowed
10.0.0.1 /profile allowed
10.0.0.2 /order allowed
10.0.0.2 /profile allowed
-----------------
time: 1
10.0.0.1 /order allowed
10.0.0.1 /profile allowed
10.0.0.2 /order allowed
10.0.0.2 /profile allowed
-----------------
time: 2
10.0.0.1 /order blocked    <- hit limit (2 req/4s)
10.0.0.1 /profile allowed
10.0.0.2 /order blocked
10.0.0.2 /profile allowed
-----------------
time: 3
10.0.0.1 /order blocked
10.0.0.1 /profile blocked  <- hit limit (3 req/6s)
10.0.0.2 /order blocked
10.0.0.2 /profile blocked
-----------------
time: 4
10.0.0.1 /order allowed    <- window reset!
10.0.0.1 /profile blocked
10.0.0.2 /order allowed
10.0.0.2 /profile blocked
-----------------
time: 6
10.0.0.1 /order blocked
10.0.0.1 /profile allowed  <- window reset!
10.0.0.2 /order blocked
10.0.0.2 /profile allowed
```

you can see the windows resetting at t=4s for /order and t=6s for /profile

## how it works

uses redis INCR + EXPIRE. pretty simple fixed window counter approach.

### redis schema

each unique ip+route combo gets its own key in redis:
```
rate:192.168.0.101:/api/data -> counter value
rate:192.168.0.101:/profile -> counter value
rate:10.0.0.5:/api/data -> counter value
```

so if you have 10 ips hitting 5 different routes, you'll have 50 keys max in redis (less if some windows expire).

### what happens on each request

1. **generate key**: `rate:{ip}:{route}` 
2. **INCR**: atomically increment the counter (creates key with value 1 if doesn't exist)
3. **EXPIRE**: if count was 1 (new key), set TTL to window_seconds
4. **check**: if count > max_requests, return false (blocked), else return true (allowed)

### example in redis

say limit is 3 requests per 10 seconds for `192.168.0.101` hitting `/api/login`:

```
# request 1 at t=0s
INCR rate:192.168.0.101:/api/login     # returns 1
EXPIRE rate:192.168.0.101:/api/login 10  # key expires in 10s
→ allowed

# request 2 at t=2s
INCR rate:192.168.0.101:/api/login     # returns 2
→ allowed

# request 3 at t=5s
INCR rate:192.168.0.101:/api/login     # returns 3
→ allowed

# request 4 at t=7s
INCR rate:192.168.0.101:/api/login     # returns 4
→ blocked (4 > 3)

# at t=10s, redis deletes the key automatically

# request 5 at t=12s
INCR rate:192.168.0.101:/api/login     # returns 1 (new window)
EXPIRE rate:192.168.0.101:/api/login 10
→ allowed
```

### why this works

- **atomic operations**: INCR is atomic so no race conditions even with concurrent requests
- **no manual cleanup**: redis handles expiry, we don't need to delete old keys
- **memory efficient**: keys auto-delete after window expires
- **fast**: everything's in memory, just simple counter ops

### known limitations

this is a fixed window counter, not sliding window. so if someone makes 100 requests at t=59s and 100 at t=61s, they get 200 requests in 2 seconds even if limit is 100/minute. good enough for most cases though.

