import { createClient } from "redis";

class RateLimiter {
  constructor() {
    this.redis = createClient();
    this.redis.connect();
  }

  async allow_request(ip, route, max_requests, window_seconds) {
    const key = `rate:${ip}:${route}`;

    const count = await this.redis.incr(key);

    if (count === 1) {
      await this.redis.expire(key, window_seconds);
    }

    if (count > max_requests) {
      return false;
    }

    return true;
  }

  async close() {
    await this.redis.quit();
  }
}

export default RateLimiter;
