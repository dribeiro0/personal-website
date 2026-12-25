/** For search engines. Neither file exists until the site has an address: `site` in astro.config.mjs. */
import type { APIRoute } from 'astro';
import { addresses } from '../data/addresses';

const files: Record<string, (site: string) => string> = {
  'robots.txt': (site) => `User-agent: *\nAllow: /\n\nSitemap: ${site}sitemap.xml\n`,
  'sitemap.xml': (site) => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${Object.entries(addresses()).filter(([, page]) => !page.preview).map(([path]) => `  <url><loc>${site}${path}</loc></url>`).join('\n')}\n</urlset>\n`,
};
export const getStaticPaths = () => (import.meta.env.SITE ? Object.keys(files).map((file) => ({ params: { file } })) : []);
export const GET: APIRoute = ({ params, site }) => new Response(files[params.file!](site!.href));
