import { createClient } from "redis";

class TokenBucketLimiter {
  constructor() {
    this.redis = createClient();
    this.redis.connect();
  }

  async allow_request(ip, route, max_requests, window_seconds) {
    const key = `token_bucket:${ip}:${route}`;
    const now = Math.floor(Date.now() / 1000);

    const data = await this.redis.hGetAll(key);
  }
}
