/** The site's address, as a build may use it. Anything but a plain public https origin stops the build. */
export const siteFrom = (text) => {
  if (!text) return undefined;
  let url;
  try { url = new URL(text); } catch {}
  // `text` has to be the origin as browsers write it, so no path, port, sign-in, capitals or space gets in
  if (url?.protocol !== 'https:' || url.port || text.replace(/\/$/, '') !== url.origin || !/^([a-z0-9-]+\.)+[a-z][a-z0-9-]*$/.test(url.hostname) || placeholder(url.hostname)) {
    throw new Error(`SITE_URL has to look like https://d-ribeiro.com, and is ${JSON.stringify(text)}`);
  }
  return url.origin;
};

/** Names that are kept for examples and lead nowhere. */
export const placeholder = (host) => /(^|\.)(example(\.(com|net|org))?|invalid|test|localhost)$/.test(host);
