/**
 * Fastify-compatible micro framework for Cloudflare Workers.
 *
 * Fastify itself cannot run on Workers: its router, validator and serializer
 * generate code with `new Function`, which the runtime forbids. This module
 * implements the part of the Fastify API that Omnillink uses (scoped plugins
 * with prefixes, hooks, request decorators, TypeBox schemas, error and
 * not-found handlers, the reply helpers) on top of the Fetch API, so the
 * route files run unchanged. Wrangler aliases `fastify` to this file.
 *
 * Validation uses TypeBox's interpreted `Value` functions (no code generation),
 * with Fastify's options: coerce types, apply defaults, drop unknown properties.
 */
import type { TSchema } from 'typebox';
import { Value } from 'typebox/value';

type Hook = (request: ShimRequest, reply: ShimReply) => unknown;
type HookName = 'onRequest' | 'preValidation' | 'preHandler' | 'onResponse' | 'onClose';
type Handler = (request: ShimRequest, reply: ShimReply) => unknown;
type ErrorHandler = (error: any, request: ShimRequest, reply: ShimReply) => unknown;

interface RouteDef {
  readonly methods: string[];
  readonly url: string;
  readonly parts: string[];
  readonly score: number;
  readonly schema: { querystring?: TSchema; body?: TSchema; params?: TSchema } | undefined;
  readonly config: Record<string, unknown>;
  readonly handler: Handler;
  readonly errorHandler: ErrorHandler | undefined;
  readonly scope: Scope;
}

const LEVELS: Record<string, number> = { trace: 10, debug: 20, info: 30, warn: 40, error: 50, fatal: 60, silent: 100 };

function makeLogger(level: string, bindings: Record<string, unknown> = {}): any {
  const threshold = LEVELS[level] ?? 30;
  const write = (name: string) => (objOrMsg: unknown, msg?: string) => {
    if ((LEVELS[name] ?? 30) < threshold) return;
    const fields: Record<string, unknown> = { level: name, ...bindings };
    if (typeof objOrMsg === 'string') fields['msg'] = objOrMsg;
    else if (objOrMsg !== null && typeof objOrMsg === 'object') {
      for (const [k, v] of Object.entries(objOrMsg)) {
        fields[k] = v instanceof Error ? { type: v.name, message: v.message } : v;
      }
      if (msg !== undefined) fields['msg'] = msg;
    }
    const line = JSON.stringify(fields);
    if ((LEVELS[name] ?? 30) >= 50) console.error(line);
    else if (name === 'warn') console.warn(line);
    else console.log(line);
  };
  return {
    level,
    trace: write('trace'),
    debug: write('debug'),
    info: write('info'),
    warn: write('warn'),
    error: write('error'),
    fatal: write('fatal'),
    child: (more: Record<string, unknown>) => makeLogger(level, { ...bindings, ...more }),
  };
}

/** Error shape of Fastify's validation failures (`error.validation`, status 400). */
class ValidationError extends Error {
  readonly statusCode = 400;
  readonly code = 'FST_ERR_VALIDATION';
  constructor(
    message: string,
    readonly validation: unknown[],
  ) {
    super(message);
  }
}

class HttpError extends Error {
  constructor(
    readonly statusCode: number,
    message: string,
    readonly code = 'FST_ERR',
  ) {
    super(message);
  }
}

/** Coerces, defaults, cleans and checks `value` against `schema`, like Fastify's Ajv setup. */
function validate(schema: TSchema, value: unknown, where: string): unknown {
  let v = Value.Clone(value);
  v = Value.Convert(schema, v);
  v = Value.Default(schema, v);
  v = Value.Clean(schema, v);
  if (Value.Check(schema, v)) return v;
  const errors = [...Value.Errors(schema, v)] as any[];
  const first = errors[0] ?? {};
  const path = String(first.instancePath ?? first.path ?? '');
  const message = String(first.message ?? 'is invalid');
  throw new ValidationError(`${where}${path === '' ? '' : path.replace(/^\//, '/')} ${message}`, errors);
}

function routeParts(url: string): { parts: string[]; score: number } {
  const parts = url.split('/').filter((p, i) => i === 0 || p !== '');
  // Static segments beat parameters, which beat the final wildcard.
  let score = 0;
  for (const p of parts) score = score * 4 + (p === '*' ? 0 : p.startsWith(':') ? 1 : 3);
  return { parts, score: score * 100 + parts.length };
}

function matchRoute(route: RouteDef, path: string): Record<string, string> | null {
  const segs = path.split('/').filter((p, i) => i === 0 || p !== '');
  const params: Record<string, string> = {};
  for (let i = 0; i < route.parts.length; i++) {
    const part = route.parts[i]!;
    if (part === '*') {
      params['*'] = segs.slice(i).join('/');
      return params;
    }
    const seg = segs[i];
    if (seg === undefined) return null;
    if (part.startsWith(':')) {
      try {
        params[part.slice(1)] = decodeURIComponent(seg);
      } catch {
        return null;
      }
    } else if (part !== seg) return null;
  }
  return segs.length === route.parts.length ? params : null;
}

function parseQuery(search: URLSearchParams): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of search) {
    const prev = out[k];
    if (prev === undefined) out[k] = v;
    else out[k] = Array.isArray(prev) ? [...prev, v] : [prev, v];
  }
  return out;
}

export class ShimRequest {
  [key: string]: any;
  id: string;
  method: string;
  url: string;
  headers: Record<string, string>;
  query: any;
  body: any = undefined;
  params: Record<string, string> = {};
  ip: string;
  log: any;
  routeOptions: { url: string | undefined; config: Record<string, unknown> } = { url: undefined, config: {} };
  readonly raw: Request;

  constructor(raw: Request, id: string, log: any) {
    this.raw = raw;
    const u = new URL(raw.url);
    this.id = id;
    this.method = raw.method;
    this.url = u.pathname + u.search;
    this.headers = {};
    raw.headers.forEach((v, k) => {
      this.headers[k] = v;
    });
    this.query = parseQuery(u.searchParams);
    this.ip = raw.headers.get('cf-connecting-ip') ?? '127.0.0.1';
    this.log = log;
  }
}

export class ShimReply {
  statusCode = 200;
  sent = false;
  payload: BodyInit | null = null;
  private readonly hdrs = new Map<string, string>();
  private readonly startedAt = performance.now();
  /** Set by `callNotFound()`: the framework answers with the not-found handler. */
  notFound = false;

  get elapsedTime(): number {
    return performance.now() - this.startedAt;
  }
  status(code: number): this {
    this.statusCode = code;
    return this;
  }
  code(code: number): this {
    return this.status(code);
  }
  header(name: string, value: unknown): this {
    if (value !== undefined && value !== null) this.hdrs.set(name.toLowerCase(), String(value));
    return this;
  }
  headers(values: Record<string, unknown>): this {
    for (const [k, v] of Object.entries(values)) this.header(k, v);
    return this;
  }
  getHeader(name: string): string | undefined {
    return this.hdrs.get(name.toLowerCase());
  }
  getHeaders(): Record<string, string> {
    return Object.fromEntries(this.hdrs);
  }
  hasHeader(name: string): boolean {
    return this.hdrs.has(name.toLowerCase());
  }
  removeHeader(name: string): this {
    this.hdrs.delete(name.toLowerCase());
    return this;
  }
  type(contentType: string): this {
    return this.header('content-type', contentType);
  }
  redirect(url: string, code = 302): this {
    // Fastify 5 signature is (url, code); accept the old (code, url) too.
    if (typeof url === 'number') [url, code] = [code as unknown as string, url as number];
    return this.status(code).header('location', url).send();
  }
  callNotFound(): void {
    this.notFound = true;
  }
  send(payload?: unknown): this {
    if (this.sent) return this;
    this.sent = true;
    if (payload === undefined || payload === null) {
      this.payload = null;
    } else if (typeof payload === 'string') {
      if (!this.hdrs.has('content-type')) this.header('content-type', 'text/plain; charset=utf-8');
      this.payload = payload;
    } else if (payload instanceof Uint8Array || payload instanceof ArrayBuffer) {
      if (!this.hdrs.has('content-type')) this.header('content-type', 'application/octet-stream');
      this.payload = payload as BodyInit;
    } else if (payload instanceof ReadableStream) {
      this.payload = payload;
    } else {
      if (!this.hdrs.has('content-type')) this.header('content-type', 'application/json; charset=utf-8');
      this.payload = JSON.stringify(payload);
    }
    return this;
  }
  toResponse(head: boolean): Response {
    const headers = new Headers();
    for (const [k, v] of this.hdrs) headers.set(k, v);
    const noBody = head || this.statusCode === 204 || this.statusCode === 304;
    // A body the app compressed itself must be sent as is.
    const init: ResponseInit & { encodeBody?: 'manual' } = { status: this.statusCode, headers };
    if (headers.has('content-encoding')) init.encodeBody = 'manual';
    return new Response(noBody ? null : this.payload, init);
  }
}

class Scope {
  readonly hooks: Partial<Record<HookName, Hook[]>> = {};
  errorHandler: ErrorHandler | undefined;
  constructor(
    readonly app: ShimApp,
    readonly prefix: string,
    readonly parent: Scope | null,
  ) {}
  chain(name: HookName): Hook[] {
    const own = this.hooks[name] ?? [];
    return this.parent === null ? own : [...this.parent.chain(name), ...own];
  }
  findErrorHandler(): ErrorHandler | undefined {
    return this.errorHandler ?? this.parent?.findErrorHandler();
  }
}

/** The object handed to plugins and route files: same API as a Fastify instance. */
class ScopeApi {
  constructor(
    protected readonly appRef: ShimApp,
    protected readonly scope: Scope,
  ) {}
  get log(): any {
    return this.appRef.logger;
  }
  withTypeProvider(): this {
    return this;
  }
  addHook(name: HookName, fn: Hook): this {
    (this.scope.hooks[name] ??= []).push(fn);
    return this;
  }
  decorateRequest(name: string, value: unknown): this {
    this.appRef.requestDecorators[name] = value;
    return this;
  }
  decorate(name: string, value: unknown): this {
    (this as any)[name] = value;
    return this;
  }
  setErrorHandler(fn: ErrorHandler): this {
    this.scope.errorHandler = fn;
    return this;
  }
  setNotFoundHandler(fn: Handler): this {
    this.appRef.notFoundHandler = fn;
    return this;
  }
  async register(plugin: any, opts: any = {}): Promise<void> {
    const fn = typeof plugin === 'function' ? plugin : plugin?.default;
    // fastify-plugin style plugins (cors, rate limit shims) act on the current scope.
    if (fn[Symbol.for('skip-override')] === true) {
      await fn(this, opts);
      return;
    }
    const child = new Scope(this.appRef, this.scope.prefix + (opts?.prefix ?? ''), this.scope);
    await fn(new ScopeApi(this.appRef, child), opts);
  }
  route(def: any): this {
    const methods = (Array.isArray(def.method) ? def.method : [def.method]).map((m: string) => m.toUpperCase());
    const url = this.scope.prefix + (def.url === '/' && this.scope.prefix !== '' ? '' : def.url);
    const { parts, score } = routeParts(url === '' ? '/' : url);
    this.appRef.routes.push({
      methods,
      url: url === '' ? '/' : url,
      parts,
      score,
      schema: def.schema,
      config: def.config ?? {},
      handler: def.handler,
      errorHandler: def.errorHandler,
      scope: this.scope,
    });
    return this;
  }
  private shorthand(method: string, url: string, optsOrHandler: any, maybeHandler?: any): this {
    const opts = typeof optsOrHandler === 'function' ? {} : optsOrHandler;
    const handler = typeof optsOrHandler === 'function' ? optsOrHandler : maybeHandler;
    // Fastify answers HEAD for every GET route.
    const methods = method === 'GET' ? ['GET', 'HEAD'] : [method];
    return this.route({ ...opts, method: methods, url, handler });
  }
  get(url: string, a: any, b?: any): this {
    return this.shorthand('GET', url, a, b);
  }
  post(url: string, a: any, b?: any): this {
    return this.shorthand('POST', url, a, b);
  }
  put(url: string, a: any, b?: any): this {
    return this.shorthand('PUT', url, a, b);
  }
  delete(url: string, a: any, b?: any): this {
    return this.shorthand('DELETE', url, a, b);
  }
  options(url: string, a: any, b?: any): this {
    return this.shorthand('OPTIONS', url, a, b);
  }
}

const MAX_BODY_BYTES = 1024 * 1024;

export class ShimApp extends ScopeApi {
  readonly routes: RouteDef[] = [];
  readonly requestDecorators: Record<string, unknown> = {};
  notFoundHandler: Handler | undefined;
  readonly logger: any;
  private readonly root: Scope;
  private readonly genReqId: (raw: { headers: Record<string, string> }) => string;

  constructor(options: any = {}) {
    const root = new Scope(undefined as unknown as ShimApp, '', null);
    super(undefined as unknown as ShimApp, root);
    (this as any).appRef = this;
    (root as any).app = this;
    this.root = root;
    this.logger = makeLogger(options.logger?.level ?? 'info');
    this.genReqId = options.genReqId ?? (() => crypto.randomUUID());
  }

  async ready(): Promise<void> {}

  async close(): Promise<void> {
    for (const hook of this.root.chain('onClose')) await (hook as any)(this);
  }

  /** Answers one Fetch API request. */
  async handle(raw: Request): Promise<Response> {
    const headersObj: Record<string, string> = {};
    raw.headers.forEach((v, k) => {
      headersObj[k] = v;
    });
    const request = new ShimRequest(raw, this.genReqId({ headers: headersObj }), null);
    request.log = this.logger.child({ reqId: request.id });
    for (const [k, v] of Object.entries(this.requestDecorators)) request[k] = v;
    const reply = new ShimReply();
    const path = new URL(raw.url).pathname;

    let route: RouteDef | undefined;
    let params: Record<string, string> | null = null;
    // Most specific match wins: no wildcard over wildcard, then fewer parameters.
    let best = Infinity;
    for (const r of this.routes) {
      if (!r.methods.includes(raw.method)) continue;
      const found = matchRoute(r, path);
      if (found === null) continue;
      const rank = (r.parts.includes('*') ? 1000 : 0) + r.parts.filter((p) => p.startsWith(':')).length;
      if (rank < best) {
        best = rank;
        route = r;
        params = found;
      }
    }
    const scope = route?.scope ?? this.root;
    if (route !== undefined) {
      request.params = params ?? {};
      request.routeOptions = { url: route.url, config: route.config };
    }

    const run = async (): Promise<void> => {
      for (const hook of scope.chain('onRequest')) {
        await hook(request, reply);
        if (reply.sent) return;
      }
      if (route === undefined) {
        await this.notFound(request, reply);
        return;
      }
      await this.readBody(request, route);
      for (const hook of scope.chain('preValidation')) {
        await hook(request, reply);
        if (reply.sent) return;
      }
      const schema = route.schema;
      if (schema?.querystring !== undefined) request.query = validate(schema.querystring, request.query, 'querystring');
      if (schema?.params !== undefined) request.params = validate(schema.params, request.params, 'params') as any;
      if (schema?.body !== undefined) request.body = validate(schema.body, request.body, 'body');
      for (const hook of scope.chain('preHandler')) {
        await hook(request, reply);
        if (reply.sent) return;
      }
      const result = await route.handler(request, reply);
      if (reply.notFound && !reply.sent) {
        reply.notFound = false;
        await this.notFound(request, reply);
        return;
      }
      if (!reply.sent && result !== undefined && result !== reply) reply.send(result);
    };

    try {
      await run();
    } catch (error) {
      await this.handleError(error, request, reply, route?.errorHandler ?? scope.findErrorHandler());
    }
    if (!reply.sent) reply.send();

    for (const hook of scope.chain('onResponse')) {
      try {
        await hook(request, reply);
      } catch {
        // A logging hook must never change the answer.
      }
    }
    return reply.toResponse(raw.method === 'HEAD');
  }

  private async notFound(request: ShimRequest, reply: ShimReply): Promise<void> {
    if (this.notFoundHandler !== undefined) {
      const result = await this.notFoundHandler(request, reply);
      if (!reply.sent && result !== undefined && result !== reply) reply.send(result);
    } else {
      reply.status(404).send({ message: `Route ${request.method}:${request.url} not found`, statusCode: 404 });
    }
  }

  private async handleError(error: unknown, request: ShimRequest, reply: ShimReply, handler: ErrorHandler | undefined): Promise<void> {
    reply.sent = false;
    if (handler !== undefined) {
      try {
        const result = await handler(error, request, reply);
        if (!reply.sent && result !== undefined && result !== reply) reply.send(result);
        if (reply.sent) return;
      } catch (inner) {
        error = inner;
      }
    }
    const status = typeof (error as any)?.statusCode === 'number' ? (error as any).statusCode : 500;
    reply.status(status).send({ statusCode: status, error: status >= 500 ? 'Internal Server Error' : 'Bad Request', message: status >= 500 ? 'Internal Server Error' : String((error as any)?.message ?? '') });
  }

  private async readBody(request: ShimRequest, route: RouteDef): Promise<void> {
    if (request.method === 'GET' || request.method === 'HEAD' || request.method === 'OPTIONS' || request.raw.body === null) return;
    const length = Number(request.headers['content-length'] ?? NaN);
    if (Number.isFinite(length) && length > MAX_BODY_BYTES) throw new HttpError(413, 'Request body is too large', 'FST_ERR_CTP_BODY_TOO_LARGE');
    const text = await request.raw.text();
    if (text.length > MAX_BODY_BYTES) throw new HttpError(413, 'Request body is too large', 'FST_ERR_CTP_BODY_TOO_LARGE');
    if (text === '') return;
    const type = (request.headers['content-type'] ?? '').split(';')[0]!.trim().toLowerCase();
    if (type === 'application/json' || type.endsWith('+json')) {
      try {
        request.body = JSON.parse(text);
      } catch {
        throw new HttpError(400, "Body is not valid JSON but content-type is set to 'application/json'", 'FST_ERR_CTP_INVALID_JSON_BODY');
      }
    } else if (type === 'text/plain' || type === '') {
      request.body = text;
    } else if (route.schema?.body !== undefined) {
      throw new HttpError(415, `Unsupported Media Type: ${type}`, 'FST_ERR_CTP_INVALID_MEDIA_TYPE');
    } else {
      request.body = text;
    }
  }
}

/** Marks a plugin as acting on the caller's scope (like `fastify-plugin`). */
export function fp<T extends (...args: any[]) => any>(fn: T): T {
  (fn as any)[Symbol.for('skip-override')] = true;
  return fn;
}

export class LogController {
  constructor(_options?: unknown) {}
}

export default function Fastify(options?: any): ShimApp {
  return new ShimApp(options);
}
