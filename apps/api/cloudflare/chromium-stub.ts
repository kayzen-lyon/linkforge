/** `@sparticuz/chromium` is replaced by Cloudflare Browser Run on Workers. */
export default {
  args: [] as string[],
  async executablePath(): Promise<string> {
    throw new Error('Not available on Cloudflare Workers');
  },
};
