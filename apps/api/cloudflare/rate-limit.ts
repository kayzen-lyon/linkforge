/**
 * `@fastify/rate-limit` replacement for the Workers build: fixed window, counters
 * in the memory of the running isolate (the same as the Node version without Redis).
 */
import { fp } from './fastify.js';

type MaxOption = number | ((request: any, key: string) => number | Promise<number>);

interface RateLimitOptions {
  max: MaxOption;
  timeWindow: number;
  keyGenerator: (request: any) => string;
  errorResponseBuilder: (request: any, context: { statusCode: number; after: string; max: number; ttl: number }) => Error;
}

const rateLimit = fp(async (app: any, options: RateLimitOptions) => {
  const windows = new Map<string, { count: number; resetAt: number }>();
  app.addHook('onRequest', async (request: any, reply: any) => {
    const config = request.routeOptions?.config?.rateLimit;
    if (config === false || request.routeOptions?.url === undefined) return;
    const key = `${request.routeOptions.url}|${options.keyGenerator(request)}`;
    const maxOption: MaxOption = config?.max ?? options.max;
    const max = typeof maxOption === 'function' ? await maxOption(request, key) : maxOption;
    const windowMs = config?.timeWindow ?? options.timeWindow;
    const now = Date.now();
    let entry = windows.get(key);
    if (entry === undefined || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      windows.set(key, entry);
      if (windows.size > 20_000) for (const [k, v] of windows) if (v.resetAt <= now) windows.delete(k);
    }
    entry.count += 1;
    const resetSeconds = Math.ceil((entry.resetAt - now) / 1000);
    reply
      .header('x-ratelimit-limit', String(max))
      .header('x-ratelimit-remaining', String(Math.max(0, max - entry.count)))
      .header('x-ratelimit-reset', String(resetSeconds));
    if (entry.count > max) {
      reply.header('retry-after', String(resetSeconds));
      throw options.errorResponseBuilder(request, { statusCode: 429, after: `${resetSeconds} seconds`, max, ttl: entry.resetAt - now });
    }
  });
});

export default rateLimit;
