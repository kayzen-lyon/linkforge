# Omnillink sur Cloudflare Workers

Même application que la version Node/Vercel (`src/`), adaptée par alias de modules :

- `fastify` et ses extensions → `fastify.ts`, `cors.ts`, `rate-limit.ts` (Fastify génère du code avec `new Function`, interdit sur Workers) ;
- `playwright-core` → `@cloudflare/playwright` : le navigateur est fourni par Cloudflare Browser Run (liaison `BROWSER`), un navigateur par tâche ;
- `undici`, `ioredis`, `@sparticuz/chromium` → remplacements inactifs ; cache et limites de débit en mémoire.

Construction : `npm ci && npm run build:cloudflare --workspace @linkforge/api`, puis `npm run deploy:cloudflare --workspace @linkforge/api`.
