/**
 * Cloudflare Workers entry point of the Omnillink API.
 *
 * The same application as the Node/Vercel build (`src/create-app.ts`), with:
 * - `fastify` and its plugins replaced by `cloudflare/fastify.ts` (no code generation);
 * - Chromium provided by Cloudflare Browser Run (binding `BROWSER`), one browser per job;
 * - Redis absent: cache and rate limits live in the memory of the isolate.
 * The aliases are declared in `cloudflare/wrangler.jsonc`.
 */
import { buildApp } from '../src/create-app.js';
import { loadConfig } from '../src/config.js';

interface Env {
  readonly BROWSER: unknown;
  readonly [key: string]: unknown;
}

// Some Node APIs read by health and metrics are missing on Workers.
const startedAt = Date.now();
const proc = process as unknown as Record<string, unknown>;
if (typeof proc['uptime'] !== 'function') proc['uptime'] = () => (Date.now() - startedAt) / 1000;
if (typeof proc['memoryUsage'] !== 'function') proc['memoryUsage'] = () => ({ rss: 0, heapTotal: 0, heapUsed: 0, external: 0, arrayBuffers: 0 });

type App = { handle(request: Request): Promise<Response> };
let app: App | null = null;

/** Settings that fit Workers: one browser per job, no queue across requests. */
const WORKERS_DEFAULTS: Record<string, string> = {
  NODE_ENV: 'production',
  BROWSER_SERVERLESS: 'true',
  BROWSER_MAX_USES: '1',
  BROWSER_MAX_QUEUE: '0',
  BROWSER_MAX_CONCURRENCY: '2',
  TRUST_PROXY: 'true',
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    (globalThis as { __omnillinkBrowserRun?: unknown }).__omnillinkBrowserRun = env.BROWSER;
    if (app === null) {
      const vars: Record<string, string | undefined> = { ...WORKERS_DEFAULTS };
      for (const [key, value] of Object.entries(env)) if (typeof value === 'string') vars[key] = value;
      app = (await buildApp(loadConfig(vars))) as unknown as App;
    }
    return app.handle(request);
  },
};
