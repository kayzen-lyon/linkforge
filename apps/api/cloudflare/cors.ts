/** `@fastify/cors` replacement for the Workers build (the options Omnillink uses). */
import { fp } from './fastify.js';

interface CorsOptions {
  origin: true | string | string[];
  exposedHeaders?: string[];
  methods?: string[];
}

const cors = fp(async (app: any, options: CorsOptions) => {
  const allowed = (origin: string): boolean =>
    options.origin === true || options.origin === '*' || (Array.isArray(options.origin) ? options.origin.includes(origin) : options.origin === origin);
  app.addHook('onRequest', async (request: any, reply: any) => {
    const origin = request.headers.origin;
    if (origin === undefined || !allowed(origin)) return;
    reply.header('access-control-allow-origin', origin).header('vary', 'Origin');
    if (options.exposedHeaders?.length) reply.header('access-control-expose-headers', options.exposedHeaders.join(', '));
    if (request.method === 'OPTIONS' && request.headers['access-control-request-method'] !== undefined) {
      reply
        .header('access-control-allow-methods', (options.methods ?? ['GET', 'HEAD', 'POST']).join(', '))
        .header('access-control-allow-headers', request.headers['access-control-request-headers'] ?? '')
        .header('access-control-max-age', '600')
        .status(204)
        .send();
    }
  });
});

export default cors;
