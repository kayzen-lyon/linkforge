/**
 * `undici` replacement for the Workers build: the runtime's fetch(). The pinned DNS lookup
 * of the Node `Agent` does not exist here; every hop is still checked by `assertSafeUrl`,
 * and Workers cannot reach private networks.
 */
export class Agent {
  constructor(_options?: unknown) {}
  async close(): Promise<void> {}
}
export const fetch = (input: any, init?: any): Promise<Response> => {
  const { dispatcher: _dispatcher, ...rest } = init ?? {};
  return globalThis.fetch(input, rest);
};
export type { Response };
