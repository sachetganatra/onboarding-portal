/** Share links must use the host the browser is actually on, not this machine's localhost. */
export function urlForThisBrowser(value: string, browserOrigin: string): string {
  try {
    const target = new URL(value, browserOrigin);
    const here = new URL(browserOrigin);
    if (target.host !== here.host) {
      target.protocol = here.protocol;
      target.host = here.host;
    }
    return target.toString();
  } catch {
    return value;
  }
}
