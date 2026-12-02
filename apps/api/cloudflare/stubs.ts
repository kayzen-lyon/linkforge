/** Modules that exist only for the Node/Vercel build; the Workers build never calls them. */
export class Redis {
  constructor() {
    throw new Error('Redis is not available on Cloudflare Workers');
  }
}
export default Redis;
